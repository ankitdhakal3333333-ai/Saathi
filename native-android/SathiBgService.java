package com.ankit.saathi;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.RemoteInput;
import android.app.Service;
import android.content.Intent;
import android.content.SharedPreferences;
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
    private String lastTitle = "SathiAI Background";
    private String lastStatus = "Ready — tap 💬 Command or 🎤 Listen";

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
            stopListening();
            isRunning = false;
            stopForeground(true);
            stopSelf();
            return START_NOT_STICKY;
        }

        isRunning = true;
        Notification notif = buildNotification(lastTitle, lastStatus);
        if (Build.VERSION.SDK_INT >= 34) {
            try {
                startForeground(NOTIF_ID, notif, ServiceInfo.FOREGROUND_SERVICE_TYPE_MICROPHONE);
            } catch (Exception e) {
                startForeground(NOTIF_ID, notif);
            }
        } else {
            startForeground(NOTIF_ID, notif);
        }

        if (ACTION_LISTEN.equals(action)) {
            startListening();
        } else if (ACTION_COMMAND.equals(action)) {
            Bundle remote = RemoteInput.getResultsFromIntent(intent);
            if (remote != null) {
                CharSequence typed = remote.getCharSequence(KEY_REPLY_TEXT);
                if (typed != null && typed.length() > 0) {
                    handleCommand(typed.toString().trim());
                }
            }
        }
        return START_STICKY;
    }

    private void createChannel() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            NotificationChannel ch = new NotificationChannel(
                    CHANNEL_ID,
                    "SathiAI Background Assistant",
                    NotificationManager.IMPORTANCE_LOW
            );
            ch.setDescription("Voice and message commands from any app");
            NotificationManager nm = getSystemService(NotificationManager.class);
            if (nm != null) nm.createNotificationChannel(ch);
        }
    }

    private Notification buildNotification(String title, String text) {
        int immFlags = PendingIntent.FLAG_UPDATE_CURRENT | (Build.VERSION.SDK_INT >= 23 ? PendingIntent.FLAG_IMMUTABLE : 0);
        int mutFlags = PendingIntent.FLAG_UPDATE_CURRENT | (Build.VERSION.SDK_INT >= 31 ? PendingIntent.FLAG_MUTABLE : 0);

        Intent openIntent = new Intent(this, MainActivity.class);
        PendingIntent openPi = PendingIntent.getActivity(this, 1, openIntent, immFlags);

        Intent listenIntent = new Intent(this, SathiBgService.class).setAction(ACTION_LISTEN);
        PendingIntent listenPi = PendingIntent.getService(this, 2, listenIntent, immFlags);

        Intent cmdIntent = new Intent(this, SathiBgService.class).setAction(ACTION_COMMAND);
        PendingIntent cmdPi = PendingIntent.getService(this, 4, cmdIntent, mutFlags);

        RemoteInput remoteInput = new RemoteInput.Builder(KEY_REPLY_TEXT)
                .setLabel("Java/Kotlin, build apk, $ cmd, or ask...")
                .build();

        Notification.Action replyAction = new Notification.Action.Builder(
                android.R.drawable.ic_menu_send,
                "💬 Command",
                cmdPi
        ).addRemoteInput(remoteInput).build();

        Intent stopIntent = new Intent(this, SathiBgService.class).setAction(ACTION_STOP);
        PendingIntent stopPi = PendingIntent.getService(this, 3, stopIntent, immFlags);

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

    private void startListening() {
        mainHandler.post(() -> {
            try {
                if (!SpeechRecognizer.isRecognitionAvailable(this)) {
                    updateStatus("SathiAI Mic", "SpeechRecognizer unavailable on device");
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
        conn.setConnectTimeout(5000);
        conn.setReadTimeout(25000);
        conn.setRequestProperty("Content-Type", "application/json");
        conn.setRequestProperty("Authorization", "Bearer " + bridgeToken);
        conn.setRequestProperty("X-Bridge-Token", bridgeToken);
        conn.setDoOutput(true);
        JSONObject body = new JSONObject();
        body.put("command", cmd);
        body.put("cmd", cmd);
        try (OutputStream os = conn.getOutputStream()) {
            os.write(body.toString().getBytes(StandardCharsets.UTF_8));
        }
        int code = conn.getResponseCode();
        String resp = readStream(code >= 400 ? conn.getErrorStream() : conn.getInputStream());
        conn.disconnect();
        if (code < 200 || code >= 300) throw new Exception("Bridge HTTP " + code);
        try {
            JSONObject obj = new JSONObject(resp);
            String out = obj.optString("output", obj.optString("stdout", resp));
            return out.trim();
        } catch (Exception e) {
            return resp;
        }
    }

    private String discoverGeminiModel(String apiKey) throws Exception {
        URL url = new URL("https://generativelanguage.googleapis.com/v1beta/models?key=" + URLEncoder.encode(apiKey, "UTF-8"));
        HttpURLConnection conn = (HttpURLConnection) url.openConnection();
        conn.setConnectTimeout(8000);
        conn.setReadTimeout(10000);
        int code = conn.getResponseCode();
        String resp = readStream(code >= 400 ? conn.getErrorStream() : conn.getInputStream());
        conn.disconnect();
        if (code != 200) throw new Exception("Models HTTP " + code);
        JSONArray models = new JSONObject(resp).optJSONArray("models");
        String best = "gemini-flash-lite-latest";
        double bestScore = -1;
        if (models != null) {
            for (int i = 0; i < models.length(); i++) {
                JSONObject m = models.getJSONObject(i);
                JSONArray methods = m.optJSONArray("supportedGenerationMethods");
                if (methods == null || !methods.toString().contains("generateContent")) continue;
                String name = m.optString("name", "").replace("models/", "").trim();
                String low = name.toLowerCase(Locale.US);
                if (!low.contains("gemini") || low.contains("embedding") || low.contains("imagen") || low.contains("veo") || low.contains("tts")) continue;
                double score = low.contains("flash-lite") ? 300 : (low.contains("flash") ? 200 : 100);
                if (low.contains("3.5")) score += 3.5;
                else if (low.contains("3.0") || low.contains("3-")) score += 3.0;
                else if (low.contains("2.5")) score += 2.5;
                if (score > bestScore) { bestScore = score; best = name; }
            }
        }
        return best;
    }

    private String askGemini(String apiKey, String prompt) throws Exception {
        String[] tryModels = new String[] { discoverGeminiModel(apiKey), "gemini-flash-lite-latest", "gemini-flash-latest" };
        String lastErr = "No model responded";
        for (String model : tryModels) {
            URL url = new URL("https://generativelanguage.googleapis.com/v1beta/models/" + URLEncoder.encode(model, "UTF-8") + ":generateContent?key=" + URLEncoder.encode(apiKey, "UTF-8"));
            HttpURLConnection conn = (HttpURLConnection) url.openConnection();
            conn.setRequestMethod("POST");
            conn.setConnectTimeout(10000);
            conn.setReadTimeout(25000);
            conn.setRequestProperty("Content-Type", "application/json");
            conn.setDoOutput(true);

            JSONObject sysPart = new JSONObject().put("text", "You are SathiAI Background Assistant. Be concise and practical. Support Java, Kotlin, Python, JS, HTML, Android, Termux, and general tasks. Reply in Nepanglish unless asked otherwise.");
            JSONObject userPart = new JSONObject().put("text", prompt);
            JSONObject body = new JSONObject();
            body.put("systemInstruction", new JSONObject().put("parts", new JSONArray().put(sysPart)));
            body.put("contents", new JSONArray().put(new JSONObject().put("role", "user").put("parts", new JSONArray().put(userPart))));

            try (OutputStream os = conn.getOutputStream()) {
                os.write(body.toString().getBytes(StandardCharsets.UTF_8));
            }
            int code = conn.getResponseCode();
            String resp = readStream(code >= 400 ? conn.getErrorStream() : conn.getInputStream());
            conn.disconnect();
            if (code == 200) {
                JSONObject json = new JSONObject(resp);
                JSONArray cands = json.optJSONArray("candidates");
                if (cands != null && cands.length() > 0) {
                    JSONArray parts = cands.getJSONObject(0).getJSONObject("content").optJSONArray("parts");
                    if (parts != null && parts.length() > 0) {
                        return parts.getJSONObject(0).optString("text", "").trim();
                    }
                }
            } else {
                lastErr = "HTTP " + code;
                if (code == 401 || code == 403) break;
            }
        }
        throw new Exception(lastErr);
    }

    private void handleCommand(String raw) {
        SharedPreferences prefs = getSharedPreferences(PREFS_NAME, MODE_PRIVATE);
        String apiKey = prefs.getString("geminiKey", "").trim();
        String bridgeUrl = prefs.getString("bridgeUrl", "http://127.0.0.1:8787/run").trim();
        String bridgeToken = prefs.getString("bridgeToken", "sathi-termux-1234").trim();

        String low = raw.toLowerCase(Locale.US).trim();
        String shellCmd = null;
        String label = null;

        if (raw.startsWith("$ ") || low.startsWith("termux ")) {
            label = "Termux Cmd";
            shellCmd = raw.startsWith("$ ") ? raw.substring(2).trim() : raw.substring(7).trim();
        } else if (low.contains("build") && low.contains("apk")) {
            label = "Build APK";
            shellCmd = "cd ~/Saathi && gh workflow run build-apk.yml && sleep 1 && gh run list -L 2";
        } else if (low.equals("status") || low.contains("build status")) {
            label = "Build Status";
            shellCmd = "cd ~/Saathi && gh run list -L 3";
        } else if (low.equals("pull") || low.contains("git pull")) {
            label = "Git Pull";
            shellCmd = "cd ~/Saathi && git pull --rebase && git status -s";
        }

        if (shellCmd != null) {
            final String fCmd = shellCmd;
            final String fLabel = label;
            updateStatus("⏳ " + fLabel, "$ " + fCmd);
            new Thread(() -> {
                try {
                    String out = runTermuxBridge(bridgeUrl, bridgeToken, fCmd);
                    if (out.length() > 700) out = out.substring(0, 700) + "...";
                    updateStatus("✅ " + fLabel, out.isEmpty() ? "Done!" : out);
                } catch (Exception e) {
                    updateStatus("❌ " + fLabel, "Bridge offline: " + e.getMessage());
                }
            }).start();
            return;
        }

        // General AI / Java / Kotlin / Coding task
        if (apiKey.isEmpty()) {
            updateStatus("SathiAI Background", "⚠️ API key sync gara: Settings → Background Assistant → Save & Sync!");
            return;
        }

        updateStatus("⏳ Thinking...", raw);
        new Thread(() -> {
            try {
                String answer = askGemini(apiKey, raw);
                // If user asked for code, best-effort save to Termux ~/SathiWork/
                if (low.matches(".*(java|kotlin|python|code|script|html|class|program|function).*")) {
                    try {
                        String ext = low.contains("kotlin") ? "kt" : (low.contains("java") ? "java" : (low.contains("python") ? "py" : (low.contains("html") ? "html" : "txt")));
                        String fname = "sathi_" + (System.currentTimeMillis() / 1000) + "." + ext;
                        String b64 = android.util.Base64.encodeToString(answer.getBytes(StandardCharsets.UTF_8), android.util.Base64.NO_WRAP);
                        runTermuxBridge(bridgeUrl, bridgeToken, "mkdir -p ~/SathiWork && echo '" + b64 + "' | base64 -d > ~/SathiWork/" + fname);
                        answer = "[Saved: ~/SathiWork/" + fname + "]\n" + answer;
                    } catch (Exception ignored) {}
                }
                if (answer.length() > 900) answer = answer.substring(0, 900) + "...";
                updateStatus("✨ SathiAI Reply", answer);
            } catch (Exception e) {
                updateStatus("❌ AI Error", e.getMessage());
            }
        }).start();
    }

    @Override
    public void onDestroy() {
        stopListening();
        isRunning = false;
        super.onDestroy();
    }

    @Override
    public IBinder onBind(Intent intent) {
        return null;
    }
}
