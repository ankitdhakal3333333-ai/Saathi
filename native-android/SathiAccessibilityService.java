package com.ankit.saathi;





import android.os.Build;
import android.graphics.Rect;
import android.graphics.Path;
import android.accessibilityservice.GestureDescription;
import android.accessibilityservice.AccessibilityService;
import android.content.ClipData;
import android.content.ClipboardManager;
import android.content.Context;
import android.os.Bundle;
import android.view.accessibility.AccessibilityEvent;
import android.view.accessibility.AccessibilityNodeInfo;

import java.util.Locale;

public class SathiAccessibilityService extends AccessibilityService {
    public static volatile SathiAccessibilityService instance = null;

    @Override
    protected void onServiceConnected() {
        super.onServiceConnected();
        instance = this;
    }

    @Override public void onAccessibilityEvent(AccessibilityEvent event) { if (instance == null) instance = this; }
    @Override public void onInterrupt() {}

    @Override
    public void onDestroy() {
        if (instance == this) instance = null;
        super.onDestroy();
    }

    
    public boolean dismissShade() {
        try {
            if (Build.VERSION.SDK_INT >= 31) {
                return performGlobalAction(GLOBAL_ACTION_DISMISS_NOTIFICATION_SHADE);
            }
            return performGlobalAction(GLOBAL_ACTION_BACK);
        } catch (Exception ignored) { return false; }
    }

    public boolean tapXY(float x, float y) {
        if (Build.VERSION.SDK_INT < 24 || x < 0 || y < 0) return false;
        try {
            Path p = new Path();
            p.moveTo(x, y);
            GestureDescription.StrokeDescription sd = new GestureDescription.StrokeDescription(p, 0, 75);
            return dispatchGesture(new GestureDescription.Builder().addStroke(sd).build(), null, null);
        } catch (Exception ignored) { return false; }
    }

    private boolean tapNodeCenter(AccessibilityNodeInfo node) {
        if (Build.VERSION.SDK_INT < 24 || node == null) return false;
        try {
            Rect r = new Rect();
            node.getBoundsInScreen(r);
            if (r.isEmpty()) return false;
            Path p = new Path();
            p.moveTo(r.exactCenterX(), r.exactCenterY());
            GestureDescription.StrokeDescription sd = new GestureDescription.StrokeDescription(p, 0, 70);
            return dispatchGesture(new GestureDescription.Builder().addStroke(sd).build(), null, null);
        } catch (Exception ignored) { return false; }
    }

    public static boolean isConnected() { return instance != null; }

    public String getScreenSnapshot(int maxChars) {
        AccessibilityNodeInfo root = getRootInActiveWindow();
        if (root == null) return "";
        StringBuilder sb = new StringBuilder();
        try {
            CharSequence pkg = root.getPackageName();
            if (pkg != null) sb.append("[App: ").append(pkg).append("]\n");
            collectNodes(root, sb, maxChars);
        } catch (Exception ignored) {
        } finally {
            try { root.recycle(); } catch (Exception ignored) {}
        }
        String res = sb.toString().trim();
        return res.length() > maxChars ? res.substring(0, maxChars) + "..." : res;
    }

    private void collectNodes(AccessibilityNodeInfo node, StringBuilder sb, int maxChars) {
        if (node == null || sb.length() >= maxChars || !node.isVisibleToUser()) return;
        CharSequence text = node.getText();
        CharSequence desc = node.getContentDescription();
        String label = (text != null && text.length() > 0) ? text.toString().trim()
                : ((desc != null && desc.length() > 0) ? desc.toString().trim() : "");
        String vid = "";
        try {
            String fullId = node.getViewIdResourceName();
            if (fullId != null && fullId.contains("/")) vid = fullId.substring(fullId.lastIndexOf('/') + 1);
        } catch (Exception ignored) {}
        boolean interactive = node.isEditable() || node.isClickable();
        if (!label.isEmpty() || (interactive && !vid.isEmpty())) {
            if (node.isEditable()) sb.append("[INPUT]");
            else if (node.isClickable()) sb.append("[BTN]");
            else sb.append("[TXT]");
            if (node.isFocused()) sb.append("[FOCUSED]");
            if (!label.isEmpty()) sb.append(" ").append(label.replace("\n", " "));
            if (!vid.isEmpty()) sb.append(" [id=").append(vid).append("]");
            try {
                Rect r = new Rect();
                node.getBoundsInScreen(r);
                if (!r.isEmpty()) sb.append(" @(").append(r.centerX()).append(",").append(r.centerY()).append(")");
            } catch (Exception ignored) {}
            sb.append("\n");
        }
        for (int i = 0; i < node.getChildCount() && sb.length() < maxChars; i++) {
            AccessibilityNodeInfo c = node.getChild(i);
            if (c != null) {
                collectNodes(c, sb, maxChars);
                try { c.recycle(); } catch (Exception ignored) {}
            }
        }
    }

    public boolean clickByText(String query) {
        if (query == null || query.trim().isEmpty()) return false;
        AccessibilityNodeInfo root = getRootInActiveWindow();
        if (root == null) return false;
        String target = query.toLowerCase(Locale.US).trim();
        try { return clickRecursive(root, target); }
        finally { try { root.recycle(); } catch (Exception ignored) {} }
    }

    private boolean clickRecursive(AccessibilityNodeInfo node, String target) {
        if (node == null) return false;
        String ts = node.getText() != null ? node.getText().toString().toLowerCase(Locale.US) : "";
        String ds = node.getContentDescription() != null ? node.getContentDescription().toString().toLowerCase(Locale.US) : "";
        if ((ts.contains(target) || ds.contains(target)) && node.isVisibleToUser()) {
            AccessibilityNodeInfo curr = node;
            for (int depth = 0; depth < 5 && curr != null; depth++) {
                if (curr.isClickable()) { if (curr.performAction(AccessibilityNodeInfo.ACTION_CLICK)) return true; return tapNodeCenter(curr); }
                curr = curr.getParent();
            }
        }
        for (int i = 0; i < node.getChildCount(); i++) {
            AccessibilityNodeInfo c = node.getChild(i);
            if (c != null) {
                boolean ok = clickRecursive(c, target);
                try { c.recycle(); } catch (Exception ignored) {}
                if (ok) return true;
            }
        }
        return false;
    }

    public boolean typeIntoFocused(String text) {
        if (text == null) return false;
        AccessibilityNodeInfo root = getRootInActiveWindow();
        if (root == null) return false;
        try {
            AccessibilityNodeInfo target = root.findFocus(AccessibilityNodeInfo.FOCUS_INPUT);
            if (target == null || !target.isEditable()) target = findFirstEditable(root);
            if (target != null) {
                Bundle args = new Bundle();
                args.putCharSequence(AccessibilityNodeInfo.ACTION_ARGUMENT_SET_TEXT_CHARSEQUENCE, text);
                return target.performAction(AccessibilityNodeInfo.ACTION_SET_TEXT, args);
            }
            return false;
        } finally { try { root.recycle(); } catch (Exception ignored) {} }
    }

    
    public boolean appendTextIntoFocused(String text) {
        if (text == null) return false;
        AccessibilityNodeInfo root = getRootInActiveWindow();
        if (root == null) return false;
        AccessibilityNodeInfo target = root.findFocus(AccessibilityNodeInfo.FOCUS_INPUT);
        if (target == null) target = findEditableFocused(root);
        if (target == null) return false;
        try {
            String existing = "";
            if (!(android.os.Build.VERSION.SDK_INT >= 26 && target.isShowingHintText())) {
                CharSequence cur = target.getText();
                if (cur != null) existing = cur.toString();
            }
            android.os.Bundle args = new android.os.Bundle();
            args.putCharSequence(
                AccessibilityNodeInfo.ACTION_ARGUMENT_SET_TEXT_CHARSEQUENCE,
                existing + text
            );
            return target.performAction(AccessibilityNodeInfo.ACTION_SET_TEXT, args);
        } catch (Exception e) {
            return false;
        }
    }

    private AccessibilityNodeInfo findEditableFocused(AccessibilityNodeInfo node) {
        if (node == null) return null;
        if (node.isEditable() && node.isFocused()) return node;
        for (int i = 0; i < node.getChildCount(); i++) {
            AccessibilityNodeInfo found = findEditableFocused(node.getChild(i));
            if (found != null) return found;
        }
        return null;
    }

    public boolean pasteIntoFocused(Context ctx, String text) {
        try {
            ClipboardManager cm = (ClipboardManager) ctx.getSystemService(Context.CLIPBOARD_SERVICE);
            if (cm != null) cm.setPrimaryClip(ClipData.newPlainText("SathiAI Code", text));
        } catch (Exception ignored) {}
        AccessibilityNodeInfo root = getRootInActiveWindow();
        if (root == null) return false;
        try {
            AccessibilityNodeInfo target = root.findFocus(AccessibilityNodeInfo.FOCUS_INPUT);
            if (target == null || !target.isEditable()) target = findFirstEditable(root);
            if (target != null) {
                boolean ok = target.performAction(AccessibilityNodeInfo.ACTION_PASTE);
                if (!ok) {
                    Bundle args = new Bundle();
                    args.putCharSequence(AccessibilityNodeInfo.ACTION_ARGUMENT_SET_TEXT_CHARSEQUENCE, text);
                    ok = target.performAction(AccessibilityNodeInfo.ACTION_SET_TEXT, args);
                }
                return ok;
            }
            return false;
        } finally { try { root.recycle(); } catch (Exception ignored) {} }
    }

    private AccessibilityNodeInfo findFirstEditable(AccessibilityNodeInfo node) {
        if (node == null) return null;
        if (node.isEditable() && node.isVisibleToUser()) return node;
        for (int i = 0; i < node.getChildCount(); i++) {
            AccessibilityNodeInfo c = node.getChild(i);
            if (c != null) {
                AccessibilityNodeInfo found = findFirstEditable(c);
                if (found != null) return found;
                try { c.recycle(); } catch (Exception ignored) {}
            }
        }
        return null;
    }

    public boolean scroll(boolean down) {
        AccessibilityNodeInfo root = getRootInActiveWindow();
        if (root == null) return false;
        try { return scrollRecursive(root, down); }
        finally { try { root.recycle(); } catch (Exception ignored) {} }
    }

    private boolean scrollRecursive(AccessibilityNodeInfo node, boolean down) {
        if (node == null) return false;
        if (node.isScrollable()) {
            return node.performAction(down ? AccessibilityNodeInfo.ACTION_SCROLL_FORWARD : AccessibilityNodeInfo.ACTION_SCROLL_BACKWARD);
        }
        for (int i = 0; i < node.getChildCount(); i++) {
            AccessibilityNodeInfo c = node.getChild(i);
            if (c != null) {
                boolean ok = scrollRecursive(c, down);
                try { c.recycle(); } catch (Exception ignored) {}
                if (ok) return true;
            }
        }
        return false;
    }

    public boolean goBack() { return performGlobalAction(GLOBAL_ACTION_BACK); }
    public boolean goHome() { return performGlobalAction(GLOBAL_ACTION_HOME); }
    public boolean openRecents() { return performGlobalAction(GLOBAL_ACTION_RECENTS); }
}
