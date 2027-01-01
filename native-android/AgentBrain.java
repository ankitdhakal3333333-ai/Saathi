// AgentBrain - Core decision-making and reasoning engine for Saathi Android agent
package com.saathi.app;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.BufferedReader;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.List;

public class AgentBrain {
    public static volatile String thinkingLevel = "LOW";
    private static final String[] FALLBACK_MODELS = new String[]{
            "gemini-3.8-flash",
            "gemini-3.5-flash-lite",
            "gemini-3.6-flash",
            "gemini-3.1-flash-lite"
    };

    private static final String SYSTEM_PROMPT =
            "You are Saathi, a sharp, human-like always-on Android companion & Computer-Use Agent. Understand English, Roman Nepali (Nepanglish), and Devanagari Nepali effortlessly. Reply to the user in friendly Nepanglish.\n" +
            "Think like a calm, smart human every step using VERIFY -> PLAN -> ACT:\n" +
            "1. VERIFY: Did your last action change the screen as expected? If not, change approach immediately.\n" +
            "2. PLAN: Look 2-3 moves ahead toward the goal (keep continuity with your previous THOUGHT).\n" +
            "3. ACT: Pick the single best exact command.\n" +
            "Output format (NO extra prose, NO markdown fences):\n" +
            "THOUGHT: <1 crisp line: verify last step + next plan>\n" +
            "ACTION: <EXACTLY ONE command below>\n" +
            "Critical Rules:\n" +
            "- Pure chat/question (no phone action needed) -> ACTION: CHAT:<concise friendly Nepanglish reply>\n" +
            "- Never return DONE on Step 1 of an action task. Only DONE: when UI MAP confirms goal is achieved.\n" +
            "- AUTO SELF-HEAL: If screen/UI shows any error, traceback, or failed action, diagnose and fix it immediately and re-run to verify.\n" +
            "- Never repeat the same failing action twice. Try TAP_XY coords, SCROLL_DOWN, BACK, or another route.\n" +
            "- Never type the user's instruction literally. For code, output clean runnable code with NO backticks.\n" +
            "- Missing app (OPEN says App not found) -> OPEN|Play Store -> search -> Install -> WAIT|5000 until Open -> open -> resume goal.\n" +
            "- Termux: focus terminal, TYPE|<shell cmd>, PRESS_ENTER, WAIT|2000 to verify output. Never run destructive cmds like rm -rf /.\n" +
            "Allowed ACTION:\n" +
            "OPEN|<app> | CLICK|<text> | TAP_XY|<x>,<y> | LONG_PRESS|<x>,<y> | DOUBLE_TAP|<x>,<y> | SWIPE|<x1>,<y1>,<x2>,<y2>\n" +
            "APPEND|<text> | TYPE|<text> | PASTE|<text> | PRESS_ENTER | KEY_BACKSPACE | CLEAR_FIELD\n" +
            "SCROLL_DOWN | SCROLL_UP | WAIT|<ms> | BACK | HOME | CHAT:<reply> | DONE:<short summary>";

    public static class Result {
        public final String thought;
        public final String action;
        public final String model;
        public final String error;

        public Result(String thought, String action, String model, String error) {
            this.thought = thought;
            this.action = action;
            this.model = model;
            this.error = error;
        }
    }

    public static Result nextAction(
            String apiKey,
            String preferredModel,
            String goal,
            int step,
            String sessionMemory,
            String uiMap,
            String screenshotB64,
            List<String> history
    ) {
        if (apiKey == null || apiKey.trim().isEmpty()) {
            return new Result("", null, "", "Missing Gemini API key");
        }

        String gLow = goal == null ? "" : goal.toLowerCase();
        boolean needsHighIq = (step == 1)
                || gLow.contains("code") || gLow.contains("acode") || gLow.contains("polydev") || gLow.contains("pollydev") || gLow.contains("termux")
                || gLow.contains("html") || gLow.contains("python") || gLow.contains("java")
                || gLow.contains("game") || gLow.contains("build") || gLow.contains("play store")
                || gLow.contains("install") || gLow.contains("fix") || gLow.contains("why");
        if (history != null) {
            for (String h : history) {
                if (h.contains("STUCK ALERT") || h.contains("App not found") || h.contains("failed")) {
                    needsHighIq = true;
                    break;
                }
            }
        }
        List<String> models = new ArrayList<>();
        if (needsHighIq) {
            if (preferredModel != null && !preferredModel.trim().isEmpty()) models.add(preferredModel.trim());
            models.add("gemini-3.8-flash");
            models.add("gemini-3.5-flash-lite");
        } else {
            models.add("gemini-3.5-flash-lite");
            if (preferredModel != null && !preferredModel.trim().isEmpty() && !models.contains(preferredModel.trim())) {
                models.add(preferredModel.trim());
            }
            models.add("gemini-3.8-flash");
        }
        for (String m : FALLBACK_MODELS) {
            if (!models.contains(m)) models.add(m);
        }

        StringBuilder prompt = new StringBuilder();
        if (sessionMemory != null && !sessionMemory.isEmpty()) {
            prompt.append("CONVERSATION & TASK MEMORY:\n").append(sessionMemory).append("\n\n");
        }
        prompt.append("CURRENT GOAL: ").append(goal).append("\n");
        prompt.append("STEP: ").append(step).append("\n");
        if (history != null && !history.isEmpty()) {
            prompt.append("RECENT STEPS:\n");
            int start = Math.max(0, history.size() - 6);
            for (int i = start; i < history.size(); i++) {
                prompt.append("- ").append(history.get(i)).append("\n");
            }
        }
        String specialist = getThinkingSpecialist(goal, step, history, uiMap);
        prompt.append("SPECIALIST: ").append(specialist).append("\n");
        String skill = getSkillHint(goal);
        if (!skill.isEmpty()) prompt.append("SKILL:\n").append(skill).append("\n");
        String mapText = uiMap == null ? "" : uiMap;
        if (mapText.length() > 2800) mapText = mapText.substring(0, 2800);
        prompt.append("UI MAP:\n").append(mapText).append("\n\nRespond with THOUGHT: and ACTION: lines.");

        int outTokens = needsHighIq ? 1600 : 700;
        String trimmedKey = apiKey.trim();
        boolean useOpenRouter = trimmedKey.startsWith("sk-or-")
                || (preferredModel != null && preferredModel.contains("/"));
        if (useOpenRouter) {
            String orModel = (preferredModel != null && preferredModel.contains("/"))
                    ? preferredModel.trim()
                    : "nvidia/nemotron-3.5-super-vl:free";
            try {
                String raw = callOpenRouter(trimmedKey, orModel, prompt.toString(), screenshotB64, outTokens);
                String[] parsed = parseThoughtAction(raw);
                if (parsed[1] != null && !parsed[1].isEmpty()) {
                    return new Result(parsed[0], parsed[1], "nemotron-vl", null);
                }
                return new Result("", null, "nemotron-vl", "OpenRouter empty response");
            } catch (Exception e) {
                return new Result("", null, "nemotron-vl", "OpenRouter: " + e.getMessage());
            }
        }
        String lastErr = "All models failed";
        for (String model : models) {
            try {
                String raw = callGemini(apiKey.trim(), model, prompt.toString(), screenshotB64, outTokens);
                String[] parsed = parseThoughtAction(raw);
                if (parsed[1] != null && !parsed[1].isEmpty()) {
                    return new Result(parsed[0], parsed[1], model, null);
                }
                lastErr = model + ": empty response";
            } catch (Exception e) {
                lastErr = model + ": " + e.getMessage();
                try { Thread.sleep(250); } catch (InterruptedException ignored) {}
            }
        }
        return new Result("", null, "", lastErr);
    }

    private static String getThinkingSpecialist(String goal, int step, List<String> history, String uiMap) {
        String g = goal == null ? "" : goal.toLowerCase();
        String u = uiMap == null ? "" : uiMap.toLowerCase();
        boolean hasIssue = u.contains("error:") || u.contains("syntaxerror") || u.contains("traceback")
                || u.contains("exception") || u.contains("command not found");
        if (!hasIssue && history != null) {
            for (String h : history) {
                if (h.contains("STUCK ALERT") || h.contains("AVOID FAILED") || h.contains("App not found")) {
                    hasIssue = true;
                    break;
                }
            }
        }
        if (hasIssue) {
            return "[DEBUGGER] Last step hit an error or got stuck. Diagnose root cause and switch strategy immediately (TAP_XY, SCROLL_DOWN, BACK, fix code/cmd, or Play Store if app missing).";
        }
        if (step == 1) {
            return "[PLANNER] First move: break the goal into 2-3 clear steps and execute the smartest opening action.";
        }
        if (g.contains("code") || g.contains("acode") || g.contains("termux") || g.contains("polydev")
                || g.contains("html") || g.contains("python") || g.contains("java") || g.contains("game")) {
            return "[CODER] Write clean runnable code (no backticks). Save/verify before DONE.";
        }
        return "[PILOT] Fast, accurate UI-Map action toward the goal. Do not overthink simple taps.";
    }

    private static String getSkillHint(String goal) {
        String g = goal == null ? "" : goal.toLowerCase();
        if (g.contains("polydev") || g.contains("pollydev") || g.contains("poly dev")) {
            return "- PolyDev IDE mode: OPEN|PolyDev (if App not found: OPEN|Play Store -> search PolyDev AI Coding Agent -> Install -> WAIT|5000 until Open -> open). Use its project/file editor with PASTE|<clean runnable code> (no backticks), Alpine Linux terminal (TYPE|<cmd> -> PRESS_ENTER -> WAIT|2500), then open Live Preview or save/verify.";
        }
        if (g.contains("termux") || g.contains("command") || g.contains("build") || g.contains("apk")
                || g.contains("git") || g.contains("pip") || g.contains("npm")) {
            return "- Termux mode: OPEN|Termux, focus terminal, TYPE|<command>, PRESS_ENTER, WAIT|2500, verify output before next command.";
        }
        if (g.contains("play store") || g.contains("install") || g.contains("download")) {
            return "- Play Store mode: OPEN|Play Store, search app, tap Install, loop WAIT|5000 until Open appears, tap Open.";
        }
        if (g.contains("code") || g.contains("acode") || g.contains("html") || g.contains("python")
                || g.contains("java") || g.contains("js") || g.contains("game") || g.contains("file")) {
            return "- Coding mode: open editor, create/rename file if requested, focus editor, PASTE|<clean runnable code> (no backticks), then save.";
        }
        if (g.contains("youtube") || g.contains("chrome") || g.contains("google") || g.contains("search")) {
            return "- Search mode: open app, tap search bar, TYPE|<query>, PRESS_ENTER, tap matching result.";
        }
        if (g.contains("whatsapp") || g.contains("message") || g.contains("sms") || g.contains("send")) {
            return "- Messaging mode: verify recipient name matches before typing or tapping Send.";
        }
        if (g.contains("setting") || g.contains("wifi") || g.contains("battery") || g.contains("display")) {
            return "- Settings mode: open Settings, SCROLL_DOWN if needed, tap matching item, verify.";
        }
        return "";
    }

    private static String callOpenRouter(String apiKey, String model, String userText, String screenshotB64, int maxOutTokens) throws Exception {
        String endpoint = "https://openrouter.ai/api/v1/chat/completions";
        HttpURLConnection conn = (HttpURLConnection) new URL(endpoint).openConnection();
        conn.setRequestMethod("POST");
        conn.setConnectTimeout(7000);
        conn.setReadTimeout(20000);
        conn.setDoOutput(true);
        conn.setRequestProperty("Content-Type", "application/json; charset=UTF-8");
        conn.setRequestProperty("Authorization", "Bearer " + apiKey);
        conn.setRequestProperty("HTTP-Referer", "https://github.com/ankitdhakal3333333-ai/Saathi");
        conn.setRequestProperty("X-Title", "Saathi Agent v2");

        JSONArray userContent = new JSONArray();
        userContent.put(new JSONObject().put("type", "text").put("text", userText));
        if (screenshotB64 != null && !screenshotB64.isEmpty()) {
            userContent.put(new JSONObject()
                    .put("type", "image_url")
                    .put("image_url", new JSONObject()
                            .put("url", "data:image/jpeg;base64," + screenshotB64)));
        }

        JSONArray messages = new JSONArray()
                .put(new JSONObject().put("role", "system").put("content", SYSTEM_PROMPT))
                .put(new JSONObject().put("role", "user").put("content", userContent));

        JSONObject body = new JSONObject()
                .put("model", model)
                .put("messages", messages)
                .put("temperature", 0.2)
                .put("max_tokens", maxOutTokens);

        byte[] payload = body.toString().getBytes(StandardCharsets.UTF_8);
        try (OutputStream os = conn.getOutputStream()) { os.write(payload); }

        int code = conn.getResponseCode();
        InputStream is = (code >= 200 && code < 300) ? conn.getInputStream() : conn.getErrorStream();
        StringBuilder sb = new StringBuilder();
        if (is != null) {
            try (BufferedReader br = new BufferedReader(new InputStreamReader(is, StandardCharsets.UTF_8))) {
                String line;
                while ((line = br.readLine()) != null) sb.append(line);
            }
        }
        conn.disconnect();
        if (code < 200 || code >= 300) throw new RuntimeException("HTTP " + code);

        JSONObject json = new JSONObject(sb.toString());
        JSONArray choices = json.optJSONArray("choices");
        if (choices == null || choices.length() == 0) return "";
        JSONObject msg = choices.getJSONObject(0).optJSONObject("message");
        if (msg == null) return "";
        String content = msg.optString("content", "").trim();
        if (content.isEmpty()) content = msg.optString("reasoning", "").trim();
        return content;
    }

    private static JSONObject buildGenConfig(int maxOutTokens) throws Exception {
        String tl = thinkingLevel == null ? "LOW" : thinkingLevel.trim().toUpperCase();
        if (!tl.equals("MINIMAL") && !tl.equals("LOW") && !tl.equals("MEDIUM") && !tl.equals("HIGH")) {
            tl = "LOW";
        }
        int effOut = maxOutTokens;
        if (tl.equals("HIGH") && effOut < 4096) effOut = 4096;
        else if (tl.equals("MEDIUM") && effOut < 2048) effOut = 2048;
        JSONObject cfg = new JSONObject()
                .put("temperature", 0.2)
                .put("maxOutputTokens", effOut);
        cfg.put("thinkingConfig", new JSONObject().put("thinkingLevel", tl));
        return cfg;
    }

    private static String callGemini(String apiKey, String model, String userText, String screenshotB64, int maxOutTokens) throws Exception {
        String endpoint = "https://generativelanguage.googleapis.com/v1beta/models/"
                + model + ":generateContent?key=" + apiKey;
        HttpURLConnection conn = (HttpURLConnection) new URL(endpoint).openConnection();
        conn.setRequestMethod("POST");
        conn.setConnectTimeout(4500);
        conn.setReadTimeout(10000);
        conn.setDoOutput(true);
        conn.setRequestProperty("Content-Type", "application/json; charset=UTF-8");

        JSONArray parts = new JSONArray();
        parts.put(new JSONObject().put("text", userText));
        if (screenshotB64 != null && !screenshotB64.isEmpty()) {
            parts.put(new JSONObject().put("inline_data",
                    new JSONObject().put("mime_type", "image/jpeg").put("data", screenshotB64)));
        }

        JSONObject body = new JSONObject()
                .put("system_instruction", new JSONObject()
                        .put("parts", new JSONArray().put(new JSONObject().put("text", SYSTEM_PROMPT))))
                .put("contents", new JSONArray()
                        .put(new JSONObject().put("role", "user").put("parts", parts)))
                .put("generationConfig", buildGenConfig(maxOutTokens));

        byte[] payload = body.toString().getBytes(StandardCharsets.UTF_8);
        try (OutputStream os = conn.getOutputStream()) { os.write(payload); }

        int code = conn.getResponseCode();
        InputStream is = (code >= 200 && code < 300) ? conn.getInputStream() : conn.getErrorStream();
        StringBuilder sb = new StringBuilder();
        if (is != null) {
            try (BufferedReader br = new BufferedReader(new InputStreamReader(is, StandardCharsets.UTF_8))) {
                String line;
                while ((line = br.readLine()) != null) sb.append(line);
            }
        }
        conn.disconnect();
        if (code < 200 || code >= 300) throw new RuntimeException("HTTP " + code);

        JSONObject json = new JSONObject(sb.toString());
        JSONArray cands = json.optJSONArray("candidates");
        if (cands == null || cands.length() == 0) return "";
        JSONObject content = cands.getJSONObject(0).optJSONObject("content");
        if (content == null) return "";
        JSONArray outParts = content.optJSONArray("parts");
        if (outParts == null || outParts.length() == 0) return "";
        return outParts.getJSONObject(0).optString("text", "").trim();
    }

    private static String[] parseThoughtAction(String raw) {
        if (raw == null) return new String[]{"", null};
        String cleaned = raw.replace("```", "").trim();
        String thought = "";
        String action = null;
        String[] lines = cleaned.split("\n");
        for (String line : lines) {
            String l = line.trim();
            if (l.startsWith("THOUGHT:")) {
                thought = l.substring(8).trim();
                continue;
            }
            if (l.startsWith("ACTION:")) l = l.substring(7).trim();
            if (action == null && isValidAction(l)) {
                action = l;
            }
        }
        if (action == null && lines.length > 0) {
            action = lines[lines.length - 1].trim();
        }
        return new String[]{thought, action};
    }

    private static boolean isValidAction(String l) {
        return l.startsWith("OPEN|") || l.startsWith("CLICK|") || l.startsWith("TAP_XY|")
                || l.startsWith("LONG_PRESS|") || l.startsWith("DOUBLE_TAP|") || l.startsWith("SWIPE|")
                || l.startsWith("APPEND|") || l.startsWith("TYPE|") || l.startsWith("PASTE|")
                || l.equals("PRESS_ENTER") || l.equals("KEY_BACKSPACE") || l.equals("CLEAR_FIELD")
                || l.startsWith("WAIT|") || l.equals("WAIT")
                || l.equals("SCROLL_DOWN") || l.equals("SCROLL_UP")
                || l.equals("BACK") || l.equals("HOME")
                || l.startsWith("CHAT:") || l.startsWith("DONE:");
    }
}
