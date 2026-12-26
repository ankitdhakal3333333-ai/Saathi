(function () {
  const KEYS = {
    enabled: "sathi_adapter_enabled",
    toast: "sathi_adapter_toast",
    vibrate: "sathi_adapter_vibrate",
    webhook: "sathi_adapter_webhook",
    logs: "sathi_adapter_logs"
  };

  const AI_ENDPOINT_RE = /generativelanguage\.googleapis\.com|api\.openai\.com|api\.groq\.com|openrouter\.ai|api\.deepseek\.com|api\.anthropic\.com|\/v1\/chat\/completions|\/api\/chat|\/api\/generate/i;
  const MAX_LOGS = 15;
  const listeners = {
    start: [],
    success: [],
    error: [],
    complete: [],
    fallback: []
  };

  function getBool(key, defVal) {
    const v = localStorage.getItem(key);
    return v === null ? defVal : v === "true";
  }

  function getWebhook() {
    return (localStorage.getItem(KEYS.webhook) || "").trim();
  }

  function getLogs() {
    try {
      const arr = JSON.parse(localStorage.getItem(KEYS.logs) || "[]");
      return Array.isArray(arr) ? arr : [];
    } catch (_) {
      return [];
    }
  }

  function pushLog(entry) {
    const next = [entry, ...getLogs()].slice(0, MAX_LOGS);
    try {
      localStorage.setItem(KEYS.logs, JSON.stringify(next));
    } catch (_) {}
    renderLogs();
  }

  function detectProvider(url) {
    if (/generativelanguage\.googleapis\.com/i.test(url)) return "Gemini";
    if (/api\.openai\.com/i.test(url)) return "OpenAI";
    if (/api\.groq\.com/i.test(url)) return "Groq";
    if (/openrouter\.ai/i.test(url)) return "OpenRouter";
    if (/api\.deepseek\.com/i.test(url)) return "DeepSeek";
    if (/api\.anthropic\.com/i.test(url)) return "Anthropic";
    return "Custom AI";
  }

  function extractModel(url, bodyStr) {
    const mUrl = (url || "").match(/\/models\/([^:?/]+)/i);
    if (mUrl) return mUrl[1];
    if (bodyStr && typeof bodyStr === "string") {
      try {
        const parsed = JSON.parse(bodyStr);
        if (parsed && parsed.model) return String(parsed.model);
      } catch (_) {}
    }
    return "unknown";
  }

  function showToast(msg, isError) {
    if (!getBool(KEYS.toast, true)) return;
    let t = document.getElementById("sathi-adapter-toast");
    if (!t) {
      t = document.createElement("div");
      t.id = "sathi-adapter-toast";
      t.style.cssText = "position:fixed;top:14px;left:50%;transform:translateX(-50%);padding:7px 14px;border-radius:999px;font-size:12px;font-weight:600;color:#fff;z-index:100002;box-shadow:0 6px 20px rgba(0,0,0,0.45);transition:opacity 0.2s;max-width:90vw;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;";
      document.body.appendChild(t);
    }
    t.textContent = msg;
    t.style.background = isError ? "#b91c1c" : "#0f766e";
    t.style.opacity = "1";
    clearTimeout(t._timer);
    t._timer = setTimeout(() => { t.style.opacity = "0"; }, 2200);
  }

  function doVibrate(pattern) {
    if (!getBool(KEYS.vibrate, false)) return;
    try {
      if (navigator.vibrate) navigator.vibrate(pattern);
    } catch (_) {}
  }

  function sendWebhook(payload) {
    const hookUrl = getWebhook();
    if (!hookUrl || !/^https?:\/\//i.test(hookUrl)) return;
    if (origFetch) {
      origFetch(hookUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      }).catch(() => {});
    }
  }

  function on(event, fn) {
    if (listeners[event] && typeof fn === "function") {
      listeners[event].push(fn);
    }
  }

  function off(event, fn) {
    if (!listeners[event]) return;
    listeners[event] = listeners[event].filter((cb) => cb !== fn);
  }

  function emit(event, payload) {
    if (!getBool(KEYS.enabled, true)) return;
    const data = {
      event,
      time: new Date().toLocaleTimeString(),
      ...(payload || {})
    };

    const list = listeners[event] || [];
    for (const cb of list) {
      try { cb(data); } catch (e) { console.warn("Adapter callback error:", e); }
    }

    if (event === "success" || event === "error" || event === "fallback") {
      pushLog(data);
    }

    if (event === "success") {
      showToast(`✅ ${data.provider || "AI"} (${data.model || "model"}) · ${data.ms || 0}ms`, false);
      doVibrate(30);
      sendWebhook(data);
    } else if (event === "error") {
      showToast(`⚠️ ${data.provider || "AI"} Error ${data.status || ""}`, true);
      doVibrate([60, 40, 60]);
      sendWebhook(data);
    } else if (event === "fallback") {
      showToast(`🔁 Fallback: ${data.model || "next model"}`, false);
    }
  }

  async function runWithCallbacks(meta, asyncFn) {
    const startedAt = Date.now();
    const base = { provider: meta?.provider || "Custom AI", model: meta?.model || "unknown" };
    emit("start", base);
    try {
      const result = await asyncFn();
      const ms = Date.now() - startedAt;
      emit("success", { ...base, status: 200, ms });
      emit("complete", { ...base, ok: true, ms });
      return result;
    } catch (err) {
      const ms = Date.now() - startedAt;
      emit("error", { ...base, status: err?.status || 0, message: err?.message || String(err), ms });
      emit("complete", { ...base, ok: false, ms });
      throw err;
    }
  }

  // Wrap window.fetch safely to observe AI calls across all providers
  const origFetch = window.fetch ? window.fetch.bind(window) : null;
  if (origFetch && !window.__sathiAdapterPatched) {
    window.__sathiAdapterPatched = true;
    window.fetch = async function (input, init) {
      const url = typeof input === "string" ? input : (input && input.url) || "";
      const isAI = getBool(KEYS.enabled, true) && AI_ENDPOINT_RE.test(url);
      if (!isAI) return origFetch(input, init);

      const provider = detectProvider(url);
      const bodyStr = init && typeof init.body === "string" ? init.body : "";
      const model = extractModel(url, bodyStr);
      const startedAt = Date.now();

      emit("start", { provider, model, url });
      try {
        const res = await origFetch(input, init);
        const ms = Date.now() - startedAt;
        if (res.ok) {
          emit("success", { provider, model, status: res.status, ms });
        } else {
          emit("error", { provider, model, status: res.status, message: "HTTP " + res.status, ms });
        }
        emit("complete", { provider, model, status: res.status, ok: res.ok, ms });
        return res;
      } catch (err) {
        const ms = Date.now() - startedAt;
        emit("error", { provider, model, status: 0, message: err?.message || "Network error", ms });
        emit("complete", { provider, model, status: 0, ok: false, ms });
        throw err;
      }
    };
  }

  function renderLogs() {
    const el = document.getElementById("sathi-ad-logs");
    if (!el) return;
    const logs = getLogs();
    if (!logs.length) {
      el.innerHTML = '<div style="opacity:0.6;">No callback events yet.</div>';
      return;
    }
    el.innerHTML = logs.map((l) => {
      const icon = l.event === "success" ? "✅" : (l.event === "error" ? "❌" : "🔁");
      const ms = l.ms != null ? ` · ${l.ms}ms` : "";
      const st = l.status ? ` [${l.status}]` : "";
      return `<div style="padding:4px 0;border-bottom:1px solid rgba(255,255,255,0.06);">${icon} <b>${l.provider || "AI"}</b> / ${l.model || "model"}${st}${ms} <span style="opacity:0.55;float:right;">${l.time || ""}</span></div>`;
    }).join("");
  }

  function injectSettingsCard() {
    if (document.getElementById("saathi-ai-adapter-card")) return;
    const settings = document.getElementById("view-settings");
    if (!settings) return;

    const card = document.createElement("div");
    card.id = "saathi-ai-adapter-card";
    card.style.cssText = "margin:14px 0;padding:14px;border-radius:14px;border:1px solid rgba(255,255,255,0.12);background:rgba(255,255,255,0.04);color:#e5e7eb;font-family:inherit;";
    card.innerHTML = `
      <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;margin-bottom:8px;">
        <div>
          <div style="font-weight:700;font-size:15px;">🔌 AI Adapter Callbacks</div>
          <div style="font-size:12px;opacity:0.75;">Sabai AI models ko auto-hook garxa (latency, errors & webhook)</div>
        </div>
        <button id="sathi-ad-toggle" type="button" style="padding:6px 14px;border-radius:999px;border:none;font-weight:700;font-size:12px;cursor:pointer;"></button>
      </div>
      <div style="display:flex;gap:8px;margin-top:8px;flex-wrap:wrap;">
        <label style="display:flex;align-items:center;gap:5px;font-size:12px;background:rgba(255,255,255,0.06);padding:5px 9px;border-radius:8px;">
          <input id="sathi-ad-toast" type="checkbox" /> Toast Alert
        </label>
        <label style="display:flex;align-items:center;gap:5px;font-size:12px;background:rgba(255,255,255,0.06);padding:5px 9px;border-radius:8px;">
          <input id="sathi-ad-vib" type="checkbox" /> Vibrate
        </label>
      </div>
      <div style="margin-top:8px;">
        <input id="sathi-ad-webhook" type="url" placeholder="Optional Webhook POST URL (https://...)" style="width:100%;box-sizing:border-box;padding:7px 9px;border-radius:8px;border:1px solid rgba(255,255,255,0.18);background:#111827;color:#fff;font-size:12px;" />
      </div>
      <div style="display:flex;gap:8px;margin-top:8px;">
        <button id="sathi-ad-test" type="button" style="flex:1;padding:7px;border-radius:8px;border:none;background:#0d9488;color:#fff;font-weight:700;font-size:12px;cursor:pointer;">Test Callback</button>
        <button id="sathi-ad-clear" type="button" style="padding:7px 12px;border-radius:8px;border:none;background:#374151;color:#fff;font-weight:600;font-size:12px;cursor:pointer;">Clear Log</button>
      </div>
      <div id="sathi-ad-logs" style="margin-top:10px;max-height:130px;overflow-y:auto;font-size:11px;background:#0b1220;padding:8px;border-radius:8px;border:1px solid rgba(255,255,255,0.08);"></div>
    `;

    const anchor = document.getElementById("saathi-prompt-builder-card")
      || document.getElementById("saathi-search-extractor-card")
      || document.getElementById("saathi-web-reader-card")
      || document.getElementById("saathi-update-card");
    if (anchor && anchor.parentNode === settings) {
      anchor.after(card);
    } else {
      settings.appendChild(card);
    }

    const toggleBtn = card.querySelector("#sathi-ad-toggle");
    const toastChk = card.querySelector("#sathi-ad-toast");
    const vibChk = card.querySelector("#sathi-ad-vib");
    const hookInput = card.querySelector("#sathi-ad-webhook");

    function renderToggle() {
      const on = getBool(KEYS.enabled, true);
      toggleBtn.textContent = on ? "ON" : "OFF";
      toggleBtn.style.background = on ? "#16a34a" : "#4b5563";
      toggleBtn.style.color = "#fff";
    }

    renderToggle();
    toastChk.checked = getBool(KEYS.toast, true);
    vibChk.checked = getBool(KEYS.vibrate, false);
    hookInput.value = getWebhook();
    renderLogs();

    toggleBtn.addEventListener("click", () => {
      localStorage.setItem(KEYS.enabled, String(!getBool(KEYS.enabled, true)));
      renderToggle();
    });
    toastChk.addEventListener("change", () => localStorage.setItem(KEYS.toast, String(toastChk.checked)));
    vibChk.addEventListener("change", () => localStorage.setItem(KEYS.vibrate, String(vibChk.checked)));
    hookInput.addEventListener("change", () => localStorage.setItem(KEYS.webhook, hookInput.value.trim()));

    card.querySelector("#sathi-ad-test").addEventListener("click", () => {
      emit("success", { provider: "TestAdapter", model: "demo-model", status: 200, ms: 120 });
    });
    card.querySelector("#sathi-ad-clear").addEventListener("click", () => {
      localStorage.setItem(KEYS.logs, "[]");
      renderLogs();
    });
  }

  window.SathiAIAdapter = {
    on,
    register: on,
    off,
    emit,
    runWithCallbacks,
    getLogs,
    isEnabled: () => getBool(KEYS.enabled, true)
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", injectSettingsCard);
  } else {
    injectSettingsCard();
  }
})();
