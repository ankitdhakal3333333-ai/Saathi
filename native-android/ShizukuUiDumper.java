package __PKG__;

import java.util.regex.Matcher;
import java.util.regex.Pattern;

public class ShizukuUiDumper {
    private static final String XML_PATH = "/data/local/tmp/saathi_ui.xml";
    private static final Pattern NODE_PAT = Pattern.compile("<node\\b[^>]*/>");
    private static final Pattern BOUNDS_PAT = Pattern.compile("bounds=\"\\[(-?\\d+),(-?\\d+)\\]\\[(-?\\d+),(-?\\d+)\\]\"");

    private static String attr(String node, String name) {
        Matcher m = Pattern.compile(name + "=\"([^\"]*)\"").matcher(node);
        return m.find() ? m.group(1) : "";
    }

    private static int[] parseBounds(String node) {
        Matcher m = BOUNDS_PAT.matcher(node);
        if (!m.find()) return null;
        return new int[]{
            Integer.parseInt(m.group(1)),
            Integer.parseInt(m.group(2)),
            Integer.parseInt(m.group(3)),
            Integer.parseInt(m.group(4))
        };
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

        Matcher nm = NODE_PAT.matcher(xml);
        while (nm.find()) {
            String node = nm.group();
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
