package __PKG__;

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
import android.widget.LinearLayout;
import android.widget.TextView;

public class FloatingHud {
    private final Context ctx;
    private final WindowManager wm;
    private final Handler main = new Handler(Looper.getMainLooper());
    private final Runnable onStop;
    private LinearLayout root;
    private TextView statusView;
    private WindowManager.LayoutParams lp;

    public FloatingHud(Context ctx, Runnable onStop) {
        this.ctx = ctx.getApplicationContext();
        this.wm = (WindowManager) this.ctx.getSystemService(Context.WINDOW_SERVICE);
        this.onStop = onStop;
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
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M && !Settings.canDrawOverlays(ctx)) {
                return;
            }
            try {
                LinearLayout pill = new LinearLayout(ctx);
                pill.setOrientation(LinearLayout.HORIZONTAL);
                pill.setGravity(Gravity.CENTER_VERTICAL);
                pill.setPadding(dp(12), dp(8), dp(10), dp(8));

                GradientDrawable bg = new GradientDrawable();
                bg.setColor(Color.parseColor("#E6111827"));
                bg.setCornerRadius(dp(24));
                bg.setStroke(dp(1), Color.parseColor("#6638BDF8"));
                pill.setBackground(bg);

                View dot = new View(ctx);
                GradientDrawable dotBg = new GradientDrawable();
                dotBg.setShape(GradientDrawable.OVAL);
                dotBg.setColor(Color.parseColor("#38BDF8"));
                dot.setBackground(dotBg);
                LinearLayout.LayoutParams dotLp = new LinearLayout.LayoutParams(dp(8), dp(8));
                dotLp.setMargins(0, 0, dp(8), 0);
                pill.addView(dot, dotLp);

                statusView = new TextView(ctx);
                statusView.setText(initialText);
                statusView.setTextColor(Color.WHITE);
                statusView.setTextSize(TypedValue.COMPLEX_UNIT_SP, 12);
                statusView.setSingleLine(true);
                statusView.setEllipsize(TextUtils.TruncateAt.END);
                statusView.setMaxWidth(dp(185));
                pill.addView(statusView);

                TextView stopBtn = new TextView(ctx);
                stopBtn.setText(" ■ ");
                stopBtn.setTextColor(Color.parseColor("#F87171"));
                stopBtn.setTextSize(TypedValue.COMPLEX_UNIT_SP, 13);
                stopBtn.setPadding(dp(8), dp(2), dp(2), dp(2));
                stopBtn.setOnClickListener(v -> {
                    if (onStop != null) onStop.run();
                });
                pill.addView(stopBtn);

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
                lp.x = dp(12);
                lp.y = dp(90);

                pill.setOnTouchListener(new View.OnTouchListener() {
                    int initX, initY;
                    float downX, downY;
                    @Override
                    public boolean onTouch(View v, MotionEvent e) {
                        if (e.getAction() == MotionEvent.ACTION_DOWN) {
                            initX = lp.x;
                            initY = lp.y;
                            downX = e.getRawX();
                            downY = e.getRawY();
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

                wm.addView(pill, lp);
                root = pill;
            } catch (Throwable ignored) {}
        });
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
            }
        });
    }
}
