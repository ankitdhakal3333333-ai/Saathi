// Helper class for managing agent history and context memory in the Android app.
package com.saathi.app;

import android.content.Context;
import org.json.JSONArray;
import org.json.JSONObject;

import java.io.BufferedReader;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.InputStreamReader;
import java.nio.charset.StandardCharsets;
import java.text.SimpleDateFormat;
import java.util.Date;
import java.util.Locale;

public class AgentMemory {
    private static final String FILE_NAME = "agent_history.json";
    private static final int MAX_ENTRIES = 120;
    private static JSONArray cache = null;

    private static synchronized JSONArray load(Context ctx) {
        if (cache != null) return cache;
        cache = new JSONArray();
        try {
            File f = new File(ctx.getFilesDir(), FILE_NAME);
            if (!f.exists()) return cache;
            StringBuilder sb = new StringBuilder();
            try (BufferedReader br = new BufferedReader(
                    new InputStreamReader(new FileInputStream(f), StandardCharsets.UTF_8))) {
                String line;
                while ((line = br.readLine()) != null) sb.append(line);
            }
            if (sb.length() > 0) cache = new JSONArray(sb.toString());
        } catch (Throwable ignored) {}
        return cache;
    }

    private static synchronized void save(Context ctx) {
        try {
            File f = new File(ctx.getFilesDir(), FILE_NAME);
            try (FileOutputStream fos = new FileOutputStream(f)) {
                fos.write(load(ctx).toString().getBytes(StandardCharsets.UTF_8));
            }
        } catch (Throwable ignored) {}
    }

    public static synchronized void add(Context ctx, String role, String text) {
        if (text == null || text.trim().isEmpty()) return;
        try {
            JSONArray arr = load(ctx);
            String ts = new SimpleDateFormat("MM-dd HH:mm", Locale.US).format(new Date());
            JSONObject obj = new JSONObject()
                    .put("t", ts)
                    .put("r", role)
                    .put("m", text.trim());
            arr.put(obj);
            while (arr.length() > MAX_ENTRIES) {
                arr.remove(0);
            }
            save(ctx);
        } catch (Throwable ignored) {}
    }

    public static synchronized String getRecentContext(Context ctx, int maxItems) {
        JSONArray arr = load(ctx);
        if (arr.length() == 0) return "";
        int start = Math.max(0, arr.length() - maxItems);
        StringBuilder sb = new StringBuilder();
        for (int i = start; i < arr.length(); i++) {
            JSONObject o = arr.optJSONObject(i);
            if (o == null) continue;
            String msg = o.optString("m", "");
            if (msg.length() > 220) msg = msg.substring(0, 220) + "...";
            sb.append("[").append(o.optString("r", "user")).append("] ").append(msg).append("\n");
        }
        return sb.toString().trim();
    }

    public static synchronized String getFullHistoryText(Context ctx) {
        JSONArray arr = load(ctx);
        if (arr.length() == 0) return "No history yet.";
        StringBuilder sb = new StringBuilder();
        for (int i = 0; i < arr.length(); i++) {
            JSONObject o = arr.optJSONObject(i);
            if (o == null) continue;
            sb.append(o.optString("t", ""))
              .append(" [").append(o.optString("r", "")).append("] ")
              .append(o.optString("m", "")).append("\n");
        }
        return sb.toString().trim();
    }

    public static synchronized void clear(Context ctx) {
        cache = new JSONArray();
        save(ctx);
    }
}
