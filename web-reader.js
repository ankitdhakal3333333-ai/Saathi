(function () {
  const KEYS = {
    enabled: "sathi_web_reader_enabled",
    mode: "sathi_web_reader_mode",
    maxChars: "sathi_web_reader_max_chars"
  };

  const cache = new Map();

  function getEnabled() {
    const v = localStorage.getItem(KEYS.enabled);
    return v === null ? true : v === "true";
  }

  function getMode() {
    return localStorage.getItem(KEYS.mode) || "auto";
  }

  function getMaxChars() {
    const n = parseInt(localStorage.getItem(KEYS.maxChars) || "8000", 10);
    return Number.isFinite(n) && n >= 1000 ? n : 8000;
  }

  function extractUrls(text) {
    if (!text || typeof text !== "string") return [];
    const matches = text.match(/https?:\/\/[^\s<>"')\]]+/gi) || [];
    const clean = [];
    for (const raw of matches) {
      const url = raw.replace(/[.,;:!?]+$/, "");
      if (/localhost|127\.0\.0\.1|\/releases\/download\/.*\.apk/i.test(url)) continue;
      if (!clean.includes(url)) clean.push(url);
      if (clean.length >= 2) break;
    }
    return clean;
  }

  function htmlToText(html) {
    const doc = new DOMParser().parseFromString(html, "text/html");
    doc.querySelectorAll("script,style,noscript,svg,iframe,nav,footer,header,aside").forEach((el) => el.remove());
    const main = doc.querySelector("article,main") || doc.body;
    const text = (main ? main.innerText || main.textContent : "") || "";
    return text.replace(/\r/g, "").replace(/[ \t]+/g, " ").replace(/\n{3,}/g, "\n\n").trim();
  }

  async function fetchWithTimeout(url, opts, ms) {
    const ctrl = new AbortController();
    const id = setTimeout(() => ctrl.abort(), ms);
    try {
      return await fetch(url, { ...(opts || {}), signal: ctrl.signal });
    } finally {
      clearTimeout(id);
    }
  }

  async function fetchJina(url) {
    const res = await fetchWithTimeout("https://r.jina.ai/" + url, { method: "GET" }, 12000);
    if (!res.ok) throw new Error("Jina HTTP " + res.status);
    const text = (await res.text()).trim();
    if (!text) throw new Error("Empty Jina response");
    return text;
  }

  async function fetchDirect(url) {
    const res = await fetchWithTimeout(url, { method: "GET" }, 10000);
    if (!res.ok) throw new Error("Direct HTTP " + res.status);
    const html = await res.text();
    const text = htmlToText(html);
    if (!text) throw new Error("Empty HTML text");
    return text;
  }

  async function readUrl(url) {
    const maxChars = getMaxChars();
    const mode = getMode();
    const cacheKey = `${mode}:${maxChars}:${url}`;
    if (cache.has(cacheKey)) return cache.get(cacheKey);

    let text = "";
    let source = mode;

    if (mode === "jina") {
      text = await fetchJina(url);
      source = "Jina Reader";
    } else if (mode === "direct") {
      text = await fetchDirect(url);
      source = "Direct HTML";
    } else {
      try {
        text = await fetchJina(url);
        source = "Jina Reader";
      } catch (_) {
        text = await fetchDirect(url);
        source = "Direct HTML";
      }
    }

    const trimmed = text.length > maxChars ? text.slice(0, maxChars) + "\n...[truncated]" : text;
    const result = { url, source, text: trimmed, totalChars: text.length };
    cache.set(cacheKey, result);
    return result;
  }

  async function buildContext(userText) {
    if (!getEnabled()) return "";
    const urls = extractUrls(userText);
    if (!urls.length) return "";
    const parts = [];
    for (const url of urls) {
      try {
        const res = await readUrl(url);
        parts.push(`[WEB CONTEXT | ${res.source} | ${res.url}]\n${res.text}\n[/WEB CONTEXT]`);
      } catch (err) {
        parts.push(`[WEB CONTEXT ERROR | ${url}]\nCould not read page: ${err.message}\n[/WEB CONTEXT ERROR]`);
      }
    }
    return parts.join("\n\n");
  }

  function injectSettingsCard() {
    if (document.getElementById("saathi-web-reader-card")) return;
    const settings = document.getElementById("view-settings");
    if (!settings) return;

    const card = document.createElement("div");
    card.id = "saathi-web-reader-card";
    card.style.cssText = "margin:14px 0;padding:14px;border-radius:14px;border:1px solid rgba(255,255,255,0.12);background:rgba(255,255,255,0.04);color:#e5e7eb;font-family:inherit;";
    card.innerHTML = `
      <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;margin-bottom:8px;">
        <div>
          <div style="font-weight:700;font-size:15px;">📄 Web Context Reader</div>
          <div style="font-size:12px;opacity:0.75;">Chat ma link paste garda page ko clean text AI lai padhna dinxa</div>
        </div>
        <button id="sathi-wr-toggle" type="button" style="padding:6px 14px;border-radius:999px;border:none;font-weight:700;font-size:12px;cursor:pointer;"></button>
      </div>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:10px;">
        <label style="font-size:12px;opacity:0.85;">
          Mode
          <select id="sathi-wr-mode" style="width:100%;margin-top:4px;padding:7px;border-radius:8px;border:1px solid rgba(255,255,255,0.18);background:#111827;color:#fff;">
            <option value="auto">Auto (Jina → Direct)</option>
            <option value="jina">Jina Reader Only</option>
            <option value="direct">Direct HTML Parser</option>
          </select>
        </label>
        <label style="font-size:12px;opacity:0.85;">
          Max Chars
          <select id="sathi-wr-max" style="width:100%;margin-top:4px;padding:7px;border-radius:8px;border:1px solid rgba(255,255,255,0.18);background:#111827;color:#fff;">
            <option value="4000">4,000 (Fast)</option>
            <option value="8000">8,000 (Balanced)</option>
            <option value="16000">16,000 (Deep)</option>
          </select>
        </label>
      </div>
      <div style="display:flex;gap:8px;margin-top:10px;">
        <input id="sathi-wr-test-url" type="url" placeholder="https://example.com" style="flex:1;padding:7px 9px;border-radius:8px;border:1px solid rgba(255,255,255,0.18);background:#111827;color:#fff;font-size:12px;" />
        <button id="sathi-wr-test-btn" type="button" style="padding:7px 12px;border-radius:8px;border:none;background:#2563eb;color:#fff;font-weight:600;font-size:12px;cursor:pointer;">Test</button>
      </div>
      <div id="sathi-wr-status" style="margin-top:8px;font-size:11px;opacity:0.8;white-space:pre-wrap;"></div>
    `;

    const wsCard = document.getElementById("saathi-web-search-card") || document.getElementById("saathi-update-card");
    if (wsCard && wsCard.parentNode === settings) {
      wsCard.after(card);
    } else {
      settings.appendChild(card);
    }

    const toggleBtn = card.querySelector("#sathi-wr-toggle");
    const modeSel = card.querySelector("#sathi-wr-mode");
    const maxSel = card.querySelector("#sathi-wr-max");
    const testUrl = card.querySelector("#sathi-wr-test-url");
    const testBtn = card.querySelector("#sathi-wr-test-btn");
    const statusEl = card.querySelector("#sathi-wr-status");

    function renderToggle() {
      const on = getEnabled();
      toggleBtn.textContent = on ? "ON" : "OFF";
      toggleBtn.style.background = on ? "#16a34a" : "#4b5563";
      toggleBtn.style.color = "#fff";
    }

    modeSel.value = getMode();
    maxSel.value = String(getMaxChars());
    renderToggle();

    toggleBtn.addEventListener("click", () => {
      localStorage.setItem(KEYS.enabled, String(!getEnabled()));
      renderToggle();
    });

    modeSel.addEventListener("change", () => {
      localStorage.setItem(KEYS.mode, modeSel.value);
      cache.clear();
    });

    maxSel.addEventListener("change", () => {
      localStorage.setItem(KEYS.maxChars, maxSel.value);
      cache.clear();
    });

    testBtn.addEventListener("click", async () => {
      const u = (testUrl.value || "").trim();
      if (!/^https?:\/\//i.test(u)) {
        statusEl.textContent = "⚠️ Valid http:// or https:// URL hala.";
        return;
      }
      statusEl.textContent = "⏳ Reading URL...";
      try {
        const res = await readUrl(u);
        statusEl.textContent = `✅ ${res.source} (${res.totalChars} chars)\n` + res.text.slice(0, 220) + "...";
      } catch (err) {
        statusEl.textContent = "❌ Error: " + err.message;
      }
    });
  }

  window.SathiWebReader = {
    isEnabled: getEnabled,
    extractUrls,
    readUrl,
    buildContext,
    htmlToText
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", injectSettingsCard);
  } else {
    injectSettingsCard();
  }
})();
