// AgentService - Foreground service managing autonomous execution loops, HUD, TTS, and Accessibility
package __PKG__;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Intent;
import android.content.pm.ServiceInfo;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.IBinder;
import android.os.Looper;
import android.os.PowerManager;
import android.speech.RecognitionListener;
import android.speech.RecognizerIntent;
import android.speech.SpeechRecognizer;
import android.speech.tts.TextToSpeech;

import java.util.ArrayList;
import java.util.List;
import java.util.Locale;

public class AgentService extends Service {
    public static final String ACTION_START = "__PKG__.AGENT_START";
    public static final String ACTION_CMD = "__PKG__.AGENT_CMD";
    public static final String ACTION_STOP = "__PKG__.AGENT_STOP";
    public static final String ACTION_POWER_OFF = "__PKG__.AGENT_POWER_OFF";
    private static final String CHANNEL_ID = "saathi_agent_v2";
    private static final int NOTIF_ID = 2026;

    public static volatile boolean running = false;
    public static volatile boolean alive = false;
    public static volatile String lastStatus = "Idle";
    public static volatile int lastStep = 0;

    private Thread worker;
    private volatile boolean stopTaskFlag = false;
    private String savedApiKey = "";
    private String savedModel = "gemini-3.8-flash";
    private boolean savedVision = false;

    private FloatingHud hud;
    private PowerManager.WakeLock wakeLock;
    private TextToSpeech tts;
    private SpeechRecognizer sr;
    private final Handler main = new Handler(Looper.getMainLooper());

    @Override
    public void onCreate() {
        super.onCreate();
        alive = true;
        ensureChannel();
        initTts();
        hud = new FloatingHud(this, new FloatingHud.Listener() {
            @Override public void onCommand(String text) { launchTask(text); }
            @Override public void onMic() { startVoiceListen(); }
            @Override public void onStopTask() { stopCurrentTask("Paused — Ready"); }
            @Override public void onPowerOff() { powerOff(); }
        });
    }

    private void initTts() {
        try {
            tts = new TextToSpeech(this, status -> {
                if (status == TextToSpeech.SUCCESS && tts != null) {
                    tts.setLanguage(Locale.US);
                    tts.setSpeechRate(1.03f);
                }
            });
        } catch (Throwable ignored) {}
    }

    private void speak(String text) {
        if (tts == null || text == null || text.trim().isEmpty()) return;
        try {
            String t = text.length() > 160 ? text.substring(0, 160) : text;
            tts.speak(t, TextToSpeech.QUEUE_FLUSH, null, "saathi_" + System.currentTimeMillis());
        } catch (Throwable ignored) {}
    }

    private void startVoiceListen() {
        main.post(() -> {
            try {
                if (!SpeechRecognizer.isRecognitionAvailable(this)) {
                    updateStatus("Voice not available on device");
                    return;
                }
                if (sr != null) { try { sr.destroy(); } catch (Throwable ignored) {} }
                sr = SpeechRecognizer.createSpeechRecognizer(this);
                sr.setRecognitionListener(new RecognitionListener() {
                    @Override public void onReadyForSpeech(Bundle params) { updateStatus("Listening..."); }
                    @Override public void onBeginningOfSpeech() {}
                    @Override public void onRmsChanged(float rmsdB) {}
                    @Override public void onBufferReceived(byte[] buffer) {}
                    @Override public void onEndOfSpeech() { updateStatus("Processing voice..."); }
                    @Override public void onError(int error) { updateStatus("Ready (tap mic to retry)"); }
                    @Override public void onResults(Bundle results) {
                        ArrayList<String> list = results.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION);
                        if (list != null && !list.isEmpty()) {
                            String heard = list.get(0).trim();
                            if (!heard.isEmpty()) launchTask(heard);
                        } else {
                            updateStatus("Ready");
                        }
                    }
                    @Override public void onPartialResults(Bundle partialResults) {}
                    @Override public void onEvent(int eventType, Bundle params) {}
                });
                Intent i = new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH);
                i.putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM);
                i.putExtra(RecognizerIntent.EXTRA_LANGUAGE, Locale.getDefault());
                sr.startListening(i);
            } catch (Throwable e) {
                updateStatus("Mic permission needed");
            }
        });
    }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        String act = intent != null ? intent.getAction() : "";
        if (ACTION_POWER_OFF.equals(act)) {
            powerOff();
            return START_NOT_STICKY;
        }
        if (ACTION_STOP.equals(act)) {
            stopCurrentTask("Paused — Ready");
            return START_STICKY;
        }

        if (intent != null) {
            String k = intent.getStringExtra("apiKey");
            if (k != null && !k.trim().isEmpty()) savedApiKey = k.trim();
            String m = intent.getStringExtra("model");
            if (m != null && !m.trim().isEmpty()) savedModel = m.trim();
            if (intent.hasExtra("vision")) savedVision = intent.getBooleanExtra("vision", false);
        }

        startFg("Saathi Ready");
        hud.show("● Ready");

        String goal = intent != null ? intent.getStringExtra("goal") : "";
        if (goal != null && !goal.trim().isEmpty()) {
            launchTask(goal.trim());
        }
        return START_STICKY;
    }

    private void launchTask(String goal) {
        try { stopService(new Intent(this, LiveScreenService.class)); } catch (Throwable ignored) {}
        stopTaskFlag = true;
        if (worker != null && worker.isAlive()) {
            try { worker.join(400); } catch (InterruptedException ignored) {}
        }
        AgentMemory.add(this, "user", goal);
        stopTaskFlag = false;
        running = true;
        lastStep = 0;
        updateStatus("Thinking...");
        hud.show("Thinking...");
        acquireWakeLock();
        worker = new Thread(() -> runLoop(goal), "SaathiAgentLoop");
        worker.start();
    }

    private void runLoop(String goal) {
        List<String> history = new ArrayList<>();
        List<String> milestones = new ArrayList<>();
        List<String> failedActions = new ArrayList<>();
        String prevCmd = "";
        int lastUiHash = 0;
        int sameScreenCount = 0;

        try {
            for (int step = 1; !stopTaskFlag; step++) {
                lastStep = step;
                AgentAccessibilityService acc = AgentAccessibilityService.instance;
                if (acc == null && !ShizukuBridge.isReady()) {
                    finishTask("Enable Shizuku or Accessibility first", true);
                    return;
                }

                String uiMap = VisionEngine.bestUiMap(75);
                int uiHash = uiMap != null ? uiMap.hashCode() : 0;
                if (step > 1 && uiHash == lastUiHash) {
                    sameScreenCount++;
                    if (!prevCmd.isEmpty() && (prevCmd.startsWith("TAP_XY|") || prevCmd.startsWith("CLICK|") || prevCmd.startsWith("DOUBLE_TAP|") || prevCmd.startsWith("LONG_PRESS|"))) {
                        if (!failedActions.contains(prevCmd)) {
                            if (failedActions.size() >= 12) failedActions.remove(0);
                            failedActions.add(prevCmd);
                        }
                    }
                    if (sameScreenCount >= 5) {
                        finishTask("Stuck — tell me next step!", true);
                        return;
                    }
                    if (sameScreenCount >= 2) {
                        history.add("STUCK ALERT: Screen unchanged " + sameScreenCount + "x! Try TAP_XY, SCROLL_DOWN, BACK, or another path.");
                    }
                } else {
                    sameScreenCount = 0;
                    failedActions.clear();
                }
                lastUiHash = uiHash;

                boolean autoVision = savedVision || sameScreenCount >= 2;
                String shot = autoVision ? (ShizukuBridge.isReady() ? ShizukuBridge.screenshotBase64() : null) : null;
                if (autoVision && shot == null && acc != null) shot = acc.takeScreenshotBase64();
                String mem = AgentMemory.getRecentContext(this, 4);
                List<String> ctxHist = new ArrayList<>(milestones);
                ctxHist.addAll(history);
                if (!failedActions.isEmpty()) {
                    ctxHist.add("AVOID FAILED ACTIONS (screen unchanged): " + failedActions.toString() + " — try a different button, coords, SCROLL_DOWN, or BACK.");
                }
                if (uiMap != null) {
                    String uLow = uiMap.toLowerCase();
                    if (uLow.contains("syntaxerror") || uLow.contains("traceback") || uLow.contains("exception") || uLow.contains("error:") || uLow.contains("exit code") || uLow.contains("command not found") || uLow.contains("cannot find")) {
                        ctxHist.add("AUTO BUG-FIX ALERT: Error text detected on screen. Diagnose the root cause, fix the code/command immediately, re-run, and verify.");
                    }
                }

                updateStatus("S" + step + ": Thinking...");
                AgentBrain.Result res = AgentBrain.nextAction(
                        savedApiKey, savedModel, goal, step, mem, uiMap, shot, ctxHist);

                if (stopTaskFlag) break;
                if (res.error != null || res.action == null) {
                    finishTask("Error: " + (res.error != null ? res.error : "no action"), true);
                    return;
                }

                String cmd = res.action.trim();
                if (cmd.startsWith("CHAT:")) {
                    String reply = cmd.substring(5).trim();
                    finishTask(reply, true);
                    return;
                }
                if (cmd.startsWith("DONE:")) {
                    String summary = cmd.substring(5).trim();
                    finishTask("Done: " + summary, true);
                    return;
                }

                prevCmd = cmd;
                String note = execute(acc, cmd);
                String shortCmd = cmd.length() > 38 ? cmd.substring(0, 38) + "..." : cmd;
                updateStatus("S" + step + " [" + res.model + "] " + note);
                String tNote = (res.thought != null && !res.thought.isEmpty())
                        ? " [T: " + (res.thought.length() > 70 ? res.thought.substring(0, 70) + "..." : res.thought) + "]"
                        : "";
                history.add("S" + step + tNote + " " + shortCmd + " -> " + note);
                if (cmd.startsWith("OPEN|") || cmd.startsWith("PASTE|") || note.contains("App not found")) {
                    if (milestones.size() >= 4) milestones.remove(0);
                    milestones.add("M: " + shortCmd + " (" + note + ")");
                }

                try {
                    long pause = cmd.startsWith("OPEN|") ? 950 : (cmd.startsWith("TYPE|") || cmd.startsWith("APPEND|") || cmd.startsWith("PASTE|") ? 350 : 400);
                    Thread.sleep(pause);
                } catch (InterruptedException ignored) {}
            }
            if (stopTaskFlag) finishTask("Paused — Ready", false);
        } catch (Throwable e) {
            finishTask("Error: " + e.getMessage(), true);
        }
    }

    private String execute(AgentAccessibilityService acc, String cmd) {
        if (cmd.startsWith("SHELL|")) {
            String shCmd = cmd.substring(6).trim();
            if (!ShizukuBridge.isReady()) return "Shizuku not active";
            if (shCmd.contains("rm -rf /")) return "Blocked dangerous cmd";
            String out = ShizukuBridge.exec(shCmd);
            return (out != null && !out.isEmpty()) ? out.replace("\n", " ") : "Shell OK";
        }
        if (cmd.startsWith("SHELL|")) {
            String shCmd = cmd.substring(6).trim();
            if (!ShizukuBridge.isReady()) return "Shizuku not active";
            if (ShizukuBridge.isDangerousCmd(shCmd)) return "Blocked dangerous cmd";
            String out = ShizukuBridge.exec(shCmd);
            return (out != null && !out.isEmpty()) ? out.replace("\n", " ") : "Shell OK";
        }
        if (cmd.startsWith("OPEN|")) { String n = cmd.substring(5).trim(); if (ActionEngine.openAppByName(this, n)) return "Opened " + n; return acc != null ? acc.openAppByName(this, n) : "App not found"; }
        if (cmd.startsWith("TAP_XY|")) {
            try {
                String[] xy = cmd.substring(7).trim().split(",");
                int x = Integer.parseInt(xy[0].trim()), y = Integer.parseInt(xy[1].trim());
                return (ShizukuBridge.tap(x, y) || (acc != null && acc.tapXY(x, y))) ? "Tapped (" + x + "," + y + ")" : "Tap failed";
            } catch (Throwable e) { return "Bad TAP_XY"; }
        }
        if (cmd.startsWith("LONG_PRESS|")) {
            try {
                String[] p = cmd.substring(11).trim().split(",");
                int x = Integer.parseInt(p[0].trim()), y = Integer.parseInt(p[1].trim());
                long ms = p.length >= 3 ? Long.parseLong(p[2].trim()) : 650L;
                return (ShizukuBridge.longPress(x, y, ms) || (acc != null && acc.longPressXY(x, y, ms))) ? "Long-pressed" : "Long-press failed";
            } catch (Throwable e) { return "Bad LONG_PRESS"; }
        }
        if (cmd.startsWith("DOUBLE_TAP|")) {
            try {
                String[] p = cmd.substring(11).trim().split(",");
                int x = Integer.parseInt(p[0].trim()), y = Integer.parseInt(p[1].trim());
                return (ShizukuCore.isReady() ? !ShizukuCore.execFast("input tap " + x + " " + y + "; sleep 0.08; input tap " + x + " " + y).startsWith("BLOCKED") : (acc != null && acc.doubleTapXY(x, y))) ? "Double-tapped" : "Double-tap failed";
            } catch (Throwable e) { return "Bad DOUBLE_TAP"; }
        }
        if (cmd.startsWith("SWIPE|")) {
            try {
                String[] p = cmd.substring(6).trim().split(",");
                return ((acc != null && acc.swipe(Integer.parseInt(p[0].trim()), Integer.parseInt(p[1].trim()),
                        Integer.parseInt(p[2].trim()), Integer.parseInt(p[3].trim()),
                        p.length >= 5 ? Long.parseLong(p[4].trim()) : 320L)) || (ShizukuCore.isReady() && !ShizukuCore.execFast("input swipe " + p[0].trim() + " " + p[1].trim() + " " + p[2].trim() + " " + p[3].trim() + " 300").startsWith("BLOCKED"))) ? "Swiped" : "Swipe failed";
            } catch (Throwable e) { return "Bad SWIPE"; }
        }
        if (cmd.equals("PRESS_ENTER")) return (ShizukuBridge.keyevent(66) || (acc != null && acc.pressEnter())) ? "Enter" : "Enter failed";
        if (cmd.equals("KEY_BACKSPACE")) return (ShizukuBridge.keyevent(67) || (acc != null && acc.backspaceFocused())) ? "Backspace" : "No input";
        if (cmd.equals("CLEAR_FIELD")) return (ShizukuCore.isReady() ? !ShizukuCore.execFast("input keycombination 113 29; input keyevent 67").startsWith("BLOCKED") : (acc != null && acc.clearFocused())) ? "Cleared" : "No input";
        if (cmd.startsWith("CLICK|")) { String q = cmd.substring(6).trim(); return (clickTextShizuku(q) || (acc != null && acc.clickByText(q))) ? "Clicked" : "Not found"; }
        if (cmd.startsWith("APPEND|")) {
            String txt = cmd.substring(7).replace("\\n", "\n").replace("\\t", "\t");
            boolean ok = (acc != null && acc.appendTextIntoFocused(txt)) || ShizukuBridge.typeText(txt);
            if (!ok && acc != null) ok = acc.pasteIntoFocused(this, txt);
            return ok ? "Appended" : "No focused input";
        }
        if (cmd.startsWith("TYPE|")) {
            String txt = cmd.substring(5).replace("\\n", "\n").replace("\\t", "\t");
            return ((ShizukuBridge.isReady() && ShizukuBridge.typeText(txt)) || (acc != null && acc.typeIntoFocused(txt))) ? "Typed" : "No focused input";
        }
        if (cmd.startsWith("PASTE|")) {
            String txt = cmd.substring(6).replace("\\n", "\n").replace("\\t", "\t");
            return ((acc != null && acc.pasteIntoFocused(this, txt)) || ShizukuBridge.keyevent(279)) ? "Pasted" : "Paste failed";
        }
        if (cmd.equals("WAIT") || cmd.startsWith("WAIT|")) {
            long ms = 1000;
            if (cmd.startsWith("WAIT|")) {
                try { ms = Long.parseLong(cmd.substring(5).trim()); } catch (Exception ignored) {}
                ms = Math.max(200, Math.min(ms, 6000));
            }
            try { Thread.sleep(ms); } catch (InterruptedException ignored) {}
            return "Waited " + ms + "ms";
        }
        if (cmd.equals("SCROLL_DOWN")) return ActionEngine.scroll("down") ? "Scrolled down" : "Scroll failed";
        if (cmd.equals("SCROLL_UP")) return ActionEngine.scroll("up") ? "Scrolled up" : "Scroll failed";
        if (cmd.equals("BACK")) return ActionEngine.back() ? "Back" : "Back failed";
        if (cmd.equals("HOME")) return ActionEngine.home() ? "Home" : "Home failed";
        return "Ignored: " + cmd;
    }

    private void finishTask(String msg, boolean voiceReply) {
        running = false;
        releaseWakeLock();
        AgentMemory.add(this, "saathi", msg);
        updateStatus("● " + msg);
        if (voiceReply) speak(msg);
    }

    private void stopCurrentTask(String msg) {
        stopTaskFlag = true;
        running = false;
        releaseWakeLock();
        updateStatus("● " + msg);
    }

    private void powerOff() {
        stopTaskFlag = true;
        running = false;
        alive = false;
        releaseWakeLock();
        if (hud != null) hud.hide();
        try { if (sr != null) sr.destroy(); } catch (Throwable ignored) {}
        try { if (tts != null) tts.shutdown(); } catch (Throwable ignored) {}
        try { stopForeground(STOP_FOREGROUND_REMOVE); } catch (Throwable ignored) {}
        stopSelf();
    }

    private void acquireWakeLock() {
        try {
            releaseWakeLock();
            PowerManager pm = (PowerManager) getSystemService(POWER_SERVICE);
            if (pm != null) {
                wakeLock = pm.newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "Saathi::AgentWakeLock");
                wakeLock.acquire(20 * 60 * 1000L);
            }
        } catch (Throwable ignored) {}
    }

    private void releaseWakeLock() {
        try { if (wakeLock != null && wakeLock.isHeld()) wakeLock.release(); } catch (Throwable ignored) {}
        wakeLock = null;
    }

    private void updateStatus(String msg) {
        lastStatus = msg;
        if (hud != null) hud.update(msg);
        notifyText(msg);
    }

    private void ensureChannel() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            NotificationChannel ch = new NotificationChannel(
                    CHANNEL_ID, "Saathi Always-On Companion", NotificationManager.IMPORTANCE_LOW);
            NotificationManager nm = (NotificationManager) getSystemService(NOTIFICATION_SERVICE);
            if (nm != null) nm.createNotificationChannel(ch);
        }
    }

    private Notification buildNotif(String text) {
        Intent offIntent = new Intent(this, AgentService.class).setAction(ACTION_POWER_OFF);
        PendingIntent offPi = PendingIntent.getService(
                this, 2, offIntent, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        Notification.Builder b = Build.VERSION.SDK_INT >= Build.VERSION_CODES.O
                ? new Notification.Builder(this, CHANNEL_ID)
                : new Notification.Builder(this);
        return b.setContentTitle("Saathi Companion (Always-On)")
                .setContentText(text)
                .setSmallIcon(android.R.drawable.ic_menu_compass)
                .setOngoing(true)
                .addAction(android.R.drawable.ic_menu_close_clear_cancel, "Power Off", offPi)
                .build();
    }

    private void startFg(String text) {
        Notification n = buildNotif(text);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE) {
            startForeground(NOTIF_ID, n, ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE);
        } else {
            startForeground(NOTIF_ID, n);
        }
    }

    private void notifyText(String text) {
        try {
            NotificationManager nm = (NotificationManager) getSystemService(NOTIFICATION_SERVICE);
            if (nm != null) nm.notify(NOTIF_ID, buildNotif(text));
        } catch (Throwable ignored) {}
    }

    @Override public IBinder onBind(Intent intent) { return null; }

    @Override
    public void onDestroy() {
        stopTaskFlag = true;
        running = false;
        alive = false;
        releaseWakeLock();
        if (hud != null) hud.hide();
        try { if (sr != null) sr.destroy(); } catch (Throwable ignored) {}
        try { if (tts != null) tts.shutdown(); } catch (Throwable ignored) {}
        super.onDestroy();
    }

    private boolean clickTextShizuku(String query) {
        if (!ShizukuBridge.isReady() || query == null || query.trim().isEmpty()) return false;
        try {
            String q = query.trim().toLowerCase();
            String map = VisionEngine.bestUiMap(90);
            if (map == null) return false;
            java.util.regex.Pattern pat = java.util.regex.Pattern.compile("\\[(\\d+),\\s*(\\d+)\\]");
            for (String line : map.split("\n")) {
                if (line.toLowerCase().contains(q)) {
                    java.util.regex.Matcher m = pat.matcher(line);
                    if (m.find()) {
                        int x = Integer.parseInt(m.group(1));
                        int y = Integer.parseInt(m.group(2));
                        if (ShizukuBridge.tap(x, y)) return true;
                    }
                }
            }
        } catch (Throwable ignored) {}
        return false;
    }
}
