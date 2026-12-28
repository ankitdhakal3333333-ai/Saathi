(function () {
  const getPlugin = () => {
    if (!window.Capacitor) return null;
    if (window.Capacitor.Plugins && window.Capacitor.Plugins.SathiBg) return window.Capacitor.Plugins.SathiBg;
    if (typeof window.Capacitor.registerPlugin === "function") {
      try { return window.Capacitor.registerPlugin("SathiBg"); } catch (_) {}
    }
    return null;
  };
  const readKey = () => {
    const el = document.getElementById("geminiKey");
    if (el && el.value.trim()) return el.value.trim();
    if (window.state && window.state.settings && window.state.settings.geminiKey) return String(window.state.settings.geminiKey).trim();
    return "";
  };

  function injectCard() {
    if (document.getElementById("saathi-bg-service-card")) return;
    const settings = document.getElementById("view-settings");
    if (!settings) return;
    const card = document.createElement("div");
    card.id = "saathi-bg-service-card";
    card.style.cssText = "margin:14px 0;padding:14px;border-radius:14px;border:1px solid rgba(168,85,247,0.35);background:rgba(255,255,255,0.04);color:#e5e7eb;font-family:inherit;";
    card.innerHTML = `
      <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;margin-bottom:8px;">
        <div>
          <div style="font-weight:700;font-size:15px;">🎙️💬 Background Assistant</div>
          <div style="font-size:12px;opacity:0.75;">Notification mai 💬 Command reply + 🎤 Mic (Java/Kotlin/Termux/AI)</div>
        </div>
        <span id="sathi-bg-badge" style="font-size:11px;font-weight:700;padding:4px 10px;border-radius:999px;background:#374151;color:#fff;">OFF</span>
      </div>
      <div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:6px;margin-top:8px;">
        <button id="sathi-bg-start" type="button" style="padding:8px;border-radius:8px;border:none;background:#16a34a;color:#fff;font-size:11px;font-weight:700;cursor:pointer;">▶ Start</button>
        <button id="sathi-bg-listen" type="button" style="padding:8px;border-radius:8px;border:none;background:#7c3aed;color:#fff;font-size:11px;font-weight:700;cursor:pointer;">🎤 Listen</button>
        <button id="sathi-bg-stop" type="button" style="padding:8px;border-radius:8px;border:none;background:#dc2626;color:#fff;font-size:11px;font-weight:700;cursor:pointer;">⏹ Stop</button>
      </div>
      <button id="sathi-bg-sync" type="button" style="width:100%;margin-top:6px;padding:7px;border-radius:8px;border:none;background:#2563eb;color:#fff;font-size:11px;font-weight:700;cursor:pointer;">🔑 Sync API Key to Background</button>
            <button id="sathi-bg-acc-btn" type="button" style="width:100%;margin-top:6px;padding:7px;border-radius:8px;border:none;background:#0f766e;color:#fff;font-size:11px;font-weight:700;cursor:pointer;">👁️ Enable Screen Reader (Accessibility)</button>
<div id="sathi-bg-msg" style="margin-top:8px;font-size:11px;opacity:0.8;">Code questions (Java/Kotlin/Python) auto-save to ~/SathiWork/ when Bridge is ON.</div>
    `;
    const anchor = document.getElementById("saathi-termux-router-card") || document.getElementById("saathi-source-links-card") || document.getElementById("saathi-update-card");
    if (anchor && anchor.parentNode === settings) anchor.after(card); else settings.appendChild(card);

    const badge = card.querySelector("#sathi-bg-badge");
    const msg = card.querySelector("#sathi-bg-msg");
    const setRunning = (r) => { badge.textContent = r ? "ON" : "OFF"; badge.style.background = r ? "#16a34a" : "#374151"; };

    const syncConfig = async (pl) => {
      if (!pl || !pl.configure) return;
      await pl.configure({
        geminiKey: readKey(),
        bridgeUrl: localStorage.getItem("sathi_vtr_url") || "http://127.0.0.1:8787/run",
        bridgeToken: localStorage.getItem("sathi_vtr_token") || "sathi-termux-1234"
      });
    };

    const p0 = getPlugin();
    if (p0 && p0.status) p0.status().then((r) => setRunning(!!(r && r.running))).catch(() => {});

    card.querySelector("#sathi-bg-sync").addEventListener("click", async () => {
      const pl = getPlugin();
      if (!pl) { msg.textContent = "⚠️ Available only inside installed APK."; return; }
      try {
        const k = readKey();
        if (!k) { msg.textContent = "⚠️ No Gemini API Key found! Save your key above first."; return; }
        await syncConfig(pl);
        const mask = k.length > 8 ? (k.slice(0, 4) + "..." + k.slice(-4)) : "****";
        msg.textContent = "✅ API Key synced (" + mask + ") — Standalone Jarvis ready!";
      }
      catch (e) { msg.textContent = "❌ " + (e.message || e); }
    });
    card.querySelector("#sathi-bg-start").addEventListener("click", async () => {
      const pl = getPlugin();
      if (!pl) { msg.textContent = "⚠️ Available only inside installed APK."; return; }
      try { await syncConfig(pl); await pl.start(); setRunning(true); msg.textContent = "✅ Started! Notification ma 💬 Command ra 🎤 Listen hera."; }
      catch (e) { msg.textContent = "❌ " + (e.message || e); }
    });
    card.querySelector("#sathi-bg-listen").addEventListener("click", async () => {
      const pl = getPlugin();
      if (!pl) { msg.textContent = "⚠️ Available only inside installed APK."; return; }
      try { await syncConfig(pl); await pl.listen(); setRunning(true); msg.textContent = "🎤 Listening in background..."; }
      catch (e) { msg.textContent = "❌ " + (e.message || e); }
    });
    
    const accBtn = card.querySelector("#sathi-bg-acc-btn");
    if (accBtn) {
      accBtn.addEventListener("click", async () => {
        const pl = getPlugin();
        if (!pl || !pl.openAccessibility) { msg.textContent = "⚠️ Available only inside installed APK."; return; }
        try { await pl.openAccessibility(); msg.textContent = "👉 Accessibility → SathiAI Screen Agent ON gara!"; }
        catch (e) { msg.textContent = "❌ " + (e.message || e); }
      });
    }
    card.querySelector("#sathi-bg-stop").addEventListener("click", async () => {
      const pl = getPlugin();
      if (!pl) { msg.textContent = "⚠️ Available only inside installed APK."; return; }
      try { await pl.stop(); setRunning(false); msg.textContent = "⏹ Stopped."; }
      catch (e) { msg.textContent = "❌ " + (e.message || e); }
    });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", injectCard); else injectCard();
})();
