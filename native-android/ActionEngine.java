package com.saathi.app;

import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.content.pm.ResolveInfo;
import android.graphics.Bitmap;

import java.util.List;

/**
 * Layer 4: Unified Shizuku-first Action Engine (Accessibility-free primary control).
 */
public class ActionEngine {
    public static boolean isShizukuActive() {
        return ShizukuCore.isReady();
    }

    public static boolean tap(int x, int y) {
        if (ShizukuCore.isReady()) {
            ShizukuCore.execFast("input tap " + x + " " + y);
            return true;
        }
        AgentAccessibilityService acc = AgentAccessibilityService.instance;
        return acc != null && acc.tapXY(x, y);
    }

    public static boolean longPress(int x, int y, long ms) {
        if (ShizukuCore.isReady()) {
            ShizukuCore.execFast("input swipe " + x + " " + y + " " + x + " " + y + " " + Math.max(300L, ms));
            return true;
        }
        AgentAccessibilityService acc = AgentAccessibilityService.instance;
        return acc != null && acc.longPressXY(x, y, ms);
    }

    public static boolean doubleTap(int x, int y) {
        if (ShizukuCore.isReady()) {
            ShizukuCore.execFast("input tap " + x + " " + y + "; sleep 0.08; input tap " + x + " " + y);
            return true;
        }
        AgentAccessibilityService acc = AgentAccessibilityService.instance;
        return acc != null && acc.doubleTapXY(x, y);
    }

    public static boolean swipe(int x1, int y1, int x2, int y2, long ms) {
        if (ShizukuCore.isReady()) {
            ShizukuCore.execFast("input swipe " + x1 + " " + y1 + " " + x2 + " " + y2 + " " + Math.max(80L, ms));
            return true;
        }
        AgentAccessibilityService acc = AgentAccessibilityService.instance;
        return acc != null && acc.swipe(x1, y1, x2, y2, ms);
    }

    public static boolean scroll(String direction) {
        if ("up".equalsIgnoreCase(direction)) return swipe(540, 500, 540, 1550, 280);
        if ("left".equalsIgnoreCase(direction)) return swipe(880, 1100, 180, 1100, 260);
        if ("right".equalsIgnoreCase(direction)) return swipe(180, 1100, 880, 1100, 260);
        return swipe(540, 1550, 540, 500, 280);
    }

    public static boolean keyevent(int code) {
        if (ShizukuCore.isReady()) {
            ShizukuCore.execFast("input keyevent " + code);
            return true;
        }
        return false;
    }

    public static boolean back() {
        if (keyevent(4)) return true;
        AgentAccessibilityService acc = AgentAccessibilityService.instance;
        return acc != null && acc.performGlobalAction(android.accessibilityservice.AccessibilityService.GLOBAL_ACTION_BACK);
    }

    public static boolean home() {
        if (keyevent(3)) return true;
        AgentAccessibilityService acc = AgentAccessibilityService.instance;
        return acc != null && acc.performGlobalAction(android.accessibilityservice.AccessibilityService.GLOBAL_ACTION_HOME);
    }

    public static boolean pressEnter() {
        if (keyevent(66)) return true;
        AgentAccessibilityService acc = AgentAccessibilityService.instance;
        return acc != null && acc.pressEnter();
    }

    public static boolean backspace() {
        if (keyevent(67)) return true;
        AgentAccessibilityService acc = AgentAccessibilityService.instance;
        return acc != null && acc.backspaceFocused();
    }

    public static boolean typeText(String text) {
        if (text == null || text.isEmpty()) return false;
        if (ShizukuCore.isReady()) {
            String esc = text.replace("\\", "\\\\").replace("\"", "\\\"").replace(" ", "%s").replace("&", "\\&");
            ShizukuCore.execFast("input text \"" + esc + "\"");
            return true;
        }
        AgentAccessibilityService acc = AgentAccessibilityService.instance;
        return acc != null && acc.typeIntoFocused(text);
    }

    public static boolean openPackage(Context ctx, String pkg) {
        if (pkg == null || pkg.isEmpty()) return false;
        if (ShizukuCore.isReady()) {
            ShizukuCore.execFast("monkey -p " + pkg + " -c android.intent.category.LAUNCHER 1 >/dev/null 2>&1");
            return true;
        }
        try {
            Intent i = ctx.getPackageManager().getLaunchIntentForPackage(pkg);
            if (i != null) {
                i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                ctx.startActivity(i);
                return true;
            }
        } catch (Throwable ignored) {}
        return false;
    }

    public static boolean openAppByName(Context ctx, String name) {
        if (name == null || name.trim().isEmpty()) return false;
        String q = name.trim().toLowerCase();
        PackageManager pm = ctx.getPackageManager();
        Intent main = new Intent(Intent.ACTION_MAIN, null);
        main.addCategory(Intent.CATEGORY_LAUNCHER);
        List<ResolveInfo> apps = pm.queryIntentActivities(main, 0);
        String bestPkg = null;
        for (ResolveInfo ri : apps) {
            String label = String.valueOf(ri.loadLabel(pm)).toLowerCase();
            String pkg = ri.activityInfo.packageName;
            if (label.equals(q) || pkg.equalsIgnoreCase(q)) { bestPkg = pkg; break; }
            if (bestPkg == null && (label.contains(q) || pkg.toLowerCase().contains(q))) bestPkg = pkg;
        }
        return bestPkg != null && openPackage(ctx, bestPkg);
    }

    public static String uiMap(int maxItems) {
        if (ShizukuCore.isReady()) {
            String m = ShizukuCore.uiMap(maxItems);
            if (m != null && !m.isEmpty()) return m;
        }
        AgentAccessibilityService acc = AgentAccessibilityService.instance;
        return acc != null ? acc.getUiMap(maxItems) : "";
    }

    public static Bitmap captureBitmap() {
        return ShizukuCore.screenshotBitmap();
    }

    public static String captureBase64(int maxW, int quality) {
        return ShizukuCore.screenshotJpegBase64(maxW, quality);
    }

    public static String shell(String cmd) {
        return ShizukuCore.execFast(cmd);
    }
}
