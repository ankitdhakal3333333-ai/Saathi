package __PKG__;

import org.json.JSONArray;
import org.json.JSONObject;
import java.util.ArrayList;
import java.util.List;

public class SaathiElementRegistry {
    public static class Element {
        public int id;
        public String text;
        public String cls;
        public int x1, y1, x2, y2;
        public int cx, cy;
        public boolean clickable;
        public boolean editable;
        public String source;
    }

    private static final List<Element> ITEMS = new ArrayList<>();

    public static synchronized void clear() { ITEMS.clear(); }

    public static synchronized Element add(String text, String cls, int[] b, boolean clickable, boolean editable, String source) {
        Element e = new Element();
        e.id = ITEMS.size() + 1;
        e.text = text == null ? "" : text.trim();
        e.cls = cls == null ? "" : cls;
        e.x1 = Math.min(b[0], b[2]); e.y1 = Math.min(b[1], b[3]);
        e.x2 = Math.max(b[0], b[2]); e.y2 = Math.max(b[1], b[3]);
        e.cx = (e.x1 + e.x2) / 2;
        e.cy = (e.y1 + e.y2) / 2;
        e.clickable = clickable;
        e.editable = editable;
        e.source = source == null ? "ui" : source;
        ITEMS.add(e);
        return e;
    }

    public static synchronized Element get(int id) {
        if (id < 1 || id > ITEMS.size()) return null;
        return ITEMS.get(id - 1);
    }

    public static synchronized Element findByText(String text) {
        if (text == null) return null;
        String q = text.trim().toLowerCase();
        for (Element e : ITEMS) {
            if (e.text != null && e.text.toLowerCase().contains(q)) return e;
        }
        return null;
    }

    public static synchronized String buildPromptMap() {
        if (ITEMS.isEmpty()) return "(no UI elements — call get_ui_map again)";
        StringBuilder sb = new StringBuilder();
        for (Element e : ITEMS) {
            sb.append("#").append(e.id);
            if (!e.cls.isEmpty()) sb.append(" [").append(e.cls).append("]");
            if (!e.text.isEmpty()) sb.append(" \"").append(e.text).append("\"");
            if (e.editable) sb.append(" (input)");
            if (e.source != null && !"ui".equals(e.source)) sb.append(" (").append(e.source).append(")");
            sb.append("\n");
        }
        return sb.toString();
    }

    public static synchronized JSONArray listJson() {
        JSONArray arr = new JSONArray();
        for (Element e : ITEMS) {
            try {
                JSONObject o = new JSONObject();
                o.put("id", e.id);
                o.put("text", e.text);
                o.put("cls", e.cls);
                o.put("center", new JSONArray().put(e.cx).put(e.cy));
                o.put("clickable", e.clickable);
                o.put("editable", e.editable);
                arr.put(o);
            } catch (Exception ignored) {}
        }
        return arr;
    }
}
