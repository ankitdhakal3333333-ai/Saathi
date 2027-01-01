package com.saathi.app;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.pm.ServiceInfo;
import android.graphics.Bitmap;
import android.graphics.PixelFormat;
import android.hardware.display.DisplayManager;
import android.hardware.display.VirtualDisplay;
import android.media.AudioAttributes;
import android.media.AudioFormat;
import android.media.AudioRecord;
import android.media.AudioTrack;
import android.media.Image;
import android.media.ImageReader;
import android.media.MediaRecorder;
import android.media.projection.MediaProjection;
import android.media.projection.MediaProjectionManager;
import android.os.Build;
import android.os.Handler;
import android.os.IBinder;
import android.os.Looper;
import android.util.Base64;
import android.util.DisplayMetrics;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.nio.ByteBuffer;
import java.util.concurrent.TimeUnit;

import okhttp3.OkHttpClient;
import okhttp3.Request;
import okhttp3.Response;
import okhttp3.WebSocket;
import okhttp3.WebSocketListener;
import okio.ByteString;

public class LiveScreenService extends Service {
    public static final String ACTION_START = "__PKG__.LIVE_START";
    public static final String ACTION_STOP = "__PKG__.LIVE_STOP";
    private static final String CHANNEL_ID = "saathi_live_v1";
    private static final int NOTIF_ID = 2027;

    public static volatile boolean running = false;
    private volatile boolean setupDone = false;
    private Thread shizukuCapThread;
    public static volatile String lastStatus = "Live idle";

    private final Handler main = new Handler(Looper.getMainLooper());
    private FloatingHud hud;
    private OkHttpClient httpClient;
    private WebSocket ws;

    private MediaProjection mediaProjection;
    private VirtualDisplay virtualDisplay;
    private ImageReader imageReader;
    private long lastFrameSentMs = 0L;

    private AudioRecord audioRecord;
    private AudioTrack audioTrack;
    private Thread micThread;
    private volatile boolean stopFlag = false;
    private String thinkLevel = "LOW";

    @Override
    public void onCreate() {
        super.onCreate();
        ensureChannel();
        hud = new FloatingHud(this, new FloatingHud.Listener() {
            @Override public void onCommand(String text) { sendTextTurn(text); }
            @Override public void onMic() { updateStatus("🔴 Live mic already ON"); }
            @Override public void onStopTask() { stopLive("Live stopped"); }
            @Override public void onPowerOff() { stopLive("Live stopped"); }
        });
        httpClient = new OkHttpClient.Builder()
                .readTimeout(0, TimeUnit.MILLISECONDS)
                .pingInterval(20, TimeUnit.SECONDS)
                .build();
    }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        String act = intent != null ? intent.getAction() : "";
        if (ACTION_STOP.equals(act)) {
            stopLive("Live stopped");
            return START_NOT_STICKY;
        }

        String apiKey = intent != null ? intent.getStringExtra("apiKey") : "";
        int resultCode = intent != null ? intent.getIntExtra("resultCode", 0) : 0;
        Intent projData = intent != null ? intent.getParcelableExtra("data") : null;
        String tl = intent != null ? intent.getStringExtra("thinkLevel") : "LOW";
        thinkLevel = normalizeLevel(tl);

        startLiveFg("Connecting Live (" + thinkLevel + ")...");
        if (apiKey == null || apiKey.trim().isEmpty()) {
            stopLive("Missing Gemini API key");
            return START_NOT_STICKY;
        }
        boolean useShizuku = ShizukuBridge.isReady();
        if (!useShizuku && projData == null) {
            stopLive("Shizuku off & Screen permission denied");
            return START_NOT_STICKY;
        }

        stopFlag = false;
        running = true;
        hud.show("🔴 Connecting...");
        updateStatus("🔴 Connecting (" + thinkLevel + ")...");

        initAudioOut();
        setupDone = false;
        startWebSocket(apiKey.trim());
        if (useShizuku) {
            startShizukuScreenLoop();
        } else {
            startScreenCapture(resultCode, projData);
        }
        startMicLoop();
        return START_NOT_STICKY;
    }

    private String normalizeLevel(String raw) {
        String s = raw == null ? "LOW" : raw.trim().toUpperCase();
        if (s.equals("MINIMAL") || s.equals("LOW") || s.equals("MEDIUM") || s.equals("HIGH")) {
            return s;
        }
        return "LOW";
    }

    private void startWebSocket(String apiKey) {
        String url = "wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1beta.GenerativeService.BidiGenerateContent?key=" + apiKey;
        Request req = new Request.Builder().url(url).build();
        ws = httpClient.newWebSocket(req, new WebSocketListener() {
            @Override
            public void onOpen(WebSocket webSocket, Response response) {
                try {
                    webSocket.send(buildSetupJson().toString());
                    updateStatus("🟡 Live connecting...");
                } catch (Throwable e) {
                    stopLive("Setup err: " + e.getMessage());
                }
            }

            @Override
            public void onMessage(WebSocket webSocket, String text) {
                handleServerMessage(text);
            }

            @Override
            public void onMessage(WebSocket webSocket, ByteString bytes) {
                handleServerMessage(bytes.utf8());
            }

            @Override
            public void onFailure(WebSocket webSocket, Throwable t, Response response) {
                if (!stopFlag) {
                    String msg = (response != null ? "HTTP " + response.code() + " " : "") + (t != null ? t.getMessage() : "WS failure");
                    stopLive("Live err: " + msg);
                }
            }

            @Override
            public void onClosed(WebSocket webSocket, int code, String reason) {
                if (!stopFlag) {
                    stopLive("Live closed (" + code + "): " + (reason == null || reason.isEmpty() ? "no reason" : reason));
                }
            }
        });
    }

    private JSONObject buildSetupJson() throws Exception {
        boolean nonBlocking = false;
        JSONObject genCfg = new JSONObject()
                .put("responseModalities", new JSONArray().put("AUDIO"));

        JSONObject sys = new JSONObject().put("parts", new JSONArray().put(new JSONObject().put(
                "text",
                "You are Saathi, a fast, friendly live Android companion watching the user's live phone screen in real time. " +
                "Speak briefly in friendly Nepanglish (understand Nepali & English). " +
                "You have live phone-control tools. NEVER use x,y coordinates. Always call get_ui_map first, then use element numbers: tap_num(id), long_press_num(id,ms), type_num(id,text), swipe_num(from,to), swipe_dir(dir), scroll_num(id,dir), tap_zone(zone), key_num(key), open_app(app), wait(ms). " +
                "Keep spoken replies short and natural." +
                (AgentMemory.getRecentContext(this, 6).isEmpty() ? "" : "\nRECENT MEMORY:\n" + AgentMemory.getRecentContext(this, 6))
        )));

        JSONArray decls = new JSONArray();
        decls.put(fn("get_ui_map", "Read current screen UI as numbered elements (#1, #2...). Call before tap_num/swipe_num.", new JSONObject(), new JSONArray(), nonBlocking));
        decls.put(fn("tap_num", "Tap element by number ID from get_ui_map.",
        new JSONObject().put("id", new JSONObject().put("type", "NUMBER").put("description", "Element number")),
        new JSONArray().put("id"), nonblocking));
        decls.put(fn("long_press_num", "Long press element by number ID.",
        new JSONObject().put("id", new JSONObject().put("type", "NUMBER").put("description", "Element number"))
                       .put("ms", new JSONObject().put("type", "NUMBER").put("description", "Press duration ms")),
        new JSONArray().put("id"), nonblocking));
        decls.put(fn("type_num", "Tap input element by ID and type text.",
        new JSONObject().put("id", new JSONObject().put("type", "NUMBER"))
                       .put("text", new JSONObject().put("type", "STRING")),
        new JSONArray().put("id").put("text"), nonblocking));
        decls.put(fn("swipe_num", "Swipe from one element ID to another.",
        new JSONObject().put("from", new JSONObject().put("type", "NUMBER"))
                       .put("to", new JSONObject().put("type", "NUMBER"))
                       .put("ms", new JSONObject().put("type", "NUMBER")),
        new JSONArray().put("from").put("to"), nonblocking));
        decls.put(fn("swipe_dir", "Swipe screen direction: up, down, left, right.",
        new JSONObject().put("dir", new JSONObject().put("type", "STRING"))
                       .put("percent", new JSONObject().put("type", "NUMBER")),
        new JSONArray().put("dir"), nonblocking));
        decls.put(fn("scroll_num", "Scroll inside element/list ID: up or down.",
        new JSONObject().put("id", new JSONObject().put("type", "NUMBER"))
                       .put("dir", new JSONObject().put("type", "STRING")),
        new JSONArray().put("id"), nonblocking));
        decls.put(fn("tap_zone", "Tap screen zone: center, top, bottom, left, right.",
        new JSONObject().put("zone", new JSONObject().put("type", "STRING")),
        new JSONArray().put("zone"), nonblocking));
        decls.put(fn("key_num", "Send Android keyevent (4=back, 3=home, 187=recents).",
        new JSONObject().put("key", new JSONObject().put("type", "NUMBER")),
        new JSONArray().put("key"), nonblocking));
        decls.put(fn("open_app", "Launch app by package name.",
        new JSONObject().put("app", new JSONObject().put("type", "STRING")),
        new JSONArray().put("app"), nonblocking));
        decls.put(fn("wait", "Wait for screen/UI update in ms.",
        new JSONObject().put("ms", new JSONObject().put("type", "NUMBER")),
        new JSONArray(), nonblocking));
        decls.put(fn("click_text", "Click a visible button or text label.", new JSONObject()
                .put("text", new JSONObject().put("type", "STRING")),
                new JSONArray().put("text"), nonBlocking));
        decls.put(fn("type_text", "Replace text in the focused input field.", new JSONObject()
                .put("text", new JSONObject().put("type", "STRING")),
                new JSONArray().put("text"), nonBlocking));
        decls.put(fn("append_text", "Append text to the focused input field.", new JSONObject()
                .put("text", new JSONObject().put("type", "STRING")),
                new JSONArray().put("text"), nonBlocking));
        decls.put(fn("paste_text", "Paste text into the focused input field via clipboard.", new JSONObject()
                .put("text", new JSONObject().put("type", "STRING")),
                new JSONArray().put("text"), nonBlocking));
        decls.put(fn("press_enter", "Press Enter / IME action key in the focused input.", new JSONObject(), new JSONArray(), nonBlocking));
        decls.put(fn("scroll", "Scroll the screen up or down.", new JSONObject()
                .put("direction", new JSONObject().put("type", "STRING").put("description", "down or up")),
                new JSONArray().put("direction"), nonBlocking));
        decls.put(fn("open_app", "Open an installed Android app by name.", new JSONObject()
                .put("name", new JSONObject().put("type", "STRING")),
                new JSONArray().put("name"), nonBlocking));
        decls.put(fn("back", "Press Android Back button.", new JSONObject(), new JSONArray(), nonBlocking));
        decls.put(fn("home", "Go to Android Home screen.", new JSONObject(), new JSONArray(), nonBlocking));

        JSONObject setup = new JSONObject()
                .put("model", "models/gemini-live-1")
                .put("generationConfig", genCfg)
                .put("systemInstruction", sys)
                .put("tools", new JSONArray().put(new JSONObject().put("functionDeclarations", decls)));
        return new JSONObject().put("setup", setup);
    }

    private JSONObject fn(String name, String desc, JSONObject props, JSONArray req, boolean nonBlocking) throws Exception {
        JSONObject o = new JSONObject()
                .put("name", name)
                .put("description", desc);
        if (props.length() > 0) {
            o.put("parameters", new JSONObject()
                    .put("type", "OBJECT")
                    .put("properties", props)
                    .put("required", req));
        }
        if (nonBlocking) {
            o.put("behavior", "NON_BLOCKING");
        }
        return o;
    }

    private void handleServerMessage(String raw) {
        try {
            JSONObject msg = new JSONObject(raw);
            if (msg.has("setupComplete")) {
                setupDone = true;
                updateStatus("🔴 Live READY (" + thinkLevel + (ShizukuBridge.isReady() ? " ⚡" : "") + ")");
                try {
                    if (ws != null) {
                        JSONObject hi = new JSONObject().put("realtimeInput",
                                new JSONObject().put("text", "Live screen started. Say hi briefly in Nepanglish."));
                        ws.send(hi.toString());
                    }
                } catch (Throwable ignored) {}
                return;
            }
            if (msg.has("error")) {
                JSONObject er = msg.optJSONObject("error");
                stopLive("Live API err: " + (er != null ? er.optString("message", "error") : "error"));
                return;
            }
            JSONObject sc = msg.optJSONObject("serverContent");
            if (sc != null) {
                if (sc.optBoolean("interrupted", false) && audioTrack != null) {
                    try {
                        audioTrack.pause();
                        audioTrack.flush();
                        audioTrack.play();
                    } catch (Throwable ignored) {}
                }
                JSONObject turn = sc.optJSONObject("modelTurn");
                if (turn != null) {
                    JSONArray parts = turn.optJSONArray("parts");
                    if (parts != null) {
                        for (int i = 0; i < parts.length(); i++) {
                            JSONObject p = parts.optJSONObject(i);
                            if (p == null) continue;
                            JSONObject inline = p.optJSONObject("inlineData");
                            if (inline != null) {
                                String mime = inline.optString("mimeType", "");
                                if (mime.startsWith("audio/pcm")) {
                                    String b64 = inline.optString("data", "");
                                    if (!b64.isEmpty()) playPcm(Base64.decode(b64, Base64.DEFAULT));
                                }
                            }
                        }
                    }
                }
            }

            JSONObject tc = msg.optJSONObject("toolCall");
            if (tc != null) {
                JSONArray calls = tc.optJSONArray("functionCalls");
                if (calls != null) {
                    JSONArray responses = new JSONArray();
                    for (int i = 0; i < calls.length(); i++) {
                        JSONObject call = calls.optJSONObject(i);
                        if (call == null) continue;
                        String id = call.optString("id", "");
                        String name = call.optString("name", "");
                        JSONObject args = call.optJSONObject("args");
                        if (args == null) args = new JSONObject();
                        String result = executeTool(name, args);
                        updateStatus("🔴 " + name + ": " + (result.length() > 26 ? result.substring(0, 26) : result));
                        responses.put(new JSONObject()
                                .put("id", id)
                                .put("name", name)
                                .put("response", new JSONObject().put("result", result)));
                    }
                    if (ws != null) {
                        boolean trOk = ws.send(new JSONObject().put("toolResponse",
                                new JSONObject().put("functionResponses", responses)).toString());
                        if (!trOk) updateStatus("🔴 Tool resp send failed");
                    }
                }
            }
        } catch (Throwable e) {
            updateStatus("🔴 Err: " + e.getClass().getSimpleName());
        }
    }

    private String executeTool(String name, JSONObject args) {
        updateStatus("🔴 Tool: " + name);
        AgentMemory.add(this, "saathi", "[LIVE tool] " + name + (args.has("id") ? " #" + args.optInt("id") : ""));
        AgentAccessibilityService acc = null; // No-Accessibility (Shizuku-only)
        if (!ShizukuBridge.isReady()) return "Enable Shizuku first.";
        switch (name) {
            case "get_ui_map": {
                int count = ShizukuUiDumper.refresh();
                return "UI map (" + count + "):
" + SaathiElementRegistry.buildPromptMap();
            }
            case "tap_xy":
                return "BLOCKED: tap_xy disabled. Call get_ui_map then tap_num(id).";
            case "tap_num": {
                int id = args.optInt("id", -1);
                SaathiElementRegistry.Element el = SaathiElementRegistry.get(id);
                if (el == null) return "Invalid element #" + id + ". Call get_ui_map first.";
                return ShizukuBridge.tap(el.cx, el.cy) ? ("Tapped #" + id) : "Shizuku tap failed";
            }
            case "long_press_num": {
                int id = args.optInt("id", -1);
                long ms = args.optLong("ms", 650);
                SaathiElementRegistry.Element el = SaathiElementRegistry.get(id);
                if (el == null) return "Invalid element #" + id;
                return ShizukuBridge.longPress(el.cx, el.cy, ms) ? ("Long pressed #" + id) : "Shizuku longPress failed";
            }
            case "type_num": {
                int id = args.optInt("id", -1);
                String text = args.optString("text", "");
                SaathiElementRegistry.Element el = SaathiElementRegistry.get(id);
                if (el == null) return "Invalid element #" + id;
                ShizukuBridge.tap(el.cx, el.cy);
                try { Thread.sleep(180); } catch (InterruptedException ignored) {}
                return ShizukuBridge.typeText(text) ? ("Typed into #" + id) : "Shizuku typeText failed";
            }
            case "swipe_num": {
                int from = args.optInt("from", -1);
                int to = args.optInt("to", -1);
                long ms = args.optLong("ms", 300);
                SaathiElementRegistry.Element a = SaathiElementRegistry.get(from);
                SaathiElementRegistry.Element b = SaathiElementRegistry.get(to);
                if (a == null || b == null) return "Invalid swipe element IDs";
                return ShizukuBridge.swipe(a.cx, a.cy, b.cx, b.cy, ms) ? ("Swiped #" + from + "->#" + to) : "Shizuku swipe failed";
            }
            case "swipe_dir": {
                String dir = args.optString("dir", "up").toLowerCase();
                int pct = Math.max(10, Math.min(80, args.optInt("percent", 50)));
                long ms = args.optLong("ms", 250);
                android.util.DisplayMetrics dm = getResources().getDisplayMetrics();
                int w = dm.widthPixels, h = dm.heightPixels;
                int cx = w / 2, cy = h / 2;
                int dx = (int)(w * pct / 200.0), dy = (int)(h * pct / 200.0);
                int x1 = cx, y1 = cy, x2 = cx, y2 = cy;
                if ("up".equals(dir)) { y1 = cy + dy; y2 = cy - dy; }
                else if ("down".equals(dir)) { y1 = cy - dy; y2 = cy + dy; }
                else if ("left".equals(dir)) { x1 = cx + dx; x2 = cx - dx; }
                else if ("right".equals(dir)) { x1 = cx - dx; x2 = cx + dx; }
                return ShizukuBridge.swipe(x1, y1, x2, y2, ms) ? ("Swiped " + dir) : "Shizuku swipe failed";
            }
            case "scroll_num": {
                int id = args.optInt("id", -1);
                String dir = args.optString("dir", "down").toLowerCase();
                SaathiElementRegistry.Element el = SaathiElementRegistry.get(id);
                if (el == null) return "Invalid element #" + id;
                int dy = "down".equals(dir) ? -Math.max(120, (el.y2 - el.y1) / 2) : Math.max(120, (el.y2 - el.y1) / 2);
                return ShizukuBridge.swipe(el.cx, el.cy + dy, el.cx, el.cy - dy, 250) ? ("Scrolled #" + id + " " + dir) : "Shizuku scroll failed";
            }
            case "tap_zone": {
                String zone = args.optString("zone", "center").toLowerCase();
                android.util.DisplayMetrics dm = getResources().getDisplayMetrics();
                int w = dm.widthPixels, h = dm.heightPixels;
                int x = w / 2, y = h / 2;
                if ("top".equals(zone)) y = (int)(h * 0.15);
                else if ("bottom".equals(zone)) y = (int)(h * 0.85);
                else if ("left".equals(zone)) x = (int)(w * 0.15);
                else if ("right".equals(zone)) x = (int)(w * 0.85);
                return ShizukuBridge.tap(x, y) ? ("Tapped zone " + zone) : "Shizuku tap failed";
            }
            case "key_num": {
                int key = args.optInt("key", -1);
                if (key < 0) return "Invalid keyevent";
                return ShizukuBridge.keyevent(key) ? ("Keyevent " + key) : "Shizuku keyevent failed";
            }
            case "open_app": {
                String app = args.optString("app", args.optString("package", ""));
                if (app.isEmpty()) return "Missing app/package";
                return ShizukuBridge.openPackage(app) ? ("Opened " + app) : "openPackage failed";
            }
            case "wait": {
                long ms = Math.max(50, Math.min(10000, args.optLong("ms", 500)));
                try { Thread.sleep(ms); } catch (InterruptedException ignored) {}
                return "Waited " + ms + "ms";
            }
            case "click_text": {
                String pt = args.optString("text", "");
                SaathiElementRegistry.Element el = SaathiElementRegistry.findByText(pt);
                if (el != null && ShizukuBridge.tap(el.cx, el.cy)) {
                    return "Clicked #" + el.id + " (" + pt + ")";
                }
                return "Text not found in UI map: " + pt;
            }
            case "type_text":
                return ActionEngine.typeText(args.optString("text", "")) ? "Typed" : "No focused input";
            case "append_text":
                String at = args.optString("text", ""); return ((acc != null && acc.appendTextIntoFocused(at)) || ShizukuBridge.typeText(at)) ? "Appended" : "No focused input";
            case "paste_text":
                String pt = args.optString("text", ""); return ((acc != null && acc.pasteIntoFocused(this, pt)) || ShizukuBridge.keyevent(279)) ? "Pasted" : "Paste failed";
            case "press_enter":
                return ActionEngine.pressEnter() ? "Enter pressed" : "Enter failed";
            case "scroll":
                return ActionEngine.scroll(args.optString("direction", "down")) ? "Scrolled" : "Scroll failed";
            case "open_app":
                return ActionEngine.openAppByName(this, args.optString("name", "")) ? "Opened app" : "App not found";
            case "back":
                return ActionEngine.back() ? "Back" : "Back failed";
            case "home":
                return ActionEngine.home() ? "Home" : "Home failed";
            default:
                return "Unknown tool: " + name;
        }
    }

    private void sendTextTurn(String text) {
        if (text == null || text.trim().isEmpty()) return;
        String clean = text.trim();
        AgentMemory.add(this, "user", "[LIVE] " + clean);
        boolean sent = false;
        if (ws != null) {
            try {
                JSONObject msg = new JSONObject().put("clientContent", new JSONObject()
                        .put("turns", new JSONArray().put(new JSONObject()
                                .put("role", "user")
                                .put("parts", new JSONArray().put(new JSONObject().put("text", clean)))))
                        .put("turnComplete", true));
                sent = ws.send(msg.toString());
            } catch (Throwable e) {
                updateStatus("🔴 Err: " + e.getClass().getSimpleName());
            }
        }
        if (sent) {
            updateStatus("🔴 Sent: " + clean);
        } else {
            updateStatus("↻ Switching to Phone Agent...");
            try {
                Intent i = new Intent(this, AgentService.class);
                i.setAction(AgentService.ACTION_START);
                i.putExtra("goal", clean);
                if (android.os.Build.VERSION.SDK_INT >= android.os.Build.VERSION_CODES.O) {
                    startForegroundService(i);
                } else {
                    startService(i);
                }
            } catch (Throwable ignored) {}
        }
    }

    private void startScreenCapture(int resultCode, Intent data) {
        try {
            Intent pauseNormal = new Intent(this, AgentService.class).setAction(AgentService.ACTION_STOP);
            startService(pauseNormal);
        } catch (Throwable ignored) {}
        AgentService.lastStatus = "[LIVE] Connecting...";
        AgentMemory.add(this, "system", "Live Screen Mode started");
        try {
            MediaProjectionManager mpm = (MediaProjectionManager) getSystemService(Context.MEDIA_PROJECTION_SERVICE);
            if (mpm == null) return;
            mediaProjection = mpm.getMediaProjection(resultCode, data);
            if (mediaProjection == null) return;
            mediaProjection.registerCallback(new MediaProjection.Callback() {
                @Override
                public void onStop() {
                    if (!stopFlag) stopLive("Screen share stopped");
                }
            }, main);

            DisplayMetrics dm = getResources().getDisplayMetrics();
            int capW = dm.widthPixels;
            int capH = dm.heightPixels;
            int maxEdge = 1024;
            if (Math.max(capW, capH) > maxEdge) {
                float scale = (float) maxEdge / Math.max(capW, capH);
                capW = Math.max(1, Math.round(capW * scale));
                capH = Math.max(1, Math.round(capH * scale));
            }

            imageReader = ImageReader.newInstance(capW, capH, PixelFormat.RGBA_8888, 2);
            final int fW = capW, fH = capH;
            imageReader.setOnImageAvailableListener(reader -> {
                Image img = null;
                try {
                    img = reader.acquireLatestImage();
                    if (img == null || stopFlag || ws == null) return;
                    long now = System.currentTimeMillis();
                    if (now - lastFrameSentMs < 1000L) return; // Gemini Live API max 1 FPS
                    lastFrameSentMs = now;

                    Image.Plane plane = img.getPlanes()[0];
                    ByteBuffer buf = plane.getBuffer();
                    int pixelStride = plane.getPixelStride();
                    int rowStride = plane.getRowStride();
                    int rowPadding = rowStride - pixelStride * fW;
                    Bitmap raw = Bitmap.createBitmap(fW + rowPadding / pixelStride, fH, Bitmap.Config.ARGB_8888);
                    raw.copyPixelsFromBuffer(buf);
                    Bitmap cropped = rowPadding > 0 ? Bitmap.createBitmap(raw, 0, 0, fW, fH) : raw;
                    if (cropped != raw) raw.recycle();

                    ByteArrayOutputStream baos = new ByteArrayOutputStream();
                    cropped.compress(Bitmap.CompressFormat.JPEG, 58, baos);
                    cropped.recycle();
                    String b64 = Base64.encodeToString(baos.toByteArray(), Base64.NO_WRAP);

                    if (!setupDone) return;
                    JSONObject frame = new JSONObject().put("realtimeInput",
                            new JSONObject().put("video", new JSONObject()
                                    .put("data", b64)
                                    .put("mimeType", "image/jpeg")));
                    ws.send(frame.toString());
                } catch (Throwable ignored) {
                } finally {
                    if (img != null) img.close();
                }
            }, main);

            virtualDisplay = mediaProjection.createVirtualDisplay(
                    "SaathiLive", fW, fH, dm.densityDpi,
                    DisplayManager.VIRTUAL_DISPLAY_FLAG_AUTO_MIRROR,
                    imageReader.getSurface(), null, main);
        } catch (Throwable e) {
            stopLive("Capture err: " + e.getMessage());
        }
    }

    private void initAudioOut() {
        try {
            int rate = 24000;
            int minBuf = AudioTrack.getMinBufferSize(rate, AudioFormat.CHANNEL_OUT_MONO, AudioFormat.ENCODING_PCM_16BIT);
            audioTrack = new AudioTrack.Builder()
                    .setAudioAttributes(new AudioAttributes.Builder()
                            .setUsage(AudioAttributes.USAGE_MEDIA)
                            .setContentType(AudioAttributes.CONTENT_TYPE_SPEECH)
                            .build())
                    .setAudioFormat(new AudioFormat.Builder()
                            .setEncoding(AudioFormat.ENCODING_PCM_16BIT)
                            .setSampleRate(rate)
                            .setChannelMask(AudioFormat.CHANNEL_OUT_MONO)
                            .build())
                    .setBufferSizeInBytes(Math.max(minBuf * 2, 8192))
                    .setTransferMode(AudioTrack.MODE_STREAM)
                    .build();
            audioTrack.play();
        } catch (Throwable ignored) {}
    }

    private void playPcm(byte[] pcm) {
        if (audioTrack == null || pcm == null || pcm.length == 0) return;
        try { audioTrack.write(pcm, 0, pcm.length); } catch (Throwable ignored) {}
    }

    private void startMicLoop() {
        micThread = new Thread(() -> {
            try {
                int rate = 16000;
                int minBuf = AudioRecord.getMinBufferSize(rate, AudioFormat.CHANNEL_IN_MONO, AudioFormat.ENCODING_PCM_16BIT);
                int bufSize = Math.max(minBuf, 3200);
                audioRecord = new AudioRecord(MediaRecorder.AudioSource.VOICE_COMMUNICATION,
                        rate, AudioFormat.CHANNEL_IN_MONO, AudioFormat.ENCODING_PCM_16BIT, bufSize);
                if (audioRecord.getState() != AudioRecord.STATE_INITIALIZED) return;
                audioRecord.startRecording();
                byte[] buf = new byte[3200];
                while (!stopFlag && audioRecord != null) {
                    int n = audioRecord.read(buf, 0, buf.length);
                    if (n > 0 && ws != null) {
                        byte[] chunk = new byte[n];
                        System.arraycopy(buf, 0, chunk, 0, n);
                        String b64 = Base64.encodeToString(chunk, Base64.NO_WRAP);
                        if (!setupDone) continue;
                        JSONObject audioMsg = new JSONObject().put("realtimeInput",
                                new JSONObject().put("audio", new JSONObject()
                                        .put("data", b64)
                                        .put("mimeType", "audio/pcm;rate=16000")));
                        ws.send(audioMsg.toString());
                    }
                }
            } catch (Throwable ignored) {}
        }, "SaathiLiveMic");
        micThread.start();
    }

    private void startShizukuScreenLoop() {
        shizukuCapThread = new Thread(() -> {
            while (!stopFlag) {
                try {
                    if (setupDone && ws != null && ShizukuBridge.isReady()) {
                        if (GameVisionEngine.isEnabled()) {
                            android.graphics.Bitmap _gb = ShizukuCore.screenshotBitmap();
                            if (_gb != null) {
                                String _cue = GameVisionEngine.summarizeScene(_gb);
                                try { _gb.recycle(); } catch (Throwable ignored) {}
                                if (_cue != null && !_cue.isEmpty()) updateStatus("🎮 " + (_cue.length() > 48 ? _cue.substring(0, 48) : _cue));
                            }
                        }
                        String b64 = ShizukuBridge.screenshotBase64();
                        if (b64 != null && !b64.isEmpty() && ws != null && !stopFlag) {
                            JSONObject frame = new JSONObject().put("realtimeInput",
                                    new JSONObject().put("video", new JSONObject()
                                            .put("mimeType", "image/jpeg")
                                            .put("data", b64)));
                            ws.send(frame.toString());
                        }
                    }
                    Thread.sleep(1050);
                } catch (InterruptedException ie) {
                    break;
                } catch (Throwable ignored) {
                    try { Thread.sleep(1200); } catch (InterruptedException ie) { break; }
                }
            }
        });
        shizukuCapThread.start();
    }

    private void stopLive(String msg) {
        stopFlag = true;
        running = false;
        lastStatus = msg;
        try { if (ws != null) { ws.close(1000, "done"); ws = null; } } catch (Throwable ignored) {}
        try { if (virtualDisplay != null) { virtualDisplay.release(); virtualDisplay = null; } } catch (Throwable ignored) {}
        try { if (imageReader != null) { imageReader.close(); imageReader = null; } } catch (Throwable ignored) {}
        try { if (mediaProjection != null) { mediaProjection.stop(); mediaProjection = null; } } catch (Throwable ignored) {}
        try { if (audioRecord != null) { audioRecord.stop(); audioRecord.release(); audioRecord = null; } } catch (Throwable ignored) {}
        try { if (audioTrack != null) { audioTrack.stop(); audioTrack.release(); audioTrack = null; } } catch (Throwable ignored) {}
        if (hud != null) hud.hide();
        try { stopForeground(STOP_FOREGROUND_REMOVE); } catch (Throwable ignored) {}
        stopSelf();
    }

    private void updateStatus(String msg) {
        AgentService.lastStatus = "[LIVE] " + msg;
        lastStatus = msg;
        if (hud != null) hud.update(msg);
        try {
            NotificationManager nm = (NotificationManager) getSystemService(NOTIFICATION_SERVICE);
            if (nm != null) nm.notify(NOTIF_ID, buildNotif(msg));
        } catch (Throwable ignored) {}
    }

    private void ensureChannel() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            NotificationChannel ch = new NotificationChannel(
                    CHANNEL_ID, "Saathi Live Screen", NotificationManager.IMPORTANCE_LOW);
            NotificationManager nm = (NotificationManager) getSystemService(NOTIFICATION_SERVICE);
            if (nm != null) nm.createNotificationChannel(ch);
        }
    }

    private Notification buildNotif(String text) {
        Intent stopI = new Intent(this, LiveScreenService.class).setAction(ACTION_STOP);
        PendingIntent stopPi = PendingIntent.getService(
                this, 3, stopI, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        Notification.Builder b = Build.VERSION.SDK_INT >= Build.VERSION_CODES.O
                ? new Notification.Builder(this, CHANNEL_ID)
                : new Notification.Builder(this);
        return b.setContentTitle("Saathi Live Screen (1 FPS)")
                .setContentText(text)
                .setSmallIcon(android.R.drawable.ic_menu_view)
                .setOngoing(true)
                .addAction(android.R.drawable.ic_media_pause, "Stop Live", stopPi)
                .build();
    }

    private void startLiveFg(String text) {
        Notification n = buildNotif(text);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE) {
            startForeground(NOTIF_ID, n,
                    ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PROJECTION
                            | ServiceInfo.FOREGROUND_SERVICE_TYPE_MICROPHONE);
        } else if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            startForeground(NOTIF_ID, n, ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PROJECTION);
        } else {
            startForeground(NOTIF_ID, n);
        }
    }

    @Override public IBinder onBind(Intent intent) { return null; }

    @Override
    public void onDestroy() {
        stopLive("Live stopped");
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
