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
            "gemini-3.5-flash-lite",
            "gemini-3.8-flash",
            "gemini-3.6-flash",
            "gemini-3.1-flash-lite"
    };

    private static final String SYSTEM_PROMPT =
            "You are Saathi, an autonomous Android Computer-Use Agent. " +
            "Observe the current screen (UI Map with @(x,y) coords and optional screenshot), think briefly, and output EXACTLY ONE action line.\n" +
            "Protocol:\n" +
            "- Never return DONE on Step 1 before taking a real action.\n" +
            "- Only return DONE: when the screen actually shows the completed code/result.\n" +
            "- Never type the user's instruction sentence literally. When writing code, output real runnable source code without markdown backticks.\n" +
            "- Use TAP_XY|x,y when CLICK|text is ambiguous or missing.\n" +
            "- For multi-line code editors, focus the editor first, then APPEND|<small block> using \\n for newline and \\t for indent.\n" +
            "Allowed single-line outputs:\n" +
            "OPEN|<app name>\n" +
            "CLICK|<visible text>\n" +
            "TAP_XY|<x>,<y>\n" +
            "LONG_PRESS|<x>,<y>\n" +
            "DOUBLE_TAP|<x>,<y>\n" +
            "SWIPE|<x1>,<y1>,<x2>,<y2>\n" +
            "PRESS_ENTER\n" +
            "KEY_BACKSPACE\n" +
            "CLEAR_FIELD\n" +
            "APPEND|<text>\n" +
            "TYPE|<text>\n" +
            "PASTE|<text>\n" +
            "SCROLL_DOWN\n" +
            "SCROLL_UP\n" +
            "WAIT|<ms>\n" +
            "BACK\n" +
            "HOME\n" +
            "DONE:<short summary>";

    public static class Result {
        public final String action;
        public final String model;
        public final String error;

        public Result(String action, String model, String error) {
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
            int maxSteps,
            String uiMap,
            String screenshotB64,
            List<String> history
    ) {
        if (apiKey == null || apiKey.trim().isEmpty()) {
            return new Result(null, "", "Missing Gemini API key");
        }

        List<String> models = new ArrayList<>();
        if (preferredModel != null && !preferredModel.trim().isEmpty()) {
            models.add(preferredModel.trim());
        }
        for (String m : FALLBACK_MODELS) {
            if (!models.contains(m)) models.add(m);
        }

        StringBuilder prompt = new StringBuilder();
        prompt.append("GOAL: ").append(goal).append("\n");
        prompt.append("STEP: ").append(step).append("/").append(maxSteps).append("\n");
        if (history != null && !history.isEmpty()) {
            prompt.append("RECENT HISTORY:\n");
            int start = Math.max(0, history.size() - 8);
            for (int i = start; i < history.size(); i++) {
                prompt.append("- ").append(history.get(i)).append("\n");
            }
        }
        String mapText = uiMap == null ? "" : uiMap;
        if (mapText.length() > 3500) mapText = mapText.substring(0, 3500);
        String skill = getSkillHint(goal);
        if (!skill.isEmpty()) prompt.append("SKILL:\n").append(skill).append("\n");
        prompt.append("UI MAP:\n").append(mapText).append("\n\nReply with ONE action line only.");

        String lastErr = "All models failed";
        for (String model : models) {
            try {
                String raw = callGemini(apiKey.trim(), model, prompt.toString(), screenshotB64);
                String action = extractAction(raw);
                if (action != null && !action.isEmpty()) {
                    return new Result(action, model, null);
                }
                lastErr = model + ": empty response";
            } catch (Exception e) {
                lastErr = model + ": " + e.getMessage();
                try { Thread.sleep(250); } catch (InterruptedException ignored) {}
            }
        }
        return new Result(null, "", lastErr);
    }

    private static String getSkillHint(String goal) {
        String g = goal == null ? "" : goal.toLowerCase();
        if (g.contains("code") || g.contains("acode") || g.contains("html") || g.contains("python")
                || g.contains("java") || g.contains("js") || g.contains("game") || g.contains("snake")
                || g.contains("program") || g.contains("script") || g.contains("file")) {
            return "- Coding mode: open editor, create/rename file if requested, focus input, then use PASTE|<clean complete runnable code> (no markdown backticks) or APPEND| for small edits. Save file when done.";
        }
        if (g.contains("youtube") || g.contains("chrome") || g.contains("google")
                || g.contains("browser") || g.contains("search") || g.contains("play")) {
            return "- Media/Search mode: open app, tap search icon/bar, TYPE|<query>, then PRESS_ENTER or tap matching result.";
        }
        if (g.contains("whatsapp") || g.contains("message") || g.contains("sms")
                || g.contains("send") || g.contains("call")) {
            return "- Messaging mode: verify recipient name matches the goal before typing or tapping Send.";
        }
        if (g.contains("setting") || g.contains("wifi") || g.contains("battery")
                || g.contains("bluetooth") || g.contains("display") || g.contains("brightness")) {
            return "- Settings mode: open Settings, SCROLL_DOWN if item is not visible, tap matching row, verify state.";
        }
        return "";
    }

    private static String callGemini(String apiKey, String model, String userText, String screenshotB64) throws Exception {
        String endpoint = "https://generativelanguage.googleapis.com/v1beta/models/"
                + model + ":generateContent?key=" + apiKey;
        HttpURLConnection conn = (HttpURLConnection) new URL(endpoint).openConnection();
        conn.setRequestMethod("POST");
        conn.setConnectTimeout(8000);
        conn.setReadTimeout(15000);
        conn.setDoOutput(true);
        conn.setRequestProperty("Content-Type", "application/json; charset=UTF-8");

        JSONArray parts = new JSONArray();
        parts.put(new JSONObject().put("text", userText));
        if (screenshotB64 != null && !screenshotB64.isEmpty()) {
            JSONObject inline = new JSONObject()
                    .put("mime_type", "image/jpeg")
                    .put("data", screenshotB64);
            parts.put(new JSONObject().put("inline_data", inline));
        }

        JSONObject body = new JSONObject()
                .put("system_instruction", new JSONObject()
                        .put("parts", new JSONArray().put(new JSONObject().put("text", SYSTEM_PROMPT))))
                .put("contents", new JSONArray()
                        .put(new JSONObject().put("role", "user").put("parts", parts)))
                .put("generationConfig", new JSONObject()
                        .put("temperature", 0.2)
                        .put("maxOutputTokens", 1500));

        byte[] payload = body.toString().getBytes(StandardCharsets.UTF_8);
        try (OutputStream os = conn.getOutputStream()) {
            os.write(payload);
        }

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

        if (code < 200 || code >= 300) {
            throw new RuntimeException("HTTP " + code);
        }

        JSONObject json = new JSONObject(sb.toString());
        JSONArray cands = json.optJSONArray("candidates");
        if (cands == null || cands.length() == 0) return "";
        JSONObject content = cands.getJSONObject(0).optJSONObject("content");
        if (content == null) return "";
        JSONArray outParts = content.optJSONArray("parts");
        if (outParts == null || outParts.length() == 0) return "";
        return outParts.getJSONObject(0).optString("text", "").trim();
    }

    private static String extractAction(String raw) {
        if (raw == null) return null;
        String cleaned = raw.replace("```", "").trim();
        String[] lines = cleaned.split("\n");
        for (String line : lines) {
            String l = line.trim();
            if (l.startsWith("ACTION:")) l = l.substring(7).trim();
            if (l.startsWith("OPEN|") || l.startsWith("CLICK|") || l.startsWith("TAP_XY|") || l.startsWith("LONG_PRESS|") || l.startsWith("DOUBLE_TAP|") || l.startsWith("SWIPE|")
                    || l.equals("PRESS_ENTER") || l.equals("KEY_BACKSPACE") || l.equals("CLEAR_FIELD")
                    || l.startsWith("APPEND|") || l.startsWith("TYPE|") || l.startsWith("PASTE|")
                    || l.startsWith("WAIT|") || l.equals("WAIT")
                    || l.equals("SCROLL_DOWN") || l.equals("SCROLL_UP")
                    || l.equals("BACK") || l.equals("HOME")
                    || l.startsWith("DONE:")) {
                return l;
            }
        }
        return lines.length > 0 ? lines[0].trim() : null;
    }
}
