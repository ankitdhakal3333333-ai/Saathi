package com.saathi.app;

import android.accessibilityservice.AccessibilityService;
import android.accessibilityservice.GestureDescription;
import android.content.ClipData;
import android.content.ClipboardManager;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.content.pm.ResolveInfo;
import android.graphics.Bitmap;
import android.graphics.Path;
import android.graphics.Rect;
import android.hardware.HardwareBuffer;
import android.os.Build;
import android.os.Bundle;
import android.util.Base64;
import android.view.Display;
import android.view.accessibility.AccessibilityEvent;
import android.view.accessibility.AccessibilityNodeInfo;

import java.io.ByteArrayOutputStream;
import java.util.List;
import java.util.Locale;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicReference;

public class AgentAccessibilityService extends AccessibilityService {
    public static volatile AgentAccessibilityService instance = null;

    @Override
    protected void onServiceConnected() {
        super.onServiceConnected();
        instance = this;
    }

    @Override
    public void onAccessibilityEvent(AccessibilityEvent event) {}

    @Override
    public void onInterrupt() {}

    @Override
    public void onDestroy() {
        if (instance == this) instance = null;
        super.onDestroy();
    }

    public String getCurrentPackage() {
        AccessibilityNodeInfo root = getRootInActiveWindow();
        if (root == null || root.getPackageName() == null) return "";
        return root.getPackageName().toString();
    }

    public String getUiMap(int maxNodes) {
        AccessibilityNodeInfo root = getRootInActiveWindow();
        if (root == null) return "(no active window)";
        StringBuilder sb = new StringBuilder();
        CharSequence pkg = root.getPackageName();
        sb.append("PKG: ").append(pkg != null ? pkg : "unknown").append("\n");
        int[] count = new int[]{0};
        walkNode(root, sb, count, maxNodes, 0);
        return sb.toString().trim();
    }

    private void walkNode(AccessibilityNodeInfo node, StringBuilder sb, int[] count, int maxNodes, int depth) {
        if (node == null || count[0] >= maxNodes || depth > 24) return;
        CharSequence txt = node.getText();
        CharSequence desc = node.getContentDescription();
        String viewId = node.getViewIdResourceName();
        boolean clickable = node.isClickable();
        boolean editable = node.isEditable();
        boolean focused = node.isFocused();

        boolean hasLabel = (txt != null && txt.toString().trim().length() > 0)
                || (desc != null && desc.toString().trim().length() > 0);
        if (node.isVisibleToUser() && (hasLabel || clickable || editable || focused)) {
            Rect r = new Rect();
            node.getBoundsInScreen(r);
            if (r.width() > 0 && r.height() > 0) {
                String label = hasLabel
                        ? (txt != null && txt.toString().trim().length() > 0 ? txt.toString() : desc.toString())
                        : "";
                label = label.replace("\n", " ").replaceAll("\\s+", " ").trim();
                if (label.length() > 48) label = label.substring(0, 48) + "...";

                sb.append("@(").append(r.centerX()).append(",").append(r.centerY()).append(")");
                if (focused) sb.append(" [FOCUSED]");
                if (editable) sb.append(" [EDIT]");
                if (clickable) sb.append(" [CLICK]");
                if (!label.isEmpty()) sb.append(" \"").append(label).append("\"");
                if (viewId != null && viewId.contains("/")) {
                    sb.append(" id=").append(viewId.substring(viewId.indexOf("/") + 1));
                }
                sb.append("\n");
                count[0]++;
            }
        }
        int n = node.getChildCount();
        for (int i = 0; i < n; i++) {
            walkNode(node.getChild(i), sb, count, maxNodes, depth + 1);
        }
    }

    public String takeScreenshotBase64() {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.R) return null;
        final AtomicReference<String> ref = new AtomicReference<>(null);
        final CountDownLatch latch = new CountDownLatch(1);
        try {
            takeScreenshot(Display.DEFAULT_DISPLAY, getMainExecutor(), new TakeScreenshotCallback() {
                @Override
                public void onSuccess(ScreenshotResult result) {
                    HardwareBuffer hb = null;
                    try {
                        hb = result.getHardwareBuffer();
                        Bitmap hw = Bitmap.wrapHardwareBuffer(hb, result.getColorSpace());
                        if (hw != null) {
                            Bitmap sw = hw.copy(Bitmap.Config.ARGB_8888, false);
                            hw.recycle();
                            if (sw != null) {
                                int maxW = 720;
                                Bitmap out = sw;
                                if (sw.getWidth() > maxW) {
                                    int h = (int) ((long) sw.getHeight() * maxW / sw.getWidth());
                                    out = Bitmap.createScaledBitmap(sw, maxW, Math.max(1, h), true);
                                    sw.recycle();
                                }
                                ByteArrayOutputStream baos = new ByteArrayOutputStream();
                                out.compress(Bitmap.CompressFormat.JPEG, 60, baos);
                                out.recycle();
                                ref.set(Base64.encodeToString(baos.toByteArray(), Base64.NO_WRAP));
                            }
                        }
                    } catch (Throwable ignored) {
                    } finally {
                        if (hb != null) hb.close();
                        latch.countDown();
                    }
                }

                @Override
                public void onFailure(int errorCode) {
                    latch.countDown();
                }
            });
            latch.await(2500, TimeUnit.MILLISECONDS);
        } catch (Throwable ignored) {}
        return ref.get();
    }

    public boolean tapXY(int x, int y) {
        if (x < 0 || y < 0) return false;
        Path p = new Path();
        p.moveTo(x, y);
        GestureDescription g = new GestureDescription.Builder()
                .addStroke(new GestureDescription.StrokeDescription(p, 0, 80))
                .build();
        return dispatchGesture(g, null, null);
    }

    public boolean swipe(int x1, int y1, int x2, int y2, long durationMs) {
        Path p = new Path();
        p.moveTo(x1, y1);
        p.lineTo(x2, y2);
        GestureDescription g = new GestureDescription.Builder()
                .addStroke(new GestureDescription.StrokeDescription(p, 0, Math.max(80, durationMs)))
                .build();
        return dispatchGesture(g, null, null);
    }

    public boolean longPressXY(int x, int y, long durationMs) {
        if (x < 0 || y < 0) return false;
        long ms = Math.max(400, Math.min(durationMs, 2500));
        Path p = new Path();
        p.moveTo(x, y);
        GestureDescription g = new GestureDescription.Builder()
                .addStroke(new GestureDescription.StrokeDescription(p, 0, ms))
                .build();
        return dispatchGesture(g, null, null);
    }

    public boolean doubleTapXY(int x, int y) {
        if (x < 0 || y < 0) return false;
        Path p1 = new Path();
        p1.moveTo(x, y);
        Path p2 = new Path();
        p2.moveTo(x, y);
        GestureDescription g = new GestureDescription.Builder()
                .addStroke(new GestureDescription.StrokeDescription(p1, 0, 60))
                .addStroke(new GestureDescription.StrokeDescription(p2, 110, 60))
                .build();
        return dispatchGesture(g, null, null);
    }

    public boolean pressEnter() {
        AccessibilityNodeInfo target = findFocusedEditable(getRootInActiveWindow());
        if (target != null && Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
            if (target.performAction(AccessibilityNodeInfo.AccessibilityAction.ACTION_IME_ENTER.getId())) {
                return true;
            }
        }
        return appendTextIntoFocused("\n");
    }

    public boolean backspaceFocused() {
        AccessibilityNodeInfo target = findFocusedEditable(getRootInActiveWindow());
        if (target == null) return false;
        CharSequence existing = target.getText();
        String cur = existing != null ? existing.toString() : "";
        if (cur.isEmpty()) return true;
        String next = cur.substring(0, cur.length() - 1);
        Bundle args = new Bundle();
        args.putCharSequence(AccessibilityNodeInfo.ACTION_ARGUMENT_SET_TEXT_CHARSEQUENCE, next);
        boolean ok = target.performAction(AccessibilityNodeInfo.ACTION_SET_TEXT, args);
        if (ok) {
            Bundle sel = new Bundle();
            sel.putInt(AccessibilityNodeInfo.ACTION_ARGUMENT_SELECTION_START_INT, next.length());
            sel.putInt(AccessibilityNodeInfo.ACTION_ARGUMENT_SELECTION_END_INT, next.length());
            target.performAction(AccessibilityNodeInfo.ACTION_SET_SELECTION, sel);
        }
        return ok;
    }

    public boolean clearFocused() {
        AccessibilityNodeInfo target = findFocusedEditable(getRootInActiveWindow());
        if (target == null) return false;
        Bundle args = new Bundle();
        args.putCharSequence(AccessibilityNodeInfo.ACTION_ARGUMENT_SET_TEXT_CHARSEQUENCE, "");
        return target.performAction(AccessibilityNodeInfo.ACTION_SET_TEXT, args);
    }

    public boolean scroll(boolean down) {
        AccessibilityNodeInfo root = getRootInActiveWindow();
        int h = getResources().getDisplayMetrics().heightPixels;
        int w = getResources().getDisplayMetrics().widthPixels;
        if (w > 0 && h > 0) {
            int cx = w / 2;
            int y1 = down ? (int) (h * 0.72f) : (int) (h * 0.30f);
            int y2 = down ? (int) (h * 0.28f) : (int) (h * 0.75f);
            if (swipe(cx, y1, cx, y2, 320)) return true;
        }
        return root != null && tryScrollNode(root, down);
    }

    private boolean tryScrollNode(AccessibilityNodeInfo node, boolean down) {
        if (node == null) return false;
        if (node.isScrollable()) {
            return node.performAction(down
                    ? AccessibilityNodeInfo.ACTION_SCROLL_FORWARD
                    : AccessibilityNodeInfo.ACTION_SCROLL_BACKWARD);
        }
        for (int i = 0; i < node.getChildCount(); i++) {
            if (tryScrollNode(node.getChild(i), down)) return true;
        }
        return false;
    }

    public boolean clickByText(String target) {
        if (target == null || target.trim().isEmpty()) return false;
        AccessibilityNodeInfo root = getRootInActiveWindow();
        if (root == null) return false;
        String q = target.trim().toLowerCase(Locale.ROOT);
        AccessibilityNodeInfo match = findNodeByText(root, q, true);
        if (match == null) match = findNodeByText(root, q, false);
        if (match == null) return false;

        AccessibilityNodeInfo cur = match;
        for (int i = 0; i < 4 && cur != null; i++) {
            if (cur.isClickable()) {
                if (cur.performAction(AccessibilityNodeInfo.ACTION_CLICK)) return true;
            }
            cur = cur.getParent();
        }
        Rect r = new Rect();
        match.getBoundsInScreen(r);
        return tapXY(r.centerX(), r.centerY());
    }

    private AccessibilityNodeInfo findNodeByText(AccessibilityNodeInfo node, String q, boolean exact) {
        if (node == null) return null;
        if (node.isVisibleToUser()) {
            CharSequence t = node.getText();
            CharSequence d = node.getContentDescription();
            if (t != null) {
                String s = t.toString().trim().toLowerCase(Locale.ROOT);
                if (exact ? s.equals(q) : s.contains(q)) return node;
            }
            if (d != null) {
                String s = d.toString().trim().toLowerCase(Locale.ROOT);
                if (exact ? s.equals(q) : s.contains(q)) return node;
            }
        }
        for (int i = 0; i < node.getChildCount(); i++) {
            AccessibilityNodeInfo hit = findNodeByText(node.getChild(i), q, exact);
            if (hit != null) return hit;
        }
        return null;
    }

    private AccessibilityNodeInfo findFocusedEditable(AccessibilityNodeInfo root) {
        if (root == null) return null;
        AccessibilityNodeInfo f = root.findFocus(AccessibilityNodeInfo.FOCUS_INPUT);
        if (f != null && f.isEditable()) return f;
        return findFirstEditable(root);
    }

    private AccessibilityNodeInfo findFirstEditable(AccessibilityNodeInfo node) {
        if (node == null) return null;
        if (node.isEditable() && node.isVisibleToUser()) return node;
        for (int i = 0; i < node.getChildCount(); i++) {
            AccessibilityNodeInfo hit = findFirstEditable(node.getChild(i));
            if (hit != null) return hit;
        }
        return null;
    }

    public boolean typeIntoFocused(String text) {
        AccessibilityNodeInfo root = getRootInActiveWindow();
        AccessibilityNodeInfo target = findFocusedEditable(root);
        if (target == null) return false;
        Bundle args = new Bundle();
        args.putCharSequence(AccessibilityNodeInfo.ACTION_ARGUMENT_SET_TEXT_CHARSEQUENCE, text);
        return target.performAction(AccessibilityNodeInfo.ACTION_SET_TEXT, args);
    }

    public boolean appendTextIntoFocused(String text) {
        AccessibilityNodeInfo root = getRootInActiveWindow();
        AccessibilityNodeInfo target = findFocusedEditable(root);
        if (target == null) return false;
        CharSequence existing = target.getText();
        String base = existing != null ? existing.toString() : "";
        String combined = base + text;
        Bundle args = new Bundle();
        args.putCharSequence(AccessibilityNodeInfo.ACTION_ARGUMENT_SET_TEXT_CHARSEQUENCE, combined);
        boolean ok = target.performAction(AccessibilityNodeInfo.ACTION_SET_TEXT, args);
        if (ok) {
            Bundle sel = new Bundle();
            sel.putInt(AccessibilityNodeInfo.ACTION_ARGUMENT_SELECTION_START_INT, combined.length());
            sel.putInt(AccessibilityNodeInfo.ACTION_ARGUMENT_SELECTION_END_INT, combined.length());
            target.performAction(AccessibilityNodeInfo.ACTION_SET_SELECTION, sel);
        }
        return ok;
    }

    public boolean pasteIntoFocused(Context ctx, String text) {
        try {
            ClipboardManager cm = (ClipboardManager) ctx.getSystemService(Context.CLIPBOARD_SERVICE);
            if (cm != null) cm.setPrimaryClip(ClipData.newPlainText("saathi", text));
        } catch (Throwable ignored) {}
        AccessibilityNodeInfo root = getRootInActiveWindow();
        AccessibilityNodeInfo target = findFocusedEditable(root);
        if (target == null) return false;
        return target.performAction(AccessibilityNodeInfo.ACTION_PASTE);
    }

    public boolean goBack() {
        return performGlobalAction(GLOBAL_ACTION_BACK);
    }

    public boolean goHome() {
        return performGlobalAction(GLOBAL_ACTION_HOME);
    }

    public String openAppByName(Context ctx, String name) {
        if (name == null || name.trim().isEmpty()) return "Empty app name";
        String q = name.trim().toLowerCase(Locale.ROOT);
        PackageManager pm = ctx.getPackageManager();
        Intent main = new Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_LAUNCHER);
        List<ResolveInfo> apps = pm.queryIntentActivities(main, 0);
        String bestPkg = null;
        String bestLabel = null;
        for (ResolveInfo ri : apps) {
            String label = ri.loadLabel(pm).toString();
            String pkg = ri.activityInfo.packageName;
            String lLow = label.toLowerCase(Locale.ROOT);
            String pLow = pkg.toLowerCase(Locale.ROOT);
            if (lLow.equals(q) || pLow.equals(q)) {
                bestPkg = pkg;
                bestLabel = label;
                break;
            }
            if (bestPkg == null && (lLow.contains(q) || pLow.contains(q))) {
                bestPkg = pkg;
                bestLabel = label;
            }
        }
        if (bestPkg == null) return "App not found: " + name;
        if (ShizukuBridge.openPackage(bestPkg)) return "Opened " + bestLabel + " (ADB)";
        Intent launch = pm.getLaunchIntentForPackage(bestPkg);
        if (launch == null) return "Cannot launch: " + bestLabel;
        launch.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_RESET_TASK_IF_NEEDED);
        try {
            ctx.startActivity(launch);
            return "Opened " + bestLabel;
        } catch (Throwable e) {
            return "Launch blocked by Android (" + bestLabel + "): " + e.getClass().getSimpleName();
        }
    }
}
