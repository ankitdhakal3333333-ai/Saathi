package com.saathi.app;

import android.graphics.Bitmap;
import android.graphics.Rect;

import com.google.android.gms.tasks.Tasks;
import com.google.mlkit.vision.common.InputImage;
import com.google.mlkit.vision.text.Text;
import com.google.mlkit.vision.text.TextRecognition;
import com.google.mlkit.vision.text.TextRecognizer;
import com.google.mlkit.vision.text.latin.TextRecognizerOptions;

import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.TimeUnit;

/**
 * Layer 2: On-Device Computer Vision Engine (ML Kit OCR + NDK C++ Motion & Object Vision).
 * Works completely without AccessibilityService.
 */
public class VisionEngine {
    private static TextRecognizer recognizer;
    private static Bitmap prevFrame;

    private static synchronized TextRecognizer getRecognizer() {
        if (recognizer == null) {
            recognizer = TextRecognition.getClient(TextRecognizerOptions.DEFAULT_OPTIONS);
        }
        return recognizer;
    }

    public static class VisionItem {
        public final String text;
        public final int cx, cy;
        public final Rect box;
        public VisionItem(String text, Rect box) {
            this.text = text;
            this.box = box;
            this.cx = box != null ? box.centerX() : 0;
            this.cy = box != null ? box.centerY() : 0;
        }
    }

    /** On-device OCR: returns text items with exact screen coordinates. */
    public static List<VisionItem> scanText(Bitmap bmp, int maxItems) {
        List<VisionItem> out = new ArrayList<>();
        if (bmp == null) return out;
        try {
            InputImage img = InputImage.fromBitmap(bmp, 0);
            Text res = Tasks.await(getRecognizer().process(img), 2500, TimeUnit.MILLISECONDS);
            for (Text.TextBlock block : res.getTextBlocks()) {
                for (Text.Line line : block.getLines()) {
                    if (out.size() >= maxItems) return out;
                    String t = line.getText();
                    Rect r = line.getBoundingBox();
                    if (t != null && !t.trim().isEmpty() && r != null) {
                        out.add(new VisionItem(t.trim(), r));
                    }
                }
            }
        } catch (Throwable ignored) {}
        return out;
    }

    /** Builds compact UI map from on-device OCR (Accessibility-free!). */
    public static String ocrUiMap(Bitmap bmp, int maxItems) {
        List<VisionItem> items = scanText(bmp, maxItems);
        StringBuilder sb = new StringBuilder();
        for (VisionItem it : items) {
            String clean = it.text.replace('\n', ' ');
            if (clean.length() > 60) clean = clean.substring(0, 60);
            sb.append("@(").append(it.cx).append(',').append(it.cy).append(") [OCR] ").append(clean).append('\n');
        }
        return sb.toString().trim();
    }

    /** Motion Vision: returns [minX, minY, maxX, maxY, pctChanged] using Native C++. */
    public static int[] updateMotion(Bitmap curr) {
        if (curr == null) return new int[]{0, 0, 0, 0, 0};
        int[] box = new int[]{0, 0, 0, 0, 0};
        if (prevFrame != null && NativeCv.isLoaded()) {
            box = NativeCv.safeMotionBox(prevFrame, curr);
        }
        try {
            if (prevFrame != null && prevFrame != curr) prevFrame.recycle();
            prevFrame = curr.copy(Bitmap.Config.ARGB_8888, false);
        } catch (Throwable ignored) {
            prevFrame = null;
        }
        return box;
    }

    /** Quick diff % against a saved pre-action frame. */
    public static float screenDiffPercent(Bitmap before, Bitmap after) {
        if (before == null || after == null) return -1f;
        return NativeCv.safeDiffPercent(before, after);
    }

    /** Object Vision: template match via Native C++ returning [x, y, sadScore]. */
    public static int[] findObjectTemplate(Bitmap screen, Bitmap templ) {
        if (!NativeCv.isLoaded() || screen == null || templ == null) return new int[]{-1, -1, 999999};
        try {
            return NativeCv.findTemplate(screen, templ, 6);
        } catch (Throwable e) {
            return new int[]{-1, -1, 999999};
        }
    }

    /** Combined hybrid map: Shizuku uiautomator first, ML Kit OCR fallback/boost. */
    public static String bestUiMap(int maxItems) {
        String map = ActionEngine.uiMap(maxItems);
        if (map != null && map.length() >= 80) return map;
        Bitmap bmp = ActionEngine.captureBitmap();
        if (bmp == null) return map == null ? "" : map;
        try {
            String ocr = ocrUiMap(bmp, maxItems);
            return ocr.isEmpty() ? (map == null ? "" : map) : ocr;
        } finally {
            try { bmp.recycle(); } catch (Throwable ignored) {}
        }
    }
}
