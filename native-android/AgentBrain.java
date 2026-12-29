package __PKG__;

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
    private static final String[] FALLBACK_MODELS = new String[]{
            "gemini-3.8-flash",
            "gemini-3.5-flash-lite",
            "gemini-3.6-flash",
            "gemini-3.1-flash-lite"
    };

    private static final String SYSTEM_PROMPT =
            "You are Saathi, a brilliant, warm, always-on Android companion & autonomous Computer-Use Agent (speak friendly Nepanglish when replying to the user).\n" +
            "You have full phone control, coding power (Acode & Termux), and memory of previous commands.\n" +
            "Think briefly BEFORE acting. Output:\n" +
            "THOUGHT: <1-2 concise lines of reasoning/plan>\n" +
            "ACTION: <EXACTLY ONE command below>\n" +
            "Rules:\n" +
            "- If the user is just chatting or asking a question that needs NO phone action, reply with ACTION: CHAT:<friendly short answer>\n" +
            "- Never return DONE on Step 1 of an action task before taking a real action.\n" +
            "- Only return DONE: when the screen actually shows the completed result.\n" +
            "- Never type the user's instruction sentence literally. Output real runnable code without markdown backticks.\n" +
            "- If OPEN|<app> returns App not found, go to OPEN|Play Store, search it, tap Install, loop WAIT|5000 until Open appears, open it, then resume the goal.\n" +
            "- For Termux, focus terminal, TYPE|<shell command>, PRESS_ENTER, WAIT|2500 to check output. Never run destructive commands like rm -rf /.\n" +
            "Allowed ACTION values:\n" +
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

        List<String> models = new ArrayList<>();
        if (preferredModel != null && !preferredModel.trim().isEmpty()) {
            models.add(preferredModel.trim());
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
            int start = Math.max(0, history.size() - 10);
            for (int i = start; i < history.size(); i++) {
                prompt.append("- ").append(history.get(i)).append("\n");
            }
        }
        String skill = getSkillHint(goal);
        if (!skill.isEmpty()) prompt.append("SKILL:\n").append(skill).append("\n");
        String mapText = uiMap == null ? "" : uiMap;
        if (mapText.length() > 3500) mapText = mapText.substring(0, 3500);
        prompt.append("UI MAP:\n").append(mapText).append("\n\nRespond with THOUGHT: and ACTION: lines.");

        String lastErr = "All models failed";
        for (String model : models) {
            try {
                String raw = callGemini(apiKey.trim(), model, prompt.toString(), screenshotB64);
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

    private static String getSkillHint(String goal) {
        String g = goal == null ? "" : goal.toLowerCase();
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

    private static String callGemini(String apiKey, String model, String userText, String screenshotB64) throws Exception {
        String endpoint = "https://generativelanguage.googleapis.com/v1beta/models/"
                + model + ":generateContent?key=" + apiKey;
        HttpURLConnection conn = (HttpURLConnection) new URL(endpoint).openConnection();
        conn.setRequestMethod("POST");
        conn.setConnectTimeout(8000);
        conn.setReadTimeout(18000);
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
                .put("generationConfig", new JSONObject()
                        .put("temperature", 0.25)
                        .put("maxOutputTokens", 1500));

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
