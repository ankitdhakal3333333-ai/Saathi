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
                        if (step == 1 && history.length() == 0) {
                            history.append("Step 1: Rejected premature DONE (perform at least 1 real ACTION first).\n");
                            cb.onStatus("⚙️ Step 1/" + maxSteps, "Planning real action...");
                            Thread.sleep(600);
                            continue;
                        }
                        cb.onStatus("✅ Goal Complete (" + step + "/" + maxSteps + ")", trimmed.substring(5).trim());
                        return;
                    }
                    if (!trimmed.startsWith("ACTION:")) {
                        history.append("Step ").append(step).append(": Non-ACTION reply ignored: ")
                                .append(trimmed.length() > 100 ? trimmed.substring(0, 100) : trimmed).append("\n");
                        cb.onStatus("⚙️ Step " + step + "/" + maxSteps, "Retrying with ACTION format...");
                        Thread.sleep(600);
                        continue;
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
