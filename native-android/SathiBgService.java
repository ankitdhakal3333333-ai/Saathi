package com.ankit.saathi;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.RemoteInput;
import android.app.Service;
import android.content.ClipData;
import android.content.ClipboardManager;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.content.pm.ServiceInfo;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.IBinder;
import android.os.Looper;
import android.speech.RecognitionListener;
import android.speech.RecognizerIntent;
import android.speech.SpeechRecognizer;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.BufferedReader;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.Locale;

public class SathiBgService extends Service {
    public static final String CHANNEL_ID = "sathi_bg_channel";
    public static final String PREFS_NAME = "sathi_bg_prefs";
    public static final String KEY_REPLY_TEXT = "sathi_bg_reply_text";
    public static final int NOTIF_ID = 7701;

    public static final String ACTION_START = "com.ankit.saathi.BG_START";
    public static final String ACTION_LISTEN = "com.ankit.saathi.BG_LISTEN";
    public static final String ACTION_COMMAND = "com.ankit.saathi.BG_COMMAND";
    public static final String ACTION_STOP = "com.ankit.saathi.BG_STOP";
    public static boolean isRunning = false;

    private Handler mainHandler;
    private SpeechRecognizer recognizer;
    private final SathiGoalRunner goalRunner = new SathiGoalRunner();
    private String lastTitle = "SathiAI Jarvis Background";
    private String lastStatus = "Ready — 💬 Command, 🎤 Listen, or 'goal: <task>'";

    @Override
    public void onCreate() {
        super.onCreate();
        mainHandler = new Handler(Looper.getMainLooper());
        createChannel();
    }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        String action = intent != null ? intent.getAction() : ACTION_START;

        if (ACTION_STOP.equals(action)) {
            goalRunner.cancel();
            stopListening();
            isRunning = false;
            stopForeground(true);
            stopSelf();
            return START_NOT_STICKY;
        }

        isRunning = true;
        Notification notif = buildNotification(lastTitle, lastStatus);
        if (Build.VERSION.SDK_INT >= 34) {
            try { startForeground(NOTIF_ID, notif, ServiceInfo.FOREGROUND_SERVICE_TYPE_MICROPHONE); }
            catch (Exception e) { startForeground(NOTIF_ID, notif); }
        } else {
            startForeground(NOTIF_ID, notif);
        }

        if (ACTION_LISTEN.equals(action)) {
            startListening();
        } else if (ACTION_COMMAND.equals(action)) {
            Bundle remote = RemoteInput.getResultsFromIntent(intent);
            if (remote != null) {
                CharSequence typed = remote.getCharSequence(KEY_REPLY_TEXT);
                if (typed != null && typed.length() > 0) handleCommand(typed.toString().trim());
            }
        }
        return START_STICKY;
    }

    private void createChannel() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            NotificationChannel ch = new NotificationChannel(CHANNEL_ID, "SathiAI Background Assistant", NotificationManager.IMPORTANCE_LOW);
            ch.setDescription("Jarvis voice, message, screen reader & multi-step goal agent");
            NotificationManager nm = getSystemService(NotificationManager.class);
            if (nm != null) nm.createNotificationChannel(ch);
        }
    }

    private Notification buildNotification(String title, String text) {
        int immFlags = PendingIntent.FLAG_UPDATE_CURRENT | (Build.VERSION.SDK_INT >= 23 ? PendingIntent.FLAG_IMMUTABLE : 0);
        int mutFlags = PendingIntent.FLAG_UPDATE_CURRENT | (Build.VERSION.SDK_INT >= 31 ? PendingIntent.FLAG_MUTABLE : 0);

        PendingIntent openPi = PendingIntent.getActivity(this, 1, new Intent(this, MainActivity.class), immFlags);
        PendingIntent listenPi = PendingIntent.getService(this, 2, new Intent(this, SathiBgService.class).setAction(ACTION_LISTEN), immFlags);
        PendingIntent cmdPi = PendingIntent.getService(this, 4, new Intent(this, SathiBgService.class).setAction(ACTION_COMMAND), mutFlags);
        PendingIntent stopPi = PendingIntent.getService(this, 3, new Intent(this, SathiBgService.class).setAction(ACTION_STOP), immFlags);

        RemoteInput remoteInput = new RemoteInput.Builder(KEY_REPLY_TEXT)
                .setLabel("Ask, goal: <task>, click/open, Java/Kotlin, $ cmd...")
                .build();

        Notification.Action replyAction = new Notification.Action.Builder(
                android.R.drawable.ic_menu_send, "💬 Command", cmdPi
        ).addRemoteInput(remoteInput).build();

        Notification.Builder b = Build.VERSION.SDK_INT >= Build.VERSION_CODES.O
                ? new Notification.Builder(this, CHANNEL_ID)
                : new Notification.Builder(this);

        return b.setContentTitle(title)
                .setContentText(text)
                .setStyle(new Notification.BigTextStyle().bigText(text))
                .setSmallIcon(android.R.drawable.ic_btn_speak_now)
                .setContentIntent(openPi)
                .setOngoing(true)
                .addAction(replyAction)
                .addAction(android.R.drawable.ic_btn_speak_now, "🎤 Listen", listenPi)
                .addAction(android.R.drawable.ic_menu_close_clear_cancel, "Stop", stopPi)
                .build();
    }

    private void updateStatus(String title, String text) {
        lastTitle = title;
        lastStatus = text;
        NotificationManager nm = (NotificationManager) getSystemService(NOTIFICATION_SERVICE);
        if (nm != null) nm.notify(NOTIF_ID, buildNotification(title, text));
    }

    private void copyToClipboard(String text) {
        mainHandler.post(() -> {
            try {
                ClipboardManager cm = (ClipboardManager) getSystemService(Context.CLIPBOARD_SERVICE);
                if (cm != null) cm.setPrimaryClip(ClipData.newPlainText("SathiAI", text));
            } catch (Exception ignored) {}
        });
    }

    private void startListening() {
        mainHandler.post(() -> {
            try {
                if (!SpeechRecognizer.isRecognitionAvailable(this)) {
                    updateStatus("SathiAI Mic", "SpeechRecognizer unavailable");
                    return;
                }
                stopListening();
                recognizer = SpeechRecognizer.createSpeechRecognizer(this);
                recognizer.setRecognitionListener(new RecognitionListener() {
                    @Override public void onReadyForSpeech(Bundle params) { updateStatus("SathiAI Mic", "🎤 Listening... speak now"); }
                    @Override public void onBeginningOfSpeech() {}
                    @Override public void onRmsChanged(float rmsdB) {}
                    @Override public void onBufferReceived(byte[] buffer) {}
                    @Override public void onEndOfSpeech() { updateStatus("SathiAI Mic", "Processing..."); }
                    @Override public void onError(int error) { updateStatus("SathiAI Mic", "Mic error (" + error + "). Tap 🎤 again."); }
                    @Override public void onPartialResults(Bundle partialResults) {}
                    @Override public void onEvent(int eventType, Bundle params) {}
                    @Override
                    public void onResults(Bundle results) {
                        ArrayList<String> list = results.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION);
                        String spoken = (list != null && !list.isEmpty()) ? list.get(0) : "";
                        if (!spoken.isEmpty()) handleCommand(spoken.trim());
                    }
                });
                Intent ri = new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH);
                ri.putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM);
                ri.putExtra(RecognizerIntent.EXTRA_LANGUAGE, Locale.US);
                ri.putExtra(RecognizerIntent.EXTRA_MAX_RESULTS, 1);
                recognizer.startListening(ri);
            } catch (Exception e) {
                updateStatus("SathiAI Mic", "Error: " + e.getMessage());
            }
        });
    }

    private void stopListening() {
        mainHandler.post(() -> {
            if (recognizer != null) {
                try { recognizer.cancel(); recognizer.destroy(); } catch (Exception ignored) {}
                recognizer = null;
            }
        });
    }

    private boolean openAppByName(String rawName) {
        String n = rawName.toLowerCase(Locale.US).trim();
        String pkg = null;
        if (n.contains("termux")) pkg = "com.termux";
        else if (n.contains("acode")) pkg = "com.foxdebug.acode";
        else if (n.contains("chrome")) pkg = "com.android.chrome";
        else if (n.contains("youtube")) pkg = "com.google.android.youtube";
        else if (n.contains("whatsapp")) pkg = "com.whatsapp";
        else if (n.contains("settings")) pkg = "com.android.settings";
        else if (n.contains("github")) pkg = "com.github.android";
        else if (n.contains("saathi") || n.contains("sathi")) pkg = getPackageName();
        else if (n.contains(".")) pkg = n;

        android.content.pm.PackageManager pm = getPackageManager();
        Intent launch = null;
        if (pkg != null) {
            launch = pm.getLaunchIntentForPackage(pkg);
        }
        if (launch == null) {
            try {
                Intent q = new Intent(Intent.ACTION_MAIN);
                q.addCategory(Intent.CATEGORY_LAUNCHER);
                java.util.List<android.content.pm.ResolveInfo> apps = pm.queryIntentActivities(q, 0);
                for (android.content.pm.ResolveInfo ri : apps) {
                    String appPkg = ri.activityInfo.packageName;
                    String appLabel = String.valueOf(ri.loadLabel(pm)).toLowerCase(Locale.US);
                    if ((pkg != null && appPkg.equals(pkg)) || appLabel.contains(n) || appPkg.toLowerCase(Locale.US).contains(n)) {
                        launch = pm.getLaunchIntentForPackage(appPkg);
                        if (launch != null) break;
                    }
                }
            } catch (Exception ignored) {}
        }
        if (launch == null) {
            return false;
        }
        launch.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_RESET_TASK_IF_NEEDED | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        try {
            SathiAccessibilityService acc = SathiAccessibilityService.instance;
            if (acc != null) acc.startActivity(launch);
            else startActivity(launch);
            return true;
        } catch (Exception e) {
            try {
                startActivity(launch);
                return true;
            } catch (Exception ignored) {
                return false;
            }
        }
    }

    private String readStream(InputStream is) throws Exception {
        if (is == null) return "";
        BufferedReader br = new BufferedReader(new InputStreamReader(is, StandardCharsets.UTF_8));
        StringBuilder sb = new StringBuilder();
        String line;
        while ((line = br.readLine()) != null) sb.append(line).append("\n");
        br.close();
        return sb.toString().trim();
    }

    private String runTermuxBridge(String bridgeUrl, String bridgeToken, String cmd) throws Exception {
        URL url = new URL(bridgeUrl);
        HttpURLConnection conn = (HttpURLConnection) url.openConnection();
        conn.setRequestMethod("POST");
        conn.setConnectTimeout(8000);
        conn.setReadTimeout(15000);
        conn.setRequestProperty("Content-Type", "application/json");
        conn.setRequestProperty("Authorization", "Bearer " + bridgeToken);
        conn.setRequestProperty("X-Bridge-Token", bridgeToken);
        conn.setDoOutput(true);
        JSONObject body = new JSONObject().put("command", cmd).put("cmd", cmd);
        try (OutputStream os = conn.getOutputStream()) { os.write(body.toString().getBytes(StandardCharsets.UTF_8)); }
        int code = conn.getResponseCode();
        String resp = readStream(code >= 400 ? conn.getErrorStream() : conn.getInputStream());
        conn.disconnect();
        if (code < 200 || code >= 300) throw new Exception("Bridge HTTP " + code);
        try {
            JSONObject obj = new JSONObject(resp);
            return obj.optString("output", obj.optString("stdout", resp)).trim();
        } catch (Exception e) { return resp; }
    }

    private String askGemini(String apiKey, String sysPrompt, String userPrompt) throws Exception {
        String best = SathiModelCache.getBestModel(this, apiKey);
        String[] tryModels = new String[] { best, "gemini-flash-lite-latest", "gemini-flash-latest" };
        String lastErr = "No model responded";
        for (String model : tryModels) {
            URL url = new URL("https://generativelanguage.googleapis.com/v1beta/models/" + URLEncoder.encode(model, "UTF-8") + ":generateContent?key=" + URLEncoder.encode(apiKey, "UTF-8"));
            HttpURLConnection conn = (HttpURLConnection) url.openConnection();
            conn.setRequestMethod("POST");
            conn.setConnectTimeout(8000);
            conn.setReadTimeout(15000);
            conn.setRequestProperty("Content-Type", "application/json");
            conn.setDoOutput(true);
            JSONObject body = new JSONObject();
            body.put("systemInstruction", new JSONObject().put("parts", new JSONArray().put(new JSONObject().put("text", sysPrompt))));
            body.put("contents", new JSONArray().put(new JSONObject().put("role", "user").put("parts", new JSONArray().put(new JSONObject().put("text", userPrompt)))));
            try (OutputStream os = conn.getOutputStream()) { os.write(body.toString().getBytes(StandardCharsets.UTF_8)); }
            int code = conn.getResponseCode();
            String resp = readStream(code >= 400 ? conn.getErrorStream() : conn.getInputStream());
            conn.disconnect();
            if (code == 200) {
                JSONArray cands = new JSONObject(resp).optJSONArray("candidates");
                if (cands != null && cands.length() > 0) {
                    JSONArray parts = cands.getJSONObject(0).getJSONObject("content").optJSONArray("parts");
                    if (parts != null && parts.length() > 0) return parts.getJSONObject(0).optString("text", "").trim();
                }
            } else {
                lastErr = "HTTP " + code;
                if (code == 404) SathiModelCache.invalidate(this);
                if (code == 401 || code == 403) break;
            }
        }
        throw new Exception(lastErr);
    }

    private String loadCodingSkills(boolean forceRefresh) {
        SharedPreferences prefs = getSharedPreferences(PREFS_NAME, MODE_PRIVATE);
        long now = System.currentTimeMillis();
        long lastTs = prefs.getLong("skills_cache_ts", 0L);
        String cached = prefs.getString("skills_cache", "");
        if (!forceRefresh && !cached.isEmpty() && (now - lastTs) < 21600000L) {
            return cached;
        }
        String[] urls = new String[] {
            "https://raw.githubusercontent.com/ankitdhakal3333333-ai/Saathi/main/.github/skills/saathi-coding-agent/SKILL.md",
            "https://raw.githubusercontent.com/ankitdhakal3333333-ai/Saathi/main/.github/skills/saathi-native-android/SKILL.md",
            "https://raw.githubusercontent.com/ankitdhakal3333333-ai/Saathi/main/.github/skills/saathi-auto-learn/SKILL.md"
        };
        StringBuilder out = new StringBuilder();
        for (String u : urls) {
            java.net.HttpURLConnection conn = null;
            try {
                conn = (java.net.HttpURLConnection) new java.net.URL(u).openConnection();
                conn.setConnectTimeout(8000);
                conn.setReadTimeout(15000);
                conn.setRequestMethod("GET");
                if (conn.getResponseCode() == 200) {
                    java.io.BufferedReader br = new java.io.BufferedReader(
                        new java.io.InputStreamReader(conn.getInputStream(), "UTF-8")
                    );
                    StringBuilder body = new StringBuilder();
                    String line;
                    while ((line = br.readLine()) != null) {
                        body.append(line).append("\n");
                    }
                    br.close();
                    String content = body.toString().trim();
                    if (content.startsWith("---")) {
                        int endFm = content.indexOf("---", 3);
                        if (endFm > 0) content = content.substring(endFm + 3).trim();
                    }
                    if (!content.isEmpty()) {
                        out.append(content).append("\n\n");
                    }
                }
            } catch (Exception ignored) {
            } finally {
                if (conn != null) conn.disconnect();
            }
        }
        String result = out.toString().trim();
        if (result.length() > 2200) result = result.substring(0, 2200);
        if (!result.isEmpty()) {
            prefs.edit().putString("skills_cache", result).putLong("skills_cache_ts", now).apply();
            return result;
        }
        return cached;
    }

    private String executeActionLine(String answer, String bridgeUrl, String bridgeToken) {
        if (answer == null) return "";
        String trimmed = answer.trim();
        if (!trimmed.toUpperCase().startsWith("ACTION:")) return trimmed;
        String body = trimmed.substring(7).trim();
        int nl = body.indexOf('\n');
        String first = (nl >= 0 ? body.substring(0, nl) : body).trim();
        String rest = nl >= 0 ? body.substring(nl + 1).trim() : "";
        boolean isTextAction = first.startsWith("APPEND|") || first.startsWith("TYPE|") || first.startsWith("PASTE|");
        String cmd = isTextAction ? body : first;
        String trailingNote = isTextAction ? "" : rest;
        SathiAccessibilityService acc = SathiAccessibilityService.instance;
        String note = "";
        if (cmd.startsWith("OPEN|")) note = openAppByName(cmd.substring(5).trim()) ? "Opened app" : "App not found";
        else if (cmd.startsWith("TERMUX|")) note = "Standalone Jarvis mode (Termux Bridge disabled)";
        else if (cmd.equals("WAIT") || cmd.startsWith("WAIT|")) {
            long ms = 1000;
            if (cmd.startsWith("WAIT|")) {
                try { ms = Long.parseLong(cmd.substring(5).trim()); } catch (Exception ignored) {}
                ms = Math.max(200, Math.min(ms, 5000));
            }
            try { Thread.sleep(ms); } catch (Exception ignored) {}
            note = "Waited " + ms + "ms";
        } else if (acc == null) note = "Enable Accessibility (Screen Reader)";
        else if (cmd.startsWith("TAP_XY|")) {
            try {
                String[] xy = cmd.substring(7).trim().split(",");
                float tx = Float.parseFloat(xy[0].trim());
                float ty = Float.parseFloat(xy[1].trim());
                note = acc.tapXY(tx, ty) ? "Tapped (" + (int)tx + "," + (int)ty + ")" : "Tap failed";
            } catch (Exception e) { note = "Bad TAP_XY coords"; }
        }
        else if (cmd.startsWith("CLICK|")) note = acc.clickByText(cmd.substring(6).trim()) ? "Clicked" : "Button not found";
        else if (cmd.startsWith("APPEND|")) {
            String txt = cmd.substring(7).replace("\\n", "\n").replace("\\t", "\t");
            boolean ok = acc.appendTextIntoFocused(txt);
            if (!ok) ok = acc.pasteIntoFocused(this, txt);
            String preview = txt.replace("\n", " ").trim();
            if (preview.length() > 36) preview = preview.substring(0, 36) + "...";
            note = ok ? "Typed: " + preview : "No focused input";
        } else if (cmd.startsWith("TYPE|")) {
            String txt = cmd.substring(5).replace("\\n", "\n").replace("\\t", "\t");
            note = acc.typeIntoFocused(txt) ? "Typed" : "No focused input";
        } else if (cmd.startsWith("PASTE|")) {
            note = acc.pasteIntoFocused(this, cmd.substring(6)) ? "Pasted" : "Copied to clipboard";
        } else if (cmd.equals("SCROLL_DOWN")) note = acc.scroll(true) ? "Scrolled down" : "Cannot scroll";
        else if (cmd.equals("SCROLL_UP")) note = acc.scroll(false) ? "Scrolled up" : "Cannot scroll";
        else if (cmd.equals("BACK")) note = acc.goBack() ? "Back" : "Back failed";
        else if (cmd.equals("HOME")) note = acc.goHome() ? "Home" : "Home failed";
        else note = first;
        return (note + (trailingNote.isEmpty() ? "" : "\n" + trailingNote)).trim();
    }



    private void handleCommand(String raw) {
        SharedPreferences prefs = getSharedPreferences(PREFS_NAME, MODE_PRIVATE);
        String apiKey = prefs.getString("geminiKey", "").trim();
        String bridgeUrl = prefs.getString("bridgeUrl", "http://127.0.0.1:8787/run").trim();
        String bridgeToken = prefs.getString("bridgeToken", "sathi-termux-1234").trim();
        String low = raw.toLowerCase(Locale.US).trim();
        SathiAccessibilityService acc = SathiAccessibilityService.instance;

        // -1) Manual live GitHub SKILL.md refresh
        if (low.equals("refresh skills") || low.equals("update skills") || low.equals("sync skills")) {
            updateStatus("📚 Syncing Skills...", "Fetching SKILL.md files from GitHub...");
            new Thread(() -> {
                String skills = loadCodingSkills(true);
                if (skills.isEmpty()) {
                    updateStatus("⚠️ Skills Sync Failed", "Check internet or GitHub raw access.");
                } else {
                    updateStatus("✅ Skills Updated", "Loaded " + skills.length() + " chars from GitHub SKILL.md");
                }
            }).start();
            return;
        }

        // 0) Long-term multi-step Coding & Goal Runner (with pause/resume checkpoints)
        if (low.equals("stop") || low.equals("pause") || low.equals("cancel")) {
            if (goalRunner.isRunning()) {
                goalRunner.cancel();
                updateStatus("⏸ Stopping Task...", "Saving checkpoint so you can 'resume' later.");
            } else {
                updateStatus("ℹ️ No active task", "Start with 'goal: ...' or 'code: ...'");
            }
            return;
        }
        if (low.equals("resume")) {
            if (apiKey.isEmpty()) { updateStatus("SathiAI Jarvis", "⚠️ Sync API Key first!"); return; }
            String savedGoal = prefs.getString("goal_text", "").trim();
            int savedStep = prefs.getInt("goal_step", 1);
            String savedHist = prefs.getString("goal_history", "");
            if (savedGoal.isEmpty()) { updateStatus("ℹ️ Nothing to resume", "Start a new task with 'goal: ...' or 'code: ...'"); return; }
            if (acc != null) { acc.dismissShade(); try { Thread.sleep(500); } catch (Exception ignored) {} }
            int newMax = savedStep + 24;
            goalRunner.runGoal(savedGoal, savedStep, newMax, savedHist, new SathiGoalRunner.Callback() {
                @Override public void onStatus(String title, String body) { updateStatus(title, body); }
                @Override public String askNextStep(String g, int step, int maxSteps, String screen, String history) throws Exception {
                    String sys = "You are SathiAI Long-Term Autonomous Android Coding Agent. " +
                            "ALWAYS think before acting and reply in EXACTLY this 2-part format:\n" +
                            "THOUGHT: <1 short sentence analyzing the screen and planning your exact next step>\n" +
                            "ACTION: <command>\n" +
                            "NEVER return DONE on Step 1 before taking a real ACTION. " +
                            "When writing code (e.g. in Acode), NEVER blindly dump the whole file with PASTE| in one shot. " +
                            "Instead: open the editor, focus the input, and write step-by-step using ACTION: APPEND|<one line or small block>\n (use \n for newline, \t for indent). " +
                            "CRITICAL: NEVER type the user's instruction sentence literally — ALWAYS generate real runnable source code without markdown backticks. Allowed actions: OPEN|<app>, CLICK|<text>, TAP_XY|<x>,<y>, APPEND|<text>, TYPE|<text>, PASTE|<text>, WAIT|<ms>, SCROLL_DOWN, SCROLL_UP, BACK, HOME, or DONE:<short summary>.";
                    String sathiSkills = loadCodingSkills(false);
                    if (sathiSkills != null && !sathiSkills.trim().isEmpty()) {
                        sys = sys + "\n\nLEARNED SKILLS:\n" + (sathiSkills.length() > 1200 ? sathiSkills.substring(0, 1200) : sathiSkills);
                    }
                    String prompt = "GOAL: " + g + "\nSTEP: " + step + "/" + maxSteps + "\nHISTORY:\n" + history + "\nSCREEN:\n" + screen;
                    return askGemini(apiKey, sys, prompt);
                }
                @Override public String executeActionLine(String line) {
                    return SathiBgService.this.executeActionLine(line, bridgeUrl, bridgeToken);
                }
                @Override public void onCheckpoint(String g, int nextStep, String history) {
                    prefs.edit().putString("goal_text", g).putInt("goal_step", nextStep).putString("goal_history", history).apply();
                }
                @Override public void onFinished(String g, boolean completed) {
                    if (completed) prefs.edit().remove("goal_text").remove("goal_step").remove("goal_history").apply();
                }
            });
            return;
        }
        if (low.startsWith("goal:") || low.startsWith("task:") || low.startsWith("code:")) {
            if (apiKey.isEmpty()) { updateStatus("SathiAI Jarvis", "⚠️ Sync API Key first!"); return; }
            String goal = raw.substring(raw.indexOf(':') + 1).trim();
            String gLow = goal.toLowerCase(Locale.US);
            String preApp = null;
            for (String candidate : new String[]{"acode", "termux", "notepad", "chrome", "youtube", "whatsapp", "github", "settings"}) {
                if (gLow.contains("open " + candidate)) { preApp = candidate; break; }
            }
            if (preApp != null) {
                boolean opened = openAppByName(preApp);
                updateStatus(opened ? "⚡ Opened " + preApp : "⚠️ Open failed: " + preApp, "Starting goal agent...");
                try { Thread.sleep(1400); } catch (Exception ignored) {}
            }
            if (acc != null) { acc.dismissShade(); try { Thread.sleep(500); } catch (Exception ignored) {} }
            prefs.edit().putString("goal_text", goal).putInt("goal_step", 1).putString("goal_history", "").apply();
            goalRunner.runGoal(goal, 1, 25, "", new SathiGoalRunner.Callback() {
                @Override public void onStatus(String title, String body) { updateStatus(title, body); }
                @Override public String askNextStep(String g, int step, int maxSteps, String screen, String history) throws Exception {
                    String sys = "You are SathiAI Long-Term Autonomous Android Coding Agent. " +
                            "ALWAYS think before acting and reply in EXACTLY this 2-part format:\n" +
                            "THOUGHT: <1 short sentence analyzing the screen and planning your exact next step>\n" +
                            "ACTION: <command>\n" +
                            "NEVER return DONE on Step 1 before taking a real ACTION. " +
                            "When writing code (e.g. in Acode), NEVER blindly dump the whole file with PASTE| in one shot. " +
                            "Instead: open the editor, focus the input, and write step-by-step using ACTION: APPEND|<one line or small block>\\n (use \\n for newline, \\t for indent). " +
                            "CRITICAL: NEVER type the user's instruction sentence literally — ALWAYS generate real runnable source code without markdown backticks. Allowed actions: OPEN|<app>, CLICK|<text>, TAP_XY|<x>,<y>, APPEND|<text>, TYPE|<text>, PASTE|<text>, WAIT|<ms>, SCROLL_DOWN, SCROLL_UP, BACK, HOME, or DONE:<short summary>.";
                    String sathiSkills = loadCodingSkills(false);
                    if (sathiSkills != null && !sathiSkills.trim().isEmpty()) {
                        sys = sys + "\n\nLEARNED SKILLS:\n" + (sathiSkills.length() > 1200 ? sathiSkills.substring(0, 1200) : sathiSkills);
                    }
                    String prompt = "GOAL: " + g + "\nSTEP: " + step + "/" + maxSteps + "\nHISTORY:\n" + history + "\nSCREEN:\n" + screen;
                    return askGemini(apiKey, sys, prompt);
                }
                @Override public String executeActionLine(String line) {
                    return SathiBgService.this.executeActionLine(line, bridgeUrl, bridgeToken);
                }
                @Override public void onCheckpoint(String g, int nextStep, String history) {
                    prefs.edit().putString("goal_text", g).putInt("goal_step", nextStep).putString("goal_history", history).apply();
                }
                @Override public void onFinished(String g, boolean completed) {
                    if (completed) prefs.edit().remove("goal_text").remove("goal_step").remove("goal_history").apply();
                }
            });
            return;
        }

        // 1) Instant direct Android navigation & screen actions
        if (low.startsWith("open ")) { updateStatus(openAppByName(raw.substring(5).trim()) ? "🚀 Opened" : "⚠️ Not found", raw.substring(5).trim()); return; }
        if (low.equals("read screen") || low.equals("screen")) {
            if (acc == null) { updateStatus("⚠️ Screen Reader NOT bound", "Toggle Accessibility OFF->ON"); return; }
            acc.dismissShade(); try { Thread.sleep(500); } catch (Exception ignored) {}
            String snap = acc.getScreenSnapshot(600);
            updateStatus("👁️ Screen Read", (snap == null || snap.trim().isEmpty()) ? "(empty/blocked window)" : snap);
            return;
        }
        if (low.equals("back")) { updateStatus(acc == null ? "⚠️ Screen Reader NOT bound" : (acc.goBack() ? "✅ Back" : "⚠️ Back failed"), ""); return; }
        if (low.equals("home")) { updateStatus(acc == null ? "⚠️ Screen Reader NOT bound" : (acc.goHome() ? "✅ Home" : "⚠️ Home failed"), ""); return; }
        if (low.equals("recents")) { updateStatus(acc == null ? "⚠️ Screen Reader NOT bound" : (acc.openRecents() ? "✅ Recents" : "⚠️ Recents failed"), ""); return; }
        if (low.equals("scroll down")) { updateStatus(acc == null ? "⚠️ Screen Reader NOT bound" : (acc.scroll(true) ? "✅ Scrolled down" : "⚠️ Scroll failed"), ""); return; }
        if (low.equals("scroll up")) { updateStatus(acc == null ? "⚠️ Screen Reader NOT bound" : (acc.scroll(false) ? "✅ Scrolled up" : "⚠️ Scroll failed"), ""); return; }
        if (low.startsWith("click ") || low.startsWith("tap ")) {
            String t = raw.substring(low.startsWith("click ") ? 6 : 4).trim();
            if (acc != null) { acc.dismissShade(); try { Thread.sleep(450); } catch (Exception ignored) {} }
            updateStatus(acc != null && acc.clickByText(t) ? "✅ Clicked" : "⚠️ Click failed", t); return;
        }
        if (low.startsWith("type ")) {
            String t = raw.substring(5).trim();
            if (acc == null) { updateStatus("⚠️ Screen Reader NOT bound", "Toggle Accessibility OFF->ON"); return; }
            acc.dismissShade(); try { Thread.sleep(500); } catch (Exception ignored) {}
            boolean ok = acc.typeIntoFocused(t);
            if (!ok) ok = acc.pasteIntoFocused(this, t);
            updateStatus(ok ? "✅ Typed" : "⚠️ Type failed (tap input box first)", t);
            return;
        }
        if (low.startsWith("paste ")) {
            String t = raw.substring(6).trim();
            if (acc == null) { updateStatus("⚠️ Screen Reader NOT bound", "Toggle Accessibility OFF->ON"); return; }
            acc.dismissShade(); try { Thread.sleep(500); } catch (Exception ignored) {}
            updateStatus(acc.pasteIntoFocused(this, t) ? "✅ Pasted" : "📋 Copied to Clipboard", t);
            return;
        }

        // 2) Standalone mode: Termux Voice Router / Bridge detached

        // 3) Fast Screen-Aware Jarvis AI + Clipboard Auto-Copy/Paste + Termux Auto-Save
        String screenSnapshot = acc != null ? acc.getScreenSnapshot(2500) : "";
        if (apiKey.isEmpty()) {
            updateStatus(screenSnapshot.isEmpty() ? "SathiAI Jarvis" : "👁️ Screen Text",
                    screenSnapshot.isEmpty() ? "⚠️ Sync API Key in Settings → Background Assistant" : screenSnapshot.substring(0, Math.min(800, screenSnapshot.length())));
            return;
        }

        updateStatus(screenSnapshot.isEmpty() ? "⚡ Thinking..." : "👁️ Screen + AI...", raw);
        new Thread(() -> {
            try {
                String sys = "You are SathiAI Jarvis Background Assistant on Android. Be fast, concise, and practical. Reply in Nepanglish unless asked otherwise. " +
                        "If user requests an immediate phone action, put ONE line at top: ACTION: CLICK|<text> OR ACTION: TYPE|<text> OR ACTION: PASTE|<text> OR ACTION: SCROLL_DOWN OR ACTION: SCROLL_UP OR ACTION: BACK OR ACTION: HOME OR ACTION: OPEN|<app>.";
                String prompt = screenSnapshot.isEmpty() ? raw : ("USER COMMAND: " + raw + "\n\nCURRENT SCREEN:\n" + screenSnapshot);
                String answer = executeActionLine(askGemini(apiKey, sys, prompt), bridgeUrl, bridgeToken);

                boolean isCode = low.matches(".*(java|kotlin|python|code|script|html|class|program|function).*");
                if (isCode) {
                    String codeOnly = answer;
                    int fStart = answer.indexOf("```");
                    if (fStart >= 0) {
                        int lineEnd = answer.indexOf('\n', fStart);
                        int fEnd = lineEnd >= 0 ? answer.indexOf("```", lineEnd + 1) : -1;
                        if (lineEnd >= 0 && fEnd > lineEnd) {
                            codeOnly = answer.substring(lineEnd + 1, fEnd).trim();
                        }
                    }
                    copyToClipboard(codeOnly);
                    boolean pasted = false;
                    if (acc != null && !codeOnly.isEmpty()) {
                        acc.dismissShade();
                        try { Thread.sleep(500); } catch (Exception ignored) {}
                        pasted = acc.pasteIntoFocused(SathiBgService.this, codeOnly);
                        if (!pasted) pasted = acc.typeIntoFocused(codeOnly);
                    }
                    answer = (pasted ? "[✅ Auto-Pasted clean code into editor!]\n" : "[📋 Clean code copied — tap editor & paste!]\n") + answer;
                }
                if (answer.length() > 900) answer = answer.substring(0, 900) + "...";
                updateStatus("✨ Jarvis Reply", answer);
            } catch (Exception e) { updateStatus("❌ AI Error", e.getMessage()); }
        }).start();
    }

    @Override
    public void onDestroy() {
        goalRunner.cancel();
        stopListening();
        isRunning = false;
        super.onDestroy();
    }

    @Override public IBinder onBind(Intent intent) { return null; }
}
