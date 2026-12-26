(() => {
  'use strict';

  const KEY_ON = 'sathiai_web_search_enabled';
  const KEY_PROVIDER = 'sathiai_web_search_provider';
  const KEY_API = 'sathiai_web_search_api_key';

  const isEnabled = () => localStorage.getItem(KEY_ON) === '1';
  const setEnabled = (v) => localStorage.setItem(KEY_ON, v ? '1' : '0');
  const getProvider = () => localStorage.getItem(KEY_PROVIDER) || 'auto';
  const setProvider = (v) => localStorage.setItem(KEY_PROVIDER, v || 'auto');
  const getApiKey = () => (localStorage.getItem(KEY_API) || '').trim();
  const setApiKey = (v) => localStorage.setItem(KEY_API, String(v || '').trim());

  async function searchTavily(query, apiKey) {
    const res = await fetch('https://api.tavily.com/search', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        api_key: apiKey,
        query,
        search_depth: 'basic',
        max_results: 4
      })
    });
    if (!res.ok) throw new Error('Tavily HTTP ' + res.status);
    const data = await res.json();
    const results = (data.results || []).slice(0, 4);
    const links = results.map(r => ({ title: r.title || r.url, uri: r.url })).filter(l => l.uri);
    const contextText = results
      .map((r, i) => `[${i + 1}] ${r.title || ''}\nURL: ${r.url || ''}\n${(r.content || '').slice(0, 350)}`)
      .join('\n\n');
    return { provider: 'tavily', contextText, links };
  }

  async function searchSerper(query, apiKey) {
    const res = await fetch('https://google.serper.dev/search', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-API-KEY': apiKey
      },
      body: JSON.stringify({ q: query, num: 4 })
    });
    if (!res.ok) throw new Error('Serper HTTP ' + res.status);
    const data = await res.json();
    const results = (data.organic || []).slice(0, 4);
    const links = results.map(r => ({ title: r.title || r.link, uri: r.link })).filter(l => l.uri);
    const contextText = results
      .map((r, i) => `[${i + 1}] ${r.title || ''}\nURL: ${r.link || ''}\n${(r.snippet || '').slice(0, 350)}`)
      .join('\n\n');
    return { provider: 'serper', contextText, links };
  }

  async function search(query) {
    const q = String(query || '').trim();
    if (!q || !isEnabled()) return null;
    const prov = getProvider();
    const key = getApiKey();
    if (prov === 'gemini') return null; // handled natively by Gemini tool
    if (prov === 'tavily') {
      if (!key) throw new Error('Tavily API key missing in Settings.');
      return await searchTavily(q, key);
    }
    if (prov === 'serper') {
      if (!key) throw new Error('Serper API key missing in Settings.');
      return await searchSerper(q, key);
    }
    // auto: use Tavily/Serper if key present, else let Gemini built-in handle it
    if (key) {
      if (key.startsWith('tvly-')) return await searchTavily(q, key);
      try {
        return await searchSerper(q, key);
      } catch {
        return await searchTavily(q, key);
      }
    }
    return null;
  }

  window.SathiWebSearch = {
    isEnabled,
    setEnabled,
    getProvider,
    setProvider,
    getApiKey,
    setApiKey,
    search
  };

  function updateBtn(btn) {
    if (!btn) return;
    const on = isEnabled();
    btn.textContent = on ? '🌐 Universal Web Search: ON' : '🌐 Universal Web Search: OFF';
    btn.style.background = on
      ? 'linear-gradient(135deg,#10b981,#06b6d4)'
      : 'rgba(30,41,59,0.9)';
    btn.style.borderColor = on ? 'rgba(52,211,153,0.7)' : 'rgba(148,163,184,0.35)';
    btn.style.color = on ? '#022c22' : '#cbd5e1';
  }

  function mountUI() {
    const settings = document.getElementById('view-settings');
    if (!settings || document.getElementById('sathi-web-search-card')) return;

    const card = document.createElement('div');
    card.id = 'sathi-web-search-card';
    card.style.cssText = 'margin:16px 0;padding:16px;border-radius:16px;background:rgba(15,23,42,0.9);border:1px solid rgba(16,185,129,0.38);color:#e2e8f0;font-family:inherit;';
    card.innerHTML = `
      <div style="display:flex;align-items:center;gap:8px;margin-bottom:6px;">
        <span style="font-size:18px;">🌐</span>
        <strong style="font-size:16px;color:#fff;">Universal Web Search</strong>
      </div>
      <p style="margin:0 0 10px 0;font-size:12.5px;color:#94a3b8;line-height:1.4;">
        Works with any AI model using Tavily/Serper key, or automatically uses Gemini Google Search when key is empty.
      </p>
      <button type="button" id="sathi-ws-toggle" style="width:100%;padding:11px 14px;margin-bottom:10px;border:1px solid rgba(148,163,184,0.35);border-radius:12px;font-weight:700;font-size:14px;cursor:pointer;"></button>
      <div style="display:flex;flex-direction:column;gap:8px;">
        <select id="sathi-ws-provider" style="width:100%;padding:9px 10px;border-radius:10px;border:1px solid rgba(148,163,184,0.3);background:#0f172a;color:#e2e8f0;font-size:13px;">
          <option value="auto">Auto (Key -> Tavily/Serper, No Key -> Gemini)</option>
          <option value="tavily">Tavily Search (All AI Models)</option>
          <option value="serper">Serper Google Search (All AI Models)</option>
          <option value="gemini">Gemini Built-in Google Search</option>
        </select>
        <input id="sathi-ws-key" type="password" placeholder="Optional Search API Key (tvly-... or Serper)" style="width:100%;box-sizing:border-box;padding:9px 12px;border-radius:10px;border:1px solid rgba(148,163,184,0.3);background:#020617;color:#fff;font-size:13px;outline:none;" />
        <button type="button" id="sathi-ws-save" style="padding:9px 12px;border:1px solid rgba(56,189,248,0.4);border-radius:10px;background:rgba(56,189,248,0.12);color:#7dd3fc;font-weight:600;font-size:12.5px;cursor:pointer;">Save Search Settings</button>
        <div id="sathi-ws-status" style="font-size:12px;color:#94a3b8;"></div>
      </div>
    `;

    const memCard = document.getElementById('sathi-memory-brain-card');
    if (memCard && memCard.parentNode === settings) settings.insertBefore(card, memCard);
    else settings.insertBefore(card, settings.firstChild);

    const btn = document.getElementById('sathi-ws-toggle');
    const provEl = document.getElementById('sathi-ws-provider');
    const keyEl = document.getElementById('sathi-ws-key');
    const statusEl = document.getElementById('sathi-ws-status');

    provEl.value = getProvider();
    keyEl.value = getApiKey();
    updateBtn(btn);

    btn.addEventListener('click', () => {
      setEnabled(!isEnabled());
      updateBtn(btn);
      statusEl.textContent = isEnabled() ? '✅ Web Search ON' : 'Web Search OFF';
      statusEl.style.color = isEnabled() ? '#4ade80' : '#94a3b8';
    });

    document.getElementById('sathi-ws-save').addEventListener('click', () => {
      setProvider(provEl.value);
      setApiKey(keyEl.value);
      statusEl.textContent = '✅ Saved locally (' + provEl.value + ')';
      statusEl.style.color = '#4ade80';
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mountUI);
  else mountUI();
})();
