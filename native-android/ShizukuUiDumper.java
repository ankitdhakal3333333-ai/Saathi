package com.saathi.app;

public class ShizukuUiDumper {
    private static final String XML_PATH = "/data/local/tmp/saathi_ui.xml";

    private static String attr(String node, String name) {
        String key = name + "=\"";
        int i = node.indexOf(key);
        if (i < 0) return "";
        int start = i + key.length();
        int end = node.indexOf("\"", start);
        if (end < 0) return "";
        return node.substring(start, end);
    }

    private static int[] parseBounds(String node) {
        String b = attr(node, "bounds");
        if (b == null || b.isEmpty()) return null;
        try {
            String clean = b.replace("[", " ").replace("]", " ").replace(",", " ").trim();
            String[] p = clean.split("\\s+");
            if (p.length < 4) return null;
            return new int[]{
                Integer.parseInt(p[0]), Integer.parseInt(p[1]),
                Integer.parseInt(p[2]), Integer.parseInt(p[3])
            };
        } catch (Exception e) {
            return null;
        }
    }

    public static synchronized int refresh() {
        SaathiElementRegistry.clear();
        String xml = "";
        try {
            ShizukuBridge.exec("rm -f " + XML_PATH);
            ShizukuBridge.exec("uiautomator dump " + XML_PATH);
            xml = ShizukuBridge.exec("cat " + XML_PATH);
        } catch (Exception ignored) {}
        if (xml == null || xml.isEmpty()) return 0;

        String[] parts = xml.split("<node ");
        for (int i = 1; i < parts.length; i++) {
            String node = parts[i];
            int[] b = parseBounds(node);
            if (b == null) continue;
            int w = Math.abs(b[2] - b[0]), h = Math.abs(b[3] - b[1]);
            if (w <= 2 || h <= 2) continue;

            String text = attr(node, "text");
            if (text.isEmpty()) text = attr(node, "content-desc");
            String fullCls = attr(node, "class");
            String cls = fullCls.contains(".") ? fullCls.substring(fullCls.lastIndexOf('.') + 1) : fullCls;
            String rid = attr(node, "resource-id");
            boolean clickable = "true".equals(attr(node, "clickable"));
            boolean editable = fullCls.contains("EditText") || fullCls.contains("AutoComplete");
            boolean scrollable = "true".equals(attr(node, "scrollable"));

            if (text.isEmpty() && !clickable && !editable && !scrollable && rid.isEmpty()) continue;
            SaathiElementRegistry.add(text, cls.isEmpty() ? rid : cls, b, clickable, editable, "ui");
        }
        return SaathiElementRegistry.listJson().length();
    }
}
