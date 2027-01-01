/* Saathi Shizuku Action Engine — LLM लाई x,y कहिल्यै नदेखाउने */
(function (global) {
  const Reg = global.SaathiRegistry;

  const AGENT_TOOLS = [
    { name: "tap_num",        desc: "Tap element by number ID",          params: { id: "number" } },
    { name: "long_press_num", desc: "Long press by ID",                 params: { id: "number", ms: "number?" } },
    { name: "type_num",       desc: "Tap input ID and type text",       params: { id: "number", text: "string" } },
    { name: "swipe_num",      desc: "Swipe from ID to ID",              params: { from: "number", to: "number", ms: "number?" } },
    { name: "swipe_dir",      desc: "Semantic swipe direction",         params: { dir: "up|down|left|right", percent: "number?" } },
    { name: "scroll_num",     desc: "Scroll element/list by ID",        params: { id: "number", dir: "up|down" } },
    { name: "tap_zone",       desc: "Tap screen zone",                  params: { zone: "center|top|bottom|left|right" } },
    { name: "key_num",        desc: "Android keyevent (4=back,3=home)", params: { key: "number" } },
    { name: "open_app",       desc: "Launch app by name/package",       params: { app: "string" } },
    { name: "wait",           desc: "Wait for UI/screen update",        params: { ms: "number?" } }
  ];

  async function shizukuExec(cmd) {
    if (global.SaathiShizuku?.exec) return global.SaathiShizuku.exec(cmd);
    if (global.AndroidBridge?.shizukuExec) return global.AndroidBridge.shizukuExec(cmd);
    const res = await fetch("/shizuku", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ cmd })
    });
    if (!res.ok) throw new Error(`Shizuku failed: ${res.status}`);
    return res.text();
  }

  function screenSize() {
    if (global.SaathiScreenSize) return global.SaathiScreenSize;
    if (global.screen && global.screen.width && global.screen.height)
      return { w: global.screen.width, h: global.screen.height };
    return { w: 1080, h: 2400 };
  }

  function zoneCenter(zone) {
    const { w, h } = screenSize();
    switch ((zone || "center").toLowerCase()) {
      case "top": return [Math.round(w / 2), Math.round(h * 0.15)];
      case "bottom": return [Math.round(w / 2), Math.round(h * 0.85)];
      case "left": return [Math.round(w * 0.15), Math.round(h / 2)];
      case "right": return [Math.round(w * 0.85), Math.round(h / 2)];
      default: return [Math.round(w / 2), Math.round(h / 2)];
    }
  }

  async function executeAction(action) {
    const tool = action.tool || action.name;

    if (tool === "tap_xy" || tool === "tap_coordinate") {
      throw new Error("BLOCKED: x,y tools are disabled. Use tap_num(id).");
    }

    if (tool === "tap_num") {
      const el = Reg.getElement(action.id);
      if (!el?.center) throw new Error(`Invalid element #${action.id}`);
      const [x, y] = el.center;
      return shizukuExec(`input tap ${x} ${y}`);
    }

    if (tool === "long_press_num") {
      const el = Reg.getElement(action.id);
      if (!el?.center) throw new Error(`Invalid element #${action.id}`);
      const [x, y] = el.center;
      return shizukuExec(`input swipe ${x} ${y} ${x} ${y} ${action.ms || 600}`);
    }

    if (tool === "type_num") {
      const el = Reg.getElement(action.id);
      if (!el?.center) throw new Error(`Invalid element #${action.id}`);
      const [x, y] = el.center;
      await shizukuExec(`input tap ${x} ${y}`);
      await new Promise(r => setTimeout(r, 150));
      return shizukuExec(`input text ${encodeURIComponent(action.text || "")}`);
    }

    if (tool === "swipe_num") {
      const a = Reg.getElement(action.from);
      const b = Reg.getElement(action.to);
      if (!a?.center || !b?.center) throw new Error("Invalid swipe element IDs");
      return shizukuExec(`input swipe ${a.center[0]} ${a.center[1]} ${b.center[0]} ${b.center[1]} ${action.ms || 300}`);
    }

    if (tool === "swipe_dir") {
      const { w, h } = screenSize();
      const pct = (action.percent || 50) / 100;
      const cx = Math.round(w / 2), cy = Math.round(h / 2);
      const dx = Math.round(w * pct / 2), dy = Math.round(h * pct / 2);
      let x1 = cx, y1 = cy, x2 = cx, y2 = cy;
      const dir = (action.dir || "up").toLowerCase();
      if (dir === "up") { y1 = cy + dy; y2 = cy - dy; }
      else if (dir === "down") { y1 = cy - dy; y2 = cy + dy; }
      else if (dir === "left") { x1 = cx + dx; x2 = cx - dx; }
      else if (dir === "right") { x1 = cx - dx; x2 = cx + dx; }
      return shizukuExec(`input swipe ${x1} ${y1} ${x2} ${y2} ${action.ms || 250}`);
    }

    if (tool === "scroll_num") {
      const el = Reg.getElement(action.id);
      if (!el?.center) throw new Error(`Invalid element #${action.id}`);
      const [x, y] = el.center;
      const dy = (action.dir || "down").toLowerCase() === "down" ? -300 : 300;
      return shizukuExec(`input swipe ${x} ${y + dy} ${x} ${y - dy} 250`);
    }

    if (tool === "tap_zone") {
      const [x, y] = zoneCenter(action.zone);
      return shizukuExec(`input tap ${x} ${y}`);
    }

    if (tool === "key_num") return shizukuExec(`input keyevent ${Number(action.key)}`);

    if (tool === "open_app") {
      const app = action.app || action.package;
      if (global.SaathiDevice?.openApp) return global.SaathiDevice.openApp(app);
      return shizukuExec(`monkey -p ${app} -c android.intent.category.LAUNCHER 1`);
    }

    if (tool === "wait") {
      await new Promise(r => setTimeout(r, action.ms || 500));
      return "waited";
    }

    throw new Error(`Unknown or blocked tool: ${tool}`);
  }

  function formatLog(action) {
    const t = action.tool || action.name;
    if (t === "tap_num") return `tap #${action.id}`;
    if (t === "long_press_num") return `long_press #${action.id}`;
    if (t === "type_num") return `type #${action.id}`;
    if (t === "swipe_num") return `swipe #${action.from}→#${action.to}`;
    if (t === "swipe_dir") return `swipe ${action.dir || "up"}`;
    if (t === "scroll_num") return `scroll #${action.id} ${action.dir || "down"}`;
    if (t === "tap_zone") return `tap zone:${action.zone}`;
    if (t === "key_num") return `key ${action.key}`;
    if (t === "open_app") return `open_app ${action.app}`;
    return t;
  }

  global.SaathiActionEngine = { AGENT_TOOLS, executeAction, formatLog, shizukuExec };
  if (typeof module !== "undefined" && module.exports) module.exports = global.SaathiActionEngine;
})(typeof window !== "undefined" ? window : globalThis);
