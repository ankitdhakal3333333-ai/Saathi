package __PKG__;

import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.util.Base64;
import android.util.Xml;

import org.xmlpull.v1.XmlPullParser;

import java.io.BufferedReader;
import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.io.OutputStream;
import java.io.StringReader;
import java.lang.reflect.Method;
import java.nio.charset.StandardCharsets;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Layer 1: High-speed Shizuku + ADB Core (persistent shell, raw screencap, uiautomator UI map).
 */
public class ShizukuCore {
    private static final Object SHELL_LOCK = new Object();
    private static Process shellProc;
    private static OutputStream shellIn;
    private static BufferedReader shellOut;
    private static final Pattern BOUNDS_PAT = Pattern.compile("\\[(\\d+),(\\d+)\\]\\[(\\d+),(\\d+)\\]");

    public static boolean isReady() {
        return ShizukuBridge.isReady();
    }

    private static Process spawnSh(String[] cmd) throws Exception {
        Class<?> cls = Class.forName("rikka.shizuku.Shizuku");
        Method m = cls.getDeclaredMethod("newProcess", String[].class, String[].class, String.class);
        m.setAccessible(true);
        return (Process) m.invoke(null, cmd, null, null);
    }

    private static void ensureShell() throws Exception {
        if (shellProc != null && shellIn != null && shellOut != null) {
            try {
                shellProc.exitValue();
                // Process already exited; reopen
                closeShellLocked();
            } catch (IllegalThreadStateException alive) {
                return;
            }
        }
        shellProc = spawnSh(new String[]{"sh"});
        shellIn = shellProc.getOutputStream();
        shellOut = new BufferedReader(new InputStreamReader(shellProc.getInputStream(), StandardCharsets.UTF_8));
    }

    private static void closeShellLocked() {
        try { if (shellIn != null) shellIn.close(); } catch (Throwable ignored) {}
        try { if (shellOut != null) shellOut.close(); } catch (Throwable ignored) {}
        try { if (shellProc != null) shellProc.destroy(); } catch (Throwable ignored) {}
        shellProc = null;
        shellIn = null;
        shellOut = null;
    }

    public static void resetShell() {
        synchronized (SHELL_LOCK) {
            closeShellLocked();
        }
    }

    /** Persistent shell exec: much faster than spawning sh per command. */
    public static String execFast(String cmd) {
        if (!isReady() || cmd == null || cmd.trim().isEmpty()) return "";
        if (ShizukuBridge.isDangerousCmd(cmd)) return "BLOCKED: dangerous command";
        synchronized (SHELL_LOCK) {
            try {
                ensureShell();
                String token = "__SAATHI_END_" + System.nanoTime() + "__";
                String full = cmd.trim() + "\necho " + token + "\n";
                shellIn.write(full.getBytes(StandardCharsets.UTF_8));
                shellIn.flush();
                StringBuilder sb = new StringBuilder();
                String line;
                int lines = 0;
                while ((line = shellOut.readLine()) != null) {
                    if (line.contains(token)) break;
                    if (lines < 300) {
                        if (sb.length() > 0) sb.append('\n');
                        sb.append(line);
                    }
                    lines++;
                }
                return sb.toString().trim();
            } catch (Throwable e) {
                closeShellLocked();
                return ShizukuBridge.exec(cmd);
            }
        }
    }

    /** Raw screencap -p directly to Bitmap for NDK C++ & ML Kit Vision. */
    public static Bitmap screenshotBitmap() {
        if (!isReady()) return null;
        Process p = null;
        try {
            p = spawnSh(new String[]{"sh", "-c", "screencap -p"});
            ByteArrayOutputStream raw = new ByteArrayOutputStream(262144);
            try (InputStream is = p.getInputStream()) {
                byte[] buf = new byte[16384];
                int n;
                while ((n = is.read(buf)) != -1) raw.write(buf, 0, n);
            }
            p.waitFor();
            byte[] png = raw.toByteArray();
            if (png.length < 100) return null;
            return BitmapFactory.decodeByteArray(png, 0, png.length);
        } catch (Throwable e) {
            return null;
        } finally {
            try { if (p != null) p.destroy(); } catch (Throwable ignored) {}
        }
    }

    public static String screenshotJpegBase64(int maxW, int quality) {
        Bitmap bmp = screenshotBitmap();
        if (bmp == null) return null;
        try {
            Bitmap out = bmp;
            if (bmp.getWidth() > maxW && maxW > 0) {
                int h = Math.max(1, (int) ((long) bmp.getHeight() * maxW / bmp.getWidth()));
                out = Bitmap.createScaledBitmap(bmp, maxW, h, true);
                bmp.recycle();
            }
            ByteArrayOutputStream jpg = new ByteArrayOutputStream();
            out.compress(Bitmap.CompressFormat.JPEG, quality, jpg);
            out.recycle();
            return Base64.encodeToString(jpg.toByteArray(), Base64.NO_WRAP);
        } catch (Throwable e) {
            try { bmp.recycle(); } catch (Throwable ignored) {}
            return null;
        }
    }

    /** Foreground package detection without AccessibilityService. */
    public static String activePackage() {
        if (!isReady()) return "";
        String out = execFast("dumpsys window windows | grep -E 'mCurrentFocus|mFocusedApp' | head -n 3");
        Matcher m = Pattern.compile("([a-zA-Z0-9_]+(?:\\.[a-zA-Z0-9_]+)+)/").matcher(out);
        return m.find() ? m.group(1) : "";
    }

    /** Accessibility-free UI hierarchy via uiautomator dump. */
    public static String uiMap(int maxItems) {
        if (!isReady()) return "";
        String xml = execFast("uiautomator dump /data/local/tmp/saathi_ui.xml >/dev/null 2>&1 && cat /data/local/tmp/saathi_ui.xml");
        if (xml == null || !xml.contains("<node")) return "";
        int idx = xml.indexOf("<");
        if (idx > 0) xml = xml.substring(idx);
        StringBuilder sb = new StringBuilder();
        int count = 0;
        try {
            XmlPullParser p = Xml.newPullParser();
            p.setInput(new StringReader(xml));
            int ev = p.getEventType();
            while (ev != XmlPullParser.END_DOCUMENT && count < maxItems) {
                if (ev == XmlPullParser.START_TAG && "node".equals(p.getName())) {
                    String text = safe(p.getAttributeValue(null, "text"));
                    String desc = safe(p.getAttributeValue(null, "content-desc"));
                    String cls = safe(p.getAttributeValue(null, "class"));
                    String b = safe(p.getAttributeValue(null, "bounds"));
                    boolean click = "true".equals(p.getAttributeValue(null, "clickable"));
                    boolean edit = cls.contains("EditText");
                    boolean focused = "true".equals(p.getAttributeValue(null, "focused"));
                    String label = !text.isEmpty() ? text : desc;
                    if (!label.isEmpty() || click || edit || focused) {
                        Matcher m = BOUNDS_PAT.matcher(b);
                        if (m.find()) {
                            int cx = (Integer.parseInt(m.group(1)) + Integer.parseInt(m.group(3))) / 2;
                            int cy = (Integer.parseInt(m.group(2)) + Integer.parseInt(m.group(4))) / 2;
                            sb.append("@(").append(cx).append(',').append(cy).append(")");
                            if (focused) sb.append(" [FOCUSED]");
                            if (edit) sb.append(" [EDIT]");
                            if (click) sb.append(" [CLICK]");
                            if (!label.isEmpty()) {
                                String clean = label.replace('\n', ' ');
                                if (clean.length() > 60) clean = clean.substring(0, 60);
                                sb.append(' ').append(clean);
                            }
                            sb.append('\n');
                            count++;
                        }
                    }
                }
                ev = p.next();
            }
        } catch (Throwable ignored) {}
        return sb.toString().trim();
    }

    private static String safe(String s) {
        return s == null ? "" : s.trim();
    }
}
