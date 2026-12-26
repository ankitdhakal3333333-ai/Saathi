(function () {
  const KEYS = {
    enabled: "sathi_prompt_builder_enabled",
    saved: "sathi_prompt_builder_saved"
  };

  const TEMPLATES = [
    {
      name: "Code / Bug Fix",
      role: "Senior Software Engineer & Debugger",
      task: "Find the root cause of this bug and provide the exact minimal fix.",
      context: "",
      format: "Step-by-step with exact copy-paste code",
      lang: "Nepanglish (Romanized Nepali)"
    },
    {
      name: "Explain Simply",
      role: "Friendly Expert Teacher",
      task: "Explain this topic simply with a real-life example.",
      context: "",
      format: "Short bullet points",
      lang: "Nepanglish (Romanized Nepali)"
    },
    {
      name: "Deep Research",
      role: "Senior Research Analyst",
      task: "Analyze this topic thoroughly with verified facts, pros/cons, and conclusion.",
      context: "",
      format: "Structured headings & table",
      lang: "English"
    },
    {
      name: "Auto-Coder Plugin",
      role: "Expert Mobile Web UI Developer",
      task: "Build a clean, dark-mode interactive widget/plugin.",
      context: "Use pure inline CSS only, do NOT use Tailwind CSS. Make it mobile-friendly.",
      format: "Direct working HTML/JS code only",
      lang: "English"
    },
    {
      name: "Termux Command",
      role: "Android Termux & Linux Expert",
      task: "Give a safe, non-interactive single-line Termux command for this task.",
      context: "",
      format: "Exact copy-paste bash command + 1-line explanation",
      lang: "Nepanglish (Romanized Nepali)"
    },
    {
      name: "Summarize URL",
      role: "Concise Information Summarizer",
      task: "Read the provided link/content and give key takeaways and action items.",
      context: "Paste URL here: https://",
      format: "5 clear bullet points",
      lang: "Nepanglish (Romanized Nepali)"
    }
  ];

  function getEnabled() {
    const v = localStorage.getItem(KEYS.enabled);
    return v === null ? true : v === "true";
  }

  function loadSaved() {
    try {
      const arr = JSON.parse(localStorage.getItem(KEYS.saved) || "[]");
      return Array.isArray(arr) ? arr : [];
    } catch (_) {
      return [];
    }
  }

  function saveList(list) {
    localStorage.setItem(KEYS.saved, JSON.stringify(list.slice(0, 30)));
  }

  function buildPromptText({ role, task, context, format, lang }) {
    const parts = [];
    if (role && role.trim()) parts.push(`Role: Act as a ${role.trim()}.`);
    if (task && task.trim()) parts.push(`Task: ${task.trim()}`);
    if (context && context.trim()) parts.push(`Context:\n${context.trim()}`);
    if (format && format.trim()) parts.push(`Output Format: ${format.trim()}.`);
    if (lang && lang.trim()) parts.push(`Language: Reply in ${lang.trim()}.`);
    parts.push("Be accurate, practical, and concise.");
    return parts.join("\n\n");
  }

  function showToast(msg) {
    let t = document.getElementById("sathi-pb-toast");
    if (!t) {
      t = document.createElement("div");
      t.id = "sathi-pb-toast";
      t.style.cssText = "position:fixed;bottom:84px;left:50%;transform:translateX(-50%);background:#111827;color:#f9fafb;border:1px solid rgba(255,255,255,0.2);padding:8px 14px;border-radius:999px;font-size:12px;z-index:100001;box-shadow:0 6px 20px rgba(0,0,0,0.45);transition:opacity 0.2s;";
      document.body.appendChild(t);
    }
    t.textContent = msg;
    t.style.opacity = "1";
    clearTimeout(t._timer);
    t._timer = setTimeout(() => { t.style.opacity = "0"; }, 2000);
  }

  function copyText(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      return navigator.clipboard.writeText(text).then(() => true).catch(() => false);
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
      return Promise.resolve(true);
    } catch (_) {
      return Promise.resolve(false);
    }
  }

  function sendToChat(text) {
    const chatTab = document.querySelector('[data-view="chat"]');
    if (chatTab) chatTab.click();
    setTimeout(() => {
      const input = document.querySelector('#view-chat textarea, #chat-input, textarea[placeholder*="Ask"], textarea[placeholder*="Message"], input[placeholder*="Message"]');
      if (input) {
        input.value = text;
        input.dispatchEvent(new Event("input", { bubbles: true }));
        input.dispatchEvent(new Event("change", { bubbles: true }));
        input.focus();
        showToast("Prompt chat box ma ready xa!");
      } else {
        copyText(text);
        showToast("Copied! Chat box ma paste gara.");
      }
    }, 120);
  }

  function ensureModal() {
    let modal = document.getElementById("sathi-pb-modal");
    if (modal) return modal;

    modal = document.createElement("div");
    modal.id = "sathi-pb-modal";
    modal.style.cssText = "display:none;position:fixed;inset:0;background:rgba(0,0,0,0.72);backdrop-filter:blur(4px);z-index:100000;align-items:center;justify-content:center;padding:12px;";
    modal.innerHTML = `
      <div style="width:100%;max-width:460px;max-height:90vh;overflow-y:auto;background:#0f172a;color:#e5e7eb;border:1px solid rgba(255,255,255,0.14);border-radius:16px;padding:14px;font-family:inherit;box-shadow:0 20px 50px rgba(0,0,0,0.6);">
        <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:10px;">
          <div style="font-weight:700;font-size:16px;">✨ AI Prompt Builder</div>
          <button id="sathi-pb-close" type="button" style="background:rgba(255,255,255,0.1);color:#fff;border:none;border-radius:8px;padding:5px 10px;cursor:pointer;font-weight:700;">✕</button>
        </div>

        <div id="sathi-pb-presets" style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:10px;"></div>

        <div style="display:grid;gap:8px;">
          <input id="sathi-pb-role" type="text" placeholder="Role (e.g. Senior Android Developer)" style="width:100%;box-sizing:border-box;padding:8px 10px;border-radius:8px;border:1px solid rgba(255,255,255,0.18);background:#1e293b;color:#fff;font-size:13px;" />
          <textarea id="sathi-pb-task" rows="2" placeholder="Task / Goal (K garna cha?)" style="width:100%;box-sizing:border-box;padding:8px 10px;border-radius:8px;border:1px solid rgba(255,255,255,0.18);background:#1e293b;color:#fff;font-size:13px;resize:vertical;"></textarea>
          <textarea id="sathi-pb-context" rows="2" placeholder="Context / Code / Error / URL (Optional)" style="width:100%;box-sizing:border-box;padding:8px 10px;border-radius:8px;border:1px solid rgba(255,255,255,0.18);background:#1e293b;color:#fff;font-size:13px;resize:vertical;"></textarea>
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">
            <select id="sathi-pb-format" style="width:100%;padding:8px;border-radius:8px;border:1px solid rgba(255,255,255,0.18);background:#1e293b;color:#fff;font-size:12px;">
              <option value="Step-by-step">Step-by-step</option>
              <option value="Short bullet points">Short bullet points</option>
              <option value="Direct working code only">Direct code only</option>
              <option value="Structured headings & table">Headings & table</option>
              <option value="Exact copy-paste bash command + 1-line explanation">Termux command</option>
              <option value="5 clear bullet points">5 bullet summary</option>
            </select>
            <select id="sathi-pb-lang" style="width:100%;padding:8px;border-radius:8px;border:1px solid rgba(255,255,255,0.18);background:#1e293b;color:#fff;font-size:12px;">
              <option value="Nepanglish (Romanized Nepali)">Nepanglish</option>
              <option value="English">English</option>
              <option value="Nepali (Devanagari)">नेपाली</option>
            </select>
          </div>
        </div>

        <div style="margin-top:10px;font-size:11px;opacity:0.75;margin-bottom:4px;">Live Prompt Preview:</div>
        <textarea id="sathi-pb-preview" rows="5" style="width:100%;box-sizing:border-box;padding:8px 10px;border-radius:8px;border:1px solid rgba(99,102,241,0.45);background:#020617;color:#cbd5e1;font-size:12px;resize:vertical;"></textarea>

        <div style="display:grid;grid-template-columns:1fr 1fr 1.2fr;gap:8px;margin-top:10px;">
          <button id="sathi-pb-copy" type="button" style="padding:9px;border-radius:8px;border:none;background:#334155;color:#fff;font-weight:700;font-size:12px;cursor:pointer;">📋 Copy</button>
          <button id="sathi-pb-save" type="button" style="padding:9px;border-radius:8px;border:none;background:#0d9488;color:#fff;font-weight:700;font-size:12px;cursor:pointer;">💾 Save</button>
          <button id="sathi-pb-use" type="button" style="padding:9px;border-radius:8px;border:none;background:#4f46e5;color:#fff;font-weight:700;font-size:12px;cursor:pointer;">🚀 Use in Chat</button>
        </div>

        <div id="sathi-pb-saved-wrap" style="margin-top:12px;border-top:1px solid rgba(255,255,255,0.1);padding-top:10px;">
          <div style="font-size:12px;font-weight:700;margin-bottom:6px;">Saved Prompts</div>
          <div id="sathi-pb-saved-list" style="display:grid;gap:6px;"></div>
        </div>
      </div>
    `;
    document.body.appendChild(modal);

    const roleEl = modal.querySelector("#sathi-pb-role");
    const taskEl = modal.querySelector("#sathi-pb-task");
    const ctxEl = modal.querySelector("#sathi-pb-context");
    const fmtEl = modal.querySelector("#sathi-pb-format");
    const langEl = modal.querySelector("#sathi-pb-lang");
    const prevEl = modal.querySelector("#sathi-pb-preview");
    const presetsEl = modal.querySelector("#sathi-pb-presets");
    const savedListEl = modal.querySelector("#sathi-pb-saved-list");

    function updatePreview() {
      prevEl.value = buildPromptText({
        role: roleEl.value,
        task: taskEl.value,
        context: ctxEl.value,
        format: fmtEl.value,
        lang: langEl.value
      });
    }

    function renderSaved() {
      const list = loadSaved();
      if (!list.length) {
        savedListEl.innerHTML = '<div style="font-size:11px;opacity:0.6;">No saved prompts yet.</div>';
        return;
      }
      savedListEl.innerHTML = "";
      list.forEach((item, idx) => {
        const row = document.createElement("div");
        row.style.cssText = "display:flex;align-items:center;justify-content:space-between;gap:6px;background:rgba(255,255,255,0.05);padding:6px 8px;border-radius:8px;font-size:12px;";
        const title = document.createElement("button");
        title.type = "button";
        title.textContent = item.title || ("Prompt " + (idx + 1));
        title.style.cssText = "flex:1;text-align:left;background:none;border:none;color:#e5e7eb;cursor:pointer;font-size:12px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;";
        title.addEventListener("click", () => {
          prevEl.value = item.text || "";
          showToast("Loaded saved prompt!");
        });
        const del = document.createElement("button");
        del.type = "button";
        del.textContent = "🗑";
        del.style.cssText = "background:rgba(239,68,68,0.2);border:none;color:#fca5a5;border-radius:6px;padding:3px 7px;cursor:pointer;font-size:11px;";
        del.addEventListener("click", () => {
          const next = loadSaved().filter((_, i) => i !== idx);
          saveList(next);
          renderSaved();
        });
        row.appendChild(title);
        row.appendChild(del);
        savedListEl.appendChild(row);
      });
    }

    TEMPLATES.forEach((tpl) => {
      const b = document.createElement("button");
      b.type = "button";
      b.textContent = tpl.name;
      b.style.cssText = "padding:5px 9px;border-radius:999px;border:1px solid rgba(99,102,241,0.45);background:rgba(99,102,241,0.16);color:#c7d2fe;font-size:11px;font-weight:600;cursor:pointer;";
      b.addEventListener("click", () => {
        roleEl.value = tpl.role;
        taskEl.value = tpl.task;
        ctxEl.value = tpl.context;
        fmtEl.value = tpl.format;
        langEl.value = tpl.lang;
        updatePreview();
      });
      presetsEl.appendChild(b);
    });

    [roleEl, taskEl, ctxEl, fmtEl, langEl].forEach((el) => {
      el.addEventListener("input", updatePreview);
      el.addEventListener("change", updatePreview);
    });

    modal.querySelector("#sathi-pb-close").addEventListener("click", () => {
      modal.style.display = "none";
    });
    modal.addEventListener("click", (e) => {
      if (e.target === modal) modal.style.display = "none";
    });

    modal.querySelector("#sathi-pb-copy").addEventListener("click", async () => {
      const ok = await copyText(prevEl.value);
      showToast(ok ? "Copied to clipboard!" : "Copy failed");
    });

    modal.querySelector("#sathi-pb-save").addEventListener("click", () => {
      const text = (prevEl.value || "").trim();
      if (!text) return showToast("Prompt khali xa!");
      const title = (taskEl.value || roleEl.value || "Custom Prompt").trim().slice(0, 38);
      const list = [{ title, text }, ...loadSaved()];
      saveList(list);
      renderSaved();
      showToast("Saved!");
    });

    modal.querySelector("#sathi-pb-use").addEventListener("click", () => {
      const text = (prevEl.value || "").trim();
      if (!text) return showToast("Prompt khali xa!");
      modal.style.display = "none";
      sendToChat(text);
    });

    updatePreview();
    renderSaved();
    return modal;
  }

  function openBuilder() {
    const modal = ensureModal();
    modal.style.display = "flex";
  }

  function syncFab() {
    let fab = document.getElementById("sathi-pb-fab");
    if (!fab) {
      fab = document.createElement("button");
      fab.id = "sathi-pb-fab";
      fab.type = "button";
      fab.title = "AI Prompt Builder";
      fab.textContent = "✨";
      const savedPos = JSON.parse(localStorage.getItem("sathi_pb_fab_pos") || "null");
      fab.style.cssText = "position:fixed;right:10px;bottom:210px;width:38px;height:38px;border-radius:999px;border:1px solid rgba(255,255,255,0.25);background:linear-gradient(135deg,#4f46e5,#0ea5e9);color:#fff;font-size:17px;cursor:pointer;z-index:9999;box-shadow:0 6px 18px rgba(79,70,229,0.45);display:flex;align-items:center;justify-content:center;touch-action:none;opacity:0.92;";
      if (savedPos && typeof savedPos.left === "number" && typeof savedPos.top === "number") {
        fab.style.right = "auto";
        fab.style.bottom = "auto";
        fab.style.left = savedPos.left + "px";
        fab.style.top = savedPos.top + "px";
      }
      let dragging = false, moved = false, startX = 0, startY = 0, origL = 0, origT = 0;
      fab.addEventListener("pointerdown", (e) => {
        dragging = true; moved = false;
        const r = fab.getBoundingClientRect();
        startX = e.clientX; startY = e.clientY; origL = r.left; origT = r.top;
      });
      window.addEventListener("pointermove", (e) => {
        if (!dragging) return;
        const dx = e.clientX - startX, dy = e.clientY - startY;
        if (Math.hypot(dx, dy) > 6) moved = true;
        if (!moved) return;
        const nl = Math.max(4, Math.min(window.innerWidth - 42, origL + dx));
        const nt = Math.max(60, Math.min(window.innerHeight - 90, origT + dy));
        fab.style.right = "auto"; fab.style.bottom = "auto";
        fab.style.left = nl + "px"; fab.style.top = nt + "px";
      });
      window.addEventListener("pointerup", () => {
        if (!dragging) return;
        dragging = false;
        if (moved) {
          const r = fab.getBoundingClientRect();
          localStorage.setItem("sathi_pb_fab_pos", JSON.stringify({ left: Math.round(r.left), top: Math.round(r.top) }));
        }
      });
      fab.addEventListener("click", (e) => { if (moved) { e.stopImmediatePropagation(); moved = false; } }, true);
      fab.addEventListener("click", openBuilder);
      document.body.appendChild(fab);
    }
    fab.style.display = getEnabled() ? "flex" : "none";
  }

  function injectSettingsCard() {
    if (document.getElementById("saathi-prompt-builder-card")) return;
    const settings = document.getElementById("view-settings");
    if (!settings) return;

    const card = document.createElement("div");
    card.id = "saathi-prompt-builder-card";
    card.style.cssText = "margin:14px 0;padding:14px;border-radius:14px;border:1px solid rgba(255,255,255,0.12);background:rgba(255,255,255,0.04);color:#e5e7eb;font-family:inherit;";
    card.innerHTML = `
      <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;">
        <div>
          <div style="font-weight:700;font-size:15px;">✨ AI Prompt Builder</div>
          <div style="font-size:12px;opacity:0.75;">Templates, saved prompts & live builder (floating ✨ button)</div>
        </div>
        <button id="sathi-pb-toggle" type="button" style="padding:6px 14px;border-radius:999px;border:none;font-weight:700;font-size:12px;cursor:pointer;"></button>
      </div>
      <div style="margin-top:10px;">
        <button id="sathi-pb-open" type="button" style="width:100%;padding:8px 12px;border-radius:8px;border:none;background:#4f46e5;color:#fff;font-weight:700;font-size:12px;cursor:pointer;">✨ Open Prompt Builder</button>
      </div>
    `;

    const anchor = document.getElementById("saathi-search-extractor-card")
      || document.getElementById("saathi-web-reader-card")
      || document.getElementById("saathi-web-search-card")
      || document.getElementById("saathi-update-card");
    if (anchor && anchor.parentNode === settings) {
      anchor.after(card);
    } else {
      settings.appendChild(card);
    }

    const toggleBtn = card.querySelector("#sathi-pb-toggle");
    function renderToggle() {
      const on = getEnabled();
      toggleBtn.textContent = on ? "ON" : "OFF";
      toggleBtn.style.background = on ? "#16a34a" : "#4b5563";
      toggleBtn.style.color = "#fff";
    }
    renderToggle();

    toggleBtn.addEventListener("click", () => {
      localStorage.setItem(KEYS.enabled, String(!getEnabled()));
      renderToggle();
      syncFab();
    });

    card.querySelector("#sathi-pb-open").addEventListener("click", openBuilder);
  }

  window.SathiPromptBuilder = {
    open: openBuilder,
    isEnabled: getEnabled,
    buildPromptText
  };

  function init() {
    injectSettingsCard();
    syncFab();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
