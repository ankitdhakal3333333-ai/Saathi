/**
 * Saathi Agent v2 - Autonomous Mobile Computer-Use Agent Interface
 * Provides floating FAB and panel UI to control autonomous Android UI navigation,
 * supporting Gemini and OpenRouter vision models, native Accessibility bridge, and overlay HUD.
 */
(function () {
  if (document.getElementById('saathi-agent-v2-fab')) return;

  const fab = document.createElement('button');
  fab.id = 'saathi-agent-v2-fab';
  fab.textContent = '🤖';
  fab.title = 'Saathi Agent v2';
  fab.style.cssText = 'position:fixed;right:14px;bottom:84px;z-index:9998;width:46px;height:46px;border-radius:50%;border:1px solid rgba(56,189,248,.55);background:rgba(15,23,42,.92);color:#fff;font-size:20px;box-shadow:0 6px 20px rgba(0,0,0,.45);cursor:pointer;';
  document.body.appendChild(fab);

  const panel = document.createElement('div');
  panel.id = 'saathi-agent-v2-panel';
  panel.style.cssText = 'display:none;position:fixed;right:14px;bottom:138px;left:14px;max-width:360px;margin-left:auto;z-index:9999;background:rgba(15,23,42,.96);border:1px solid rgba(56,189,248,.4);border-radius:16px;padding:12px;color:#e2e8f0;font-family:system-ui,sans-serif;box-shadow:0 12px 32px rgba(0,0,0,.55);';
  panel.innerHTML =
    '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">' +
      '<b style="font-size:14px;color:#38bdf8;">Saathi Computer-Use Agent v2</b>' +
      '<button id="av2-close" style="background:none;border:none;color:#94a3b8;font-size:16px;cursor:pointer;">✕</button>' +
    '</div>' +
    '<textarea id="av2-goal" rows="2" placeholder="e.g. Open Settings and check Battery" style="width:100%;box-sizing:border-box;border-radius:10px;border:1px solid #334155;background:#0f172a;color:#fff;padding:8px;font-size:13px;margin-bottom:6px;"></textarea>' +
    '<select id="av2-provider" style="width:100%;box-sizing:border-box;border-radius:10px;border:1px solid #334155;background:#0f172a;color:#38bdf8;padding:6px 8px;font-size:12px;margin-bottom:6px;">' +
      '<option value="gemini">Gemini (Default)</option>' +
      '<option value="openrouter">OpenRouter: Nemotron 3.5 Super VL (free)</option>' +
    '</select>' +
    '<input id="av2-key" type="password" placeholder="API Key (saved locally)" style="width:100%;box-sizing:border-box;border-radius:10px;border:1px solid #334155;background:#0f172a;color:#fff;padding:7px 8px;font-size:12px;margin-bottom:6px;" />' +
    '<label style="display:flex;align-items:center;gap:6px;font-size:12px;margin-bottom:8px;color:#cbd5e1;">' +
      '<input id="av2-vision" type="checkbox" /> Screenshot Vision (Android 11+)' +
    '</label>' +
    '<label style="display:flex;align-items:center;gap:6px;font-size:11px;margin-bottom:6px;color:#fca5a5;">' +'<input id="av2-live-toggle" type="checkbox" /> 🔴 Live Screen Mode (1 FPS + Voice)' +'</label>' +
    '<label style="display:flex;align-items:center;gap:6px;font-size:11px;margin-bottom:6px;color:#86efac;">' +'<input id="av2-gv-toggle" type="checkbox" /> 🎮 Game Vision Mode (ON/OFF)' +'</label>' +
    '<div style="display:flex;align-items:center;gap:6px;margin-bottom:6px;font-size:11px;color:#cbd5e1;"><span>Thinking:</span><select id="av2-think" style="flex:1;padding:5px 6px;border-radius:8px;border:1px solid #334155;background:#0f172a;color:#e2e8f0;font-size:11px;"><option value="MINIMAL">MINIMAL (Fastest)</option><option value="LOW" selected>LOW (Balanced)</option><option value="MEDIUM">MEDIUM (Smarter)</option><option value="HIGH">HIGH (Deepest)</option></select></div>' +
    '<div style="display:flex;gap:6px;margin-bottom:8px;">' +
      '<button id="av2-start" style="flex:1;padding:8px;border:none;border-radius:10px;background:#0284c7;color:#fff;font-weight:600;font-size:13px;">Start</button>' +
      '<button id="av2-stop" style="flex:1;padding:8px;border:none;border-radius:10px;background:#b91c1c;color:#fff;font-weight:600;font-size:13px;">Stop</button>' +
    '</div>' +
    
    '<div style="display:flex;gap:6px;margin-bottom:8px;">' +
      '<button id="av2-acc" style="flex:1;padding:6px;border:1px solid #334155;border-radius:8px;background:#1e293b;color:#cbd5e1;font-size:11px;">Accessibility</button>' +
      '<button id="av2-ovr" style="flex:1;padding:6px;border:1px solid #334155;border-radius:8px;background:#1e293b;color:#cbd5e1;font-size:11px;">Overlay</button>' +
      '<button id="av2-shizuku" style="flex:1;padding:6px;border:1px solid #0284c7;border-radius:8px;background:#0c4a6e;color:#e0f2fe;font-size:11px;">⚡ Shizuku</button>' +
    '</div>' +
    '<div id="av2-status" style="font-size:11px;color:#93c5fd;min-height:16px;word-break:break-word;margin-bottom:6px;">Idle</div>' +
    '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:3px;"><span style="font-size:10px;color:#94a3b8;">Saved History</span><button id="av2-hclear" style="background:none;border:none;color:#64748b;font-size:10px;cursor:pointer;">Clear</button></div>' +
    '<pre id="av2-hist" style="margin:0;max-height:110px;overflow:auto;background:#020617;border:1px solid #1e293b;border-radius:8px;padding:6px;font-size:10px;line-height:1.35;color:#cbd5e1;white-space:pre-wrap;word-break:break-word;">Loading...</pre>';
  document.body.appendChild(panel);

  const providerSel = document.getElementById('av2-provider');
  const keyInput = document.getElementById('av2-key');
  const savedProv = localStorage.getItem('saathi_av2_provider') || 'gemini';
  providerSel.value = savedProv;
  const loadProvKey = () => {
    const p = providerSel.value;
    if (p === 'openrouter') {
      keyInput.value = localStorage.getItem('saathi_av2_or_key') || '';
      keyInput.placeholder = 'OpenRouter API Key (sk-or-...)';
    } else {
      keyInput.value = localStorage.getItem('saathi_av2_key') || localStorage.getItem('gemini_api_key') || '';
      keyInput.placeholder = 'Gemini API Key (saved locally)';
    }
  };
  const saveProvKey = () => {
    const p = providerSel.value;
    localStorage.setItem('saathi_av2_provider', p);
    const v = keyInput.value.trim();
    if (p === 'openrouter') localStorage.setItem('saathi_av2_or_key', v);
    else localStorage.setItem('saathi_av2_key', v);
  };
  loadProvKey();
  providerSel.addEventListener('change', () => { localStorage.setItem('saathi_av2_provider', providerSel.value); loadProvKey(); });
  keyInput.addEventListener('change', saveProvKey);

  const statusEl = document.getElementById('av2-status');
  const bridge = () => window.SaathiAgent;

  fab.onclick = () => {
    panel.style.display = panel.style.display === 'none' ? 'block' : 'none';
  };
  document.getElementById('av2-close').onclick = () => { panel.style.display = 'none'; };

  const _ls=document.getElementById('av2-live-start'); if(_ls) _ls.onclick = () => {
    const key = localStorage.getItem('saathi_av2_key') || keyInput.value.trim();
    const tl = (document.getElementById('av2-think') || {}).value || 'LOW';
    if (key) localStorage.setItem('saathi_av2_key', key);
    if (!bridge() || !bridge().startLive) { statusEl.textContent = 'Live API needs updated APK.'; return; }
    statusEl.textContent = '[LIVE] ' + bridge().startLive(key, tl);
  };
  const _lx=document.getElementById('av2-live-stop'); if(_lx) _lx.onclick = () => {
    if (bridge() && bridge().stopLive) statusEl.textContent = bridge().stopLive();
  };
  document.getElementById('av2-acc').onclick = () => {
    if (bridge()) bridge().openAccessibility();
    else statusEl.textContent = 'Native APK bridge not available (browser mode).';
  };
  document.getElementById('av2-shizuku').onclick = () => {
    if (bridge() && bridge().requestShizuku) {
      statusEl.textContent = bridge().requestShizuku();
    } else statusEl.textContent = 'Update APK for Shizuku.';
  };
  document.getElementById('av2-ovr').onclick = () => {
    if (bridge()) bridge().openOverlay();
    else statusEl.textContent = 'Native APK bridge not available (browser mode).';
  };
  const thinkSel = document.getElementById('av2-think');
  const savedThink = localStorage.getItem('saathi_av2_think') || 'LOW';
  if (thinkSel) {
    thinkSel.value = savedThink;
    thinkSel.addEventListener('change', () => {
      localStorage.setItem('saathi_av2_think', thinkSel.value);
      if (bridge() && bridge().setThinkingLevel) bridge().setThinkingLevel(thinkSel.value);
    });
  }

  document.getElementById('av2-start').onclick = () => {
    if (bridge() && bridge().setThinkingLevel && thinkSel) bridge().setThinkingLevel(thinkSel.value);
    const goal = document.getElementById('av2-goal').value.trim();
    const key = keyInput.value.trim();
    const vision = document.getElementById('av2-vision').checked;
    if (key) saveProvKey();
    if (!goal) { statusEl.textContent = 'Goal lekha pahila!'; return; }
    if (!bridge()) { statusEl.textContent = 'APK ma matra background agent chalcha.'; return; }
    const model = providerSel.value === 'openrouter' ? 'nvidia/nemotron-3.5-super-vl:free' : 'gemini-3.8-flash';
    statusEl.textContent = bridge().start(goal, key, vision, model, 36);
  };
  document.getElementById('av2-hclear').onclick = () => { if (bridge() && bridge().clearHistory) bridge().clearHistory(); document.getElementById('av2-hist').textContent = 'Cleared.'; };
  document.getElementById('av2-stop').onclick = () => {
    if (bridge()) statusEl.textContent = bridge().stop();
  };

  setInterval(() => {
    if (panel.style.display !== 'none' && bridge()) {
      try { statusEl.textContent = bridge().status(); if (bridge().getHistory) { const h = document.getElementById('av2-hist'); h.textContent = bridge().getHistory(); h.scrollTop = h.scrollHeight; } } catch (e) {}
    }
  }, 1500);

  // saathi_unified_v2_wired: unify Start/Stop with Live Screen toggle
  (function () {
    const liveChk = document.getElementById('av2-live-toggle');
    if (liveChk) {
      liveChk.checked = localStorage.getItem('saathi_av2_live') === '1';
      liveChk.addEventListener('change', () => {
        localStorage.setItem('saathi_av2_live', liveChk.checked ? '1' : '0');
        const sb = document.getElementById('av2-start');
        if (sb) sb.textContent = liveChk.checked ? '🔴 Start Live' : 'Start';
      });
      const sb0 = document.getElementById('av2-start');
      if (sb0) sb0.textContent = liveChk.checked ? '🔴 Start Live' : 'Start';
    }
    const startBtn = document.getElementById('av2-start');
    const stopBtn = document.getElementById('av2-stop');
    const origStart = startBtn ? startBtn.onclick : null;
    if (startBtn) {
      startBtn.onclick = () => {
        const useLive = liveChk && liveChk.checked;
        const keyEl = document.getElementById('av2-key');
        const thinkEl = document.getElementById('av2-think');
        const stEl = document.getElementById('av2-status');
        const key = keyEl ? keyEl.value.trim() : '';
        const tl = thinkEl ? thinkEl.value : 'MINIMAL';
        if (useLive) {
          if (!bridge() || !bridge().startLive) {
            if (stEl) stEl.textContent = 'Live API needs updated APK.';
            return;
          }
          try { if (bridge().stop) bridge().stop(); } catch (e) {}
          if (stEl) stEl.textContent = '[LIVE] ' + bridge().startLive(key, tl);
        } else {
          try { if (bridge() && bridge().stopLive) bridge().stopLive(); } catch (e) {}
          if (origStart) origStart();
        }
      };
    }
    if (stopBtn) {
      stopBtn.onclick = () => {
        const stEl = document.getElementById('av2-status');
        let msg = '';
        try { if (bridge() && bridge().stopLive) msg = bridge().stopLive(); } catch (e) {}
        try { if (bridge() && bridge().stop) msg = bridge().stop() || msg; } catch (e) {}
        if (stEl) stEl.textContent = msg || 'Stopped';
      };
    }
  })();

  // saathi_game_vision_toggle
  (function () {
    const gvChk = document.getElementById('av2-gv-toggle');
    if (!gvChk) return;
    gvChk.checked = localStorage.getItem('saathi_av2_gv') === '1';
    const applyGv = () => {
      localStorage.setItem('saathi_av2_gv', gvChk.checked ? '1' : '0');
      const st = document.getElementById('av2-status');
      try {
        if (bridge() && bridge().setGameVision) {
          const msg = bridge().setGameVision(gvChk.checked);
          if (st) st.textContent = msg;
        }
      } catch (e) {}
    };
    gvChk.addEventListener('change', applyGv);
    setTimeout(applyGv, 800);
  })();
})();
