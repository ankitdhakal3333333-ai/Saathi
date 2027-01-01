(function (global) {
  function resolveThinking(task = "", opts = {}) {
    const selected = (opts.selected || "AUTO").toUpperCase();
    if (selected !== "AUTO") return selected;

    const t = (task || "").toLowerCase();
    const retry = opts.retry || 0;

    if (opts.gameVision || retry > 0 ||
      /strategy|mistake|analy|debug|code|research|plan|inventory|minimap|scene|track/i.test(t)) {
      return "HIGH";
    }
    if (t.length > 50 ||
      /open|search|message|settings|install|download|check|workflow|play|game/i.test(t)) {
      return "MEDIUM";
    }
    return "LOW";
  }
  global.SaathiThinking = { resolveThinking };
  if (typeof module !== "undefined" && module.exports) module.exports = global.SaathiThinking;
})(typeof window !== "undefined" ? window : globalThis);
