(() => {
  'use strict';
  if (sessionStorage.getItem('sathiai_boot_shown')) return;
  sessionStorage.setItem('sathiai_boot_shown', '1');

  function getGreeting() {
    const h = new Date().getHours();
    if (h < 12) return 'Good Morning';
    if (h < 17) return 'Good Afternoon';
    return 'Good Evening';
  }

  function show() {
    if (document.getElementById('sathi-boot-hud')) return;
    const ov = document.createElement('div');
    ov.id = 'sathi-boot-hud';
    ov.style.cssText = 'position:fixed;inset:0;z-index:99999;display:flex;flex-direction:column;align-items:center;justify-content:center;padding:28px;text-align:center;background:radial-gradient(circle at top,#0f172a,#020617 70%);color:#e2e8f0;font-family:system-ui,-apple-system,sans-serif;transition:opacity 0.5s ease;';
    ov.innerHTML = `
      <div style="width:68px;height:68px;border-radius:20px;display:flex;align-items:center;justify-content:center;font-size:32px;background:linear-gradient(135deg,#06b6d4,#6366f1);box-shadow:0 0 36px rgba(6,182,212,0.55);margin-bottom:18px;">✨</div>
      <div style="font-size:26px;font-weight:800;letter-spacing:0.5px;color:#fff;margin-bottom:4px;">SathiAI</div>
      <div style="font-size:14px;color:#7dd3fc;margin-bottom:18px;">${getGreeting()}, Ankit • Systems Ready</div>
      <div id="sbh-tip" style="max-width:300px;font-size:12.5px;line-height:1.5;color:#cbd5e1;padding:12px 14px;border-radius:14px;background:rgba(15,23,42,0.85);border:1px solid rgba(56,189,248,0.28);">Loading today's AI tip...</div>
      <div style="margin-top:16px;font-size:11px;color:#64748b;">Tap anywhere to continue</div>
    `;
    document.body.appendChild(ov);

    const dismiss = () => {
      if (!ov.parentNode) return;
      ov.style.opacity = '0';
      setTimeout(() => ov.remove(), 500);
    };
    ov.addEventListener('click', dismiss);

    fetch('https://raw.githubusercontent.com/ankitdhakal3333333-ai/Saathi/main/memory.json?t=' + Date.now(), { cache: 'no-store' })
      .then(r => r.ok ? r.json() : [])
      .then(list => {
        const tipEl = document.getElementById('sbh-tip');
        if (!tipEl) return;
        if (Array.isArray(list) && list.length) {
          const pick = list[Math.floor(Math.random() * list.length)];
          tipEl.textContent = '🧠 ' + (pick.text || 'Stay curious and keep building!');
        } else {
          tipEl.textContent = '🚀 Ready to build, code, and automate!';
        }
      })
      .catch(() => {
        const tipEl = document.getElementById('sbh-tip');
        if (tipEl) tipEl.textContent = '🚀 Offline Ready • Welcome back!';
      });

    setTimeout(dismiss, 2800);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', show);
  else show();
})();
