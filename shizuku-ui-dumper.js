/* Saathi Shizuku UI Dumper — No Accessibility, ADB/Shizuku UI tree + Vision boxes -> Registry */
(function (global) {
  const Reg = global.SaathiRegistry;
  const XML_PATH = "/sdcard/saathi_ui_dump.xml";

  function shizukuExec(cmd) {
    if (global.SaathiActionEngine?.shizukuExec) return global.SaathiActionEngine.shizukuExec(cmd);
    if (global.SaathiShizuku?.exec) return global.SaathiShizuku.exec(cmd);
    if (global.AndroidBridge?.shizukuExec) return global.AndroidBridge.shizukuExec(cmd);
    return Promise.reject(new Error("Shizuku bridge missing"));
  }

  function parseBounds(str) {
    const m = /\[(-?\d+),(-?\d+)\]\[(-?\d+),(-?\d+)\]/.exec(str || "");
    if (!m) return null;
    return [Number(m[1]), Number(m[2]), Number(m[3]), Number(m[4])];
  }

  function attr(node, name) {
    const m = new RegExp(name + '="([^"]*)"').exec(node);
    return m ? m[1] : "";
  }

  function parseUiXml(xml) {
    const nodes = xml.match(/<node\b[^>]*\/>/g) || [];
    const out = [];
    for (const n of nodes) {
      const bounds = parseBounds(attr(n, "bounds"));
      if (!bounds) continue;
      const w = bounds[2] - bounds[0], h = bounds[3] - bounds[1];
      if (w <= 2 || h <= 2) continue;

      const text = attr(n, "text") || attr(n, "content-desc");
      const cls = (attr(n, "class") || "").split(".").pop();
      const rid = (attr(n, "resource-id") || "").split("/").pop();
      const clickable = attr(n, "clickable") === "true";
      const editable = /EditText|AutoComplete/i.test(cls);
      const scrollable = attr(n, "scrollable") === "true";

      if (!text && !clickable && !editable && !scrollable && !rid) continue;

      out.push({
        source: "ui",
        text,
        cls: cls || rid,
        resourceId: rid,
        bounds,
        clickable,
        editable,
        meta: { scrollable }
      });
    }
    return out;
  }

  async function dumpUiTree() {
    try {
      await shizukuExec(`rm -f ${XML_PATH} && uiautomator dump ${XML_PATH}`);
      const xml = await shizukuExec(`cat ${XML_PATH}`);
      return parseUiXml(xml);
    } catch (e) {
      console.warn("[SaathiUIDumper] dump failed:", e.message);
      return [];
    }
  }

  async function refreshRegistry(visionBoxes = []) {
    const uiElements = await dumpUiTree();
    const merged = [
      ...uiElements,
      ...visionBoxes.map(b => ({ ...b, source: b.source || "vision" }))
    ];
    const list = Reg.registerElements(merged);
    return { count: list.length, ui: uiElements.length, vision: visionBoxes.length, list };
  }

  global.SaathiUiDumper = { dumpUiTree, parseUiXml, refreshRegistry };
  if (typeof module !== "undefined" && module.exports) module.exports = global.SaathiUiDumper;
})(typeof window !== "undefined" ? window : globalThis);
