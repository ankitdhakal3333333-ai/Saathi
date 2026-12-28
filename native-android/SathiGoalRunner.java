package com.ankit.saathi;

public class SathiGoalRunner {
    public interface Callback {
        void onStatus(String title, String body);
        String askNextStep(String goal, int step, int maxSteps, String screen, String history) throws Exception;
        String executeActionLine(String line);
        default void onCheckpoint(String goal, int nextStep, String history) {}
        default void onFinished(String goal, boolean completed) {}
    }

    private volatile boolean cancelled = false;
    private volatile boolean running = false;

    public void cancel() { cancelled = true; }
    public boolean isRunning() { return running; }

    public void runGoal(String goal, int maxSteps, Callback cb) {
        runGoal(goal, 1, maxSteps, "", cb);
    }

    public void runGoal(String goal, int startStep, int maxSteps, String initialHistory, Callback cb) {
        cancelled = false;
        running = true;
        new Thread(() -> {
            StringBuilder history = new StringBuilder(initialHistory == null ? "" : initialHistory);
            try {
                for (int step = Math.max(1, startStep); step <= maxSteps; step++) {
                    if (cancelled) {
                        cb.onCheckpoint(goal, step, trimHistory(history));
                        cb.onStatus("⏸ Goal Paused (Step " + step + ")", "Type 'resume' in Command to continue.");
                        cb.onFinished(goal, false);
                        return;
                    }
                    SathiAccessibilityService acc = SathiAccessibilityService.instance;
                    String screen = acc != null ? acc.getScreenSnapshot(2400) : "[Screen Reader OFF]";
                    cb.onStatus("🤖 Step " + step + "/" + maxSteps, goal);

                    String reply = null;
                    Exception lastErr = null;
                    for (int attempt = 1; attempt <= 3; attempt++) {
                        try {
                            reply = cb.askNextStep(goal, step, maxSteps, screen, trimHistory(history));
                            if (reply != null && !reply.trim().isEmpty()) { lastErr = null; break; }
                        } catch (Exception e) {
                            lastErr = e;
                            if (attempt < 3) {
                                cb.onStatus("🔄 Retry " + attempt + "/2 (Step " + step + ")", e.getMessage());
                                Thread.sleep(2000L * attempt);
                            }
                        }
                    }
                    if (lastErr != null || reply == null || reply.trim().isEmpty()) {
                        cb.onCheckpoint(goal, step, trimHistory(history));
                        cb.onStatus("⚠️ Paused at Step " + step,
                                (lastErr != null ? lastErr.getMessage() : "Empty AI reply") + " — Type 'resume' later.");
                        cb.onFinished(goal, false);
                        return;
                    }

                    String rawReply = reply.trim();
                    String thought = "";
                    String actionBlock = "";
                    String upper = rawReply.toUpperCase();
                    int tIdx = upper.indexOf("THOUGHT:");
                    int aIdx = upper.indexOf("ACTION:");
                    int dIdx = upper.indexOf("DONE:");
                    if (tIdx >= 0) {
                        int tEnd = rawReply.indexOf('\n', tIdx);
                        thought = (tEnd >= 0 ? rawReply.substring(tIdx + 8, tEnd) : rawReply.substring(tIdx + 8)).trim();
                    }
                    if (aIdx >= 0 && (dIdx < 0 || aIdx < dIdx)) {
                        actionBlock = rawReply.substring(aIdx).trim();
                    } else if (dIdx >= 0) {
                        actionBlock = rawReply.substring(dIdx).trim();
                    } else {
                        actionBlock = rawReply;
                    }

                    if (!thought.isEmpty()) {
                        String shortThought = thought.length() > 120 ? thought.substring(0, 120) + "..." : thought;
                        cb.onStatus("💭 Step " + step + "/" + maxSteps, shortThought);
                    }

                    if (actionBlock.toUpperCase().startsWith("DONE:")) {
                        if (step == 1 && history.length() == 0) {
                            history.append("Step 1: Rejected premature DONE (must perform at least 1 real ACTION first).\n");
                            cb.onStatus("⚙️ Step 1/" + maxSteps, "Planning real action...");
                            Thread.sleep(600);
                            continue;
                        }
                        cb.onStatus("✅ Goal Complete (" + step + "/" + maxSteps + ")", actionBlock.substring(5).trim());
                        cb.onFinished(goal, true);
                        return;
                    }
                    if (!actionBlock.toUpperCase().startsWith("ACTION:")) {
                        history.append("Step ").append(step).append(": Non-ACTION reply ignored.\n");
                        cb.onCheckpoint(goal, step + 1, trimHistory(history));
                        cb.onStatus("⚙️ Step " + step + "/" + maxSteps, "Retrying with THOUGHT+ACTION format...");
                        Thread.sleep(600);
                        continue;
                    }

                    String result = cb.executeActionLine(actionBlock);
                    String firstLine = actionBlock.split("\n")[0];
                    if (firstLine.length() > 140) firstLine = firstLine.substring(0, 140) + "...";
                    history.append("Step ").append(step);
                    if (!thought.isEmpty()) {
                        String tLog = thought.length() > 100 ? thought.substring(0, 100) + "..." : thought;
                        history.append(" [Thought: ").append(tLog).append("]");
                    }
                    history.append(": ").append(firstLine).append(" -> ").append(result).append("\n");
                    cb.onCheckpoint(goal, step + 1, trimHistory(history));
                    cb.onStatus("⚙️ Step " + step + "/" + maxSteps, (thought.isEmpty() ? "" : "💭 ") + result);
                    Thread.sleep(1600);
                }
                cb.onCheckpoint(goal, maxSteps + 1, trimHistory(history));
                cb.onStatus("⏸ Max Steps Reached (" + maxSteps + ")", "Progress saved! Type 'resume' to run more steps.");
                cb.onFinished(goal, false);
            } catch (InterruptedException ie) {
                cb.onStatus("⏸ Goal Interrupted", "Type 'resume' to continue.");
                cb.onFinished(goal, false);
            } finally {
                running = false;
            }
        }).start();
    }

    private String trimHistory(StringBuilder sb) {
        int max = 2400;
        if (sb.length() <= max) return sb.toString();
        return "...(earlier steps)\n" + sb.substring(sb.length() - max);
    }
}
