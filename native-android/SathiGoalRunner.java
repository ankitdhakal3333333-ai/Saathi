package com.ankit.saathi;

public class SathiGoalRunner {
    public interface Callback {
        void onStatus(String title, String body);
        String askNextStep(String goal, int step, int maxSteps, String screen, String history) throws Exception;
        String executeActionLine(String line);
    }

    private volatile boolean cancelled = false;

    public void cancel() { cancelled = true; }

    public void runGoal(String goal, int maxSteps, Callback cb) {
        cancelled = false;
        new Thread(() -> {
            StringBuilder history = new StringBuilder();
            for (int step = 1; step <= maxSteps; step++) {
                if (cancelled) {
                    cb.onStatus("⏹ Goal Stopped", "Stopped at step " + step);
                    return;
                }
                SathiAccessibilityService acc = SathiAccessibilityService.instance;
                String screen = acc != null ? acc.getScreenSnapshot(2200) : "[Screen Reader OFF]";
                cb.onStatus("🤖 Goal Step " + step + "/" + maxSteps, goal);
                try {
                    String reply = cb.askNextStep(goal, step, maxSteps, screen, history.toString());
                    if (reply == null || reply.trim().isEmpty()) {
                        cb.onStatus("⚠️ Goal Stopped", "Empty AI step reply");
                        return;
                    }
                    String trimmed = reply.trim();
                    if (trimmed.startsWith("DONE:")) {
                        cb.onStatus("✅ Goal Complete (" + step + "/" + maxSteps + ")", trimmed.substring(5).trim());
                        return;
                    }
                    String result = cb.executeActionLine(trimmed);
                    history.append("Step ").append(step).append(": ").append(trimmed.split("\n")[0])
                            .append(" -> ").append(result).append("\n");
                    cb.onStatus("⚙️ Step " + step + "/" + maxSteps, result);
                    Thread.sleep(1500);
                } catch (Exception e) {
                    cb.onStatus("❌ Goal Error (Step " + step + ")", e.getMessage());
                    return;
                }
            }
            cb.onStatus("⏹ Goal Max Steps", "Finished " + maxSteps + " steps for: " + goal);
        }).start();
    }
}
