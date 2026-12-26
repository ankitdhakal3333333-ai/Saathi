(function () {
  const HIDDEN_KEY = "sathi_hidden_plugins";
  const loadHidden = () => { try { const a = JSON.parse(localStorage.getItem(HIDDEN_KEY) || "[]"); return Array.isArray(a) ? a : []; } catch (_) { return []; } };
  const saveHidden = (arr) => { try { localStorage.setItem(HIDDEN_KEY, JSON.stringify(arr.slice(0, 100))); } catch (_) {} };

  function injectDarkPluginCSS() {
    if (document.getElementById("sathi-plugin-dark-css")) return;
    const style = document.createElement("style");
    style.id = "sathi-plugin-dark-css";
    style.textContent = `
      #view-tools .plugin-card button:not(.sathi-plugin-del-btn),
      #view-tools [data-plugin-id] button:not(.sathi-plugin-del-btn),
      #view-tools .custom-plugin button:not(.sathi-plugin-del-btn) {
        background: #1e293b !important; color: #f1f5f9 !important;
        border: 1px solid rgba(148,163,184,0.3) !important;
        border-radius: 8px !important; padding: 7px 12px !important; font-weight: 600 !important;
      }
      #view-tools .plugin-card input, #view-tools .plugin-card select, #view-tools .plugin-card textarea,
      #view-tools [data-plugin-id] input, #view-tools [data-plugin-id] textarea {
        background: #0f172a !important; color: #f8fafc !important;
        border: 1px solid rgba(148,163,184,0.3) !important;
        border-radius: 8px !important; padding: 7px 9px !important;
      }
      .sathi-plugin-del-btn {
        background: rgba(239,68,68,0.22) !important; color: #fca5a5 !important;
        border: 1px solid rgba(239,68,68,0.45) !important; border-radius: 8px !important;
        padding: 4px 9px !important; font-size: 11px !important; font-weight: 700 !important;
        cursor: pointer !important; margin-top: 6px !important; display: inline-block !important;
      }
    `;
    document.head.appendChild(style);
  }

  function removePluginFromState(pid, title) {
    try {
      const hidden = loadHidden();
      const key = pid || title;
      if (key && !hidden.includes(key)) saveHidden([...hidden, key]);
      if (window.state && Array.isArray(window.state.plugins)) {
        window.state.plugins = window.state.plugins.filter((p) => (p.id || p.name || p.title) !== key);
        if (typeof window.saveState === "function") window.saveState();
      }
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (!k || !/saathi|sathi/i.test(k)) continue;
        try {
          const obj = JSON.parse(localStorage.getItem(k) || "");
          if (obj && Array.isArray(obj.plugins)) {
            const before = obj.plugins.length;
            obj.plugins = obj.plugins.filter((p) => {
              const pKey = p.id || p.name || p.title || "";
              return pKey !== key && (!title || (p.name || p.title) !== title);
            });
            if (obj.plugins.length !== before) localStorage.setItem(k, JSON.stringify(obj));
          }
        } catch (_) {}
      }
    } catch (_) {}
  }

  function enhancePlugins() {
    const tools = document.getElementById("view-tools");
    if (!tools) return;
    const hidden = loadHidden();
    tools.querySelectorAll('[data-plugin-id], .plugin-card, .custom-plugin').forEach((card) => {
      const pid = card.getAttribute("data-plugin-id") || "";
      const heading = (card.querySelector("h3, h4, .plugin-title")?.textContent || "").trim();
      const key = pid || heading;
      if (key && hidden.includes(key)) { card.style.display = "none"; return; }
      if (card.querySelector(".sathi-plugin-del-btn")) return;
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "sathi-plugin-del-btn";
      btn.textContent = "🗑️ Delete Plugin";
      btn.addEventListener("click", () => {
        if (!confirm(`Delete plugin${heading ? " \"" + heading + "\"" : ""}?`)) return;
        removePluginFromState(pid, heading);
        card.remove();
      });
      card.appendChild(btn);
    });
  }

  function init() {
    injectDarkPluginCSS();
    enhancePlugins();
    const tools = document.getElementById("view-tools");
    if (tools && window.MutationObserver) {
      let timer = null;
      new MutationObserver(() => { clearTimeout(timer); timer = setTimeout(enhancePlugins, 180); }).observe(tools, { childList: true, subtree: true });
    }
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init); else init();
})();
