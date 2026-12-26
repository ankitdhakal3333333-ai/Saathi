package com.ankit.saathi;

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

    @Override public void onAccessibilityEvent(AccessibilityEvent event) {}
    @Override public void onInterrupt() {}

    @Override
    public void onDestroy() {
        instance = null;
        super.onDestroy();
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
        if (!label.isEmpty()) {
            if (node.isEditable()) sb.append("[INPUT] ");
            else if (node.isClickable()) sb.append("[BTN] ");
            sb.append(label).append("\n");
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
                if (curr.isClickable()) return curr.performAction(AccessibilityNodeInfo.ACTION_CLICK);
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
