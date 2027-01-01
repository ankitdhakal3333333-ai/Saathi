package com.saathi.app;

import android.graphics.Bitmap;

/**
 * Layer 3: Safe JNI wrapper for Native NDK + C++ CV engine (libsaathi_cv.so).
 */
public class NativeCv {
    private static boolean loaded = false;

    static {
        try {
            System.loadLibrary("saathi_cv");
            loaded = true;
        } catch (Throwable ignored) {
            loaded = false;
        }
    }

    public static boolean isLoaded() {
        return loaded;
    }

    public static native float frameDiffPercent(Bitmap prev, Bitmap curr, int step);
    public static native int[] detectMotionBox(Bitmap prev, Bitmap curr, int step, int thresh);
    public static native float colorBarRatio(Bitmap bmp, int x1, int y1, int x2, int y2, int r, int g, int b, int tol);
    public static native int[] findTemplate(Bitmap screen, Bitmap templ, int step);

    public static float safeDiffPercent(Bitmap prev, Bitmap curr) {
        if (!loaded || prev == null || curr == null) return -1f;
        try { return frameDiffPercent(prev, curr, 8); } catch (Throwable e) { return -1f; }
    }

    public static int[] safeMotionBox(Bitmap prev, Bitmap curr) {
        if (!loaded || prev == null || curr == null) return new int[]{0, 0, 0, 0, 0};
        try { return detectMotionBox(prev, curr, 8, 42); } catch (Throwable e) { return new int[]{0, 0, 0, 0, 0}; }
    }
}
