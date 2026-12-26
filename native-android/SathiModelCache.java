package com.ankit.saathi;

import android.content.Context;
import android.content.SharedPreferences;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.BufferedReader;
import java.io.InputStreamReader;
import java.net.HttpURLConnection;
import java.net.URL;
import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.util.Locale;

public class SathiModelCache {
    private static final long TTL_MS = 30L * 60L * 1000L; // 30 minutes
    private static final String KEY_MODEL = "cached_gemini_model";
    private static final String KEY_TIME = "cached_gemini_model_at";

    public static String getBestModel(Context ctx, String apiKey) {
        SharedPreferences prefs = ctx.getSharedPreferences(SathiBgService.PREFS_NAME, Context.MODE_PRIVATE);
        String cached = prefs.getString(KEY_MODEL, "");
        long at = prefs.getLong(KEY_TIME, 0L);
        if (!cached.isEmpty() && (System.currentTimeMillis() - at) < TTL_MS) {
            return cached;
        }
        try {
            URL url = new URL("https://generativelanguage.googleapis.com/v1beta/models?key=" + URLEncoder.encode(apiKey, "UTF-8"));
            HttpURLConnection conn = (HttpURLConnection) url.openConnection();
            conn.setConnectTimeout(6000);
            conn.setReadTimeout(8000);
            if (conn.getResponseCode() == 200) {
                BufferedReader br = new BufferedReader(new InputStreamReader(conn.getInputStream(), StandardCharsets.UTF_8));
                StringBuilder sb = new StringBuilder();
                String line;
                while ((line = br.readLine()) != null) sb.append(line);
                br.close();
                conn.disconnect();

                JSONArray models = new JSONObject(sb.toString()).optJSONArray("models");
                String best = "";
                double bestScore = -1;
                if (models != null) {
                    for (int i = 0; i < models.length(); i++) {
                        JSONObject m = models.getJSONObject(i);
                        JSONArray methods = m.optJSONArray("supportedGenerationMethods");
                        if (methods == null || !methods.toString().contains("generateContent")) continue;
                        String name = m.optString("name", "").replace("models/", "").trim();
                        String low = name.toLowerCase(Locale.US);
                        if (!low.contains("gemini") || low.contains("embedding") || low.contains("imagen") || low.contains("veo") || low.contains("tts")) continue;
                        double score = low.contains("flash-lite") ? 300 : (low.contains("flash") ? 200 : 100);
                        if (low.contains("3.5")) score += 3.5;
                        else if (low.contains("3.0") || low.contains("3-")) score += 3.0;
                        else if (low.contains("2.5")) score += 2.5;
                        if (score > bestScore) { bestScore = score; best = name; }
                    }
                }
                if (!best.isEmpty()) {
                    prefs.edit().putString(KEY_MODEL, best).putLong(KEY_TIME, System.currentTimeMillis()).apply();
                    return best;
                }
            } else {
                conn.disconnect();
            }
        } catch (Exception ignored) {}
        return cached.isEmpty() ? "gemini-flash-lite-latest" : cached;
    }

    public static void invalidate(Context ctx) {
        ctx.getSharedPreferences(SathiBgService.PREFS_NAME, Context.MODE_PRIVATE)
                .edit().remove(KEY_MODEL).remove(KEY_TIME).apply();
    }
}
