(() => {
  'use strict';

  const DB_NAME = 'SathiAIMemoryBrain';
  const DB_VERSION = 1;
  const STORE_NAME = 'memories';
  const FALLBACK_KEY = 'sathiai_memory_brain_fallback_v1';
  const CONFIG_CACHE_KEY = 'sathiai_dynamic_config_cache_v1';
  const CONFIG_URL = 'https://raw.githubusercontent.com/ankitdhakal3333333-ai/Saathi/main/config.json';

  function openDB() {
    return new Promise((resolve, reject) => {
      if (!window.indexedDB) return reject(new Error('IndexedDB unavailable'));
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME, { keyPath: 'id' });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }

  function loadFallback() {
    try { return JSON.parse(localStorage.getItem(FALLBACK_KEY) || '[]'); }
    catch { return []; }
  }

  function saveFallback(items) {
    try { localStorage.setItem(FALLBACK_KEY, JSON.stringify(items)); } catch {}
  }

  async function listMemories() {
    try {
      const db = await openDB();
      return await new Promise((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, 'readonly');
        const req = tx.objectStore(STORE_NAME).getAll();
        req.onsuccess = () => resolve((req.result || []).sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0)));
        req.onerror = () => reject(req.error);
      });
    } catch {
      return loadFallback().sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
    }
  }

  async function addMemory(text, category = 'note', source = 'user') {
    const clean = String(text || '').trim();
    if (!clean) return null;
    const item = {
      id: 'mem_' + Date.now() + '_' + Math.random().toString(36).slice(2, 7),
      text: clean,
      category,
      source,
      createdAt: Date.now()
    };
    try {
      const db = await openDB();
      await new Promise((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        tx.objectStore(STORE_NAME).put(item);
        tx.oncomplete = resolve;
        tx.onerror = () => reject(tx.error);
      });
    } catch {
      const items = loadFallback();
      items.unshift(item);
      saveFallback(items);
    }
    return item;
  }

  async function removeMemory(id) {
    try {
      const db = await openDB();
      await new Promise((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        tx.objectStore(STORE_NAME).delete(id);
        tx.oncomplete = resolve;
        tx.onerror = () => reject(tx.error);
      });
    } catch {
      saveFallback(loadFallback().filter(i => i.id !== id));
    }
  }

  async function fetchDynamicConfig() {
    const res = await fetch(CONFIG_URL + '?t=' + Date.now(), { cache: 'no-store' });
    if (!res.ok) throw new Error('HTTP ' + res.status);
    const cfg = await res.json();
    try { localStorage.setItem(CONFIG_CACHE_KEY, JSON.stringify(cfg)); } catch {}
    return cfg;
  }

  function getCachedConfig() {
    try { return JSON.parse(localStorage.getItem(CONFIG_CACHE_KEY) || 'null'); }
    catch { return null; }
  }

  window.SathiMemory = {
    list: listMemories,
    add: addMemory,
    remove: removeMemory,
    fetchDynamicConfig,
    getCachedConfig
  };

  function mountUI() {
    const settings = document.getElementById('view-settings');
    if (!settings || document.getElementById('sathi-memory-brain-card')) return;

    const card = document.createElement('div');
    card.id = 'sathi-memory-brain-card';
    card.style.cssText = 'margin:16px 0;padding:16px;border-radius:16px;background:rgba(15,23,42,0.9);border:1px solid rgba(168,85,247,0.38);color:#e2e8f0;font-family:inherit;';
    card.innerHTML = `
      <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:8px;">
        <div style="display:flex;align-items:center;gap:8px;">
          <span style="font-size:18px;">🧠</span>
          <strong style="font-size:16px;color:#fff;">Memory Web Brain</strong>
        </div>
        <span id="sm-count" style="font-size:12px;padding:2px 8px;border-radius:999px;background:rgba(168,85,247,0.2);color:#d8b4fe;">0 saved</span>
      </div>
      <p id="sm-config-status" style="margin:0 0 10px 0;font-size:12px;color:#94a3b8;line-height:1.4;">
        Private IndexedDB memory inside SathiAI + live GitHub Dynamic Config.
      </p>
      <div style="display:flex;gap:8px;margin-bottom:8px;">
        <input id="sm-input" type="text" placeholder="Save fact, rule, or lesson for AI..." style="flex:1;min-width:0;padding:10px 12px;border-radius:10px;border:1px solid rgba(148,163,184,0.3);background:#0f172a;color:#fff;font-size:13px;outline:none;" />
        <button type="button" id="sm-add-btn" style="padding:10px 14px;border:none;border-radius:10px;background:linear-gradient(135deg,#9333ea,#3b82f6);color:#fff;font-weight:600;font-size:13px;cursor:pointer;white-space:nowrap;">+ Save</button>
      </div>
      <input id="sm-search" type="search" placeholder="Search saved memories..." style="width:100%;box-sizing:border-box;padding:8px 12px;margin-bottom:8px;border-radius:10px;border:1px solid rgba(148,163,184,0.25);background:#020617;color:#cbd5e1;font-size:13px;outline:none;" />
      <div id="sm-list" style="max-height:220px;overflow-y:auto;display:flex;flex-direction:column;gap:6px;margin-bottom:10px;"></div>
      <div style="display:flex;gap:8px;flex-wrap:wrap;">
        <button type="button" id="sm-sync-btn" style="flex:1;min-width:120px;padding:9px 10px;border:1px solid rgba(56,189,248,0.4);border-radius:10px;background:rgba(56,189,248,0.12);color:#7dd3fc;font-weight:600;font-size:12px;cursor:pointer;">🌐 Sync Config</button>
        <button type="button" id="sm-export-btn" style="flex:1;min-width:110px;padding:9px 10px;border:1px solid rgba(74,222,128,0.4);border-radius:10px;background:rgba(74,222,128,0.12);color:#86efac;font-weight:600;font-size:12px;cursor:pointer;">📥 Export</button>
        <label style="flex:1;min-width:110px;text-align:center;padding:9px 10px;border:1px solid rgba(251,191,36,0.4);border-radius:10px;background:rgba(251,191,36,0.12);color:#fde68a;font-weight:600;font-size:12px;cursor:pointer;box-sizing:border-box;">
          📤 Import<input id="sm-import-file" type="file" accept=".json,application/json" style="display:none;" />
        </label>
      </div>
    `;

    const updateCard = document.getElementById('saathi-update-card');
    if (updateCard && updateCard.parentNode === settings) {
      settings.insertBefore(card, updateCard);
    } else {
      settings.appendChild(card);
    }

    const listEl = document.getElementById('sm-list');
    const countEl = document.getElementById('sm-count');
    const inputEl = document.getElementById('sm-input');
    const searchEl = document.getElementById('sm-search');
    const cfgStatus = document.getElementById('sm-config-status');

    function esc(s) {
      return String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    }

    async function render() {
      const q = (searchEl.value || '').trim().toLowerCase();
      const all = await listMemories();
      countEl.textContent = all.length + ' saved';
      const filtered = q ? all.filter(i => (i.text || '').toLowerCase().includes(q) || (i.category || '').toLowerCase().includes(q)) : all;
      if (!filtered.length) {
        listEl.innerHTML = '<div style="font-size:12px;color:#64748b;text-align:center;padding:10px;">No memories saved yet.</div>';
        return;
      }
      listEl.innerHTML = filtered.map(i => `
        <div style="display:flex;align-items:flex-start;justify-content:space-between;gap:8px;padding:8px 10px;border-radius:10px;background:#020617;border:1px solid rgba(148,163,184,0.18);">
          <div style="flex:1;min-width:0;font-size:12.5px;color:#e2e8f0;word-break:break-word;">
            <span style="color:#c084fc;font-weight:600;">[${esc(i.category || 'note')}]</span> ${esc(i.text)}
          </div>
          <button type="button" data-del-id="${esc(i.id)}" style="border:none;background:rgba(239,68,68,0.18);color:#fca5a5;border-radius:8px;padding:4px 8px;font-size:11px;cursor:pointer;">Del</button>
        </div>
      `).join('');
      listEl.querySelectorAll('button[data-del-id]').forEach(btn => {
        btn.addEventListener('click', async () => {
          await removeMemory(btn.getAttribute('data-del-id'));
          render();
        });
      });
    }

    document.getElementById('sm-add-btn').addEventListener('click', async () => {
      const val = inputEl.value.trim();
      if (!val) return;
      await addMemory(val, 'note', 'user');
      inputEl.value = '';
      render();
    });

    inputEl.addEventListener('keydown', e => {
      if (e.key === 'Enter') { e.preventDefault(); document.getElementById('sm-add-btn').click(); }
    });

    searchEl.addEventListener('input', render);

    document.getElementById('sm-sync-btn').addEventListener('click', async () => {
      cfgStatus.textContent = 'Syncing config.json from GitHub...';
      cfgStatus.style.color = '#7dd3fc';
      try {
        const cfg = await fetchDynamicConfig();
        let added = 0;
        const existingSet = new Set((await listMemories()).map(i => i.text));
        for (const tip of (cfg.memoryTips || [])) {
          if (tip && !existingSet.has(tip)) { await addMemory(tip, 'config', 'github'); added++; }
        }
        try {
          const mr = await fetch('https://raw.githubusercontent.com/ankitdhakal3333333-ai/Saathi/main/memory.json?t=' + Date.now(), { cache: 'no-store' });
          if (mr.ok) {
            const mlist = await mr.json();
            if (Array.isArray(mlist)) {
              for (const m of mlist) {
                if (m && m.text && !existingSet.has(m.text)) {
                  await addMemory(m.text, m.category || 'auto-learn', 'github');
                  existingSet.add(m.text);
                  added++;
                }
              }
            }
          }
        } catch {}
        cfgStatus.textContent = '✅ Config v' + (cfg.version || '?') + ' synced! (+' + added + ' new tips)';
        cfgStatus.style.color = '#4ade80';
        render();
      } catch (err) {
        cfgStatus.textContent = '⚠️ Sync failed: ' + (err.message || 'error');
        cfgStatus.style.color = '#fbbf24';
      }
    });

    document.getElementById('sm-export-btn').addEventListener('click', async () => {
      const items = await listMemories();
      const blob = new Blob([JSON.stringify(items, null, 2)], { type: 'application/json' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = 'sathiai-memory-backup.json';
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 1500);
    });

    document.getElementById('sm-import-file').addEventListener('change', async (e) => {
      const file = e.target.files && e.target.files[0];
      if (!file) return;
      try {
        const data = JSON.parse(await file.text());
        if (!Array.isArray(data)) throw new Error('Invalid JSON');
        for (const item of data) {
          if (item && item.text) await addMemory(item.text, item.category || 'import', 'backup');
        }
        cfgStatus.textContent = '✅ Imported ' + data.length + ' memories!';
        cfgStatus.style.color = '#4ade80';
        render();
      } catch (err) {
        cfgStatus.textContent = '⚠️ Import error: ' + err.message;
        cfgStatus.style.color = '#fbbf24';
      }
      e.target.value = '';
    });

    const cached = getCachedConfig();
    if (cached && cached.version) cfgStatus.textContent = 'Dynamic Config v' + cached.version + ' cached • Tap Sync Config.';
    render();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mountUI);
  else mountUI();
})();
