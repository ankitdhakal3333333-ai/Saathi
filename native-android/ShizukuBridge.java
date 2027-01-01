package __PKG__;

import android.content.pm.PackageManager;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.util.Base64;

import rikka.shizuku.Shizuku;

import java.io.BufferedReader;
import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.lang.reflect.Method;
import java.nio.charset.StandardCharsets;
import java.util.Locale;

public class ShizukuBridge {
    public static boolean isInstalled() {
        return ShizukuCore.isInstalled();
    }
    private static final int REQ_CODE = 1001;

    private static final String[] BLOCKED = new String[]{
            "rm -rf", "pm uninstall", "pm clear", "pm disable",
            "reboot", "mkfs", "dd if=", "factory"
    };

    public static boolean isRunning() {
        try {
            return Shizuku.pingBinder();
        } catch (Throwable ignored) {
            return false;
        }
    }

    public static boolean isReady() {
        try {
            return Shizuku.pingBinder()
                    && Shizuku.checkSelfPermission() == PackageManager.PERMISSION_GRANTED;
        } catch (Throwable ignored) {
            return false;
        }
    }

    public static boolean isDangerousCmd(String cmd) {
        if (cmd == null) return true;
        String low = cmd.toLowerCase(Locale.ROOT);
        for (String b : BLOCKED) {
            if (low.contains(b)) return true;
        }
        return false;
    }

    public static String statusText() {
        try {
            if (!Shizuku.pingBinder()) return "Shizuku: Not running";
            if (Shizuku.checkSelfPermission() != PackageManager.PERMISSION_GRANTED) {
                return "Shizuku: Tap to grant permission";
            }
            return "Shizuku: ACTIVE (ADB)";
        } catch (Throwable e) {
            return "Shizuku: Unavailable";
        }
    }

    public static String requestPermission() {
        try {
            if (!Shizuku.pingBinder()) return "Start Shizuku app first!";
            if (Shizuku.checkSelfPermission() == PackageManager.PERMISSION_GRANTED) {
                return "Shizuku already ACTIVE!";
            }
            Shizuku.requestPermission(REQ_CODE);
            return "Requested Shizuku permission...";
        } catch (Throwable e) {
            return "Shizuku error: " + e.getClass().getSimpleName();
        }
    }

    private static Process startShellProcess(String cmd) throws Exception {
        Method m = Shizuku.class.getDeclaredMethod(
                "newProcess", String[].class, String[].class, String.class);
        m.setAccessible(true);
        Object proc = m.invoke(null, new String[]{"sh", "-c", cmd}, null, null);
        return (Process) proc;
    }

    public static String exec(String cmd) {
        if (!isReady() || cmd == null || cmd.trim().isEmpty()) return null;
        if (isDangerousCmd(cmd)) return "ERR: Blocked dangerous command";
        Process p = null;
        try {
            p = startShellProcess(cmd);
            StringBuilder sb = new StringBuilder();
            try (BufferedReader br = new BufferedReader(
                    new InputStreamReader(p.getInputStream(), StandardCharsets.UTF_8))) {
                String line;
                while ((line = br.readLine()) != null && sb.length() < 3000) {
                    sb.append(line).append("\n");
                }
            }
            p.waitFor();
            return sb.toString().trim();
        } catch (Throwable e) {
            return "ERR: " + e.getMessage();
        } finally {
            if (p != null) {
                try { p.destroy(); } catch (Throwable ignored) {}
            }
        }
    }

    public static boolean tap(int x, int y) {
        if (!isReady() || x < 0 || y < 0) return false;
        String r = exec("input tap " + x + " " + y);
        return r != null && !r.startsWith("ERR:");
    }

    public static boolean swipe(int x1, int y1, int x2, int y2, long ms) {
        if (!isReady()) return false;
        String r = exec("input swipe " + x1 + " " + y1 + " " + x2 + " " + y2 + " " + Math.max(80, ms));
        return r != null && !r.startsWith("ERR:");
    }

    public static boolean longPress(int x, int y, long ms) {
        return swipe(x, y, x, y, Math.max(400, Math.min(ms, 2500)));
    }

    public static boolean keyevent(int code) {
        if (!isReady()) return false;
        String r = exec("input keyevent " + code);
        return r != null && !r.startsWith("ERR:");
    }

    public static boolean typeText(String text) {
        if (!isReady() || text == null || text.isEmpty()) return false;
        String escaped = text
                .replace("\n", " ")
                .replace("\t", " ")
                .replace("\\", "\\\\")
                .replace("'", "'\\''")
                .replace(" ", "%s");
        String r = exec("input text '" + escaped + "'");
        return r != null && !r.startsWith("ERR:");
    }

    public static boolean openPackage(String pkg) {
        if (!isReady() || pkg == null || pkg.trim().isEmpty()) return false;
        String safe = pkg.replaceAll("[^a-zA-Z0-9._]", "");
        String r = exec("monkey -p " + safe + " -c android.intent.category.LAUNCHER 1");
        return r != null && !r.startsWith("ERR:") && !r.contains("No activities found");
    }

    public static String screenshotBase64() {
        if (!isReady()) return null;
        Process p = null;
        try {
            p = startShellProcess("screencap -p");
            ByteArrayOutputStream raw = new ByteArrayOutputStream();
            try (InputStream is = p.getInputStream()) {
                byte[] buf = new byte[16384];
                int n;
                while ((n = is.read(buf)) != -1) raw.write(buf, 0, n);
            }
            p.waitFor();
            byte[] png = raw.toByteArray();
            if (png.length < 100) return null;
            Bitmap bmp = BitmapFactory.decodeByteArray(png, 0, png.length);
            if (bmp == null) return null;
            int maxW = 720;
            Bitmap out = bmp;
            if (bmp.getWidth() > maxW) {
                int h = (int) ((long) bmp.getHeight() * maxW / bmp.getWidth());
                out = Bitmap.createScaledBitmap(bmp, maxW, Math.max(1, h), true);
                bmp.recycle();
            }
            ByteArrayOutputStream jpg = new ByteArrayOutputStream();
            out.compress(Bitmap.CompressFormat.JPEG, 60, jpg);
            out.recycle();
            return Base64.encodeToString(jpg.toByteArray(), Base64.NO_WRAP);
        } catch (Throwable ignored) {
            return null;
        } finally {
            if (p != null) {
                try { p.destroy(); } catch (Throwable ignored) {}
            }
        }
    }
}
