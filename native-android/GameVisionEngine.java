package com.saathi.app;

import android.graphics.Bitmap;

import java.text.SimpleDateFormat;
import java.util.ArrayList;
import java.util.Date;
import java.util.List;
import java.util.Locale;

/**
 * Toggleable Game Vision Engine (ON/OFF) with 10 modular analysis pipelines
 * designed for real-time coaching, HUD reading, motion tracking, and post-match analysis.
 */
public class GameVisionEngine {
    private static volatile boolean enabled = false;
    private static Bitmap prevGameFrame;
    private static final List<String> sessionEvents = new ArrayList<>();
    private static final SimpleDateFormat TF = new SimpleDateFormat("HH:mm:ss", Locale.US);

    public static void setEnabled(boolean on) {
        enabled = on;
        if (!on) {
            try { if (prevGameFrame != null) prevGameFrame.recycle(); } catch (Throwable ignored) {}
            prevGameFrame = null;
        }
    }

    public static boolean isEnabled() {
        return enabled;
    }

    // 1. Game Object Detection (template / bounding region check)
    public static int[] detectObject(Bitmap frame, Bitmap templ) {
        return VisionEngine.findObjectTemplate(frame, templ);
    }

    // 2. Game Tracking Vision (motion bounding box via Native C++)
    public static int[] trackMotionTarget(Bitmap curr) {
        if (!enabled || curr == null) return new int[]{0, 0, 0, 0, 0};
        int[] box = new int[]{0, 0, 0, 0, 0};
        if (prevGameFrame != null && NativeCv.isLoaded()) {
            box = NativeCv.safeMotionBox(prevGameFrame, curr);
        }
        try {
            if (prevGameFrame != null && prevGameFrame != curr) prevGameFrame.recycle();
            prevGameFrame = curr.copy(Bitmap.Config.ARGB_8888, false);
        } catch (Throwable ignored) {
            prevGameFrame = null;
        }
        return box;
    }

    // 3. Game HUD Vision (bar ratio via Native C++ color scan)
    public static float readHudBarRatio(Bitmap frame, int x1, int y1, int x2, int y2, int r, int g, int b) {
        if (!enabled || frame == null || !NativeCv.isLoaded()) return -1f;
        try { return NativeCv.colorBarRatio(frame, x1, y1, x2, y2, r, g, b, 90); } catch (Throwable e) { return -1f; }
    }

    // 4. Game Map Vision (minimap crop region)
    public static Bitmap cropMinimap(Bitmap frame, boolean topLeft) {
        if (!enabled || frame == null) return null;
        int w = frame.getWidth(), h = frame.getHeight();
        int mw = Math.max(1, w / 5), mh = Math.max(1, h / 4);
        int x = topLeft ? 0 : Math.max(0, w - mw);
        try { return Bitmap.createBitmap(frame, x, 0, mw, mh); } catch (Throwable e) { return null; }
    }

    // 5. Game Motion Vision (alert summary when motion spikes)
    public static String computeMotionAlert(int[] motionBox) {
        if (motionBox == null || motionBox.length < 5) return "No motion data";
        int pct = motionBox[4];
        if (pct >= 25) return "HIGH_MOTION (" + pct + "%) box=[" + motionBox[0] + "," + motionBox[1] + "," + motionBox[2] + "," + motionBox[3] + "]";
        if (pct >= 8) return "MED_MOTION (" + pct + "%)";
        return "LOW_MOTION (" + pct + "%)";
    }

    // 6. Game Scene Understanding (combined compact state)
    public static String summarizeScene(Bitmap frame) {
        if (!enabled || frame == null) return "Game Vision OFF";
        int[] mb = trackMotionTarget(frame);
        String motion = computeMotionAlert(mb);
        String text = extractGameText(frame, 18);
        String cue = "Motion=" + motion + (text.isEmpty() ? "" : " | Text=" + text.replace('\n', ' '));
        logEvent(cue);
        return cue;
    }

    // 7. Game Text Intelligence (ML Kit OCR for HUD/warnings/zone timers)
    public static String extractGameText(Bitmap frame, int maxItems) {
        if (!enabled || frame == null) return "";
        return VisionEngine.ocrUiMap(frame, maxItems);
    }

    // 8. Game Strategy Vision (concise coaching prompt for cloud AI)
    public static String buildCoachPrompt(Bitmap frame, String audioNote) {
        String scene = summarizeScene(frame);
        return combineAudioVisualCue(scene, audioNote) +
                "\nGive 1 short tactical tip in Nepanglish.";
    }

    // 9. Game Recording Analysis (event timeline + summary)
    public static synchronized void logEvent(String event) {
        if (event == null || event.trim().isEmpty()) return;
        if (sessionEvents.size() > 120) sessionEvents.remove(0);
        sessionEvents.add("[" + TF.format(new Date()) + "] " + event.trim());
    }

    public static synchronized String getSessionSummary() {
        if (sessionEvents.isEmpty()) return "No game events recorded yet.";
        StringBuilder sb = new StringBuilder("Game Session Events (" + sessionEvents.size() + "):\n");
        int start = Math.max(0, sessionEvents.size() - 25);
        for (int i = start; i < sessionEvents.size(); i++) {
            sb.append(sessionEvents.get(i)).append('\n');
        }
        return sb.toString().trim();
    }

    public static synchronized void clearSession() {
        sessionEvents.clear();
    }

    // 10. Game Audio-Visual Intelligence (fuses visual cue + audio context)
    public static String combineAudioVisualCue(String visualCue, String audioCue) {
        String a = (audioCue == null || audioCue.trim().isEmpty()) ? "none" : audioCue.trim();
        return "[GAME_AV] Visual: " + visualCue + " | Audio: " + a;
    }
}
