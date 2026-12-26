(function () {
  const KEYS = {
    enabled: "sathi_triggers_enabled",
    rules: "sathi_triggers_rules",
    history: "sathi_triggers_history"
  };

  function getEnabled() {
    const v = localStorage.getItem(KEYS.enabled);
    return v === null ? true : v === "true";
  }

  function loadRules() {
    try {
      const arr = JSON.parse(localStorage.getItem(KEYS.rules) || "[]");
      return Array.isArray(arr) ? arr : [];
    } catch (_) {
      return [];
    }
  }

  function saveRules(rules) {
    localStorage.setItem(KEYS.rules, JSON.stringify(rules.slice(0, 30)));
  }

  function loadHistory() {
    try {
      const arr = JSON.parse(localStorage.getItem(KEYS.history) || "[]");
      return Array.isArray(arr) ? arr : [];
    } catch (_) {
      return [];
    }
  }

  function pushHistory(msg) {
    const entry = { time: new Date().toLocaleTimeString(), msg };
    const next = [entry, ...loadHistory()].slice(0, 10);
    try {
      localStorage.setItem(KEYS.history, JSON.stringify(next));
    } catch (_) {}
    renderHistory();
  }

  function showToast(msg) {
    let t = document.getElementById("sathi-tr-toast");
    if (!t) {
      t = document.createElement("div");
      t.id = "sathi-tr-toast";
      t.style.cssText = "position:fixed;bottom:130px;left:50%;transform:translateX(-50%);background:#1e1b4b;color:#e0e7ff;border:1px solid rgba(129,140,248,0.5);padding:8px 14px;border-radius:999px;font-size:12px;font-weight:600;z-index:100003;box-shadow:0 6px 20px rgba(0,0,0,0.45);transition:opacity 0.2s;max-width:90vw;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;";
      document.body.appendChild(t);
    }
    t.textContent = msg;
    t.style.opacity = "1";
    clearTimeout(t._timer);
    t._timer = setTimeout(() => { t.style.opacity = "0"; }, 2400);
  }

  function executeAction(rule, ctx) {
    const val = (rule.value || "").trim();
    const label = `${ctx.provider || "AI"}/${ctx.model || "model"} (${ctx.event || rule.event})`;
    try {
      switch (rule.action) {
        case "toast":
          showToast(val || `⚡ Triggered: ${label}`);
          break;
        case "prompt_builder":
          if (window.SathiPromptBuilder && window.SathiPromptBuilder.open) {
            window.SathiPromptBuilder.open();
          }
          break;
        case "tab_tools": {
          const btn = document.querySelector('[data-view="tools"]');
          if (btn) btn.click();
          showToast("⚡ Switched to Tools");
          break;
        }
        case "tab_vault": {
          const btn = document.querySelector('[data-view="vault"]');
          if (btn) btn.click();
          showToast("⚡ Switched to Vault");
          break;
        }
        case "memory_log":
          if (window.SathiMemory && typeof window.SathiMemory.add === "function") {
            const text = val || `AI Event: ${label} status=${ctx.status ?? "-"} ms=${ctx.ms ?? "-"}`;
            window.SathiMemory.add(text, "trigger");
          } else {
            showToast("Memory Brain unavailable");
          }
          break;
        case "webhook": {
          const hook = val || (localStorage.getItem("sathi_adapter_webhook") || "").trim();
          if (hook && /^https?:\/\//i.test(hook)) {
            fetch(hook, {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ trigger: rule.name || rule.event, context: ctx })
            }).catch(() => {});
          }
          break;
        }
        case "custom_js":
          if (val) {
            const fn = new Function("ctx", "showToast", val);
            fn(ctx, showToast);
          }
          break;
      }
      pushHistory(`✅ ${rule.event} → ${rule.action} (${ctx.provider || "AI"})`);
    } catch (err) {
      pushHistory(`❌ ${rule.event} → ${rule.action}: ${err.message}`);
    }
  }

  function handleEvent(event, ctx) {
    if (!getEnabled()) return;
    const rules = loadRules();
    const provider = (ctx && ctx.provider) || "Any";
    for (const rule of rules) {
      if (!rule.enabled) continue;
      if (rule.event !== event) continue;
      if (rule.provider && rule.provider !== "Any" && rule.provider !== provider) continue;
      executeAction(rule, { ...(ctx || {}), event });
    }
  }

  function addRule(rule) {
    const rules = loadRules();
    const item = {
      id: "tr_" + Date.now() + "_" + Math.floor(Math.random() * 999),
      enabled: true,
      event: rule.event || "success",
      provider: rule.provider || "Any",
      action: rule.action || "toast",
      value: rule.value || "",
      name: rule.name || `${rule.event} → ${rule.action}`
    };
    saveRules([item, ...rules]);
    renderRules();
    return item;
  }

  function removeRule(id) {
    saveRules(loadRules().filter((r) => r.id !== id));
    renderRules();
  }

  function toggleRule(id) {
    const next = loadRules().map((r) => r.id === id ? { ...r, enabled: !r.enabled } : r);
    saveRules(next);
    renderRules();
  }

  function bindAdapter() {
    if (!window.SathiAIAdapter || typeof window.SathiAIAdapter.on !== "function") return;
    if (window.__sathiTriggersBound) return;
    window.__sathiTriggersBound = true;
    ["start", "success", "error", "fallback", "complete"].forEach((ev) => {
      window.SathiAIAdapter.on(ev, (ctx) => handleEvent(ev, ctx));
    });
  }

  function renderHistory() {
    const el = document.getElementById("sathi-tr-history");
    if (!el) return;
    const hist = loadHistory();
    if (!hist.length) {
      el.innerHTML = '<div style="opacity:0.6;">No triggers fired yet.</div>';
      return;
    }
    el.innerHTML = hist.map((h) =>
      `<div style="padding:3px 0;border-bottom:1px solid rgba(255,255,255,0.06);">${h.msg} <span style="opacity:0.55;float:right;">${h.time}</span></div>`
    ).join("");
  }

  function renderRules() {
    const listEl = document.getElementById("sathi-tr-list");
    if (!listEl) return;
    const rules = loadRules();
    if (!rules.length) {
      listEl.innerHTML = '<div style="font-size:11px;opacity:0.65;">No rules yet. Mathi bata rule add gara ya Quick Preset thicha.</div>';
      return;
    }
    listEl.innerHTML = "";
    rules.forEach((rule) => {
      const row = document.createElement("div");
      row.style.cssText = "display:flex;align-items:center;justify-content:space-between;gap:6px;padding:7px 8px;border-radius:8px;background:rgba(255,255,255,0.05);font-size:11px;";
      const info = document.createElement("div");
      info.style.cssText = "flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;";
      info.innerHTML = `<b>${rule.event}</b> (${rule.provider}) → <b>${rule.action}</b>${rule.value ? ` <span style="opacity:0.7;">[${rule.value.slice(0, 18)}]</span>` : ""}`;

      const btns = document.createElement("div");
      btns.style.cssText = "display:flex;gap:4px;flex-shrink:0;";

      const onBtn = document.createElement("button");
      onBtn.type = "button";
      onBtn.textContent = rule.enabled ? "ON" : "OFF";
      onBtn.style.cssText = `padding:3px 7px;border-radius:6px;border:none;color:#fff;font-size:10px;font-weight:700;cursor:pointer;background:${rule.enabled ? "#16a34a" : "#4b5563"};`;
      onBtn.addEventListener("click", () => toggleRule(rule.id));

      const testBtn = document.createElement("button");
      testBtn.type = "button";
      testBtn.textContent = "▶";
      testBtn.style.cssText = "padding:3px 7px;border-radius:6px;border:none;background:#2563eb;color:#fff;font-size:10px;cursor:pointer;";
      testBtn.addEventListener("click", () => executeAction(rule, { provider: "Test", model: "demo", status: 200, ms: 99, event: rule.event }));

      const delBtn = document.createElement("button");
      delBtn.type = "button";
      delBtn.textContent = "🗑";
      delBtn.style.cssText = "padding:3px 7px;border-radius:6px;border:none;background:rgba(239,68,68,0.28);color:#fca5a5;font-size:10px;cursor:pointer;";
      delBtn.addEventListener("click", () => removeRule(rule.id));

      btns.appendChild(onBtn);
      btns.appendChild(testBtn);
      btns.appendChild(delBtn);
      row.appendChild(info);
      row.appendChild(btns);
      listEl.appendChild(row);
    });
  }

  function injectSettingsCard() {
    if (document.getElementById("saathi-plugin-triggers-card")) return;
    const settings = document.getElementById("view-settings");
    if (!settings) return;

    const card = document.createElement("div");
    card.id = "saathi-plugin-triggers-card";
    card.style.cssText = "margin:14px 0;padding:14px;border-radius:14px;border:1px solid rgba(255,255,255,0.12);background:rgba(255,255,255,0.04);color:#e5e7eb;font-family:inherit;";
    card.innerHTML = `
      <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;margin-bottom:8px;">
        <div>
          <div style="font-weight:700;font-size:15px;">⚡ Plugin Triggers</div>
          <div style="font-size:12px;opacity:0.75;">AI callback event aayepaxi plugin/action auto-run gara</div>
        </div>
        <button id="sathi-tr-toggle" type="button" style="padding:6px 14px;border-radius:999px;border:none;font-weight:700;font-size:12px;cursor:pointer;"></button>
      </div>

      <div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:8px;">
        <button id="sathi-tr-p1" type="button" style="padding:4px 8px;border-radius:999px;border:1px solid rgba(239,68,68,0.45);background:rgba(239,68,68,0.15);color:#fecaca;font-size:10px;cursor:pointer;">+ Error Alert</button>
        <button id="sathi-tr-p2" type="button" style="padding:4px 8px;border-radius:999px;border:1px solid rgba(34,197,94,0.45);background:rgba(34,197,94,0.15);color:#bbf7d0;font-size:10px;cursor:pointer;">+ Success → Memory</button>
        <button id="sathi-tr-p3" type="button" style="padding:4px 8px;border-radius:999px;border:1px solid rgba(99,102,241,0.45);background:rgba(99,102,241,0.15);color:#c7d2fe;font-size:10px;cursor:pointer;">+ Fallback Alert</button>
      </div>

      <div style="display:grid;grid-template-columns:1fr 1fr;gap:6px;">
        <select id="sathi-tr-event" style="padding:7px;border-radius:8px;border:1px solid rgba(255,255,255,0.18);background:#111827;color:#fff;font-size:12px;">
          <option value="success">When: AI Success</option>
          <option value="error">When: AI Error</option>
          <option value="fallback">When: AI Fallback</option>
          <option value="start">When: AI Start</option>
          <option value="complete">When: AI Complete</option>
        </select>
        <select id="sathi-tr-provider" style="padding:7px;border-radius:8px;border:1px solid rgba(255,255,255,0.18);background:#111827;color:#fff;font-size:12px;">
          <option value="Any">Provider: Any</option>
          <option value="Gemini">Gemini</option>
          <option value="OpenAI">OpenAI</option>
          <option value="Groq">Groq</option>
          <option value="OpenRouter">OpenRouter</option>
          <option value="DeepSeek">DeepSeek</option>
          <option value="Anthropic">Anthropic</option>
          <option value="Custom AI">Custom AI</option>
        </select>
      </div>

      <select id="sathi-tr-action" style="width:100%;margin-top:6px;padding:7px;border-radius:8px;border:1px solid rgba(255,255,255,0.18);background:#111827;color:#fff;font-size:12px;">
        <option value="toast">Then: Show Custom Toast</option>
        <option value="memory_log">Then: Log to Memory Brain</option>
        <option value="prompt_builder">Then: Open Prompt Builder</option>
        <option value="tab_tools">Then: Switch to Tools Tab</option>
        <option value="tab_vault">Then: Switch to Vault Tab</option>
        <option value="webhook">Then: Send Webhook POST</option>
        <option value="custom_js">Then: Run Custom JS Plugin</option>
      </select>

      <input id="sathi-tr-value" type="text" placeholder="Optional: Toast msg / Webhook URL / JS snippet" style="width:100%;box-sizing:border-box;margin-top:6px;padding:7px 9px;border-radius:8px;border:1px solid rgba(255,255,255,0.18);background:#111827;color:#fff;font-size:12px;" />

      <button id="sathi-tr-add" type="button" style="width:100%;margin-top:7px;padding:8px;border-radius:8px;border:none;background:#4f46e5;color:#fff;font-weight:700;font-size:12px;cursor:pointer;">+ Add Trigger Rule</button>

      <div style="margin-top:10px;font-size:11px;font-weight:700;opacity:0.85;">Active Rules:</div>
      <div id="sathi-tr-list" style="display:grid;gap:6px;margin-top:5px;"></div>

      <div style="margin-top:10px;font-size:11px;font-weight:700;opacity:0.85;">Recent Fires:</div>
      <div id="sathi-tr-history" style="margin-top:4px;max-height:95px;overflow-y:auto;font-size:11px;background:#0b1220;padding:7px;border-radius:8px;border:1px solid rgba(255,255,255,0.08);"></div>
    `;

    const anchor = document.getElementById("saathi-ai-adapter-card")
      || document.getElementById("saathi-prompt-builder-card")
      || document.getElementById("saathi-search-extractor-card")
      || document.getElementById("saathi-update-card");
    if (anchor && anchor.parentNode === settings) {
      anchor.after(card);
    } else {
      settings.appendChild(card);
    }

    const toggleBtn = card.querySelector("#sathi-tr-toggle");
    function renderToggle() {
      const on = getEnabled();
      toggleBtn.textContent = on ? "ON" : "OFF";
      toggleBtn.style.background = on ? "#16a34a" : "#4b5563";
      toggleBtn.style.color = "#fff";
    }
    renderToggle();
    renderRules();
    renderHistory();

    toggleBtn.addEventListener("click", () => {
      localStorage.setItem(KEYS.enabled, String(!getEnabled()));
      renderToggle();
    });

    card.querySelector("#sathi-tr-add").addEventListener("click", () => {
      addRule({
        event: card.querySelector("#sathi-tr-event").value,
        provider: card.querySelector("#sathi-tr-provider").value,
        action: card.querySelector("#sathi-tr-action").value,
        value: card.querySelector("#sathi-tr-value").value.trim()
      });
      card.querySelector("#sathi-tr-value").value = "";
      showToast("✅ Trigger rule added!");
    });

    card.querySelector("#sathi-tr-p1").addEventListener("click", () => {
      addRule({ event: "error", provider: "Any", action: "toast", value: "⚠️ AI error aayo! Retry garxu..." });
    });
    card.querySelector("#sathi-tr-p2").addEventListener("click", () => {
      addRule({ event: "success", provider: "Any", action: "memory_log", value: "" });
    });
    card.querySelector("#sathi-tr-p3").addEventListener("click", () => {
      addRule({ event: "fallback", provider: "Any", action: "toast", value: "🔁 Auto-fallback model switched!" });
    });
  }

  window.SathiTriggers = {
    isEnabled: getEnabled,
    add: addRule,
    remove: removeRule,
    list: loadRules,
    fire: handleEvent
  };

  function init() {
    bindAdapter();
    injectSettingsCard();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
