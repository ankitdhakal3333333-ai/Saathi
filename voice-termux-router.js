(function () {
  const KEYS = {
    enabled: "sathi_vtr_enabled",
    url: "sathi_vtr_url",
    token: "sathi_vtr_token"
  };

  const DEFAULT_URL = "http://127.0.0.1:8787/run";
  const DEFAULT_TOKEN = "sathi-termux-1234";

  const getEnabled = () => {
    const v = localStorage.getItem(KEYS.enabled);
    return v === null ? true : v === "true";
  };
  const getUrl = () => (localStorage.getItem(KEYS.url) || DEFAULT_URL).trim();
  const getToken = () => (localStorage.getItem(KEYS.token) || DEFAULT_TOKEN).trim();

  function routeCommand(rawText) {
    const t = (rawText || "").toLowerCase().trim();
    if (!t) return null;
    if (/apk.*build|build.*apk|naya apk|release.*apk/i.test(t)) {
      return {
        label: "Build APK (GitHub Actions)",
        cmd: "cd ~/Saathi && gh workflow run build-apk.yml && sleep 2 && gh run list -L 2"
      };
    }
    if (/status|build.*check|run.*list|progress/i.test(t)) {
      return {
        label: "Check APK Build Status",
        cmd: "cd ~/Saathi && gh run list -L 3"
      };
    }
    if (/pull|sync|update repo/i.test(t)) {
      return {
        label: "Git Pull (--rebase)",
        cmd: "cd ~/Saathi && git pull --rebase && git status -s"
      };
    }
    if (/file|list|ls\b|folder|dekhau/i.test(t)) {
      return {
        label: "List ~/Saathi",
        cmd: "ls -la ~/Saathi"
      };
    }
    if (/ping|test|hello|check bridge/i.test(t)) {
      return {
        label: "Ping Termux Bridge",
        cmd: 'echo "SathiAI Termux Bridge OK" && date'
      };
    }
    return null;
  }

  async function runShell(cmd) {
    const url = getUrl();
    const token = getToken();
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 30000);
    try {
      const res = await fetch(url, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": "Bearer " + token,
          "X-Bridge-Token": token
        },
        body: JSON.stringify({ command: cmd, cmd }),
        signal: ctrl.signal
      });
      const text = await res.text();
      let parsed = null;
      try { parsed = JSON.parse(text); } catch (_) {}
      if (!res.ok) {
        return { ok: false, output: parsed?.error || text || ("HTTP " + res.status) };
      }
      const out = parsed ? (parsed.output || parsed.stdout || parsed.result || JSON.stringify(parsed, null, 2)) : text;
      const err = parsed && parsed.stderr ? "\n[stderr]\n" + parsed.stderr : "";
      const code = parsed && typeof parsed.returncode === "number" ? `\n[exit code: ${parsed.returncode}]` : "";
      return { ok: true, output: (out + err + code).trim() || "[done]" };
    } catch (e) {
      return { ok: false, output: "[bridge error] " + (e.name === "AbortError" ? "Timeout (30s)" : e.message) };
    } finally {
      clearTimeout(timer);
    }
  }

  function injectSettingsCard() {
    if (document.getElementById("saathi-termux-router-card")) return;
    const settings = document.getElementById("view-settings");
    if (!settings) return;

    const card = document.createElement("div");
    card.id = "saathi-termux-router-card";
    card.style.cssText = "margin:14px 0;padding:14px;border-radius:14px;border:1px solid rgba(34,197,94,0.3);background:rgba(255,255,255,0.04);color:#e5e7eb;font-family:inherit;";
    card.innerHTML = `
      <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;margin-bottom:8px;">
        <div>
          <div style="font-weight:700;font-size:15px;">🤖 Termux Voice Router <span id="sathi-vtr-badge" style="font-size:10px;padding:2px 6px;border-radius:999px;background:#374151;margin-left:4px;">Checking</span></div>
          <div style="font-size:12px;opacity:0.75;">Voice ya 1-tap bata sidhai APK build & Termux actions</div>
        </div>
        <button id="sathi-vtr-toggle" type="button" style="padding:6px 14px;border-radius:999px;border:none;font-weight:700;font-size:12px;cursor:pointer;"></button>
      </div>

      <div style="display:grid;grid-template-columns:1.4fr 1fr;gap:6px;margin-top:8px;">
        <input id="sathi-vtr-url" type="url" placeholder="http://127.0.0.1:8787/run" style="padding:6px 8px;border-radius:8px;border:1px solid rgba(255,255,255,0.18);background:#111827;color:#fff;font-size:11px;" />
        <input id="sathi-vtr-token" type="password" placeholder="Bridge token" style="padding:6px 8px;border-radius:8px;border:1px solid rgba(255,255,255,0.18);background:#111827;color:#fff;font-size:11px;" />
      </div>

      <div style="display:flex;gap:6px;margin-top:8px;">
        <input id="sathi-vtr-input" type="text" placeholder="e.g. apk build gar / build status / git pull" style="flex:1;padding:7px 9px;border-radius:8px;border:1px solid rgba(255,255,255,0.18);background:#111827;color:#fff;font-size:12px;" />
        <button id="sathi-vtr-mic" type="button" style="padding:7px 10px;border-radius:8px;border:none;background:#7c3aed;color:#fff;font-weight:700;font-size:12px;cursor:pointer;">🎤</button>
        <button id="sathi-vtr-run" type="button" style="padding:7px 11px;border-radius:8px;border:none;background:#16a34a;color:#fff;font-weight:700;font-size:12px;cursor:pointer;">Run</button>
      </div>

      <div style="display:grid;grid-template-columns:1fr 1fr;gap:6px;margin-top:8px;">
        <button id="sathi-vtr-b1" type="button" style="padding:7px;border-radius:8px;border:none;background:#2563eb;color:#fff;font-size:11px;font-weight:700;cursor:pointer;">🚀 Build APK</button>
        <button id="sathi-vtr-b2" type="button" style="padding:7px;border-radius:8px;border:none;background:#0f766e;color:#fff;font-size:11px;font-weight:700;cursor:pointer;">📊 Build Status</button>
        <button id="sathi-vtr-b3" type="button" style="padding:7px;border-radius:8px;border:none;background:#475569;color:#fff;font-size:11px;font-weight:700;cursor:pointer;">⬇️ Git Pull</button>
        <button id="sathi-vtr-b4" type="button" style="padding:7px;border-radius:8px;border:none;background:#334155;color:#fff;font-size:11px;font-weight:700;cursor:pointer;">📁 List ~/Saathi</button>
      </div>

      <pre id="sathi-vtr-out" style="margin:8px 0 0;padding:8px;border-radius:8px;background:#020617;border:1px solid rgba(255,255,255,0.1);color:#a7f3d0;font-size:11px;max-height:140px;overflow:auto;white-space:pre-wrap;">Ready. Termux Bridge ON rakhera button thicha wa bola.</pre>
    `;

    const anchor = document.getElementById("saathi-source-links-card")
      || document.getElementById("saathi-plugin-triggers-card")
      || document.getElementById("saathi-update-card");
    if (anchor && anchor.parentNode === settings) anchor.after(card);
    else settings.appendChild(card);

    const badge = card.querySelector("#sathi-vtr-badge");
    const toggleBtn = card.querySelector("#sathi-vtr-toggle");
    const urlEl = card.querySelector("#sathi-vtr-url");
    const tokEl = card.querySelector("#sathi-vtr-token");
    const inpEl = card.querySelector("#sathi-vtr-input");
    const outEl = card.querySelector("#sathi-vtr-out");

    urlEl.value = getUrl();
    tokEl.value = getToken();
    urlEl.addEventListener("change", () => localStorage.setItem(KEYS.url, urlEl.value.trim()));
    tokEl.addEventListener("change", () => localStorage.setItem(KEYS.token, tokEl.value.trim()));

    const renderToggle = () => {
      const on = getEnabled();
      toggleBtn.textContent = on ? "ON" : "OFF";
      toggleBtn.style.background = on ? "#16a34a" : "#4b5563";
      toggleBtn.style.color = "#fff";
    };
    renderToggle();
    toggleBtn.addEventListener("click", () => {
      localStorage.setItem(KEYS.enabled, String(!getEnabled()));
      renderToggle();
    });

    async function execAction(label, cmd) {
      if (!getEnabled()) { outEl.textContent = "⚠️ Router OFF xa. Mathi ON gara."; return; }
      outEl.textContent = `⏳ Running: ${label}...\n$ ${cmd}`;
      const res = await runShell(cmd);
      outEl.textContent = `${res.ok ? "✅" : "❌"} ${label}\n\n${res.output}`;
      badge.textContent = res.ok ? "🟢 Connected" : "🔴 Offline";
      badge.style.background = res.ok ? "#14532d" : "#7f1d1d";
    }

    async function checkPing() {
      const res = await runShell("echo OK");
      badge.textContent = res.ok ? "🟢 Connected" : "🔴 Offline";
      badge.style.background = res.ok ? "#14532d" : "#7f1d1d";
    }
    checkPing();

    card.querySelector("#sathi-vtr-b1").addEventListener("click", () => execAction("Build APK", "cd ~/Saathi && gh workflow run build-apk.yml && sleep 2 && gh run list -L 2"));
    card.querySelector("#sathi-vtr-b2").addEventListener("click", () => execAction("Build Status", "cd ~/Saathi && gh run list -L 3"));
    card.querySelector("#sathi-vtr-b3").addEventListener("click", () => execAction("Git Pull", "cd ~/Saathi && git pull --rebase && git status -s"));
    card.querySelector("#sathi-vtr-b4").addEventListener("click", () => execAction("List ~/Saathi", "ls -la ~/Saathi"));

    card.querySelector("#sathi-vtr-run").addEventListener("click", () => {
      const raw = (inpEl.value || "").trim();
      const routed = routeCommand(raw);
      if (routed) execAction(routed.label, routed.cmd);
      else if (raw) outEl.textContent = "❓ Bujhina bro. Try: 'apk build gar', 'build status', 'git pull', 'files dekhau'";
    });

    card.querySelector("#sathi-vtr-mic").addEventListener("click", () => {
      const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
      if (!SR) { outEl.textContent = "⚠️ Mic SpeechRecognition yo WebView ma available xaina — quick button use gara!"; return; }
      const rec = new SR();
      rec.lang = "en-US";
      rec.interimResults = false;
      rec.maxAlternatives = 1;
      outEl.textContent = "🎤 Listening... bola (e.g. 'build apk')";
      rec.onresult = (ev) => {
        const spoken = ev.results[0][0].transcript || "";
        inpEl.value = spoken;
        const routed = routeCommand(spoken);
        if (routed) execAction(routed.label + ` ("${spoken}")`, routed.cmd);
        else outEl.textContent = `🎤 Sune: "${spoken}"\nMatch bhayena — try: 'build apk', 'build status', 'git pull'`;
      };
      rec.onerror = (e) => { outEl.textContent = "❌ Mic error: " + e.error; };
      rec.start();
    });
  }

  window.SathiTermuxRouter = { routeCommand, runShell, isEnabled: getEnabled };

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", injectSettingsCard);
  else injectSettingsCard();
})();
