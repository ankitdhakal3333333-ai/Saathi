// Floating HUD controller for displaying agent status and interactive controls.
package com.saathi.app;

import android.content.Context;
import android.graphics.Color;
import android.graphics.PixelFormat;
import android.graphics.drawable.GradientDrawable;
import android.os.Build;
import android.os.Handler;
import android.os.Looper;
import android.provider.Settings;
import android.text.TextUtils;
import android.util.TypedValue;
import android.view.Gravity;
import android.view.MotionEvent;
import android.view.View;
import android.view.WindowManager;
import android.widget.EditText;
import android.widget.LinearLayout;
import android.widget.TextView;

public class FloatingHud {
    public interface Listener {
        void onCommand(String text);
        void onMic();
        void onStopTask();
        void onPowerOff();
    }

    private final Context ctx;
    private final WindowManager wm;
    private final Handler main = new Handler(Looper.getMainLooper());
    private final Listener listener;

    private LinearLayout root;
    private LinearLayout inputRow;
    private TextView statusView;
    private EditText inputBox;
    private WindowManager.LayoutParams lp;
    private boolean expanded = false;

    public FloatingHud(Context ctx, Listener listener) {
        this.ctx = ctx.getApplicationContext();
        this.wm = (WindowManager) this.ctx.getSystemService(Context.WINDOW_SERVICE);
        this.listener = listener;
    }

    private int dp(int v) {
        return (int) TypedValue.applyDimension(
                TypedValue.COMPLEX_UNIT_DIP, v, ctx.getResources().getDisplayMetrics());
    }

    public void show(final String initialText) {
        main.post(() -> {
            if (root != null) {
                if (statusView != null) statusView.setText(initialText);
                return;
            }
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M && !Settings.canDrawOverlays(ctx)) return;
            try {
                LinearLayout container = new LinearLayout(ctx);
                container.setOrientation(LinearLayout.VERTICAL);

                GradientDrawable bg = new GradientDrawable();
                bg.setColor(Color.parseColor("#EB0F172A"));
                bg.setCornerRadius(dp(18));
                bg.setStroke(dp(1), Color.parseColor("#7738BDF8"));
                container.setBackground(bg);
                container.setPadding(dp(10), dp(7), dp(10), dp(7));

                LinearLayout top = new LinearLayout(ctx);
                top.setOrientation(LinearLayout.HORIZONTAL);
                top.setGravity(Gravity.CENTER_VERTICAL);

                View dot = new View(ctx);
                GradientDrawable dotBg = new GradientDrawable();
                dotBg.setShape(GradientDrawable.OVAL);
                dotBg.setColor(Color.parseColor("#38BDF8"));
                dot.setBackground(dotBg);
                LinearLayout.LayoutParams dotLp = new LinearLayout.LayoutParams(dp(8), dp(8));
                dotLp.setMargins(0, 0, dp(7), 0);
                top.addView(dot, dotLp);

                statusView = new TextView(ctx);
                statusView.setText(initialText);
                statusView.setTextColor(Color.WHITE);
                statusView.setTextSize(TypedValue.COMPLEX_UNIT_SP, 12);
                statusView.setSingleLine(true);
                statusView.setEllipsize(TextUtils.TruncateAt.END);
                statusView.setMaxWidth(dp(180));
                statusView.setOnClickListener(v -> toggleExpand());
                top.addView(statusView);

                TextView micBtn = makeIconBtn("🎤", "#38BDF8", v -> {
                    if (listener != null) listener.onMic();
                });
                TextView stopBtn = makeIconBtn("■", "#FBBF24", v -> {
                    if (listener != null) listener.onStopTask();
                });
                TextView offBtn = makeIconBtn("✕", "#F87171", v -> {
                    if (listener != null) listener.onPowerOff();
                });
                top.addView(micBtn);
                top.addView(stopBtn);
                top.addView(offBtn);
                container.addView(top);

                inputRow = new LinearLayout(ctx);
                inputRow.setOrientation(LinearLayout.HORIZONTAL);
                inputRow.setGravity(Gravity.CENTER_VERTICAL);
                inputRow.setVisibility(View.GONE);
                LinearLayout.LayoutParams rowLp = new LinearLayout.LayoutParams(
                        LinearLayout.LayoutParams.WRAP_CONTENT, LinearLayout.LayoutParams.WRAP_CONTENT);
                rowLp.setMargins(0, dp(6), 0, 0);

                inputBox = new EditText(ctx);
                inputBox.setHint("Next command...");
                inputBox.setHintTextColor(Color.parseColor("#94A3B8"));
                inputBox.setTextColor(Color.WHITE);
                inputBox.setTextSize(TypedValue.COMPLEX_UNIT_SP, 12);
                inputBox.setSingleLine(true);
                inputBox.setBackgroundColor(Color.parseColor("#1E293B"));
                inputBox.setPadding(dp(8), dp(6), dp(8), dp(6));
                LinearLayout.LayoutParams edLp = new LinearLayout.LayoutParams(dp(190), LinearLayout.LayoutParams.WRAP_CONTENT);
                inputRow.addView(inputBox, edLp);

                TextView sendBtn = makeIconBtn(" ➤ ", "#22C55E", v -> {
                    String cmd = inputBox.getText().toString().trim();
                    if (!cmd.isEmpty() && listener != null) {
                        inputBox.setText("");
                        collapse();
                        listener.onCommand(cmd);
                    }
                });
                inputRow.addView(sendBtn);
                container.addView(inputRow, rowLp);

                int type = Build.VERSION.SDK_INT >= Build.VERSION_CODES.O
                        ? WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY
                        : WindowManager.LayoutParams.TYPE_PHONE;

                lp = new WindowManager.LayoutParams(
                        WindowManager.LayoutParams.WRAP_CONTENT,
                        WindowManager.LayoutParams.WRAP_CONTENT,
                        type,
                        WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE
                                | WindowManager.LayoutParams.FLAG_LAYOUT_IN_SCREEN,
                        PixelFormat.TRANSLUCENT);
                lp.gravity = Gravity.TOP | Gravity.START;
                lp.x = dp(10);
                lp.y = dp(86);

                top.setOnTouchListener(new View.OnTouchListener() {
                    int initX, initY;
                    float downX, downY;
                    @Override
                    public boolean onTouch(View v, MotionEvent e) {
                        if (e.getAction() == MotionEvent.ACTION_DOWN) {
                            initX = lp.x; initY = lp.y;
                            downX = e.getRawX(); downY = e.getRawY();
                            return false;
                        } else if (e.getAction() == MotionEvent.ACTION_MOVE) {
                            lp.x = initX + (int) (e.getRawX() - downX);
                            lp.y = initY + (int) (e.getRawY() - downY);
                            try { wm.updateViewLayout(root, lp); } catch (Throwable ignored) {}
                            return true;
                        }
                        return false;
                    }
                });

                wm.addView(container, lp);
                root = container;
            } catch (Throwable ignored) {}
        });
    }

    private TextView makeIconBtn(String txt, String color, View.OnClickListener click) {
        TextView tv = new TextView(ctx);
        tv.setText(txt);
        tv.setTextColor(Color.parseColor(color));
        tv.setTextSize(TypedValue.COMPLEX_UNIT_SP, 13);
        tv.setPadding(dp(7), dp(2), dp(3), dp(2));
        tv.setOnClickListener(click);
        return tv;
    }

    private void toggleExpand() {
        if (expanded) collapse(); else expand();
    }

    private void expand() {
        if (root == null || inputRow == null) return;
        expanded = true;
        inputRow.setVisibility(View.VISIBLE);
        lp.flags &= ~WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE;
        try { wm.updateViewLayout(root, lp); } catch (Throwable ignored) {}
        inputBox.requestFocus();
    }

    private void collapse() {
        if (root == null || inputRow == null) return;
        expanded = false;
        inputRow.setVisibility(View.GONE);
        lp.flags |= WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE;
        try { wm.updateViewLayout(root, lp); } catch (Throwable ignored) {}
    }

    public void update(final String text) {
        main.post(() -> {
            if (statusView != null) statusView.setText(text);
        });
    }

    public void hide() {
        main.post(() -> {
            if (root != null) {
                try { wm.removeView(root); } catch (Throwable ignored) {}
                root = null;
                statusView = null;
                inputRow = null;
                inputBox = null;
                expanded = false;
            }
        });
    }
}
