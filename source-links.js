(function () {
  const KEYS = {
    enabled: "sathi_source_links_enabled",
    showBar: "sathi_source_links_bar",
    history: "sathi_source_links_history"
  };

  let currentTurnSources = [];

  function getBool(key, defVal) {
    const v = localStorage.getItem(key);
    return v === null ? defVal : v === "true";
  }

  function loadHistory() {
    try {
      const arr = JSON.parse(localStorage.getItem(KEYS.history) || "[]");
      return Array.isArray(arr) ? arr : [];
    } catch (_) {
      return [];
    }
  }

  function saveHistory(list) {
    try {
      localStorage.setItem(KEYS.history, JSON.stringify(list.slice(0, 20)));
    } catch (_) {}
  }

  function getDomain(url) {
    try {
      return new URL(url).hostname.replace(/^www\./, "");
    } catch (_) {
      return url;
    }
  }

  function cleanUrl(raw) {
    if (!raw || typeof raw !== "string") return "";
    const u = raw.trim().replace(/[.,;:!?)\]]+$/, "");
    if (!/^https?:\/\//i.test(u)) return "";
    if (/localhost|127\.0\.0\.1/i.test(u)) return "";
    return u;
  }

  function addSource(rawUrl, meta) {
    if (!getBool(KEYS.enabled, true)) return;
    const url = cleanUrl(rawUrl);
    if (!url) return;

    const item = {
      url,
      domain: getDomain(url),
      title: (meta && meta.title ? String(meta.title).trim() : "") || getDomain(url),
      tag: (meta && meta.tag) || "Link",
      time: new Date().toLocaleTimeString()
    };

    // Current turn dedup
    if (!currentTurnSources.some((s) => s.url === url)) {
      currentTurnSources.push(item);
      if (currentTurnSources.length > 8) currentTurnSources.shift();
    }

    // Persistent history dedup
    const hist = loadHistory().filter((s) => s.url !== url);
    saveHistory([item, ...hist]);

    renderBar();
    renderSettingsHistory();
  }

  function extractFromData(data, tag) {
    if (!data) return;
    const arrCandidates = [data.sources, data.results, data.links];
    for (const arr of arrCandidates) {
      if (Array.isArray(arr)) {
        arr.forEach((item) => {
          if (typeof item === "string") {
            addSource(item, { tag });
          } else if (item && (item.url || item.link || item.uri)) {
            addSource(item.url || item.link || item.uri, {
              title: item.title || item.name || "",
              tag
            });
          }
        });
      }
    }
    const text = typeof data === "string" ? data : (data.content || data.text || "");
    const matches = (text || "").match(/https?:\/\/[^\s<>"')\]]+/gi) || [];
    matches.slice(0, 8).forEach((u) => addSource(u, { tag }));
  }

  function copyText(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      return navigator.clipboard.writeText(text).catch(() => {});
    }
    try {
      const ta = document.createElement("textarea");
      ta.value = text;
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      ta.remove();
    } catch (_) {}
  }

  function hookGlobals() {
    // 1) Wrap SathiWebSearch.search
    if (window.SathiWebSearch && typeof window.SathiWebSearch.search === "function" && !window.SathiWebSearch.__srcWrapped) {
      const origSearch = window.SathiWebSearch.search.bind(window.SathiWebSearch);
      window.SathiWebSearch.__srcWrapped = true;
      window.SathiWebSearch.search = async function () {
        const res = await origSearch(...arguments);
        try { extractFromData(res, "Search"); } catch (_) {}
        return res;
      };
    }

    // 2) Wrap SathiWebReader.readUrl
    if (window.SathiWebReader && typeof window.SathiWebReader.readUrl === "function" && !window.SathiWebReader.__srcWrapped) {
      const origRead = window.SathiWebReader.readUrl.bind(window.SathiWebReader);
      window.SathiWebReader.__srcWrapped = true;
      window.SathiWebReader.readUrl = async function (url) {
        const res = await origRead(url);
        try {
          addSource(url, { title: getDomain(url), tag: "Reader" });
        } catch (_) {}
        return res;
      };
    }

    // 3) Wrap SathiSearchExtractor.extractFromSearchData
    if (window.SathiSearchExtractor && typeof window.SathiSearchExtractor.extractFromSearchData === "function" && !window.SathiSearchExtractor.__srcWrapped) {
      const origExt = window.SathiSearchExtractor.extractFromSearchData.bind(window.SathiSearchExtractor);
      window.SathiSearchExtractor.__srcWrapped = true;
      window.SathiSearchExtractor.extractFromSearchData = async function (searchData) {
        try {
          if (window.SathiSearchExtractor.extractLinks) {
            const links = window.SathiSearchExtractor.extractLinks(searchData) || [];
            links.forEach((u) => addSource(u, { tag: "Extracted" }));
          }
        } catch (_) {}
        return origExt(searchData);
      };
    }

    // 4) Reset turn links on new AI start, show bar on success
    if (window.SathiAIAdapter && typeof window.SathiAIAdapter.on === "function" && !window.__srcAdapterBound) {
      window.__srcAdapterBound = true;
      window.SathiAIAdapter.on("start", () => {
        currentTurnSources = [];
        renderBar();
      });
      window.SathiAIAdapter.on("success", () => {
        renderBar();
      });
    }
  }

  function ensureBar() {
    let wrap = document.getElementById("sathi-src-bar");
    if (wrap) return wrap;

    wrap = document.createElement("div");
    wrap.id = "sathi-src-bar";
    wrap.style.cssText = "display:none;position:fixed;left:12px;bottom:76px;max-width:calc(100vw - 82px);z-index:9998;font-family:inherit;";
    wrap.innerHTML = `
      <button id="sathi-src-pill" type="button" style="display:flex;align-items:center;gap:6px;padding:7px 12px;border-radius:999px;border:1px solid rgba(56,189,248,0.45);background:#0f172a;color:#e0f2fe;font-size:12px;font-weight:700;cursor:pointer;box-shadow:0 6px 18px rgba(0,0,0,0.45);"></button>
      <div id="sathi-src-panel" style="display:none;margin-top:6px;width:min(320px,82vw);max-height:220px;overflow-y:auto;background:#0f172a;color:#e5e7eb;border:1px solid rgba(56,189,248,0.35);border-radius:12px;padding:8px;box-shadow:0 12px 30px rgba(0,0,0,0.6);">
        <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:6px;font-size:11px;font-weight:700;">
          <span>🔗 Source Links</span>
          <button id="sathi-src-copy-all" type="button" style="background:#1e293b;color:#38bdf8;border:none;border-radius:6px;padding:3px 7px;font-size:10px;cursor:pointer;">Copy All</button>
        </div>
        <div id="sathi-src-items" style="display:grid;gap:5px;"></div>
      </div>
    `;
    document.body.appendChild(wrap);

    wrap.querySelector("#sathi-src-pill").addEventListener("click", () => {
      const panel = wrap.querySelector("#sathi-src-panel");
      panel.style.display = panel.style.display === "none" ? "block" : "none";
    });
    wrap.querySelector("#sathi-src-copy-all").addEventListener("click", () => {
      const text = currentTurnSources.map((s) => `${s.title}: ${s.url}`).join("\n");
      copyText(text);
    });

    return wrap;
  }

  function renderBar() {
    const wrap = ensureBar();
    const enabled = getBool(KEYS.enabled, true) && getBool(KEYS.showBar, true);
    if (!enabled || !currentTurnSources.length) {
      wrap.style.display = "none";
      return;
    }
    wrap.style.display = "block";
    wrap.querySelector("#sathi-src-pill").textContent = `🔗 Sources (${currentTurnSources.length})`;

    const itemsEl = wrap.querySelector("#sathi-src-items");
    itemsEl.innerHTML = "";
    currentTurnSources.forEach((s) => {
      const row = document.createElement("div");
      row.style.cssText = "display:flex;align-items:center;justify-content:space-between;gap:6px;padding:5px 7px;border-radius:8px;background:rgba(255,255,255,0.05);font-size:11px;";

      const a = document.createElement("a");
      a.href = s.url;
      a.target = "_blank";
      a.rel = "noopener noreferrer";
      a.textContent = s.domain;
      a.title = s.url;
      a.style.cssText = "flex:1;color:#38bdf8;text-decoration:none;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-weight:600;";

      const badge = document.createElement("span");
      badge.textContent = s.tag;
      badge.style.cssText = "font-size:9px;padding:2px 5px;border-radius:999px;background:rgba(56,189,248,0.18);color:#bae6fd;flex-shrink:0;";

      const cp = document.createElement("button");
      cp.type = "button";
      cp.textContent = "📋";
      cp.style.cssText = "background:none;border:none;color:#cbd5e1;cursor:pointer;font-size:11px;padding:0 2px;flex-shrink:0;";
      cp.addEventListener("click", () => copyText(s.url));

      row.appendChild(a);
      row.appendChild(badge);
      row.appendChild(cp);
      itemsEl.appendChild(row);
    });
  }

  function renderSettingsHistory() {
    const el = document.getElementById("sathi-sl-history");
    if (!el) return;
    const hist = loadHistory();
    if (!hist.length) {
      el.innerHTML = '<div style="opacity:0.6;">No source links recorded yet.</div>';
      return;
    }
    el.innerHTML = "";
    hist.forEach((s) => {
      const row = document.createElement("div");
      row.style.cssText = "display:flex;align-items:center;justify-content:space-between;gap:6px;padding:4px 0;border-bottom:1px solid rgba(255,255,255,0.06);";
      const a = document.createElement("a");
      a.href = s.url;
      a.target = "_blank";
      a.rel = "noopener noreferrer";
      a.textContent = `${s.domain} (${s.tag})`;
      a.style.cssText = "flex:1;color:#38bdf8;text-decoration:none;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;";
      const tm = document.createElement("span");
      tm.textContent = s.time || "";
      tm.style.cssText = "opacity:0.55;font-size:10px;flex-shrink:0;";
      row.appendChild(a);
      row.appendChild(tm);
      el.appendChild(row);
    });
  }

  function injectSettingsCard() {
    if (document.getElementById("saathi-source-links-card")) return;
    const settings = document.getElementById("view-settings");
    if (!settings) return;

    const card = document.createElement("div");
    card.id = "saathi-source-links-card";
    card.style.cssText = "margin:14px 0;padding:14px;border-radius:14px;border:1px solid rgba(255,255,255,0.12);background:rgba(255,255,255,0.04);color:#e5e7eb;font-family:inherit;";
    card.innerHTML = `
      <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;margin-bottom:8px;">
        <div>
          <div style="font-weight:700;font-size:15px;">🔗 Source Links</div>
          <div style="font-size:12px;opacity:0.75;">Search, Reader ra Extracted links clickable card ma dekhauxa</div>
        </div>
        <button id="sathi-sl-toggle" type="button" style="padding:6px 14px;border-radius:999px;border:none;font-weight:700;font-size:12px;cursor:pointer;"></button>
      </div>
      <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-top:8px;">
        <label style="display:flex;align-items:center;gap:6px;font-size:12px;">
          <input id="sathi-sl-bar" type="checkbox" /> Auto-show Floating Pill
        </label>
        <button id="sathi-sl-clear" type="button" style="padding:5px 10px;border-radius:8px;border:none;background:#374151;color:#fff;font-size:11px;font-weight:600;cursor:pointer;">Clear</button>
      </div>
      <div id="sathi-sl-history" style="margin-top:10px;max-height:130px;overflow-y:auto;font-size:11px;background:#0b1220;padding:8px;border-radius:8px;border:1px solid rgba(255,255,255,0.08);"></div>
    `;

    const anchor = document.getElementById("saathi-plugin-triggers-card")
      || document.getElementById("saathi-ai-adapter-card")
      || document.getElementById("saathi-prompt-builder-card")
      || document.getElementById("saathi-update-card");
    if (anchor && anchor.parentNode === settings) {
      anchor.after(card);
    } else {
      settings.appendChild(card);
    }

    const toggleBtn = card.querySelector("#sathi-sl-toggle");
    const barChk = card.querySelector("#sathi-sl-bar");

    function renderToggle() {
      const on = getBool(KEYS.enabled, true);
      toggleBtn.textContent = on ? "ON" : "OFF";
      toggleBtn.style.background = on ? "#16a34a" : "#4b5563";
      toggleBtn.style.color = "#fff";
    }

    renderToggle();
    barChk.checked = getBool(KEYS.showBar, true);
    renderSettingsHistory();

    toggleBtn.addEventListener("click", () => {
      localStorage.setItem(KEYS.enabled, String(!getBool(KEYS.enabled, true)));
      renderToggle();
      renderBar();
    });
    barChk.addEventListener("change", () => {
      localStorage.setItem(KEYS.showBar, String(barChk.checked));
      renderBar();
    });
    card.querySelector("#sathi-sl-clear").addEventListener("click", () => {
      currentTurnSources = [];
      saveHistory([]);
      renderBar();
      renderSettingsHistory();
    });
  }

  window.SathiSources = {
    add: addSource,
    list: () => [...currentTurnSources],
    history: loadHistory,
    clear: () => { currentTurnSources = []; saveHistory([]); renderBar(); renderSettingsHistory(); },
    renderBar,
    isEnabled: () => getBool(KEYS.enabled, true)
  };

  function init() {
    hookGlobals();
    injectSettingsCard();
    renderBar();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
