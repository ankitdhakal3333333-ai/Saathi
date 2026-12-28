package __PKG__;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Intent;
import android.content.pm.ServiceInfo;
import android.os.Build;
import android.os.IBinder;

import java.util.ArrayList;
import java.util.List;

public class AgentService extends Service {
    public static final String ACTION_START = "__PKG__.AGENT_START";
    public static final String ACTION_STOP = "__PKG__.AGENT_STOP";
    private static final String CHANNEL_ID = "saathi_agent_v2";
    private static final int NOTIF_ID = 2026;

    public static volatile boolean running = false;
    public static volatile String lastStatus = "Idle";
    public static volatile int lastStep = 0;

    private Thread worker;
    private volatile boolean stopFlag = false;
    private FloatingHud hud;

    @Override
    public void onCreate() {
        super.onCreate();
        ensureChannel();
        hud = new FloatingHud(this, this::requestStop);
    }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        String act = intent != null ? intent.getAction() : "";
        if (ACTION_STOP.equals(act)) {
            requestStop();
            return START_NOT_STICKY;
        }

        String goal = intent != null ? intent.getStringExtra("goal") : "";
        String apiKey = intent != null ? intent.getStringExtra("apiKey") : "";
        String model = intent != null ? intent.getStringExtra("model") : "";
        boolean vision = intent != null && intent.getBooleanExtra("vision", false);
        int maxSteps = intent != null ? intent.getIntExtra("maxSteps", 36) : 36;
        if (maxSteps < 3) maxSteps = 3;
        if (maxSteps > 60) maxSteps = 60;

        startFg("Saathi Agent running...");
        if (goal == null || goal.trim().isEmpty()) {
            finish("Empty goal");
            return START_NOT_STICKY;
        }

        stopFlag = true;
        if (worker != null && worker.isAlive()) {
            try { worker.join(400); } catch (InterruptedException ignored) {}
        }

        stopFlag = false;
        running = true;
        lastStep = 0;
        updateStatus("Starting...");
        hud.show("Starting agent...");

        final String fGoal = goal.trim();
        final String fKey = apiKey != null ? apiKey.trim() : "";
        final String fModel = model != null ? model.trim() : "";
        final boolean fVision = vision;
        final int fMax = maxSteps;

        worker = new Thread(() -> runLoop(fGoal, fKey, fModel, fVision, fMax), "SaathiAgentLoop");
        worker.start();
        return START_NOT_STICKY;
    }

    private void runLoop(String goal, String apiKey, String model, boolean vision, int maxSteps) {
        List<String> history = new ArrayList<>();
        int lastUiHash = 0;
        int sameScreenCount = 0;
        try {
            for (int step = 1; step <= maxSteps && !stopFlag; step++) {
                lastStep = step;
                AgentAccessibilityService acc = AgentAccessibilityService.instance;
                if (acc == null) {
                    finish("Enable Accessibility first");
                    return;
                }

                updateStatus("S" + step + ": Observing...");
                String uiMap = acc.getUiMap(75);
                String shot = vision ? acc.takeScreenshotBase64() : null;

                int uiHash = uiMap != null ? uiMap.hashCode() : 0;
                if (step > 1 && uiHash == lastUiHash) {
                    sameScreenCount++;
                    if (sameScreenCount >= 2) {
                        history.add("STUCK ALERT: Screen unchanged for " + sameScreenCount + " steps! Try TAP_XY, SCROLL_DOWN, BACK, or a different action.");
                    }
                } else {
                    sameScreenCount = 0;
                }
                lastUiHash = uiHash;

                updateStatus("S" + step + ": Thinking...");
                AgentBrain.Result res = AgentBrain.nextAction(
                        apiKey, model, goal, step, maxSteps, uiMap, shot, history);

                if (stopFlag) break;
                if (res.error != null || res.action == null) {
                    finish("Error: " + (res.error != null ? res.error : "no action"));
                    return;
                }

                String cmd = res.action.trim();
                if (cmd.startsWith("DONE:")) {
                    finish("Done: " + cmd.substring(5).trim());
                    return;
                }

                String note = execute(acc, cmd);
                String shortCmd = cmd.length() > 38 ? cmd.substring(0, 38) + "..." : cmd;
                updateStatus("S" + step + "/" + maxSteps + " [" + res.model + "] " + note);
                history.add("S" + step + " " + shortCmd + " -> " + note);

                try {
                    Thread.sleep(cmd.startsWith("OPEN|") ? 1400 : 750);
                } catch (InterruptedException ignored) {}
            }
            finish(stopFlag ? "Stopped" : "Max steps reached");
        } catch (Throwable e) {
            finish("Crash: " + e.getMessage());
        }
    }

    private String execute(AgentAccessibilityService acc, String cmd) {
        if (cmd.startsWith("OPEN|")) {
            return acc.openAppByName(this, cmd.substring(5).trim());
        } else if (cmd.startsWith("TAP_XY|")) {
            try {
                String[] xy = cmd.substring(7).trim().split(",");
                int x = Integer.parseInt(xy[0].trim());
                int y = Integer.parseInt(xy[1].trim());
                return acc.tapXY(x, y) ? "Tapped (" + x + "," + y + ")" : "Tap failed";
            } catch (Throwable e) {
                return "Bad TAP_XY coords";
            }
        } else if (cmd.startsWith("LONG_PRESS|")) {
            try {
                String[] p = cmd.substring(11).trim().split(",");
                int x = Integer.parseInt(p[0].trim());
                int y = Integer.parseInt(p[1].trim());
                long ms = p.length >= 3 ? Long.parseLong(p[2].trim()) : 650L;
                return acc.longPressXY(x, y, ms) ? "Long-pressed (" + x + "," + y + ")" : "Long-press failed";
            } catch (Throwable e) {
                return "Bad LONG_PRESS args";
            }
        } else if (cmd.startsWith("DOUBLE_TAP|")) {
            try {
                String[] p = cmd.substring(11).trim().split(",");
                int x = Integer.parseInt(p[0].trim());
                int y = Integer.parseInt(p[1].trim());
                return acc.doubleTapXY(x, y) ? "Double-tapped (" + x + "," + y + ")" : "Double-tap failed";
            } catch (Throwable e) {
                return "Bad DOUBLE_TAP args";
            }
        } else if (cmd.startsWith("SWIPE|")) {
            try {
                String[] p = cmd.substring(6).trim().split(",");
                int x1 = Integer.parseInt(p[0].trim());
                int y1 = Integer.parseInt(p[1].trim());
                int x2 = Integer.parseInt(p[2].trim());
                int y2 = Integer.parseInt(p[3].trim());
                long ms = p.length >= 5 ? Long.parseLong(p[4].trim()) : 320L;
                return acc.swipe(x1, y1, x2, y2, ms) ? "Swiped" : "Swipe failed";
            } catch (Throwable e) {
                return "Bad SWIPE args";
            }
        } else if (cmd.equals("PRESS_ENTER")) {
            return acc.pressEnter() ? "Pressed Enter" : "Enter failed";
        } else if (cmd.equals("KEY_BACKSPACE")) {
            return acc.backspaceFocused() ? "Backspace" : "No focused input";
        } else if (cmd.equals("CLEAR_FIELD")) {
            return acc.clearFocused() ? "Cleared field" : "No focused input";
        } else if (cmd.startsWith("CLICK|")) {
            return acc.clickByText(cmd.substring(6).trim()) ? "Clicked" : "Not found";
        } else if (cmd.startsWith("APPEND|")) {
            String txt = cmd.substring(7).replace("\\n", "\n").replace("\\t", "\t");
            boolean ok = acc.appendTextIntoFocused(txt);
            if (!ok) ok = acc.pasteIntoFocused(this, txt);
            return ok ? "Appended" : "No focused input";
        } else if (cmd.startsWith("TYPE|")) {
            String txt = cmd.substring(5).replace("\\n", "\n").replace("\\t", "\t");
            return acc.typeIntoFocused(txt) ? "Typed" : "No focused input";
        } else if (cmd.startsWith("PASTE|")) {
            String txt = cmd.substring(6).replace("\\n", "\n").replace("\\t", "\t");
            return acc.pasteIntoFocused(this, txt) ? "Pasted" : "Paste failed";
        } else if (cmd.equals("WAIT") || cmd.startsWith("WAIT|")) {
            long ms = 900;
            if (cmd.startsWith("WAIT|")) {
                try { ms = Long.parseLong(cmd.substring(5).trim()); } catch (Exception ignored) {}
                ms = Math.max(200, Math.min(ms, 4000));
            }
            try { Thread.sleep(ms); } catch (InterruptedException ignored) {}
            return "Waited " + ms + "ms";
        } else if (cmd.equals("SCROLL_DOWN")) {
            return acc.scroll(true) ? "Scrolled down" : "Scroll failed";
        } else if (cmd.equals("SCROLL_UP")) {
            return acc.scroll(false) ? "Scrolled up" : "Scroll failed";
        } else if (cmd.equals("BACK")) {
            return acc.goBack() ? "Back" : "Back failed";
        } else if (cmd.equals("HOME")) {
            return acc.goHome() ? "Home" : "Home failed";
        }
        return "Ignored: " + cmd;
    }

    private void updateStatus(String msg) {
        lastStatus = msg;
        if (hud != null) hud.update(msg);
        notifyText(msg);
    }

    private void requestStop() {
        stopFlag = true;
        finish("Stopped by user");
    }

    private void finish(String msg) {
        running = false;
        lastStatus = msg;
        if (hud != null) hud.hide();
        notifyText(msg);
        try { stopForeground(STOP_FOREGROUND_DETACH); } catch (Throwable ignored) {}
        stopSelf();
    }

    private void ensureChannel() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            NotificationChannel ch = new NotificationChannel(
                    CHANNEL_ID, "Saathi Agent v2", NotificationManager.IMPORTANCE_LOW);
            NotificationManager nm = (NotificationManager) getSystemService(NOTIFICATION_SERVICE);
            if (nm != null) nm.createNotificationChannel(ch);
        }
    }

    private Notification buildNotif(String text) {
        Intent stopIntent = new Intent(this, AgentService.class).setAction(ACTION_STOP);
        PendingIntent stopPi = PendingIntent.getService(
                this, 1, stopIntent,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);

        Notification.Builder b = Build.VERSION.SDK_INT >= Build.VERSION_CODES.O
                ? new Notification.Builder(this, CHANNEL_ID)
                : new Notification.Builder(this);

        return b.setContentTitle("Saathi Computer-Use Agent")
                .setContentText(text)
                .setSmallIcon(android.R.drawable.ic_menu_compass)
                .setOngoing(running)
                .addAction(android.R.drawable.ic_media_pause, "Stop", stopPi)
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

    @Override
    public IBinder onBind(Intent intent) {
        return null;
    }

    @Override
    public void onDestroy() {
        stopFlag = true;
        running = false;
        if (hud != null) hud.hide();
        super.onDestroy();
    }
}
