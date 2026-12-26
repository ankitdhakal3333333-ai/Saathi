(function () {
  const KEYS = {
    enabled: "sathi_search_extract_enabled",
    maxLinks: "sathi_search_extract_max_links",
    charsPerLink: "sathi_search_extract_chars"
  };

  function getEnabled() {
    const v = localStorage.getItem(KEYS.enabled);
    return v === null ? true : v === "true";
  }

  function getMaxLinks() {
    const n = parseInt(localStorage.getItem(KEYS.maxLinks) || "2", 10);
    return [1, 2, 3].includes(n) ? n : 2;
  }

  function getCharsPerLink() {
    const n = parseInt(localStorage.getItem(KEYS.charsPerLink) || "3500", 10);
    return Number.isFinite(n) && n >= 500 ? n : 3500;
  }

  function isSkippableUrl(url) {
    return /localhost|127\.0\.0\.1|\.(apk|zip|tar|gz|pdf|png|jpe?g|gif|webp|svg|mp4|mp3|wav)(\?|#|$)/i.test(url);
  }

  function getDomain(url) {
    try {
      return new URL(url).hostname.replace(/^www\./, "");
    } catch (_) {
      return "";
    }
  }

  function extractLinks(searchData) {
    if (!searchData) return [];
    const maxLinks = getMaxLinks();
    const found = [];

    function addUrl(raw) {
      if (!raw || typeof raw !== "string") return;
      const url = raw.trim().replace(/[.,;:!?)\]]+$/, "");
      if (!/^https?:\/\//i.test(url)) return;
      if (isSkippableUrl(url)) return;
      if (!found.includes(url)) found.push(url);
    }

    // 1) Structured arrays (sources / results / links)
    const arrCandidates = [searchData.sources, searchData.results, searchData.links];
    for (const arr of arrCandidates) {
      if (Array.isArray(arr)) {
        for (const item of arr) {
          addUrl(typeof item === "string" ? item : (item && (item.url || item.link || item.uri)));
          if (found.length >= maxLinks) return found;
        }
      }
    }

    // 2) Fallback: parse URLs directly from content text/markdown
    const text = typeof searchData === "string"
      ? searchData
      : (searchData.content || searchData.text || JSON.stringify(searchData));
    const matches = (text || "").match(/https?:\/\/[^\s<>"')\]]+/gi) || [];
    for (const raw of matches) {
      addUrl(raw);
      if (found.length >= maxLinks) break;
    }

    return found;
  }

  async function extractFromSearchData(searchData) {
    if (!getEnabled()) return "";
    if (!window.SathiWebReader || typeof window.SathiWebReader.readUrl !== "function") return "";

    const urls = extractLinks(searchData);
    if (!urls.length) return "";

    const limit = getCharsPerLink();
    const settled = await Promise.allSettled(
      urls.map((url) => window.SathiWebReader.readUrl(url))
    );

    const blocks = [];
    settled.forEach((item, idx) => {
      const url = urls[idx];
      const domain = getDomain(url);
      if (item.status === "fulfilled" && item.value && item.value.text) {
        const rawText = item.value.text;
        const snippet = rawText.length > limit ? rawText.slice(0, limit) + "\n...[trimmed]" : rawText;
        blocks.push(
          `Source ${idx + 1}: ${domain} | ${url} (${item.value.source})\n${snippet}`
        );
      }
    });

    if (!blocks.length) return "";
    return `[EXTRACTED SEARCH SOURCES]\n${blocks.join("\n\n---\n\n")}\n[/EXTRACTED SEARCH SOURCES]`;
  }

  function injectSettingsCard() {
    if (document.getElementById("saathi-search-extractor-card")) return;
    const settings = document.getElementById("view-settings");
    if (!settings) return;

    const card = document.createElement("div");
    card.id = "saathi-search-extractor-card";
    card.style.cssText = "margin:14px 0;padding:14px;border-radius:14px;border:1px solid rgba(255,255,255,0.12);background:rgba(255,255,255,0.04);color:#e5e7eb;font-family:inherit;";
    card.innerHTML = `
      <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;margin-bottom:8px;">
        <div>
          <div style="font-weight:700;font-size:15px;">🔎 Search Result Extraction</div>
          <div style="font-size:12px;opacity:0.75;">Web Search ko top links auto-open garera full clean text AI lai dinxa</div>
        </div>
        <button id="sathi-se-toggle" type="button" style="padding:6px 14px;border-radius:999px;border:none;font-weight:700;font-size:12px;cursor:pointer;"></button>
      </div>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:10px;">
        <label style="font-size:12px;opacity:0.85;">
          Max Links
          <select id="sathi-se-links" style="width:100%;margin-top:4px;padding:7px;border-radius:8px;border:1px solid rgba(255,255,255,0.18);background:#111827;color:#fff;">
            <option value="1">1 Link (Fastest)</option>
            <option value="2">2 Links (Balanced)</option>
            <option value="3">3 Links (Deep)</option>
          </select>
        </label>
        <label style="font-size:12px;opacity:0.85;">
          Chars / Link
          <select id="sathi-se-chars" style="width:100%;margin-top:4px;padding:7px;border-radius:8px;border:1px solid rgba(255,255,255,0.18);background:#111827;color:#fff;">
            <option value="2000">2,000 (Light)</option>
            <option value="3500">3,500 (Balanced)</option>
            <option value="6000">6,000 (Deep)</option>
          </select>
        </label>
      </div>
      <div style="margin-top:8px;font-size:11px;opacity:0.7;">
        Note: Slow data (E/2G) ma OFF garera ya 1 Link rakhera chalauna sakxau.
      </div>
    `;

    const anchor = document.getElementById("saathi-web-reader-card")
      || document.getElementById("saathi-web-search-card")
      || document.getElementById("saathi-update-card");
    if (anchor && anchor.parentNode === settings) {
      anchor.after(card);
    } else {
      settings.appendChild(card);
    }

    const toggleBtn = card.querySelector("#sathi-se-toggle");
    const linksSel = card.querySelector("#sathi-se-links");
    const charsSel = card.querySelector("#sathi-se-chars");

    function renderToggle() {
      const on = getEnabled();
      toggleBtn.textContent = on ? "ON" : "OFF";
      toggleBtn.style.background = on ? "#16a34a" : "#4b5563";
      toggleBtn.style.color = "#fff";
    }

    linksSel.value = String(getMaxLinks());
    charsSel.value = String(getCharsPerLink());
    renderToggle();

    toggleBtn.addEventListener("click", () => {
      localStorage.setItem(KEYS.enabled, String(!getEnabled()));
      renderToggle();
    });

    linksSel.addEventListener("change", () => {
      localStorage.setItem(KEYS.maxLinks, linksSel.value);
    });

    charsSel.addEventListener("change", () => {
      localStorage.setItem(KEYS.charsPerLink, charsSel.value);
    });
  }

  window.SathiSearchExtractor = {
    isEnabled: getEnabled,
    extractLinks,
    extractFromSearchData
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", injectSettingsCard);
  } else {
    injectSettingsCard();
  }
})();
