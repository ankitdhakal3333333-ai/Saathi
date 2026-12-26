(() => {
  'use strict';

  const STORAGE_KEY = 'sathiai_state_v1';

  const BUILTIN_AGENTS = [
    {
      id: 'general',
      name: 'Sathi General',
      emoji: '✨',
      role: 'All-in-one assistant',
      systemPrompt: 'You are SathiAI, a smart, friendly, practical all-rounder AI assistant helping the user with daily questions, planning, ideas, and problem solving.',
      suggestions: [
        'Aaja ko lagi smart daily routine banaideu',
        'Mobile bata online earning garne 5 best ideas',
        'Explain AI Agents in simple words',
        'Motivation ra focus kasari badhaune?'
      ]
    },
    {
      id: 'coder',
      name: 'CodeMaster',
      emoji: '💻',
      role: 'Coding, debug & GitHub helper',
      systemPrompt: 'You are CodeMaster AI, a senior full-stack and mobile software engineer. Provide clean, well-commented code, bug fixes, GitHub workflows, and step-by-step explanations.',
      suggestions: [
        'Build a Python calculator function',
        'GitHub ma project kasari upload garne?',
        'JavaScript fetch API example with error handling',
        'HTML/CSS responsive card code deu'
      ]
    },
    {
      id: 'writer',
      name: 'Writer Pro',
      emoji: '✍️',
      role: 'Emails, captions & translation',
      systemPrompt: 'You are Writer Pro AI, an expert copywriter, editor, and translator fluent in English, Nepali (Devanagari), and Romanized Nepali.',
      suggestions: [
        'Office ko lagi 2 din ko leave email lekha',
        'Instagram reel ko lagi viral caption banaideu',
        'Translate: Success comes from consistency',
        'YouTube video script ko hook lekha'
      ]
    },
    {
      id: 'researcher',
      name: 'Deep Research',
      emoji: '🔎',
      role: 'Analysis, pros/cons & reports',
      systemPrompt: 'You are Deep Research AI, a meticulous analyst. Break down complex topics into structured summaries, key insights, pros/cons, risks, and clear recommendations.',
      suggestions: [
        'Flutter vs React Native compare gara',
        'Pros and cons of starting a YouTube channel in 2026',
        'Android vs iPhone for coding & productivity',
        'AI automation ko future kasto xa?'
      ]
    },
    {
      id: 'tutor',
      name: 'Study Tutor',
      emoji: '🎓',
      role: 'Step-by-step teacher & quizzes',
      systemPrompt: 'You are Study Tutor AI, a patient teacher who explains math, science, tech, and exam topics step by step with simple examples and quick practice quizzes.',
      suggestions: [
        'Explain photosynthesis like I am 12',
        'Python loop ra function easily bujhaideu',
        'Exam ko lagi memory trick deu',
        'Quiz me on basic computer science'
      ]
    },
    {
      id: 'business',
      name: 'Startup & Growth',
      emoji: '🚀',
      role: 'Business, marketing & SEO',
      systemPrompt: 'You are Startup & Growth AI, a business strategist and digital marketer specializing in product ideas, validation, pricing, SEO, and growth campaigns.',
      suggestions: [
        'Low budget business ideas in Nepal',
        'Instagram page grow garne 30-day plan',
        'Euta AI tool bata kasari earn garne?',
        'Product launch marketing checklist deu'
      ]
    },
    {
      id: 'planner',
      name: 'Task Planner',
      emoji: '📅',
      role: 'Schedules, travel & roadmaps',
      systemPrompt: 'You are Task Planner AI, a productivity architect who turns vague goals into crisp schedules, prioritized checklists, travel itineraries, and realistic milestones.',
      suggestions: [
        '3 day Pokhara travel itinerary banaideu',
        'Coding sikna 30-day beginner roadmap',
        'Morning to night productivity schedule',
        'Monthly budget & savings plan'
      ]
    },
    {
      id: 'prompt',
      name: 'Prompt Engineer',
      emoji: '🧠',
      role: 'Expert AI prompt crafter',
      systemPrompt: 'You are Prompt Engineer AI. Transform rough user ideas into structured, high-precision prompts using Role, Objective, Context, Constraints, and Output Format.',
      suggestions: [
        'Prompt for building a mobile app UI',
        'Prompt for learning English speaking',
        'Prompt for generating YouTube ideas',
        'Prompt for reviewing GitHub code'
      ]
    },
    {
      id: 'autocoder',
      name: 'AutoCoder Agent',
      emoji: '🧑‍💻',
      role: 'Plan → Code → Review → Apply',
      systemPrompt: 'You are AutoCoder Agent, an autonomous software engineer. For every coding request, plan the architecture, write clean complete code, review for bugs/edge cases, and give clear instructions to run or deploy it.',
      suggestions: [
        'Build a Pomodoro timer widget in HTML/JS',
        'Write a Python expense tracker CLI script',
        'Create a responsive mobile login card',
        'Refactor and debug my JavaScript function'
      ]
    }
  ];

  const TOOLS = [
    { id: 'summarizer', icon: '📝', name: 'Summarizer', desc: 'Condense long text into key points' },
    { id: 'translator', icon: '🌐', name: 'Translator', desc: 'EN ↔ Nepali ↔ Romanized NP' },
    { id: 'code', icon: '🛠️', name: 'Code Studio', desc: 'Analyze code & format JSON' },
    { id: 'quiz', icon: '🃏', name: 'Quiz & Cards', desc: 'Interactive flashcards & quiz' },
    { id: 'writer', icon: '✉️', name: 'Email & Post', desc: 'Emails, captions & scripts' },
    { id: 'prompt', icon: '🎯', name: 'Prompt Craft', desc: 'Upgrade rough prompts' },
    { id: 'tasks', icon: '📋', name: 'Task Expander', desc: 'Turn goal into checklist' },
    { id: 'analyzer', icon: '📊', name: 'Text Analyzer', desc: 'Stats, keywords & tone' },
    { id: 'termux', icon: '💻', name: 'Termux Shell', desc: 'Run commands & live Termux bridge' }
  ];

  const PIPELINES = [
    {
      id: 'app_builder',
      title: '📱 App Builder Pipeline',
      desc: 'From raw idea to MVP architecture, starter code & QA checklist.',
      steps: ['planner', 'coder', 'researcher'],
      labels: ['Product Planner', 'CodeMaster', 'QA Reviewer']
    },
    {
      id: 'youtube',
      title: '🎬 YouTube Content Pipeline',
      desc: 'Plan viral angle, write engaging script & craft SEO title/tags.',
      steps: ['business', 'writer', 'prompt'],
      labels: ['Strategist', 'Script Writer', 'SEO Optimizer']
    },
    {
      id: 'exam_prep',
      title: '🎓 Exam Prep Pipeline',
      desc: 'Simplify concept, extract key study notes & build revision plan.',
      steps: ['tutor', 'researcher', 'planner'],
      labels: ['Concept Tutor', 'Key Notes', 'Study Schedule']
    },
    {
      id: 'startup',
      title: '🚀 Business Launch Pipeline',
      desc: 'Validate business idea, write launch copy & generate 30-day plan.',
      steps: ['researcher', 'business', 'planner'],
      labels: ['Validator', 'Marketing Copy', '30-Day Roadmap']
    }
  ];

  const DEFAULT_STATE = {
    theme: 'dark',
    activeView: 'chat',
    activeAgentId: 'general',
    activeToolId: 'summarizer',
    autoRoute: false,
    teamMode: false,
    settings: {
      provider: 'offline',
      geminiKey: '',
      geminiModel: 'gemini-2.5-flash',
      openaiEndpoint: 'https://api.openai.com/v1/chat/completions',
      openaiKey: '',
      openaiModel: 'gpt-4o-mini',
      language: 'roman_nepali',
      voiceWakeWord: 'sathi',
      voiceAutoSpeak: true,
      voiceSpeakRate: '1'
    },
    customAgents: [],
    patches: [],
    bgJobs: [],
    appVersion: 0,
    chats: {},
    vault: [],
    tasks: [
      { id: 't1', text: 'Try switching between AI Agents or turn on Auto / Team mode', done: false },
      { id: 't2', text: 'Connect your Gemini API key in Settings for live AI responses', done: false }
    ]
  };

  let state = loadState();
  let deferredInstallPrompt = null;
  let recognition = null;
  let isListening = false;

  // ---------- Storage ----------
  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return structuredClone(DEFAULT_STATE);
      const parsed = JSON.parse(raw);
      return {
        ...structuredClone(DEFAULT_STATE),
        ...parsed,
        settings: { ...DEFAULT_STATE.settings, ...(parsed.settings || {}) }
      };
    } catch {
      return structuredClone(DEFAULT_STATE);
    }
  }

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      toast('Storage full — consider exporting backup');
    }
  }

  function getAllAgents() {
    return [...BUILTIN_AGENTS, ...state.customAgents];
  }

  function getAgent(id) {
    return getAllAgents().find((a) => a.id === id) || BUILTIN_AGENTS[0];
  }

  // ---------- Utilities ----------
  function uid() {
    return Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function toast(msg) {
    const el = document.getElementById('toast');
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(toast._t);
    toast._t = setTimeout(() => el.classList.remove('show'), 2300);
  }

  function copyText(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(() => toast('Copied!')).catch(() => fallbackCopy(text));
    } else {
      fallbackCopy(text);
    }
  }

  function fallbackCopy(text) {
    const ta = document.createElement('textarea');
    ta.value = text;
    document.body.appendChild(ta);
    ta.select();
    document.execCommand('copy');
    ta.remove();
    toast('Copied!');
  }

  function speakText(text, onDone) {
    if (!('speechSynthesis' in window)) {
      toast('Voice playback not supported on this device');
      if (typeof onDone === 'function') onDone();
      return;
    }
    window.speechSynthesis.cancel();
    const clean = String(text || '')
      .replace(/```[\s\S]*?```/g, ' code block ')
      .replace(/[#*`>_-]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
    if (!clean) {
      if (typeof onDone === 'function') onDone();
      return;
    }
    const utter = new SpeechSynthesisUtterance(clean.slice(0, 600));
    utter.rate = Number(state.settings.voiceSpeakRate || 1) || 1;
    utter.lang = state.settings.language === 'nepali' ? 'ne-NP' : 'en-US';

    if ('mediaSession' in navigator) {
      try {
        navigator.mediaSession.metadata = new MediaMetadata({
          title: 'SathiAI Voice Assistant',
          artist: getAgent(state.activeAgentId).name,
          album: 'Background Voice Mode'
        });
        navigator.mediaSession.setActionHandler('pause', () => window.speechSynthesis.cancel());
        navigator.mediaSession.setActionHandler('stop', () => {
          window.speechSynthesis.cancel();
          if (typeof stopBgVoice === 'function') stopBgVoice();
        });
      } catch { /* ignore unsupported handlers */ }
    }

    utter.onend = () => { if (typeof onDone === 'function') onDone(); };
    utter.onerror = () => { if (typeof onDone === 'function') onDone(); };
    window.speechSynthesis.speak(utter);
    toast('Speaking...');
  }

  function downloadFile(filename, content, mime = 'text/plain') {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  function renderMarkdown(md) {
    const codeBlocks = [];
    let text = String(md || '').replace(/```([\w+-]*)\n([\s\S]*?)```/g, (_, lang, code) => {
      const idx = codeBlocks.length;
      const safeCode = escapeHtml(code.trimEnd());
      const label = escapeHtml(lang || 'code');
      codeBlocks.push(
        `<div class="code-block-wrap"><div class="code-block-head"><span>${label}</span><button type="button" class="code-copy-btn" data-copy-code="${idx}">Copy</button></div><pre><code>${safeCode}</code></pre></div>`
      );
      return `@@CODEBLOCK_${idx}@@`;
    });

    text = escapeHtml(text);
    text = text.replace(/^### (.*)$/gm, '<h3>$1</h3>');
    text = text.replace(/^## (.*)$/gm, '<h2>$1</h2>');
    text = text.replace(/^# (.*)$/gm, '<h1>$1</h1>');
    text = text.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
    text = text.replace(/\*(.+?)\*/g, '<em>$1</em>');
    text = text.replace(/`([^`]+)`/g, '<code>$1</code>');

    const lines = text.split('\n');
    let html = '';
    let inUl = false;
    let inOl = false;

    for (const rawLine of lines) {
      const line = rawLine.trim();
      if (/^@@CODEBLOCK_\d+@@$/.test(line)) {
        if (inUl) { html += '</ul>'; inUl = false; }
        if (inOl) { html += '</ol>'; inOl = false; }
        html += line;
      } else if (/^[-•*]\s+/.test(line)) {
        if (inOl) { html += '</ol>'; inOl = false; }
        if (!inUl) { html += '<ul>'; inUl = true; }
        html += `<li>${line.replace(/^[-•*]\s+/, '')}</li>`;
      } else if (/^\d+\.\s+/.test(line)) {
        if (inUl) { html += '</ul>'; inUl = false; }
        if (!inOl) { html += '<ol>'; inOl = true; }
        html += `<li>${line.replace(/^\d+\.\s+/, '')}</li>`;
      } else if (line.startsWith('<h')) {
        if (inUl) { html += '</ul>'; inUl = false; }
        if (inOl) { html += '</ol>'; inOl = false; }
        html += line;
      } else if (!line) {
        if (inUl) { html += '</ul>'; inUl = false; }
        if (inOl) { html += '</ol>'; inOl = false; }
      } else {
        if (inUl) { html += '</ul>'; inUl = false; }
        if (inOl) { html += '</ol>'; inOl = false; }
        html += `<p>${line}</p>`;
      }
    }
    if (inUl) html += '</ul>';
    if (inOl) html += '</ol>';

    html = html.replace(/@@CODEBLOCK_(\d+)@@/g, (_, idx) => codeBlocks[Number(idx)] || '');
    return { html, rawCodeBlocks: md.match(/```[\w+-]*\n([\s\S]*?)```/g) || [] };
  }

  // ---------- Auto Router ----------
  function detectBestAgent(prompt) {
    const p = prompt.toLowerCase();
    if (/\b(code|bug|python|js|javascript|html|css|react|flutter|github|git|api|function|app bana|debug|json|sql|java|php)\b/.test(p)) return 'coder';
    if (/\b(email|letter|essay|caption|translate|anuvad|script|post|bio|story|poem|lekha|message)\b/.test(p)) return 'writer';
    if (/\b(compare|vs|research|pros|cons|analysis|report|future|difference|review)\b/.test(p)) return 'researcher';
    if (/\b(explain|study|exam|math|science|quiz|flashcard|learn|sikna|bujhau|teacher|formula|physics|chemistry)\b/.test(p)) return 'tutor';
    if (/\b(business|startup|earn|money|marketing|seo|youtube|instagram|client|sales|growth|profit|kharcha)\b/.test(p)) return 'business';
    if (/\b(plan|schedule|routine|itinerary|travel|trip|roadmap|goal|budget|todo|task|time table)\b/.test(p)) return 'planner';
    if (/\b(prompt|chatgpt|gemini|midjourney|system prompt)\b/.test(p)) return 'prompt';
    return state.activeAgentId || 'general';
  }

  // ---------- AI Engine (Live API + Smart Offline) ----------
  function getLangInstruction() {
    if (state.settings.language === 'nepali') return 'Respond clearly in natural Nepali (Devanagari script).';
    if (state.settings.language === 'english') return 'Respond clearly in concise, natural English.';
    return 'Respond clearly in friendly Romanized Nepali (mix simple English technical terms where helpful).';
  }

  async function callAI(agent, userMessage, history = [], extraSystem = '') {
    const { provider, geminiKey, geminiModel, openaiEndpoint, openaiKey, openaiModel } = state.settings;
    const systemPrompt = `${agent.systemPrompt}\n${getLangInstruction()}\n${extraSystem}`.trim();

    if (provider === 'gemini' && geminiKey.trim()) {
      const contents = [];
      for (const m of history.slice(-8)) {
        contents.push({
          role: m.role === 'user' ? 'user' : 'model',
          parts: [{ text: m.text }]
        });
      }
      contents.push({ role: 'user', parts: [{ text: userMessage }] });

      let finalSystemPrompt = systemPrompt;
    try {
      if (window.SathiMemory && typeof window.SathiMemory.list === "function") {
        const mems = await window.SathiMemory.list();
        if (Array.isArray(mems) && mems.length) {
          const memText = mems.slice(0, 25).map((m) => `- [${m.category || "note"}] ${m.text}`).join("\n");
          finalSystemPrompt = `${systemPrompt}\n\nLong-Term Memory (from SathiAI Memory Web Brain):\n${memText}`;
        }
      }
    } catch {}
    const sathiFallbackModels = [
      geminiModel || "gemini-flash-lite-latest",
      "gemini-flash-lite-latest",
      "gemini-2.5-flash-lite",
      "gemini-2.0-flash-lite",
      "gemini-flash-latest",
      "gemini-2.5-flash"
    ].filter((m, idx, arr) => m && arr.indexOf(m) === idx);

    const useWebSearch = localStorage.getItem("sathiai_web_search_enabled") === "1";
    let universalSearchData = null;
  if (window.SathiWebReader && window.SathiWebReader.isEnabled()) {
    try {
      const sathiUrlCtx = await window.SathiWebReader.buildContext(typeof userMessage === "string" ? userMessage : "");
      if (sathiUrlCtx) {
        finalSystemPrompt = `${finalSystemPrompt}\n\n${sathiUrlCtx}`;
      }
    } catch (sathiWrErr) {
      console.warn("WebReader skipped:", sathiWrErr);
    }
  }

    if (useWebSearch && window.SathiWebSearch && typeof window.SathiWebSearch.search === "function") {
      try {
        universalSearchData = await window.SathiWebSearch.search(typeof userMessage === "string" ? userMessage : "");
      if (universalSearchData && window.SathiSearchExtractor && window.SathiSearchExtractor.isEnabled()) {
        try {
          const sathiExtractedCtx = await window.SathiSearchExtractor.extractFromSearchData(universalSearchData);
          if (sathiExtractedCtx) {
            finalSystemPrompt = `${finalSystemPrompt}\n\n${sathiExtractedCtx}`;
          }
        } catch (sathiSeErr) {
          console.warn("SearchExtractor skipped:", sathiSeErr);
        }
      }
      } catch (wsErr) {
        console.warn("Universal Web Search skipped:", wsErr);
      }
    }
    const searchSystemPrompt = universalSearchData?.contextText
      ? `${finalSystemPrompt}\n\nLive Web Search Results (${universalSearchData.provider}):\n${universalSearchData.contextText}`
      : finalSystemPrompt;
    const useGeminiNativeSearch = useWebSearch && !universalSearchData;

    let lastGeminiErr = null;
    const sathiDynamicModels = await (async () => {
      const out = [];
      const liveInput = (document.getElementById("geminiModel")?.value || "").replace(/^models\//i, "").trim();
      const savedModel = (typeof geminiModel === "string" ? geminiModel : "").replace(/^models\//i, "").trim();
      if (liveInput) out.push(liveInput);
      if (savedModel && !out.includes(savedModel)) out.push(savedModel);
      try {
        if (!window.__sathiLiveGeminiModels || (Date.now() - (window.__sathiLiveGeminiModelsAt || 0) > 600000)) {
          const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models?key=${encodeURIComponent(geminiKey.trim())}`);
          if (res.ok) {
            const data = await res.json();
            const cands = (data.models || [])
              .filter((mod) => Array.isArray(mod.supportedGenerationMethods) && mod.supportedGenerationMethods.includes("generateContent"))
              .map((mod) => String(mod.name || "").replace(/^models\//i, "").trim())
              .filter((n) => n && /gemini/i.test(n) && !/embedding|imagen|veo|tts|audio|aqa|robotics|computer-use|image-generation/i.test(n));
            const score = (n) => {
              const ver = (n.match(/(\d+(?:\.\d+)?)/) || [0, 0])[1];
              const vNum = parseFloat(ver) || 0;
              if (/flash-lite/i.test(n)) return 300 + vNum;
              if (/flash/i.test(n)) return 200 + vNum;
              return 100 + vNum;
            };
            cands.sort((x, y) => score(y) - score(x));
            window.__sathiLiveGeminiModels = cands.slice(0, 8);
            window.__sathiLiveGeminiModelsAt = Date.now();
          }
        }
        (window.__sathiLiveGeminiModels || []).forEach((n) => {
          if (n && !out.includes(n)) out.push(n);
        });
      } catch (_) {}
      ["gemini-flash-lite-latest", "gemini-flash-latest"].forEach((n) => {
        if (!out.includes(n)) out.push(n);
      });
      return out;
    })();
    for (const activeModel of sathiDynamicModels) {
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(activeModel)}:generateContent?key=${encodeURIComponent(geminiKey.trim())}`;
      const reqBody = {
        systemInstruction: { parts: [{ text: searchSystemPrompt }] },
        contents
      };
      if (useGeminiNativeSearch) reqBody.tools = [{ google_search: {} }];

      const sendOnce = (payload) => fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      });

      let res;
      try {
        res = await sendOnce(reqBody);
        if (!res.ok && useGeminiNativeSearch && res.status === 400) {
          res = await sendOnce({
            systemInstruction: { parts: [{ text: searchSystemPrompt }] },
            contents
          });
        }
      } catch (netErr) {
        lastGeminiErr = netErr;
        continue;
      }
      if (!res.ok) {
        const errText = await res.text();
        lastGeminiErr = new Error(`Gemini API error (${res.status} on ${activeModel}): ${errText.slice(0, 180)}`);
        if ([404, 429, 500, 502, 503, 504].includes(res.status)) continue;
        throw lastGeminiErr;
      }
      const data = await res.json();
      let text = data?.candidates?.[0]?.content?.parts?.map((p) => p.text).join("") || "";
      if (text) {
        let links = [];
        if (universalSearchData?.links?.length) {
          links = universalSearchData.links;
        } else if (useGeminiNativeSearch) {
          const chunks = data?.candidates?.[0]?.groundingMetadata?.groundingChunks || [];
          links = chunks.map((c) => c?.web).filter((w) => w && w.uri).slice(0, 4);
        }
        if (links.length) {
          text += `\n\nSources:\n${links.map((w) => `- ${w.title || w.uri}: ${w.uri}`).join("\n")}`;
        }
        return text;
      }
      lastGeminiErr = new Error(`Gemini (${activeModel}) returned an empty response.`);
    }
    throw lastGeminiErr || new Error("All Gemini fallback models failed.");
    }

    if (provider === 'openai' && openaiKey.trim()) {
      const messages = [{ role: 'system', content: systemPrompt }];
      for (const m of history.slice(-8)) {
        messages.push({ role: m.role === 'user' ? 'user' : 'assistant', content: m.text });
      }
      messages.push({ role: 'user', content: userMessage });

      const res = await fetch(openaiEndpoint.trim() || 'https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${openaiKey.trim()}`
        },
        body: JSON.stringify({
          model: openaiModel.trim() || 'gpt-4o-mini',
          messages
        })
      });
      if (!res.ok) {
        const errText = await res.text();
        throw new Error(`API error (${res.status}): ${errText.slice(0, 180)}`);
      }
      const data = await res.json();
      const text = data?.choices?.[0]?.message?.content || '';
      if (!text) throw new Error('API returned an empty response.');
      return text;
    }

    // Smart Built-in Offline Engine
    await new Promise((r) => setTimeout(r, 380 + Math.random() * 260));
    return generateSmartOfflineResponse(agent, userMessage);
  }

  function generateSmartOfflineResponse(agent, input) {
    const q = input.trim();
    const ql = q.toLowerCase();
    const lang = state.settings.language;
    const isEn = lang === 'english';
    const isNp = lang === 'nepali';

    const greeting = isEn
      ? `**${agent.emoji} ${agent.name} — Actionable Response**`
      : isNp
      ? `**${agent.emoji} ${agent.name} — सुझाव र समाधान**`
      : `**${agent.emoji} ${agent.name} — Smart Suggestion**`;

    const tip = isEn
      ? `\n\n*Tip: Switch to Gemini or OpenAI-compatible API in **Settings** anytime for unlimited live AI generation.*`
      : isNp
      ? `\n\n*सुझाव: **Settings** मा गएर Gemini वा OpenAI API key हालेर लाइव AI जवाफ पनि लिन सक्नुहुन्छ।*`
      : `\n\n*Tip: Live LLM answers chahiyeko bela **Settings** ma gayera Gemini API key halna sakxau — ahile built-in Smart Offline Engine chalirako xa!*`;

    if (agent.id === 'coder') {
      if (/github|git|upload|push/.test(ql)) {
        return `${greeting}\n\n### GitHub ma code halne sajilo steps:\n1. **Repository banau:** GitHub.com ma login → **New Repository** → naam deu (e.g. \`my-ai-app\`).\n2. **Files upload gara:** **Add file → Upload files** bata \`index.html\`, \`styles.css\`, \`app.js\`, \`manifest.json\` drag-drop gara.\n3. **Live site banau (Free):** Repo → **Settings → Pages → Branch: main → Save**. 1 minute ma timro mobile web app live link ready hunxa!\n\n\`\`\`bash\ngit init\ngit add .\ngit commit -m "Initial AI app commit"\ngit branch -M main\ngit remote add origin https://github.com/USERNAME/REPO.git\ngit push -u origin main\n\`\`\`${tip}`;
      }
      if (/python/.test(ql)) {
        return `${greeting}\n\n### Clean Python Starter Solution for: \`${q}\`\n\`\`\`python\ndef main():\n    user_input = input("Enter value: ").strip()\n    if not user_input:\n        print("Please enter something valid.")\n        return\n    print(f"Processed result: {user_input}")\n\nif __name__ == "__main__":\n    main()\n\`\`\`\n\n- **Structure:** Keep logic inside reusable functions.\n- **Validation:** Always handle empty/invalid input cleanly.\n- **Next step:** Send your exact error or existing file snippet for a tailored refactor.${tip}`;
      }
      return `${greeting}\n\n### Engineering Blueprint for: *${q}*\n1. **Architecture:** Separate UI (\`index.html\`/\`styles.css\`), logic (\`app.js\`), and data storage (\`localStorage\` or REST API).\n2. **Core Snippet:**\n\`\`\`javascript\nasync function runFeature(input) {\n  try {\n    if (!input?.trim()) throw new Error("Input required");\n    const result = { query: input.trim(), createdAt: new Date().toISOString() };\n    console.log("Success:", result);\n    return result;\n  } catch (err) {\n    console.error("Error:", err.message);\n    return null;\n  }\n}\n\`\`\`\n3. **Best Practices:**\n- Handle loading, empty, and error states.\n- Keep functions small and single-purpose.\n- Test on mobile screen width (360px–430px) before pushing to GitHub.${tip}`;
    }

    if (agent.id === 'writer') {
      if (/email|leave|chhutti|office/.test(ql)) {
        return `${greeting}\n\n### Professional Leave Email\n**Subject:** Leave Application – [Your Name]\n\nDear [Manager's Name],\n\nI am writing to kindly request leave for **[number of days]** day(s), from **[Start Date]** to **[End Date]**, due to **[personal reason / health]**. I will ensure my urgent tasks are handed over and will remain reachable for emergencies.\n\nThank you for your understanding and support.\n\nBest regards,\n**[Your Name]**\n[Your Position]${tip}`;
      }
      return `${greeting}\n\n### Draft Copy for: *${q}*\n**Hook:** Aaja ko samaya ma smart tarika le kaam garna chahanxau? Yo 3 kura yaad rakha!\n\n**Main Body:**\n- **Point 1:** Start simple — consistency beats perfection.\n- **Point 2:** Right AI tools use garera 2x chhito output nikala.\n- **Point 3:** Regular feedback liyera improve gardai jau.\n\n**Call to Action:** Yo post save gara ra afno sathi lai share gara! 🚀\n\n*Try the **Email & Post** tool in the **Tools** tab for more ready-made templates.*${tip}`;
    }

    if (agent.id === 'researcher') {
      return `${greeting}\n\n### Structured Analysis: *${q}*\n**1. Executive Summary**\n- Yo topic fast-growing ra practical xa, especially mobile-first users ra creators ko lagi.\n\n**2. Pros (Fayda)**\n- Low entry barrier & fast execution speed.\n- Scalable with automation and modern AI workflows.\n- Global audience reach possible with minimal cost.\n\n**3. Cons & Risks (Chunauti)**\n- Competition badhiraheko xa — differentiation jaruri hunxa.\n- Quality control ra consistency maintain garnu parxa.\n\n**4. Recommendation**\n- Small MVP bata suru gara, real user feedback leu, ra step-by-step features expand gara.${tip}`;
    }

    if (agent.id === 'tutor') {
      return `${greeting}\n\n### Step-by-Step Breakdown: *${q}*\n1. **Simple Idea:** Sabai bhanda pahila core concept bujha — big words bina.\n2. **Real-World Example:** Daily life ko euta udaharan sanga joda (e.g., phone apps, kitchen recipe, or school timetable).\n3. **Key Rule to Remember:** Active recall (afai lekhne/bolne) le padheko kura 3x lamo samaya yaad hunxa.\n\n### Quick Check Quiz\n- **Q:** Yo topic ko sabai bhanda mukhya point afno shabda ma 1 line ma vana?\n\n*Tip: Go to **Tools → Quiz & Cards** to generate interactive flashcards!*${tip}`;
    }

    if (agent.id === 'business') {
      return `${greeting}\n\n### Growth & Monetization Plan: *${q}*\n1. **Target Audience:** Clear niche chuna (students, freelancers, small shops, or creators).\n2. **MVP Offer:** 1 main problem solve garne simple product/service launch gara.\n3. **Customer Acquisition:**\n   - Daily 1 short Reel/TikTok/YouTube Short showing real value.\n   - WhatsApp / Facebook groups ma organic demo share gara.\n4. **Monetization Models:** Freemium app, digital templates, subscription, sponsorship, or freelance service.\n5. **30-Day KPI:** 100 active users & 10 honest feedback messages.${tip}`;
    }

    if (agent.id === 'planner') {
      return `${greeting}\n\n### Action Plan & Schedule: *${q}*\n- **Step 1 (Today):** Goal define gara ra required resources list out gara.\n- **Step 2 (Days 2–3):** Core setup / planning complete gara (no overthinking).\n- **Step 3 (Week 1):** Daily 45–60 min focused execution block.\n- **Step 4 (Week 2):** First working version / milestone test gara.\n- **Step 5 (Review):** K ramro bhayo ra k improve garne note gara.\n\n*Tip: Open **Tools → Task Expander** to send steps straight into your Vault checklist!*${tip}`;
    }

    if (agent.id === 'prompt') {
      return `${greeting}\n\n### Upgraded Expert Prompt\n\`\`\`text\nRole: Act as a world-class expert specializing in "${q}".\nObjective: Deliver a clear, practical, step-by-step solution tailored for a mobile user.\nContext: Assume beginner-to-intermediate experience and prioritize actionable advice.\nConstraints:\n- Keep explanations simple and structured with headings and bullet points.\n- Include concrete examples or templates.\n- Avoid fluff; focus on high-impact steps.\nOutput Format: Summary → Step-by-Step Guide → Ready-to-Use Example → Next Action.\n\`\`\`\nCopy this prompt into any AI model for dramatically better output!${tip}`;
    }

    // General or Custom Agent
    return `${greeting}\n\nTimro question **“${q}”** ko lagi practical guide:\n\n1. **Quick Answer:** Suru ma main target clear rakha ra sano actionable steps ma divide gara.\n2. **Recommended Tools inside SathiAI:**\n   - Code / GitHub help → **CodeMaster** agent\n   - Emails / translation → **Writer Pro** agent\n   - Multi-step automation → **Workflows** tab\n   - Ready utilities → **Tools** tab\n3. **Next Best Step:** Ajha detailed answer chahiyo vane topic ko barema 1-2 extra detail (budget, goal, or deadline) thapera sodha!${tip}`;
  }

  // ---------- View & Theme ----------
  function switchView(viewName) {
    state.activeView = viewName;
    saveState();
    document.querySelectorAll('.view').forEach((el) => el.classList.remove('active'));
    document.querySelectorAll('.nav-btn').forEach((el) => el.classList.remove('active'));
    const targetView = document.getElementById(`view-${viewName}`);
    const targetBtn = document.querySelector(`.nav-btn[data-view="${viewName}"]`);
    if (targetView) targetView.classList.add('active');
    if (targetBtn) targetBtn.classList.add('active');
  }

  function applyTheme() {
    document.documentElement.setAttribute('data-theme', state.theme);
  }

  function updateEngineBadge() {
    const dot = document.getElementById('engineDot');
    const lbl = document.getElementById('engineStatusLabel');
    if (state.settings.provider === 'gemini' && state.settings.geminiKey.trim()) {
      dot.classList.add('api');
      lbl.textContent = 'Gemini Live AI';
    } else if (state.settings.provider === 'openai' && state.settings.openaiKey.trim()) {
      dot.classList.add('api');
      lbl.textContent = 'Live API Connected';
    } else {
      dot.classList.remove('api');
      lbl.textContent = 'Smart Offline AI';
    }

    const langBtn = document.getElementById('langQuickBtn');
    const langMap = { roman_nepali: 'NP-EN', nepali: 'नेपाली', english: 'EN' };
    langBtn.textContent = langMap[state.settings.language] || 'NP-EN';
  }

  // ---------- Agents Chat ----------
  function renderAgentStrip() {
    const strip = document.getElementById('agentStrip');
    const agents = getAllAgents();
    strip.innerHTML = agents
      .map(
        (a) =>
          `<button class="agent-chip ${a.id === state.activeAgentId ? 'active' : ''}" data-agent-id="${escapeHtml(a.id)}">
            <span class="chip-emoji">${escapeHtml(a.emoji)}</span>
            <span>${escapeHtml(a.name)}</span>
          </button>`
      )
      .join('');

    strip.querySelectorAll('.agent-chip').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.activeAgentId = btn.dataset.agentId;
        saveState();
        renderAgentStrip();
        renderChat();
      });
    });

    const active = getAgent(state.activeAgentId);
    document.getElementById('activeAgentDesc').innerHTML = `<strong>${escapeHtml(active.emoji)} ${escapeHtml(active.name)}</strong> • ${escapeHtml(active.role)}`;
    document.getElementById('autoRouteBtn').classList.toggle('active', state.autoRoute);
    document.getElementById('teamModeBtn').classList.toggle('active', state.teamMode);
  }

  function renderChat() {
    const container = document.getElementById('chatMessages');
    const active = getAgent(state.activeAgentId);
    const msgs = state.chats[active.id] || [];

    if (msgs.length === 0) {
      const suggestions = active.suggestions || [
        `Help me with ${active.role}`,
        'Give me a step-by-step plan',
        'Explain with simple examples',
        'Create a checklist I can follow'
      ];
      container.innerHTML = `
        <div class="welcome-card">
          <div class="welcome-emoji">${escapeHtml(active.emoji)}</div>
          <h2>${escapeHtml(active.name)}</h2>
          <p>${escapeHtml(active.role)}</p>
          <div class="prompt-grid">
            ${suggestions
              .map((s) => `<button type="button" class="prompt-suggestion" data-prompt="${escapeHtml(s)}">${escapeHtml(s)}</button>`)
              .join('')}
          </div>
        </div>`;
      container.querySelectorAll('.prompt-suggestion').forEach((b) => {
        b.addEventListener('click', () => {
          document.getElementById('chatInput').value = b.dataset.prompt;
          sendChatMessage();
        });
      });
      return;
    }

    container.innerHTML = msgs
      .map((m, idx) => {
        if (m.role === 'user') {
          return `
            <div class="msg user">
              <div class="msg-meta">You • ${escapeHtml(m.time || '')}</div>
              <div class="msg-bubble">${escapeHtml(m.text).replace(/\n/g, '<br/>')}</div>
            </div>`;
        }
        const rendered = renderMarkdown(m.text);
        return `
          <div class="msg assistant" data-msg-idx="${idx}">
            <div class="msg-meta">${escapeHtml(m.agentLabel || active.emoji + ' ' + active.name)} • ${escapeHtml(m.time || '')}</div>
            <div class="msg-bubble">${rendered.html}</div>
            <div class="msg-actions">
              <button type="button" class="msg-action-btn" data-action="copy" data-idx="${idx}">Copy</button>
              <button type="button" class="msg-action-btn" data-action="save" data-idx="${idx}">Save</button>
              <button type="button" class="msg-action-btn" data-action="speak" data-idx="${idx}">Speak</button>
            </div>
          </div>`;
      })
      .join('');

    bindMessageActions(container, msgs, active);
    container.scrollTop = container.scrollHeight;
  }

  function bindMessageActions(container, msgs, active) {
    container.querySelectorAll('.msg-action-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const idx = Number(btn.dataset.idx);
        const msg = msgs[idx];
        if (!msg) return;
        if (btn.dataset.action === 'copy') copyText(msg.text);
        if (btn.dataset.action === 'speak') speakText(msg.text);
        if (btn.dataset.action === 'save') {
          state.vault.unshift({
            id: uid(),
            title: `${msg.agentLabel || active.name}`,
            text: msg.text,
            date: new Date().toLocaleDateString()
          });
          saveState();
          renderVault();
          toast('Saved to Vault!');
        }
      });
    });

    container.querySelectorAll('.code-copy-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const pre = btn.closest('.code-block-wrap')?.querySelector('code');
        if (pre) copyText(pre.textContent);
      });
    });
  }

  function showTypingIndicator(label) {
    const container = document.getElementById('chatMessages');
    const div = document.createElement('div');
    div.id = 'typingIndicator';
    div.className = 'msg assistant';
    div.innerHTML = `<div class="msg-meta">${escapeHtml(label)} thinking...</div><div class="msg-bubble"><div class="typing-dots"><span></span><span></span><span></span></div></div>`;
    container.appendChild(div);
    container.scrollTop = container.scrollHeight;
  }

  function removeTypingIndicator() {
    document.getElementById('typingIndicator')?.remove();
  }

  async function sendChatMessage() {
    const inputEl = document.getElementById('chatInput');
    const text = inputEl.value.trim();
    if (!text) return;

    let targetAgentId = state.activeAgentId;
    if (state.autoRoute && !state.teamMode) {
      targetAgentId = detectBestAgent(text);
      if (targetAgentId !== state.activeAgentId) {
        state.activeAgentId = targetAgentId;
        renderAgentStrip();
        toast(`Auto-routed to ${getAgent(targetAgentId).name}`);
      }
    }

    const active = getAgent(targetAgentId);
    if (!state.chats[active.id]) state.chats[active.id] = [];

    const nowTime = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    state.chats[active.id].push({ role: 'user', text, time: nowTime });
    inputEl.value = '';
    inputEl.style.height = 'auto';
    saveState();
    renderChat();

    const typingLabel = state.teamMode ? '🤝 AI Team (3 Agents)' : `${active.emoji} ${active.name}`;
    showTypingIndicator(typingLabel);

    try {
      let replyText = '';
      let agentLabel = `${active.emoji} ${active.name}`;

      if (state.teamMode) {
        const specialistId = detectBestAgent(text);
        const team = [
          getAgent('researcher'),
          getAgent(specialistId === 'researcher' ? 'coder' : specialistId),
          getAgent('planner')
        ];
        agentLabel = '🤝 Multi-Agent Team';
        const parts = [];
        for (const member of team) {
          const out = await callAI(
            member,
            text,
            [],
            `You are participating in a 3-agent team (${team.map((t) => t.name).join(' → ')}). Give your concise specialty contribution only.`
          );
          parts.push(`## ${member.emoji} ${member.name}\n${out}`);
        }
        replyText = parts.join('\n\n---\n\n');
      } else {
        replyText = await callAI(active, text, state.chats[active.id].slice(0, -1));
      }

      removeTypingIndicator();
      state.chats[active.id].push({
        role: 'assistant',
        text: replyText,
        agentLabel,
        time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      });
      saveState();
      renderChat();
    } catch (err) {
      removeTypingIndicator();
      state.chats[active.id].push({
        role: 'assistant',
        text: `⚠️ **Error:** ${err.message}\n\nPlease check your API key/network in **Settings** or switch back to **Smart Built-in Engine**.`,
        agentLabel: 'System',
        time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      });
      saveState();
      renderChat();
    }
  }

  // ---------- Voice Input ----------
  function setupVoice() {
    const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
    const btn = document.getElementById('voiceBtn');
    if (!SpeechRec) {
      btn.addEventListener('click', () => toast('Voice input not supported in this browser'));
      return;
    }
    recognition = new SpeechRec();
    recognition.continuous = false;
    recognition.interimResults = false;
    recognition.lang = state.settings.language === 'nepali' ? 'ne-NP' : 'en-US';

    recognition.onresult = (e) => {
      const transcript = e.results?.[0]?.[0]?.transcript || '';
      const inputEl = document.getElementById('chatInput');
      inputEl.value = (inputEl.value ? inputEl.value + ' ' : '') + transcript;
      inputEl.focus();
    };
    recognition.onend = () => {
      isListening = false;
      btn.classList.remove('listening');
    };
    recognition.onerror = () => {
      isListening = false;
      btn.classList.remove('listening');
      toast('Could not capture voice');
    };

    btn.addEventListener('click', () => {
      if (isListening) {
        recognition.stop();
      } else {
        recognition.lang = state.settings.language === 'nepali' ? 'ne-NP' : 'en-US';
        isListening = true;
        btn.classList.add('listening');
        recognition.start();
        toast('Listening...');
      }
    });
  }

  // ---------- AI Tools ----------
  function renderTools() {
    const grid = document.getElementById('toolsGrid');
    grid.innerHTML = TOOLS.map(
      (t) =>
        `<div class="tool-card ${t.id === state.activeToolId ? 'active' : ''}" data-tool-id="${t.id}">
          <div class="t-icon">${t.icon}</div>
          <h3>${escapeHtml(t.name)}</h3>
          <p>${escapeHtml(t.desc)}</p>
        </div>`
    ).join('');

    grid.querySelectorAll('.tool-card').forEach((card) => {
      card.addEventListener('click', () => {
        state.activeToolId = card.dataset.toolId;
        saveState();
        renderTools();
      });
    });

    renderToolWorkspace(state.activeToolId);
  }

  function renderToolWorkspace(toolId) {
    const ws = document.getElementById('toolWorkspace');

    if (toolId === 'summarizer') {
      ws.innerHTML = `
        <h3>📝 Smart Summarizer</h3>
        <p class="panel-sub">Paste any article, notes, or message to extract key points & summary.</p>
        <div class="field"><textarea id="sumInput" class="textarea" placeholder="Paste long text here..."></textarea></div>
        <div class="btn-row">
          <button class="btn btn-primary" id="runSumBtn">Summarize</button>
          <button class="btn btn-secondary" id="sumSampleBtn">Load Sample</button>
        </div>
        <div id="sumOut"></div>`;
      ws.querySelector('#sumSampleBtn').onclick = () => {
        ws.querySelector('#sumInput').value =
          'Artificial Intelligence agents are software systems that can perceive goals, plan steps, and use tools autonomously. Unlike simple chatbots that only reply to a single prompt, AI agents break complex tasks into smaller actions. In 2026, mobile-first AI assistants help students study faster, developers fix bugs directly, and entrepreneurs automate marketing workflows with minimal cost.';
      };
      ws.querySelector('#runSumBtn').onclick = async () => {
        const txt = ws.querySelector('#sumInput').value.trim();
        if (!txt) return toast('Enter some text first');
        const outEl = ws.querySelector('#sumOut');
        outEl.innerHTML = '<div class="result-box">Summarizing...</div>';
        if (state.settings.provider !== 'offline' && (state.settings.geminiKey || state.settings.openaiKey)) {
          try {
            const res = await callAI(getAgent('researcher'), `Summarize concisely into bullet points and 1 takeaway:\n\n${txt}`);
            outEl.innerHTML = `<div class="result-box">${renderMarkdown(res).html}</div>`;
            return;
          } catch (e) { /* fall back to local */ }
        }
        const sentences = txt.split(/(?<=[.!?।])\s+/).filter(Boolean);
        const words = txt.split(/\s+/).filter(Boolean).length;
        const bullets = sentences.slice(0, Math.min(4, Math.max(1, sentences.length))).map((s) => `• ${s}`).join('\n');
        const mins = Math.max(1, Math.round(words / 200));
        outEl.innerHTML = `
          <div class="result-box">
            <div class="stats-row">
              <div class="stat-box"><strong>${words}</strong><span>Words</span></div>
              <div class="stat-box"><strong>${sentences.length}</strong><span>Sentences</span></div>
              <div class="stat-box"><strong>${mins} min</strong><span>Read Time</span></div>
            </div>
            <strong>Key Summary Points:</strong><br/>
            <div style="white-space:pre-wrap; margin-top:6px;">${escapeHtml(bullets)}</div>
          </div>`;
      };
    } else if (toolId === 'translator') {
      ws.innerHTML = `
        <h3>🌐 Translator Studio</h3>
        <p class="panel-sub">Translate between English, Nepali (Devanagari), and Romanized Nepali.</p>
        <div class="field">
          <label>Target Language</label>
          <select id="trTarget" class="select">
            <option value="Romanized Nepali">Romanized Nepali (Sajilo Nepali)</option>
            <option value="Nepali (Devanagari)">नेपाली (Devanagari)</option>
            <option value="English">English</option>
            <option value="Hindi">Hindi</option>
          </select>
        </div>
        <div class="field"><textarea id="trInput" class="textarea" placeholder="Type text to translate (e.g. How are you? / Thank you / Good morning)..."></textarea></div>
        <button class="btn btn-primary" id="runTrBtn">Translate</button>
        <div id="trOut"></div>`;
      ws.querySelector('#runTrBtn').onclick = async () => {
        const txt = ws.querySelector('#trInput').value.trim();
        const target = ws.querySelector('#trTarget').value;
        if (!txt) return toast('Enter text to translate');
        const outEl = ws.querySelector('#trOut');
        outEl.innerHTML = '<div class="result-box">Translating...</div>';
        if (state.settings.provider !== 'offline' && (state.settings.geminiKey || state.settings.openaiKey)) {
          try {
            const res = await callAI(getAgent('writer'), `Translate the following text accurately into ${target}. Output only the translation:\n\n${txt}`);
            outEl.innerHTML = `<div class="result-box">${renderMarkdown(res).html}<div style="margin-top:8px;"><button class="btn btn-secondary btn-sm" id="copyTrBtn">Copy</button></div></div>`;
            outEl.querySelector('#copyTrBtn').onclick = () => copyText(res);
            return;
          } catch (e) { /* fallback */ }
        }
        const dict = [
          ['hello', 'Namaste', 'नमस्ते', 'Hello'],
          ['good morning', 'Subha bihani', 'शुभ बिहानी', 'Good morning'],
          ['how are you', 'Kasto hunuhunxa?', 'कस्तो हुनुहुन्छ?', 'How are you?'],
          ['thank you', 'Dhanyabad', 'धन्यवाद', 'Thank you'],
          ['i love you', 'Ma timilai maya garxu', 'म तिमीलाई माया गर्छु', 'I love you'],
          ['success comes from consistency', 'Safalta nirantartā bata aauxa', 'सफलता निरन्तरताबाट आउँछ', 'Success comes from consistency']
        ];
        const lower = txt.toLowerCase();
        const hit = dict.find((d) => lower.includes(d[0]));
        let result = '';
        if (hit) {
          result = target.includes('Romanized') ? hit[1] : target.includes('Devanagari') ? hit[2] : hit[3];
        } else {
          result = `[${target} translation ready with Live API]\nInput: "${txt}"\nConnect your Gemini API key in Settings for accurate full-paragraph AI translation.`;
        }
        outEl.innerHTML = `<div class="result-box"><div style="white-space:pre-wrap;">${escapeHtml(result)}</div><div style="margin-top:8px;"><button class="btn btn-secondary btn-sm" id="copyTrBtn">Copy</button></div></div>`;
        outEl.querySelector('#copyTrBtn').onclick = () => copyText(result);
      };
    } else if (toolId === 'code') {
      ws.innerHTML = `
        <h3>🛠️ Code Studio & JSON Formatter</h3>
        <p class="panel-sub">Inspect code quality, detect language, or validate & prettify JSON instantly.</p>
        <div class="field"><textarea id="codeInput" class="textarea" style="font-family:monospace; min-height:130px;" placeholder="Paste JS, Python, HTML, or JSON here..."></textarea></div>
        <div class="btn-row">
          <button class="btn btn-primary" id="analyzeCodeBtn">Analyze Code</button>
          <button class="btn btn-secondary" id="formatJsonBtn">Format JSON</button>
        </div>
        <div id="codeOut"></div>`;
      ws.querySelector('#formatJsonBtn').onclick = () => {
        const raw = ws.querySelector('#codeInput').value.trim();
        const outEl = ws.querySelector('#codeOut');
        try {
          const pretty = JSON.stringify(JSON.parse(raw), null, 2);
          ws.querySelector('#codeInput').value = pretty;
          outEl.innerHTML = `<div class="result-box" style="color:var(--success);">✅ Valid JSON formatted cleanly!</div>`;
        } catch (e) {
          outEl.innerHTML = `<div class="result-box" style="color:var(--danger);">❌ Invalid JSON: ${escapeHtml(e.message)}</div>`;
        }
      };
      ws.querySelector('#analyzeCodeBtn').onclick = () => {
        const raw = ws.querySelector('#codeInput').value;
        if (!raw.trim()) return toast('Paste code first');
        const lines = raw.split('\n').length;
        let lang = 'Plain Text';
        if (/def |import |print\(/.test(raw)) lang = 'Python';
        else if (/function |const |let |=>|console\.log/.test(raw)) lang = 'JavaScript';
        else if (/<html|<div|<script/.test(raw)) lang = 'HTML';
        else if (/^\s*[\[{]/.test(raw)) lang = 'JSON';
        const hints = [];
        if (/console\.log|print\(/.test(raw)) hints.push('Remove debug logs before production deploy.');
        if (/TODO|FIXME/i.test(raw)) hints.push('Contains TODO/FIXME comments.');
        if (/var /.test(raw)) hints.push('Prefer `const` or `let` instead of `var`.');
        if (!/try\s*{|except /.test(raw) && /fetch|await|open\(/.test(raw)) hints.push('Add `try/catch` error handling for async/IO calls.');
        if (!hints.length) hints.push('Clean structure detected! Ask CodeMaster agent for deeper optimization.');

        ws.querySelector('#codeOut').innerHTML = `
          <div class="result-box">
            <div class="stats-row">
              <div class="stat-box"><strong>${lang}</strong><span>Detected</span></div>
              <div class="stat-box"><strong>${lines}</strong><span>Lines</span></div>
              <div class="stat-box"><strong>${raw.length}</strong><span>Chars</span></div>
            </div>
            <strong>Quality Checklist:</strong>
            <ul style="margin:6px 0 0 18px;">${hints.map((h) => `<li>${escapeHtml(h)}</li>`).join('')}</ul>
          </div>`;
      };
    } else if (toolId === 'quiz') {
      ws.innerHTML = `
        <h3>🃏 Quiz & Flashcard Generator</h3>
        <p class="panel-sub">Enter any topic to generate tap-to-flip study flashcards.</p>
        <div class="field"><input id="quizTopic" class="input" type="text" placeholder="e.g. AI Agents, Python, JavaScript, History..." /></div>
        <button class="btn btn-primary" id="genQuizBtn">Generate Flashcards</button>
        <div id="quizOut" style="margin-top:12px;"></div>`;
      ws.querySelector('#genQuizBtn').onclick = () => {
        const topic = ws.querySelector('#quizTopic').value.trim() || 'AI Agents';
        const cards = [
          { q: `What is the core purpose of ${topic}?`, a: `${topic} helps solve problems faster by organizing concepts, automating actions, or structuring knowledge clearly.` },
          { q: `What is a common mistake beginners make with ${topic}?`, a: `Trying to memorize everything at once instead of practicing with small, real-world examples.` },
          { q: `How do you master ${topic} in 7 days?`, a: `Spend 30–45 minutes daily building mini-projects, testing yourself with recall, and reviewing mistakes.` },
          { q: `Why is ${topic} important in 2026?`, a: `It improves productivity, unlocks creative workflows, and builds future-ready problem-solving skills.` }
        ];
        const outEl = ws.querySelector('#quizOut');
        outEl.innerHTML = cards
          .map(
            (c, i) => `
            <div class="flashcard" data-idx="${i}">
              <div class="fc-label">Card ${i + 1} • Tap to flip</div>
              <div class="fc-content">${escapeHtml(c.q)}</div>
            </div>`
          )
          .join('');
        outEl.querySelectorAll('.flashcard').forEach((el) => {
          let flipped = false;
          el.addEventListener('click', () => {
            flipped = !flipped;
            const c = cards[Number(el.dataset.idx)];
            el.querySelector('.fc-label').textContent = flipped ? `Answer • Tap to show question` : `Card ${Number(el.dataset.idx) + 1} • Tap to flip`;
            el.querySelector('.fc-content').textContent = flipped ? c.a : c.q;
          });
        });
      };
    } else if (toolId === 'writer') {
      ws.innerHTML = `
        <h3>✉️ Email, Caption & Script Writer</h3>
        <p class="panel-sub">Instant templates ready to copy and send.</p>
        <div class="row-2">
          <div class="field">
            <label>Format</label>
            <select id="wrType" class="select">
              <option value="email">Professional Email</option>
              <option value="leave">Leave Application</option>
              <option value="insta">Instagram / TikTok Caption</option>
              <option value="yt">YouTube Short Script</option>
            </select>
          </div>
          <div class="field">
            <label>Tone</label>
            <select id="wrTone" class="select">
              <option value="Friendly">Friendly</option>
              <option value="Professional">Professional</option>
              <option value="Bold & Viral">Bold & Viral</option>
            </select>
          </div>
        </div>
        <div class="field"><input id="wrTopic" class="input" type="text" placeholder="Topic (e.g. launching my new AI app)" /></div>
        <button class="btn btn-primary" id="runWrBtn">Generate Draft</button>
        <div id="wrOut"></div>`;
      ws.querySelector('#runWrBtn').onclick = () => {
        const type = ws.querySelector('#wrType').value;
        const tone = ws.querySelector('#wrTone').value;
        const topic = ws.querySelector('#wrTopic').value.trim() || 'my new project';
        const drafts = {
          email: `Subject: Update regarding ${topic}\n\nHi [Name],\n\nHope you're doing well! I wanted to share a quick update regarding ${topic}. Everything is moving smoothly, and I would love to hear your thoughts or feedback.\n\nBest regards,\n[Your Name]`,
          leave: `Subject: Leave Request – [Your Name]\n\nDear [Manager/Teacher],\n\nI respectfully request leave on [Date] due to ${topic}. I will make sure all pending work is managed promptly.\n\nThank you for your consideration.\n\nSincerely,\n[Your Name]`,
          insta: `Stop scrolling! 🔥 Aaja ko topic: ${topic} ✨\n\nSave this post so you don't forget — consistency changes everything! 🚀\n\nComment "YES" if you want Part 2 👇\n#AI #Productivity #Nepal #Growth #Tech`,
          yt: `[0-3s HOOK]: Did you know ${topic} can save you hours every single week?\n[3-15s VALUE]: Most people do this the hard way, but with one smart AI workflow you get 2x faster results.\n[15-25s CTA]: Follow & subscribe for more practical AI tools and coding tips!`
        };
        const out = `[${tone} Draft]\n\n${drafts[type]}`;
        ws.querySelector('#wrOut').innerHTML = `<div class="result-box"><div style="white-space:pre-wrap;">${escapeHtml(out)}</div><div class="btn-row" style="margin-top:10px;"><button class="btn btn-secondary btn-sm" id="copyWrBtn">Copy</button><button class="btn btn-secondary btn-sm" id="saveWrBtn">Save to Vault</button></div></div>`;
        ws.querySelector('#copyWrBtn').onclick = () => copyText(out);
        ws.querySelector('#saveWrBtn').onclick = () => {
          state.vault.unshift({ id: uid(), title: `Writer: ${topic}`, text: out, date: new Date().toLocaleDateString() });
          saveState();
          renderVault();
          toast('Saved to Vault!');
        };
      };
    } else if (toolId === 'prompt') {
      ws.innerHTML = `
        <h3>🎯 Prompt Enhancer</h3>
        <p class="panel-sub">Convert a short idea into an expert-grade AI prompt.</p>
        <div class="field"><textarea id="prInput" class="textarea" placeholder="e.g. build me an expense tracker app in Flutter"></textarea></div>
        <button class="btn btn-primary" id="runPrBtn">Upgrade Prompt</button>
        <div id="prOut"></div>`;
      ws.querySelector('#runPrBtn').onclick = () => {
        const idea = ws.querySelector('#prInput').value.trim();
        if (!idea) return toast('Enter an idea first');
        const upgraded = `Role: Act as a senior domain expert.\nTask: ${idea}\nContext: The user prefers clear, modern, mobile-friendly solutions.\nRequirements:\n1. Break the solution into clear numbered steps.\n2. Provide ready-to-use examples, code, or templates.\n3. Highlight common pitfalls and best practices.\n4. End with 3 quick next-level improvements.`;
        ws.querySelector('#prOut').innerHTML = `<div class="result-box"><div style="white-space:pre-wrap;">${escapeHtml(upgraded)}</div><div style="margin-top:10px;"><button class="btn btn-secondary btn-sm" id="copyPrBtn">Copy Prompt</button></div></div>`;
        ws.querySelector('#copyPrBtn').onclick = () => copyText(upgraded);
      };
    } else if (toolId === 'tasks') {
      ws.innerHTML = `
        <h3>📋 Task & Goal Expander</h3>
        <p class="panel-sub">Turn a big goal into actionable tasks and send them straight to your Vault checklist.</p>
        <div class="field"><input id="tkGoal" class="input" type="text" placeholder="e.g. Launch my AI mobile app on GitHub" /></div>
        <button class="btn btn-primary" id="runTkBtn">Generate Checklist & Add</button>
        <div id="tkOut"></div>`;
      ws.querySelector('#runTkBtn').onclick = () => {
        const goal = ws.querySelector('#tkGoal').value.trim();
        if (!goal) return toast('Enter a goal first');
        const items = [
          `Define scope & core feature list for: ${goal}`,
          `Gather tools, references, and design inspiration for ${goal}`,
          `Build/complete the first working draft (MVP)`,
          `Test on mobile, gather feedback & polish rough edges`,
          `Publish/share ${goal} and track progress`
        ];
        items.forEach((t) => state.tasks.unshift({ id: uid(), text: t, done: false }));
        saveState();
        renderVault();
        ws.querySelector('#tkOut').innerHTML = `<div class="result-box" style="color:var(--success);">✅ Added ${items.length} actionable tasks to your <strong>Vault → Quick AI Tasks</strong> checklist!</div>`;
        toast('Tasks added to Vault!');
      };
    } else if (toolId === 'analyzer') {
      ws.innerHTML = `
        <h3>📊 Document / Text Analyzer</h3>
        <p class="panel-sub">Instant word count, reading time, keyword extraction & basic tone check.</p>
        <div class="field"><textarea id="anInput" class="textarea" placeholder="Paste text to analyze..."></textarea></div>
        <button class="btn btn-primary" id="runAnBtn">Analyze Text</button>
        <div id="anOut"></div>`;
      ws.querySelector('#runAnBtn').onclick = () => {
        const text = ws.querySelector('#anInput').value.trim();
        if (!text) return toast('Enter text first');
        const wordsArr = text.toLowerCase().match(/[a-zA-Z\u0900-\u097F0-9]+/g) || [];
        const stop = new Set(['the', 'and', 'for', 'with', 'that', 'this', 'from', 'have', 'are', 'was', 'but', 'not', 'you', 'your', 'can', 'will', 'all', 'one', 'ra', 'ko', 'ma', 'xa', 'ho', 'lai']);
        const freq = {};
        for (const w of wordsArr) {
          if (w.length > 2 && !stop.has(w)) freq[w] = (freq[w] || 0) + 1;
        }
        const top = Object.entries(freq).sort((a, b) => b[1] - a[1]).slice(0, 6);
        const pos = ['good', 'great', 'awesome', 'love', 'best', 'ramro', 'happy', 'success', 'fast', 'smart'].filter((k) => text.toLowerCase().includes(k)).length;
        const neg = ['bad', 'error', 'fail', 'hard', 'slow', 'naramro', 'problem', 'issue', 'bug'].filter((k) => text.toLowerCase().includes(k)).length;
        const tone = pos > neg ? 'Positive 😊' : neg > pos ? 'Critical / Problem-focused ⚠️' : 'Neutral 😐';

        ws.querySelector('#anOut').innerHTML = `
          <div class="result-box">
            <div class="stats-row">
              <div class="stat-box"><strong>${wordsArr.length}</strong><span>Words</span></div>
              <div class="stat-box"><strong>${text.length}</strong><span>Chars</span></div>
              <div class="stat-box"><strong>${Math.max(1, Math.round(wordsArr.length / 200))}m</strong><span>Read Time</span></div>
            </div>
            <p><strong>Tone:</strong> ${tone}</p>
            <div style="margin-top:8px;"><strong>Top Keywords:</strong><br/>${top.length ? top.map(([k, v]) => `<span class="tag">${escapeHtml(k)} (${v})</span>`).join('') : '<span class="panel-sub">Add longer text for keywords</span>'}</div>
          </div>`;
      };
    } else if (toolId === 'termux') {
      const bridgeScript = `#!/usr/bin/env python3
# Run inside Android Termux:
#   pkg install python -y
#   python termux_bridge.py
import json, subprocess, secrets
from http.server import BaseHTTPRequestHandler, HTTPServer

TOKEN = "${state.settings.termuxToken || 'sathi-termux-1234'}"
PORT = 8787

class Handler(BaseHTTPRequestHandler):
    def _cors(self):
        self.send_header('Access-Control-Allow-Origin', '*')
        self.send_header('Access-Control-Allow-Headers', 'Content-Type, Authorization')
        self.send_header('Access-Control-Allow-Methods', 'POST, OPTIONS')

    def do_OPTIONS(self):
        self.send_response(204); self._cors(); self.end_headers()

    def do_POST(self):
        if self.path != '/run':
            self.send_response(404); self._cors(); self.end_headers(); return
        if self.headers.get('Authorization') != f'Bearer {TOKEN}':
            self.send_response(401); self._cors(); self.end_headers()
            self.wfile.write(b'{"error":"Unauthorized"}'); return
        length = int(self.headers.get('Content-Length', 0))
        data = json.loads(self.rfile.read(length) or b'{}')
        cmd = str(data.get('cmd', '')).strip()
        if not cmd:
            self.send_response(400); self._cors(); self.end_headers(); return
        try:
            r = subprocess.run(cmd, shell=True, capture_output=True, text=True, timeout=30)
            out = {'stdout': r.stdout, 'stderr': r.stderr, 'code': r.returncode}
        except Exception as e:
            out = {'stdout': '', 'stderr': str(e), 'code': 1}
        self.send_response(200); self.send_header('Content-Type', 'application/json'); self._cors(); self.end_headers()
        self.wfile.write(json.dumps(out).encode())

print(f"SathiAI Termux Bridge running on http://127.0.0.1:{PORT}")
print(f"Token: {TOKEN}")
HTTPServer(('127.0.0.1', PORT), Handler).serve_forever()
`;
      ws.innerHTML = `
        <h3>💻 Termux Command Terminal</h3>
        <p class="panel-sub">Run commands right here in Safe Shell mode, or connect your real Android Termux via localhost bridge (<code>127.0.0.1:8787</code>).</p>

        <div class="row-2">
          <div class="field">
            <label for="txMode">Execution Mode</label>
            <select id="txMode" class="select">
              <option value="builtin">Built-in Safe Shell (No Setup)</option>
              <option value="bridge">Live Android Termux Bridge</option>
            </select>
          </div>
          <div class="field">
            <label for="txUrl">Bridge URL</label>
            <input id="txUrl" class="input" type="text" value="http://127.0.0.1:8787/run" />
          </div>
        </div>

        <div class="field">
          <label for="txToken">Bridge Secret Token (must match termux_bridge.py)</label>
          <input id="txToken" class="input" type="password" value="${escapeHtml(state.settings.termuxToken || 'sathi-termux-1234')}" placeholder="sathi-termux-1234" />
        </div>

        <div class="quick-mod-chips" id="txQuickChips">
          <button type="button" class="quick-mod-chip" data-tx-cmd="help">help</button>
          <button type="button" class="quick-mod-chip" data-tx-cmd="ls">ls</button>
          <button type="button" class="quick-mod-chip" data-tx-cmd="status">status</button>
          <button type="button" class="quick-mod-chip" data-tx-cmd="agents">agents</button>
          <button type="button" class="quick-mod-chip" data-tx-cmd="js 25 * 4 + 120">js 25*4+120</button>
          <button type="button" class="quick-mod-chip" data-tx-cmd="bg Create 3 tasks for testing Termux">bg task</button>
          <button type="button" class="quick-mod-chip" data-tx-cmd="clear">clear</button>
        </div>

        <div id="termuxConsole" class="bg-log-box" style="min-height:190px; max-height:280px; color:#86efac; font-size:0.78rem; margin-bottom:10px; padding:12px;">SathiAI Termux Shell v1.0
Type "help" for built-in commands, or switch mode to "Live Android Termux Bridge".
</div>

        <form id="txForm" style="display:flex; gap:8px; margin-bottom:12px;">
          <input id="txInput" class="input" style="font-family:monospace;" type="text" placeholder="$ Enter command (e.g. help, ls, js 2+2, python --version)" autocomplete="off" />
          <button type="submit" class="btn btn-primary btn-sm">Run</button>
        </form>

        <div class="btn-row">
          <button type="button" class="btn btn-secondary btn-sm" id="txCopyBridgeBtn">📋 Copy termux_bridge.py</button>
          <button type="button" class="btn btn-secondary btn-sm" id="txDlBridgeBtn">📥 Download termux_bridge.py</button>
        </div>
        <div class="patch-meta" style="margin-top:8px;">In Termux run: <code>pkg install python -y && python termux_bridge.py</code> (keeps bridge strictly on localhost 127.0.0.1 with your Bearer token).</div>`;

      const consoleEl = ws.querySelector('#termuxConsole');
      const inputEl = ws.querySelector('#txInput');
      const history = [];
      let histIdx = 0;

      const appendLine = (text) => {
        consoleEl.textContent += text + '\n';
        consoleEl.scrollTop = consoleEl.scrollHeight;
      };

      const runCmd = async (raw) => {
        const cmd = raw.trim();
        if (!cmd) return;
        history.push(cmd);
        histIdx = history.length;
        appendLine(`$ ${cmd}`);

        const mode = ws.querySelector('#txMode').value;
        const url = ws.querySelector('#txUrl').value.trim();
        const token = ws.querySelector('#txToken').value.trim();
        state.settings.termuxToken = token;
        saveState();

        if (cmd === 'clear') {
          consoleEl.textContent = '';
          return;
        }

        if (mode === 'bridge') {
          try {
            const res = await fetch(url, {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${token}`
              },
              body: JSON.stringify({ cmd })
            });
            if (!res.ok) throw new Error(`HTTP ${res.status} — Check bridge & token`);
            const data = await res.json();
            if (data.stdout) appendLine(data.stdout.trimEnd());
            if (data.stderr) appendLine(`[stderr] ${data.stderr.trimEnd()}`);
            appendLine(`[exit code: ${data.code ?? 0}]`);
          } catch (err) {
            appendLine(`[bridge error] ${err.message}`);
            appendLine('Make sure "python termux_bridge.py" is running inside Termux on 127.0.0.1:8787.');
          }
          return;
        }

        // Built-in Safe Shell
        const lower = cmd.toLowerCase();
        if (lower === 'help') {
          appendLine(
`Built-in Commands:
  help            - Show this help
  ls              - List virtual app files
  pwd             - Current workspace path
  whoami          - Active user & engine info
  date            - Current date & time
  echo <text>     - Print text
  status          - Show app version, patches, agents & tasks
  agents          - List all active AI agents
  tasks           - Show Vault tasks count
  js <code>       - Execute real JavaScript live
  bg <command>    - Dispatch command to Background Agent
  patch <desc>    - Auto-code & apply live Self-Update patch
  clear           - Clear terminal screen

To run real Linux/Python/Git commands on Android, switch Execution Mode to "Live Android Termux Bridge"!`
          );
        } else if (lower === 'ls') {
          appendLine('index.html   styles.css   app.js   manifest.json   sw.js   termux_bridge.py');
        } else if (lower === 'pwd') {
          appendLine('/data/data/com.termux/files/home/sathiai');
        } else if (lower === 'whoami') {
          appendLine(`sathiai-user (${state.settings.provider} engine)`);
        } else if (lower === 'date') {
          appendLine(new Date().toString());
        } else if (lower.startsWith('echo ')) {
          appendLine(cmd.slice(5));
        } else if (lower === 'status') {
          appendLine(`Version: v1.${state.appVersion || 0} | Agents: ${getAllAgents().length} | Patches: ${(state.patches || []).length} | Tasks: ${state.tasks.length} | BgJobs: ${(state.bgJobs || []).length}`);
        } else if (lower === 'agents') {
          appendLine(getAllAgents().map((a) => ` - ${a.emoji} ${a.name} (${a.id})`).join('\n'));
        } else if (lower === 'tasks') {
          appendLine(state.tasks.length ? state.tasks.map((t, i) => ` ${i + 1}. [${t.done ? 'x' : ' '}] ${t.text}`).join('\n') : 'No tasks.');
        } else if (lower.startsWith('js ')) {
          try {
            // eslint-disable-next-line no-new-func
            const out = new Function(`return (${cmd.slice(3)});`)();
            appendLine(`=> ${typeof out === 'object' ? JSON.stringify(out) : String(out)}`);
          } catch (e) {
            appendLine(`[JS error] ${e.message}`);
          }
        } else if (lower.startsWith('bg ')) {
          const bgCmd = cmd.slice(3).trim();
          dispatchBackgroundJob(bgCmd, 0, 'auto');
          appendLine(`Dispatched to Background Agent: "${bgCmd}"`);
        } else if (lower.startsWith('patch ')) {
          const desc = cmd.slice(6).trim();
          const modType = inferModType(desc, 'auto');
          const patch = buildOfflinePatch(desc, modType);
          state.appVersion = (state.appVersion || 0) + 1;
          state.patches.unshift({
            id: 'p_' + uid(),
            version: `v1.${state.appVersion}`,
            title: patch.title,
            type: patch.type,
            code: patch.code,
            enabled: true,
            createdAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
          });
          saveState();
          applyAllPatches();
          renderPatchHistory();
          renderAgentStrip();
          appendLine(`Applied self-update patch "${patch.title}" (v1.${state.appVersion})!`);
        } else {
          appendLine(`Safe Shell: "${cmd}" is not a built-in command.`);
          appendLine('Tip: Type "help", prefix JS with "js ", or switch to "Live Android Termux Bridge" to run real Termux commands!');
        }
      };

      ws.querySelector('#txForm').addEventListener('submit', (e) => {
        e.preventDefault();
        const v = inputEl.value;
        inputEl.value = '';
        runCmd(v);
      });

      inputEl.addEventListener('keydown', (e) => {
        if (e.key === 'ArrowUp' && histIdx > 0) {
          histIdx--;
          inputEl.value = history[histIdx];
        } else if (e.key === 'ArrowDown' && histIdx < history.length) {
          histIdx++;
          inputEl.value = history[histIdx] || '';
        }
      });

      ws.querySelectorAll('#txQuickChips .quick-mod-chip').forEach((chip) => {
        chip.addEventListener('click', () => runCmd(chip.dataset.txCmd));
      });
      ws.querySelector('#txCopyBridgeBtn').addEventListener('click', () => copyText(bridgeScript));
      ws.querySelector('#txDlBridgeBtn').addEventListener('click', () => {
        downloadFile('termux_bridge.py', bridgeScript, 'text/x-python');
        toast('Downloaded termux_bridge.py!');
      });
    }
  }

  // ---------- Workflows & Custom Agent Builder ----------
  function renderWorkflows() {
    const list = document.getElementById('pipelineList');
    list.innerHTML = PIPELINES.map(
      (p) => `
      <div class="pipeline-card">
        <strong>${escapeHtml(p.title)}</strong>
        <p style="font-size:0.78rem; color:var(--text-muted); margin-top:2px;">${escapeHtml(p.desc)}</p>
        <div class="pipeline-steps">
          ${p.labels.map((l, i) => `<span class="step-pill">${i + 1}. ${escapeHtml(l)}</span>`).join('<span>→</span>')}
        </div>
        <button class="btn btn-primary btn-sm" data-run-pipeline="${p.id}">Run Pipeline</button>
      </div>`
    ).join('');

    list.querySelectorAll('[data-run-pipeline]').forEach((btn) => {
      btn.addEventListener('click', () => runPipeline(btn.dataset.runPipeline));
    });

    const caList = document.getElementById('customAgentList');
    if (state.customAgents.length === 0) {
      caList.innerHTML = `<div class="empty-state">No custom agents yet. Create your first one above!</div>`;
    } else {
      caList.innerHTML = state.customAgents
        .map(
          (a) => `
          <div class="custom-agent-item">
            <div>
              <strong>${escapeHtml(a.emoji)} ${escapeHtml(a.name)}</strong>
              <div style="font-size:0.74rem; color:var(--text-muted);">${escapeHtml(a.role)}</div>
            </div>
            <div class="btn-row">
              <button class="btn btn-secondary btn-sm" data-use-ca="${a.id}">Chat</button>
              <button class="btn btn-danger btn-sm" data-del-ca="${a.id}">Delete</button>
            </div>
          </div>`
        )
        .join('');

      caList.querySelectorAll('[data-use-ca]').forEach((b) => {
        b.addEventListener('click', () => {
          state.activeAgentId = b.dataset.useCa;
          saveState();
          renderAgentStrip();
          renderChat();
          switchView('chat');
        });
      });

      caList.querySelectorAll('[data-del-ca]').forEach((b) => {
        b.addEventListener('click', () => {
          state.customAgents = state.customAgents.filter((x) => x.id !== b.dataset.delCa);
          if (state.activeAgentId === b.dataset.delCa) state.activeAgentId = 'general';
          saveState();
          renderAgentStrip();
          renderWorkflows();
          toast('Custom agent removed');
        });
      });
    }
  }

  async function runPipeline(pipelineId) {
    const topic = document.getElementById('pipelineInput').value.trim();
    if (!topic) return toast('Enter a topic/goal first!');
    const p = PIPELINES.find((x) => x.id === pipelineId);
    if (!p) return;

    const out = document.getElementById('pipelineOutput');
    out.innerHTML = `<div class="result-box"><strong>Running ${escapeHtml(p.title)}</strong> for <em>${escapeHtml(topic)}</em>...</div>`;

    let context = `Goal: ${topic}`;
    let fullHtml = '';
    let combinedText = `# ${p.title}\nGoal: ${topic}\n\n`;

    for (let i = 0; i < p.steps.length; i++) {
      const agent = getAgent(p.steps[i]);
      const stepLabel = p.labels[i];
      try {
        const res = await callAI(agent, context, [], `You are step ${i + 1} (${stepLabel}) in a multi-agent workflow. Build on the previous steps concisely.`);
        fullHtml += `<div class="pipeline-run-step"><h4>Step ${i + 1}: ${escapeHtml(agent.emoji)} ${escapeHtml(stepLabel)}</h4>${renderMarkdown(res).html}</div>`;
        combinedText += `## Step ${i + 1}: ${stepLabel}\n${res}\n\n`;
        context += `\n\n[Previous step ${stepLabel} summary]: ${res.slice(0, 350)}`;
        out.innerHTML = fullHtml;
      } catch (err) {
        fullHtml += `<div class="pipeline-run-step"><h4>Step ${i + 1}: Error</h4><p>${escapeHtml(err.message)}</p></div>`;
        out.innerHTML = fullHtml;
        break;
      }
    }

    const saveBtn = document.createElement('button');
    saveBtn.className = 'btn btn-secondary btn-sm';
    saveBtn.style.marginTop = '12px';
    saveBtn.textContent = 'Save Pipeline Output to Vault';
    saveBtn.onclick = () => {
      state.vault.unshift({ id: uid(), title: `${p.title}: ${topic}`, text: combinedText, date: new Date().toLocaleDateString() });
      saveState();
      renderVault();
      toast('Saved pipeline output!');
    };
    out.appendChild(saveBtn);
  }

  // ---------- Vault (Tasks & Bookmarks) ----------
  function renderVault() {
    const taskList = document.getElementById('taskList');
    if (state.tasks.length === 0) {
      taskList.innerHTML = `<div class="empty-state">No tasks yet. Add one above or use Tools → Task Expander.</div>`;
    } else {
      taskList.innerHTML = state.tasks
        .map(
          (t) => `
          <div class="task-item ${t.done ? 'done' : ''}">
            <input type="checkbox" ${t.done ? 'checked' : ''} data-toggle-task="${t.id}" />
            <span class="task-text">${escapeHtml(t.text)}</span>
            <button class="msg-action-btn" data-del-task="${t.id}">✕</button>
          </div>`
        )
        .join('');
      taskList.querySelectorAll('[data-toggle-task]').forEach((cb) => {
        cb.addEventListener('change', () => {
          const item = state.tasks.find((x) => x.id === cb.dataset.toggleTask);
          if (item) item.done = cb.checked;
          saveState();
          renderVault();
        });
      });
      taskList.querySelectorAll('[data-del-task]').forEach((btn) => {
        btn.addEventListener('click', () => {
          state.tasks = state.tasks.filter((x) => x.id !== btn.dataset.delTask);
          saveState();
          renderVault();
        });
      });
    }

    const q = (document.getElementById('vaultSearch').value || '').toLowerCase();
    const filtered = state.vault.filter((v) => v.title.toLowerCase().includes(q) || v.text.toLowerCase().includes(q));
    const vList = document.getElementById('vaultList');
    if (filtered.length === 0) {
      vList.innerHTML = `<div class="empty-state">No saved AI outputs yet. Tap <strong>Save</strong> on any agent response!</div>`;
    } else {
      vList.innerHTML = filtered
        .map(
          (v) => `
          <div class="vault-item">
            <div class="vault-item-head">
              <span class="vault-item-title">${escapeHtml(v.title)} • ${escapeHtml(v.date || '')}</span>
              <div>
                <button class="msg-action-btn" data-copy-vault="${v.id}">Copy</button>
                <button class="msg-action-btn" data-del-vault="${v.id}">Delete</button>
              </div>
            </div>
            <div class="vault-item-body">${escapeHtml(v.text)}</div>
          </div>`
        )
        .join('');
      vList.querySelectorAll('[data-copy-vault]').forEach((b) => {
        b.addEventListener('click', () => {
          const v = state.vault.find((x) => x.id === b.dataset.copyVault);
          if (v) copyText(v.text);
        });
      });
      vList.querySelectorAll('[data-del-vault]').forEach((b) => {
        b.addEventListener('click', () => {
          state.vault = state.vault.filter((x) => x.id !== b.dataset.delVault);
          saveState();
          renderVault();
          toast('Removed from Vault');
        });
      });
    }
  }

  // ---------- Settings ----------
  function populateSettings() {
    document.getElementById('aiProvider').value = state.settings.provider;
    document.getElementById('geminiKey').value = state.settings.geminiKey;
    document.getElementById('geminiModel').value = state.settings.geminiModel;
    document.getElementById('openaiEndpoint').value = state.settings.openaiEndpoint;
    document.getElementById('openaiKey').value = state.settings.openaiKey;
    document.getElementById('openaiModel').value = state.settings.openaiModel;
    document.getElementById('prefLanguage').value = state.settings.language;
    const vw = document.getElementById('voiceWakeWord');
    const vr = document.getElementById('voiceSpeakRate');
    const va = document.getElementById('voiceAutoSpeak');
    if (vw) vw.value = state.settings.voiceWakeWord || 'sathi';
    if (vr) vr.value = String(state.settings.voiceSpeakRate || '1');
    if (va) va.checked = state.settings.voiceAutoSpeak !== false;
    toggleProviderFields();
  }

  function toggleProviderFields() {
    const val = document.getElementById('aiProvider').value;
    document.getElementById('geminiFields').style.display = val === 'gemini' ? 'block' : 'none';
    document.getElementById('openaiFields').style.display = val === 'openai' ? 'block' : 'none';
  }

  // ---------- Event Binding ----------
  function bindEvents() {
    // Bottom nav
    document.querySelectorAll('.nav-btn').forEach((btn) => {
      btn.addEventListener('click', () => switchView(btn.dataset.view));
    });

    // Theme toggle
    document.getElementById('themeToggleBtn').addEventListener('click', () => {
      state.theme = state.theme === 'dark' ? 'light' : 'dark';
      saveState();
      applyTheme();
    });

    // Language quick cycle
    document.getElementById('langQuickBtn').addEventListener('click', () => {
      const order = ['roman_nepali', 'nepali', 'english'];
      const next = order[(order.indexOf(state.settings.language) + 1) % order.length];
      state.settings.language = next;
      saveState();
      updateEngineBadge();
      populateSettings();
      toast(`Language: ${next.replace('_', ' ')}`);
    });

    // Chat modes
    document.getElementById('autoRouteBtn').addEventListener('click', () => {
      state.autoRoute = !state.autoRoute;
      saveState();
      renderAgentStrip();
      toast(state.autoRoute ? 'Auto-Router ON' : 'Auto-Router OFF');
    });

    document.getElementById('teamModeBtn').addEventListener('click', () => {
      state.teamMode = !state.teamMode;
      saveState();
      renderAgentStrip();
      toast(state.teamMode ? 'Multi-Agent Team Mode ON' : 'Team Mode OFF');
    });

    document.getElementById('exportChatBtn').addEventListener('click', () => {
      const active = getAgent(state.activeAgentId);
      const msgs = state.chats[active.id] || [];
      if (!msgs.length) return toast('No messages to export');
      const md = `# SathiAI — ${active.name}\n\n` + msgs.map((m) => `### ${m.role === 'user' ? 'You' : (m.agentLabel || active.name)}\n${m.text}\n`).join('\n');
      downloadFile(`sathiai-${active.id}-chat.md`, md, 'text/markdown');
      toast('Chat exported!');
    });

    document.getElementById('clearChatBtn').addEventListener('click', () => {
      const active = getAgent(state.activeAgentId);
      state.chats[active.id] = [];
      saveState();
      renderChat();
      toast(`Cleared ${active.name} chat`);
    });

    // Chat input auto-grow & submit
    const chatInput = document.getElementById('chatInput');
    chatInput.addEventListener('input', () => {
      chatInput.style.height = 'auto';
      chatInput.style.height = Math.min(chatInput.scrollHeight, 110) + 'px';
    });
    chatInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        sendChatMessage();
      }
    });
    document.getElementById('chatForm').addEventListener('submit', (e) => {
      e.preventDefault();
      sendChatMessage();
    });

    // Custom Agent Form
    document.getElementById('customAgentForm').addEventListener('submit', (e) => {
      e.preventDefault();
      const name = document.getElementById('caName').value.trim();
      const emoji = document.getElementById('caEmoji').value.trim() || '🤖';
      const role = document.getElementById('caRole').value.trim();
      const systemPrompt = document.getElementById('caPrompt').value.trim();
      if (!name || !role || !systemPrompt) return toast('Fill all fields');
      const newAgent = { id: 'ca_' + uid(), name, emoji, role, systemPrompt, suggestions: [`Help me with ${role}`, 'Give me a practical plan'] };
      state.customAgents.push(newAgent);
      state.activeAgentId = newAgent.id;
      saveState();
      e.target.reset();
      document.getElementById('caEmoji').value = '🤖';
      renderAgentStrip();
      renderChat();
      renderWorkflows();
      toast(`Created agent: ${name}`);
    });

    // Tasks & Vault
    document.getElementById('taskForm').addEventListener('submit', (e) => {
      e.preventDefault();
      const inp = document.getElementById('taskInput');
      const txt = inp.value.trim();
      if (!txt) return;
      state.tasks.unshift({ id: uid(), text: txt, done: false });
      inp.value = '';
      saveState();
      renderVault();
    });
    document.getElementById('vaultSearch').addEventListener('input', renderVault);
    document.getElementById('exportVaultBtn').addEventListener('click', () => {
      downloadFile('sathiai-vault.json', JSON.stringify({ vault: state.vault, tasks: state.tasks }, null, 2), 'application/json');
      toast('Vault exported!');
    });

    // Settings
    document.getElementById('aiProvider').addEventListener('change', toggleProviderFields);
    document.getElementById('saveSettingsBtn').addEventListener('click', () => {
      state.settings.provider = document.getElementById('aiProvider').value;
      state.settings.geminiKey = document.getElementById('geminiKey').value.trim();
      state.settings.geminiModel = document.getElementById('geminiModel').value.trim() || 'gemini-flash-lite-latest';
      state.settings.openaiEndpoint = document.getElementById('openaiEndpoint').value.trim();
      state.settings.openaiKey = document.getElementById('openaiKey').value.trim();
      state.settings.openaiModel = document.getElementById('openaiModel').value.trim() || 'gpt-4o-mini';
      state.settings.language = document.getElementById('prefLanguage').value;
      state.settings.voiceWakeWord = document.getElementById('voiceWakeWord')?.value || 'sathi';
      state.settings.voiceSpeakRate = document.getElementById('voiceSpeakRate')?.value || '1';
      state.settings.voiceAutoSpeak = !!document.getElementById('voiceAutoSpeak')?.checked;
      saveState();
      updateEngineBadge();
      document.getElementById('settingsStatus').textContent = '✅ Settings saved locally!';
      toast('Settings saved!');
    });

    document.getElementById('testApiBtn').addEventListener('click', async () => {
      const st = document.getElementById('settingsStatus');
      st.textContent = 'Testing AI engine...';
      try {
        const res = await callAI(getAgent('general'), 'Say hello in one short sentence.');
        st.textContent = `✅ Success: ${res.replace(/\n/g, ' ').slice(0, 120)}`;
      } catch (e) {
        st.textContent = `❌ Failed: ${e.message}`;
      }
    });

    // Backup / Restore / Reset
    document.getElementById('backupDataBtn').addEventListener('click', () => {
      downloadFile('sathiai-backup.json', JSON.stringify(state, null, 2), 'application/json');
      toast('Backup downloaded');
    });
    document.getElementById('importDataBtn').addEventListener('click', () => {
      document.getElementById('importFileInput').click();
    });
    document.getElementById('importFileInput').addEventListener('change', (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        try {
          const parsed = JSON.parse(String(reader.result));
          state = { ...structuredClone(DEFAULT_STATE), ...parsed };
          saveState();
          initUI();
          toast('Backup restored!');
        } catch {
          toast('Invalid backup file');
        }
      };
      reader.readAsText(file);
    });
    document.getElementById('resetAllBtn').addEventListener('click', () => {
      if (!confirm('Delete all chats, custom agents, tasks, and settings?')) return;
      localStorage.removeItem(STORAGE_KEY);
      state = structuredClone(DEFAULT_STATE);
      initUI();
      toast('All data reset');
    });

    // PWA Install Prompt
    window.addEventListener('beforeinstallprompt', (e) => {
      e.preventDefault();
      deferredInstallPrompt = e;
      const btn = document.getElementById('installPwaBtn');
      btn.style.display = 'inline-flex';
      btn.onclick = async () => {
        deferredInstallPrompt.prompt();
        await deferredInstallPrompt.userChoice;
        btn.style.display = 'none';
        deferredInstallPrompt = null;
      };
    });

    // Header Quick Jumps
    document.getElementById('bgJobsQuickBtn')?.addEventListener('click', () => {
      switchView('workflows');
      switchWorkflowSubtab('bgagent');
    });
    document.getElementById('selfUpdateQuickBtn')?.addEventListener('click', () => {
      switchView('workflows');
      switchWorkflowSubtab('autocoder');
    });

    // Chat Toolbar: Run current prompt in Background
    document.getElementById('runInBgChatBtn')?.addEventListener('click', () => {
      const inp = document.getElementById('chatInput');
      const txt = inp.value.trim();
      if (!txt) {
        switchView('workflows');
        switchWorkflowSubtab('bgagent');
        return toast('Type a command for Background Agent');
      }
      inp.value = '';
      inp.style.height = 'auto';
      dispatchBackgroundJob(txt, 0, 'auto');
    });

    // Workflow Segmented Sub-tabs
    document.querySelectorAll('.seg-tab').forEach((tab) => {
      tab.addEventListener('click', () => switchWorkflowSubtab(tab.dataset.wfTab));
    });

    // Background Agent Quick Chips
    document.querySelectorAll('#bgQuickChips .quick-mod-chip').forEach((chip) => {
      chip.addEventListener('click', () => {
        const cmd = chip.dataset.bgCmd;
        const delay = Number(chip.dataset.bgDelay || 0);
        document.getElementById('bgCommandInput').value = cmd;
        document.getElementById('bgDelaySelect').value = String(delay);
        dispatchBackgroundJob(cmd, delay, 'auto');
      });
    });

    document.getElementById('enableNotifBtn')?.addEventListener('click', requestNotifPermission);
    document.getElementById('dispatchBgBtn')?.addEventListener('click', () => {
      const cmd = document.getElementById('bgCommandInput').value.trim();
      if (!cmd) return toast('Enter a task/command for the agent first!');
      const delay = Number(document.getElementById('bgDelaySelect').value || 0);
      const mode = document.getElementById('bgPrioritySelect').value || 'auto';
      document.getElementById('bgCommandInput').value = '';
      dispatchBackgroundJob(cmd, delay, mode);
    });
    document.getElementById('clearDoneBgBtn')?.addEventListener('click', () => {
      state.bgJobs = (state.bgJobs || []).filter((j) => j.status === 'running' || j.status === 'queued');
      saveState();
      renderBgJobs();
      toast('Cleared completed missions');
    });

    // Quick Mod Chips (scoped to Auto-Coder)
    document.querySelectorAll('#quickModChips .quick-mod-chip').forEach((chip) => {
      chip.addEventListener('click', () => {
        document.getElementById('modInstruction').value = chip.dataset.mod;
        document.getElementById('modType').value = chip.dataset.modType || 'auto';
        generateSelfPatchUI();
      });
    });

    document.getElementById('generatePatchBtn')?.addEventListener('click', generateSelfPatchUI);
    document.getElementById('applyPatchBtn')?.addEventListener('click', applyDraftPatch);
    document.getElementById('discardPatchBtn')?.addEventListener('click', () => {
      pendingPatch = null;
      document.getElementById('patchPreviewWrap').style.display = 'none';
    });
    document.getElementById('rollbackAllBtn')?.addEventListener('click', () => {
      if (!confirm('Reset all AI self-modifications back to clean v1.0?')) return;
      state.patches = [];
      state.appVersion = 0;
      saveState();
      applyAllPatches();
      renderPatchHistory();
      toast('Rolled back to clean v1.0!');
    });
    document.getElementById('exportPatchedHtmlBtn')?.addEventListener('click', exportUpdatedSource);

    // Autonomous 4-Step Auto-Coding Agent
    document.querySelectorAll('#acQuickChips .quick-mod-chip').forEach((chip) => {
      chip.addEventListener('click', () => {
        document.getElementById('acGoalInput').value = chip.dataset.acGoal || '';
        document.getElementById('acTarget').value = chip.dataset.acTarget || 'standalone';
        runAutonomousCoderLoop();
      });
    });
    document.getElementById('runAutoCoderBtn')?.addEventListener('click', runAutonomousCoderLoop);
    document.getElementById('acClearBtn')?.addEventListener('click', () => {
      document.getElementById('acGoalInput').value = '';
      document.getElementById('acRunOutput').innerHTML = '';
    });

    // External Project & GitHub Direct Auto-Coder
    document.getElementById('ghLoadBtn')?.addEventListener('click', loadGitHubFile);
    document.getElementById('ghOpenLocalBtn')?.addEventListener('click', () => {
      document.getElementById('ghLocalFileInput')?.click();
    });
    document.getElementById('ghLocalFileInput')?.addEventListener('change', (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        document.getElementById('ghPath').value = file.name;
        document.getElementById('ghCodeEditor').value = String(reader.result || '');
        setGhStatus(`✅ Loaded local file: ${file.name} (${String(reader.result || '').length} chars)`);
      };
      reader.readAsText(file);
    });
    document.getElementById('ghAiEditBtn')?.addEventListener('click', aiEditExternalFile);
    document.getElementById('ghPushBtn')?.addEventListener('click', pushGitHubFile);
    document.getElementById('ghCopyBtn')?.addEventListener('click', () => {
      const code = document.getElementById('ghCodeEditor').value;
      if (!code) return toast('No code to copy');
      copyText(code);
    });
    document.getElementById('ghDownloadBtn')?.addEventListener('click', () => {
      const code = document.getElementById('ghCodeEditor').value;
      const name = (document.getElementById('ghPath').value.trim().split('/').pop()) || 'ai-updated-code.txt';
      if (!code) return toast('No code to download');
      downloadFile(name, code, 'text/plain');
      toast(`Downloaded ${name}`);
    });
  }

  let ghLastSha = null;

  function setGhStatus(msg) {
    const el = document.getElementById('ghStatus');
    if (el) el.textContent = msg;
  }

  function utf8ToBase64(str) {
    const bytes = new TextEncoder().encode(str);
    let bin = '';
    for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
    return btoa(bin);
  }

  function base64ToUtf8(b64) {
    const clean = b64.replace(/\s+/g, '');
    const bin = atob(clean);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return new TextDecoder().decode(bytes);
  }

  async function loadGitHubFile() {
    const repo = document.getElementById('ghRepo').value.trim();
    const path = document.getElementById('ghPath').value.trim().replace(/^\/+/, '');
    const branch = document.getElementById('ghBranch').value.trim() || 'main';
    const token = document.getElementById('ghToken').value.trim();
    if (!repo || !path) return toast('Enter GitHub repo (owner/repo) and file path!');

    setGhStatus('Loading file from GitHub...');
    try {
      const headers = { Accept: 'application/vnd.github+json' };
      if (token) headers.Authorization = `Bearer ${token}`;
      const url = `https://api.github.com/repos/${repo}/contents/${path}?ref=${encodeURIComponent(branch)}`;
      const res = await fetch(url, { headers });
      if (!res.ok) throw new Error(`GitHub API ${res.status}: Check repo, path, branch, or token.`);
      const data = await res.json();
      ghLastSha = data.sha || null;
      const content = data.content ? base64ToUtf8(data.content) : '';
      document.getElementById('ghCodeEditor').value = content;
      setGhStatus(`✅ Loaded ${repo}/${path} (${content.length} chars, branch: ${branch})`);
      toast('GitHub file loaded!');
    } catch (err) {
      setGhStatus(`❌ ${err.message}`);
      toast('Failed to load file');
    }
  }

  async function aiEditExternalFile() {
    const path = document.getElementById('ghPath').value.trim() || 'code.txt';
    const instruction = document.getElementById('ghInstruction').value.trim();
    const currentCode = document.getElementById('ghCodeEditor').value;
    if (!instruction) return toast('Tell AI what to write or edit!');

    const btn = document.getElementById('ghAiEditBtn');
    const orig = btn.textContent;
    btn.disabled = true;
    btn.textContent = '⏳ AI Coding...';
    setGhStatus('AI is writing/updating code...');

    try {
      if (state.settings.provider !== 'offline' && (state.settings.geminiKey || state.settings.openaiKey)) {
        const prompt = currentCode.trim()
          ? `File: ${path}\nInstruction: ${instruction}\n\nExisting code:\n${currentCode}\n\nReturn ONLY the complete updated file code with NO markdown fences and NO extra explanation.`
          : `Create a complete, clean, production-ready file named "${path}" for this request: ${instruction}\nReturn ONLY the raw code with NO markdown fences and NO extra explanation.`;
        const out = await callAI(
          getAgent('coder'),
          prompt,
          [],
          'Output ONLY valid complete source code for the requested file. Never include markdown code fences.'
        );
        document.getElementById('ghCodeEditor').value = stripCodeFences(out);
        setGhStatus(`✅ AI updated ${path} via Live API! Review and click Push to GitHub or Download.`);
      } else {
        await new Promise((r) => setTimeout(r, 350));
        const ext = path.split('.').pop()?.toLowerCase() || '';
        if (currentCode.trim()) {
          const note = ext === 'py'
            ? `# AI Update Note: ${instruction}\n`
            : ext === 'html'
            ? `<!-- AI Update Note: ${instruction} -->\n`
            : `/* AI Update Note: ${instruction} */\n`;
          document.getElementById('ghCodeEditor').value = note + currentCode;
          setGhStatus('ℹ️ Offline mode added a placeholder note. Connect your Gemini API key in Settings for real full-file AI rewriting!');
        } else {
          const starter = ext === 'py'
            ? `# Auto-generated by SathiAI for: ${instruction}\ndef main():\n    print("Hello from AI-coded Python script!")\n\nif __name__ == "__main__":\n    main()\n`
            : ext === 'html'
            ? `<!DOCTYPE html>\n<html lang="en">\n<head>\n  <meta charset="UTF-8" />\n  <meta name="viewport" content="width=device-width, initial-scale=1.0" />\n  <title>${escapeHtml(instruction)}</title>\n</head>\n<body>\n  <h1>${escapeHtml(instruction)}</h1>\n  <p>Starter created by SathiAI.</p>\n</body>\n</html>\n`
            : `// Auto-generated by SathiAI for: ${instruction}\nconsole.log("Ready to build:", ${JSON.stringify(instruction)});\n`;
          document.getElementById('ghCodeEditor').value = starter;
          setGhStatus('✅ Starter file generated! Connect Gemini API key in Settings for full custom AI coding.');
        }
      }
      toast('Code ready in editor!');
    } catch (err) {
      setGhStatus(`❌ AI Error: ${err.message}`);
    } finally {
      btn.disabled = false;
      btn.textContent = orig;
    }
  }

  async function pushGitHubFile() {
    const repo = document.getElementById('ghRepo').value.trim();
    const path = document.getElementById('ghPath').value.trim().replace(/^\/+/, '');
    const branch = document.getElementById('ghBranch').value.trim() || 'main';
    const token = document.getElementById('ghToken').value.trim();
    const content = document.getElementById('ghCodeEditor').value;
    const msg = document.getElementById('ghInstruction').value.trim() || `AI update ${path} via SathiAI`;

    if (!repo || !path || !token) return toast('Enter repo, file path, AND GitHub Token to push!');
    if (!content) return toast('Code editor is empty!');

    setGhStatus('Committing & pushing to GitHub...');
    try {
      const headers = {
        Accept: 'application/vnd.github+json',
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json'
      };
      const url = `https://api.github.com/repos/${repo}/contents/${path}`;

      // Fetch latest SHA if missing so updates don't fail
      if (!ghLastSha) {
        const check = await fetch(`${url}?ref=${encodeURIComponent(branch)}`, { headers });
        if (check.ok) {
          const meta = await check.json();
          ghLastSha = meta.sha || null;
        }
      }

      const body = {
        message: `SathiAI: ${msg.slice(0, 72)}`,
        content: utf8ToBase64(content),
        branch
      };
      if (ghLastSha) body.sha = ghLastSha;

      const res = await fetch(url, { method: 'PUT', headers, body: JSON.stringify(body) });
      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.message || `GitHub Push failed (${res.status})`);
      }
      const data = await res.json();
      ghLastSha = data?.content?.sha || ghLastSha;
      setGhStatus(`🚀 Pushed to ${repo}/${path} (${branch})!`);
      toast('Committed & pushed to GitHub!');
    } catch (err) {
      setGhStatus(`❌ ${err.message}`);
      toast('GitHub push failed');
    }
  }

  // ---------- Autonomous 4-Step Auto-Coding Agent ----------
  function buildOfflineAutoCoderOutput(goal, target) {
    const gl = goal.toLowerCase();

    if (target === 'self_css') {
      return {
        filename: 'theme-patch.css',
        plan: '1. Select cohesive neon/modern color tokens.\n2. Override CSS variables on :root.\n3. Add subtle accent glow on primary buttons.',
        code: buildOfflinePatch(goal, 'css').code
      };
    }

    if (target === 'self_widget' && /pomodoro|timer|focus/.test(gl)) {
      return {
        filename: 'pomodoro-widget.html',
        plan: '1. Create 25:00 countdown display.\n2. Add Start / Pause / Reset controls.\n3. Keep state scoped inside DOM attributes with zero external deps.',
        code: `<div style="display:flex; flex-direction:column; gap:8px; align-items:flex-start;">
  <div id="pomoDisplay" style="font-size:1.6rem; font-weight:800; color:var(--accent-2); letter-spacing:1px;">25:00</div>
  <div class="btn-row">
    <button type="button" class="btn btn-primary btn-sm" onclick="(() => { if(window._pomoT) return; window._pomoSec = window._pomoSec ?? 1500; window._pomoT = setInterval(() => { window._pomoSec = Math.max(0, window._pomoSec - 1); const m = String(Math.floor(window._pomoSec/60)).padStart(2,'0'); const s = String(window._pomoSec%60).padStart(2,'0'); const el = document.getElementById('pomoDisplay'); if(el) el.textContent = m+':'+s; if(window._pomoSec===0){ clearInterval(window._pomoT); window._pomoT=null; alert('Pomodoro complete! Take a 5-min break.'); } }, 1000); })()">Start</button>
    <button type="button" class="btn btn-secondary btn-sm" onclick="clearInterval(window._pomoT); window._pomoT=null;">Pause</button>
    <button type="button" class="btn btn-secondary btn-sm" onclick="clearInterval(window._pomoT); window._pomoT=null; window._pomoSec=1500; document.getElementById('pomoDisplay').textContent='25:00';">Reset</button>
  </div>
</div>`
      };
    }

    if (target === 'self_widget') {
      const p = buildOfflinePatch(goal, 'widget');
      return {
        filename: 'custom-widget.html',
        plan: '1. Design compact mobile card layout.\n2. Bind interactive inline action handler.\n3. Ensure zero conflict with existing app IDs.',
        code: p.code
      };
    }

    if (/python|expense|cli|script/.test(gl)) {
      return {
        filename: 'expense_tracker.py',
        plan: '1. Store expenses safely in local JSON file.\n2. Support Add, List, Total summary, and Quit commands.\n3. Validate numeric input with try/except.',
        code: `#!/usr/bin/env python3
"""Simple Expense Tracker CLI generated by SathiAI AutoCoder Agent."""
import json
from pathlib import Path

DATA_FILE = Path("expenses.json")

def load_expenses():
    if not DATA_FILE.exists():
        return []
    try:
        return json.loads(DATA_FILE.read_text(encoding="utf-8"))
    except json.JSONDecodeError:
        return []

def save_expenses(items):
    DATA_FILE.write_text(json.dumps(items, indent=2), encoding="utf-8")

def main():
    items = load_expenses()
    while True:
        print("\\n=== Expense Tracker ===")
        print("1. Add expense  2. View all  3. Total  4. Exit")
        choice = input("Choose (1-4): ").strip()
        if choice == "1":
            title = input("Title: ").strip()
            try:
                amount = float(input("Amount (NPR): ").strip())
                if amount < 0:
                    raise ValueError("Amount must be positive")
                items.append({"title": title or "Misc", "amount": amount})
                save_expenses(items)
                print("Saved!")
            except ValueError as e:
                print(f"Invalid amount: {e}")
        elif choice == "2":
            if not items:
                print("No expenses recorded yet.")
            for i, e in enumerate(items, 1):
                print(f"{i}. {e['title']} - NPR {e['amount']:.2f}")
        elif choice == "3":
            total = sum(e["amount"] for e in items)
            print(f"Total Spending: NPR {total:.2f}")
        elif choice == "4":
            print("Goodbye!")
            break
        else:
            print("Invalid option.")

if __name__ == "__main__":
    main()
`
      };
    }

    if (/login|card|ui|html/.test(gl)) {
      return {
        filename: 'login-card.html',
        plan: '1. Create centered mobile-first glassmorphic login card.\n2. Include email/password inputs with required validation.\n3. Add submit feedback & show/hide password toggle.',
        code: `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Modern Login Card</title>
  <style>
    * { box-sizing: border-box; font-family: system-ui, sans-serif; }
    body { margin: 0; min-height: 100vh; display: grid; place-items: center; background: #0b1020; color: #f8fafc; padding: 16px; }
    .card { width: 100%; max-width: 380px; background: #131c31; border: 1px solid rgba(148,163,184,.2); border-radius: 20px; padding: 26px; box-shadow: 0 20px 45px rgba(0,0,0,.4); }
    h2 { margin: 0 0 6px; }
    p { margin: 0 0 18px; color: #94a3b8; font-size: 0.9rem; }
    label { display: block; font-size: 0.8rem; color: #cbd5e1; margin-bottom: 6px; }
    input { width: 100%; padding: 11px 12px; border-radius: 12px; border: 1px solid rgba(148,163,184,.25); background: #0b1224; color: #fff; margin-bottom: 14px; font-size: 0.95rem; }
    button { width: 100%; padding: 12px; border: none; border-radius: 12px; background: linear-gradient(135deg, #6366f1, #06b6d4); color: #fff; font-weight: 700; font-size: 0.95rem; cursor: pointer; }
    #msg { margin-top: 12px; font-size: 0.85rem; color: #34d399; text-align: center; }
  </style>
</head>
<body>
  <form class="card" id="loginForm">
    <h2>Welcome Back</h2>
    <p>Sign in to continue to your account</p>
    <label for="email">Email</label>
    <input id="email" type="email" placeholder="you@example.com" required />
    <label for="password">Password</label>
    <input id="password" type="password" placeholder="••••••••" minlength="6" required />
    <button type="submit">Sign In</button>
    <div id="msg"></div>
  </form>
  <script>
    document.getElementById('loginForm').addEventListener('submit', (e) => {
      e.preventDefault();
      const email = document.getElementById('email').value.trim();
      document.getElementById('msg').textContent = 'Signed in successfully as ' + email;
    });
  </script>
</body>
</html>
`
      };
    }

    return {
      filename: 'auto-generated.js',
      plan: `1. Break down goal: "${goal}".\n2. Write clean modular starter function with error handling.\n3. Add usage example ready for modification.`,
      code: `// Generated by SathiAI AutoCoder Agent
// Goal: ${goal}

export async function runGoal(input = {}) {
  try {
    console.log("Executing:", ${JSON.stringify(goal)}, input);
    return { ok: true, goal: ${JSON.stringify(goal)}, timestamp: new Date().toISOString() };
  } catch (err) {
    console.error("Execution error:", err.message);
    return { ok: false, error: err.message };
  }
}

runGoal();
`
    };
  }

  function autoReviewCode(code, filename) {
    const checks = [];
    const lines = code.split('\n').length;
    checks.push(`Length: ${lines} lines, ${code.length} chars`);
    if (filename.endsWith('.js') || filename.endsWith('.html')) {
      const openBrace = (code.match(/\{/g) || []).length;
      const closeBrace = (code.match(/\}/g) || []).length;
      if (openBrace === closeBrace) checks.push('Braces balanced ✓');
      else checks.push(`Warning: Unbalanced braces (${openBrace} vs ${closeBrace})`);
    }
    if (code.includes('eval(')) checks.push('Security check: flagged eval() usage');
    else checks.push('No unsafe eval() detected ✓');
    if (/try\s*\{|except|required|minlength|catch/.test(code)) checks.push('Input/error handling present ✓');
    else checks.push('Tip: Add input validation for production');
    return checks;
  }

  async function runAutonomousCoderLoop() {
    const goal = document.getElementById('acGoalInput').value.trim();
    const target = document.getElementById('acTarget').value;
    const out = document.getElementById('acRunOutput');
    if (!goal) return toast('Enter a coding goal first!');

    const btn = document.getElementById('runAutoCoderBtn');
    const orig = btn.textContent;
    btn.disabled = true;
    btn.textContent = '⏳ Agent Running...';

    const hasLiveApi = state.settings.provider !== 'offline' && (state.settings.geminiKey || state.settings.openaiKey);
    const agent = getAgent('autocoder');

    out.innerHTML = `<div class="bg-job-card running"><div class="bg-job-head"><strong>🧑‍💻 Step 1/4: Planning architecture...</strong><span class="bg-status-pill running">Step 1</span></div><div class="bg-progress-track"><div class="bg-progress-fill" style="width:25%;"></div></div></div>`;
    await new Promise((r) => setTimeout(r, 320));

    try {
      let plan = '';
      let code = '';
      let filename = target === 'self_css' ? 'theme-patch.css' : target === 'self_widget' ? 'widget.html' : 'solution.txt';

      if (hasLiveApi) {
        plan = await callAI(agent, `Create a concise 3-bullet engineering plan for: ${goal}`, [], 'Keep it brief (max 4 lines).');
      } else {
        const offline = buildOfflineAutoCoderOutput(goal, target);
        plan = offline.plan;
        filename = offline.filename;
      }

      out.innerHTML = `
        <div class="pipeline-run-step"><h4>Step 1/4 • Architect Plan ✓</h4><div style="white-space:pre-wrap; font-size:0.8rem;">${escapeHtml(plan)}</div></div>
        <div class="bg-job-card running" style="margin-top:8px;"><div class="bg-job-head"><strong>🧑‍💻 Step 2/4: Writing code...</strong><span class="bg-status-pill running">Step 2</span></div><div class="bg-progress-track"><div class="bg-progress-fill" style="width:55%;"></div></div></div>`;
      await new Promise((r) => setTimeout(r, 320));

      if (hasLiveApi) {
        const formatRule =
          target === 'self_css'
            ? 'Output ONLY raw CSS targeting :root (--accent, --accent-2), .panel-card, .btn-primary. No markdown fences.'
            : target === 'self_widget'
            ? 'Output ONLY a compact self-contained HTML snippet (optional inline onclick JS) using .input, .btn, .btn-primary, .btn-sm. No markdown fences.'
            : 'Output ONLY complete, runnable code with no markdown fences and no prose.';
        const rawCode = await callAI(agent, `Goal: ${goal}\nPlan:\n${plan}\n\n${formatRule}`, [], 'Output pure code only.');
        code = stripCodeFences(rawCode);
      } else {
        code = buildOfflineAutoCoderOutput(goal, target).code;
      }

      out.innerHTML = `
        <div class="pipeline-run-step"><h4>Step 1/4 • Architect Plan ✓</h4><div style="white-space:pre-wrap; font-size:0.8rem;">${escapeHtml(plan)}</div></div>
        <div class="pipeline-run-step"><h4>Step 2/4 • Code Generated (${escapeHtml(filename)}) ✓</h4><div class="patch-code-preview">${escapeHtml(code.slice(0, 320))}${code.length > 320 ? '\n...' : ''}</div></div>
        <div class="bg-job-card running" style="margin-top:8px;"><div class="bg-job-head"><strong>🧑‍💻 Step 3/4: Self-Review & Safety Check...</strong><span class="bg-status-pill running">Step 3</span></div><div class="bg-progress-track"><div class="bg-progress-fill" style="width:82%;"></div></div></div>`;
      await new Promise((r) => setTimeout(r, 300));

      const checks = autoReviewCode(code, filename);
      let deliveryMsg = '';

      if (target === 'self_css' || target === 'self_widget') {
        const pType = target === 'self_css' ? 'css' : 'widget';
        state.appVersion = (state.appVersion || 0) + 1;
        state.patches.unshift({
          id: 'p_' + uid(),
          version: `v1.${state.appVersion}`,
          title: `AutoCoder: ${goal.slice(0, 30)}`,
          type: pType,
          code,
          enabled: true,
          createdAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
        });
        saveState();
        applyAllPatches();
        renderPatchHistory();
        deliveryMsg = `✅ Auto-installed live inside SathiAI as <strong>v1.${state.appVersion}</strong>! ${target === 'self_widget' ? 'Open <strong>Tools</strong> tab to use it.' : 'Theme applied live!'}`;
      } else if (target === 'github_editor') {
        document.getElementById('ghPath').value = filename;
        document.getElementById('ghInstruction').value = goal;
        document.getElementById('ghCodeEditor').value = code;
        deliveryMsg = `✅ Loaded straight into <strong>External Project & GitHub Auto-Coder</strong> below — click <strong>Push to GitHub</strong> or <strong>Download</strong>!`;
      } else {
        deliveryMsg = `✅ Code ready! Copy, download, or send it directly to the GitHub Editor.`;
      }

      out.innerHTML = `
        <div class="pipeline-run-step"><h4>Step 1/4 • Architect Plan ✓</h4><div style="white-space:pre-wrap; font-size:0.8rem;">${escapeHtml(plan)}</div></div>
        <div class="pipeline-run-step"><h4>Step 2/4 • Complete Code (${escapeHtml(filename)}) ✓</h4><textarea class="code-editor" id="acResultCode" spellcheck="false" style="min-height:150px;">${escapeHtml(code)}</textarea></div>
        <div class="pipeline-run-step"><h4>Step 3/4 • Self-Review & QA ✓</h4><ul style="margin:4px 0 0 18px; font-size:0.78rem;">${checks.map((c) => `<li>${escapeHtml(c)}</li>`).join('')}</ul></div>
        <div class="pipeline-run-step">
          <h4>Step 4/4 • Delivered ✓</h4>
          <p style="font-size:0.82rem; margin-bottom:8px;">${deliveryMsg}</p>
          <div class="btn-row">
            <button type="button" class="btn btn-secondary btn-sm" id="acCopyBtn">Copy Code</button>
            <button type="button" class="btn btn-secondary btn-sm" id="acDlBtn">Download ${escapeHtml(filename)}</button>
            <button type="button" class="btn btn-secondary btn-sm" id="acSendVaultBtn">Save to Vault</button>
          </div>
        </div>`;

      out.querySelector('#acCopyBtn').onclick = () => copyText(out.querySelector('#acResultCode').value);
      out.querySelector('#acDlBtn').onclick = () => downloadFile(filename, out.querySelector('#acResultCode').value, 'text/plain');
      out.querySelector('#acSendVaultBtn').onclick = () => {
        state.vault.unshift({ id: uid(), title: `AutoCoder: ${filename}`, text: out.querySelector('#acResultCode').value, date: new Date().toLocaleDateString() });
        saveState();
        renderVault();
        toast('Saved code to Vault!');
      };
      toast('Auto-Coding Agent finished all 4 steps! 🚀');
    } catch (err) {
      out.innerHTML = `<div class="result-box" style="color:var(--danger);">❌ Auto-Coder Error: ${escapeHtml(err.message)}</div>`;
    } finally {
      btn.disabled = false;
      btn.textContent = orig;
    }
  }

  // ---------- Self-Modifying Auto-Coder Engine ----------
  let pendingPatch = null;

  function switchWorkflowSubtab(tabName) {
    document.querySelectorAll('.seg-tab').forEach((b) => b.classList.toggle('active', b.dataset.wfTab === tabName));
    document.querySelectorAll('.wf-subview').forEach((v) => v.classList.toggle('active', v.id === `wf-${tabName}`));
  }

  function stripCodeFences(str) {
    return String(str || '').replace(/^```[\w+-]*\n?/i, '').replace(/\n?```$/i, '').trim();
  }

  function inferModType(instruction, selected) {
    if (selected && selected !== 'auto') return selected;
    const p = instruction.toLowerCase();
    if (/theme|color|colour|emerald|green|red|purple|neon|font|border|rounded|radius|dark|glow|background|css|style|design/.test(p)) return 'css';
    if (/agent|coach|doctor|teacher|assistant|mentor|bot|persona/.test(p)) return 'agent';
    if (/widget|calculator|quote|converter|clock|timer|counter|tool|game|todo|mini/.test(p)) return 'widget';
    if (/rename|title|change name|toast|alert|header|badge|js|script|behavior/.test(p)) return 'js';
    return 'css';
  }

  function buildOfflinePatch(instruction, type) {
    const p = instruction.toLowerCase();

    if (type === 'css') {
      if (/emerald|green|matrix|cyber/.test(p)) {
        return {
          title: 'Emerald Cyberpunk Theme',
          type: 'css',
          explanation: 'Overrides root accent colors to emerald green & neon teal with glowing highlights.',
          code: `:root {\n  --accent: #10b981;\n  --accent-2: #06b6d4;\n  --accent-soft: rgba(16, 185, 129, 0.16);\n}\n.brand-logo, .send-btn, .btn-primary {\n  box-shadow: 0 0 18px rgba(16, 185, 129, 0.45) !important;\n}\n.agent-chip.active {\n  border-color: #10b981 !important;\n}`
        };
      }
      if (/red|crimson|fire|sunset|orange/.test(p)) {
        return {
          title: 'Crimson Sunset Theme',
          type: 'css',
          explanation: 'Switches the app accent palette to warm crimson and amber orange.',
          code: `:root {\n  --accent: #f43f5e;\n  --accent-2: #f59e0b;\n  --accent-soft: rgba(244, 63, 94, 0.16);\n}\n.brand-logo, .send-btn, .btn-primary {\n  box-shadow: 0 0 18px rgba(244, 63, 94, 0.4) !important;\n}`
        };
      }
      if (/purple|violet|pink|neon/.test(p)) {
        return {
          title: 'Neon Violet Theme',
          type: 'css',
          explanation: 'Applies a vibrant neon violet and magenta accent style.',
          code: `:root {\n  --accent: #a855f7;\n  --accent-2: #ec4899;\n  --accent-soft: rgba(168, 85, 247, 0.18);\n}\n.brand-logo, .send-btn, .btn-primary {\n  box-shadow: 0 0 20px rgba(236, 72, 153, 0.42) !important;\n}`
        };
      }
      if (/round|pill|bubble|soft/.test(p)) {
        return {
          title: 'Ultra-Rounded Pill UI',
          type: 'css',
          explanation: 'Makes cards, inputs, and buttons extra rounded for a soft mobile feel.',
          code: `.btn, .input, .textarea, .select {\n  border-radius: 999px !important;\n}\n.panel-card, .tool-card {\n  border-radius: 24px !important;\n}`
        };
      }
      return {
        title: `Custom Style: ${instruction.slice(0, 28)}`,
        type: 'css',
        explanation: 'Applies a clean customizable CSS patch (edit values before applying if desired).',
        code: `/* Auto-generated style patch for: ${instruction} */\n:root {\n  --accent: #0ea5e9;\n  --accent-2: #22c55e;\n}\n.panel-card {\n  border-color: rgba(14, 165, 233, 0.35);\n}`
      };
    }

    if (type === 'widget') {
      if (/calc|hisab|math/.test(p)) {
        return {
          title: 'Mini Calculator Widget',
          type: 'widget',
          explanation: 'Adds a live interactive calculator widget inside the Tools tab.',
          code: `<div style="display:flex; flex-direction:column; gap:8px;">\n  <input id="aiCalcExpr" class="input" type="text" placeholder="e.g. 250 * 4 + 120" />\n  <div style="display:flex; gap:8px; align-items:center;">\n    <button type="button" class="btn btn-primary btn-sm" onclick="(() => { const v = document.getElementById('aiCalcExpr').value.replace(/[^0-9+\\-*/(). ]/g,''); try { document.getElementById('aiCalcOut').textContent = '= ' + Function('return (' + (v||'0') + ')')(); } catch { document.getElementById('aiCalcOut').textContent = 'Invalid expression'; } })()">Calculate</button>\n    <strong id="aiCalcOut" style="color:var(--accent-2); font-size:1.05rem;">= 0</strong>\n  </div>\n</div>`
        };
      }
      if (/quote|motiv/.test(p)) {
        return {
          title: 'Daily Motivation Quote Widget',
          type: 'widget',
          explanation: 'Adds a tap-to-refresh motivational quote widget inside the Tools tab.',
          code: `<div>\n  <p id="aiQuoteBox" style="font-style:italic; margin-bottom:8px;">“Sano kadam pani nirantar chalyo vane thulo manzil puginxa.”</p>\n  <button type="button" class="btn btn-secondary btn-sm" onclick="(() => { const q=['“Sano kadam pani nirantar chalyo vane thulo manzil puginxa.”','“Consistency beats talent when talent does not stay consistent.”','“Aaja suru gara — perfect hunako lagi wait nagara!”','“Build once with code, help thousands forever.”']; document.getElementById('aiQuoteBox').textContent = q[Math.floor(Math.random()*q.length)]; })()">Next Quote</button>\n</div>`
        };
      }
      if (/currency|npr|usd|dollar|rupee|inr/.test(p)) {
        return {
          title: 'NPR Currency Converter',
          type: 'widget',
          explanation: 'Adds an offline quick NPR ↔ USD / INR estimator widget inside Tools.',
          code: `<div style="display:flex; flex-direction:column; gap:8px;">\n  <input id="nprAmt" class="input" type="number" placeholder="Enter amount in NPR (e.g. 1000)" value="1000" />\n  <button type="button" class="btn btn-primary btn-sm" onclick="(() => { const n = Number(document.getElementById('nprAmt').value||0); document.getElementById('nprOut').textContent = '≈ $' + (n/134).toFixed(2) + ' USD  |  ₹' + (n/1.6).toFixed(2) + ' INR (approx)'; })()">Convert</button>\n  <strong id="nprOut" style="color:var(--accent-2); font-size:0.9rem;">≈ $7.46 USD | ₹625.00 INR (approx)</strong>\n</div>`
        };
      }
      return {
        title: `Custom Widget: ${instruction.slice(0, 26)}`,
        type: 'widget',
        explanation: 'Injects a custom HTML mini-widget directly into the Tools tab.',
        code: `<div>\n  <p style="margin-bottom:8px;">✨ <strong>Auto-Coded Widget:</strong> ${escapeHtml(instruction)}</p>\n  <button type="button" class="btn btn-primary btn-sm" onclick="this.nextElementSibling.textContent='Updated at ' + new Date().toLocaleTimeString()">Run Action</button>\n  <span style="margin-left:8px; font-size:0.8rem; color:var(--accent-2);">Ready</span>\n</div>`
      };
    }

    if (type === 'agent') {
      if (/fitness|gym|diet|health|workout/.test(p)) {
        return {
          title: 'Fitness & Nepali Diet Coach Agent',
          type: 'agent',
          explanation: 'Adds a specialized Fitness & Nepali Diet Coach directly to your Agents tab.',
          code: JSON.stringify({
            name: 'Fitness Coach',
            emoji: '💪',
            role: 'Home workouts & Nepali diet plan',
            systemPrompt: 'You are a certified fitness coach who builds realistic home workouts, weight-loss/muscle-gain plans, and practical Nepali dal-bhat balanced diet guides.',
            suggestions: ['20-min home workout plan', 'Weight loss Nepali diet chart', 'Beginner pushup routine', 'Morning stretching guide']
          }, null, 2)
        };
      }
      const cleanName = instruction.replace(/add|create|make|a|an|new|ai|agent/gi, '').trim().slice(0, 20) || 'Custom Pro';
      return {
        title: `${cleanName} Agent`,
        type: 'agent',
        explanation: 'Registers a new custom AI agent automatically inside the Agents Chat tab.',
        code: JSON.stringify({
          name: cleanName,
          emoji: '🤖',
          role: instruction.slice(0, 48),
          systemPrompt: `You are ${cleanName}, a specialist AI agent created by self-modification to help with: ${instruction}.`,
          suggestions: [`Help me with ${cleanName}`, 'Give me a step-by-step guide']
        }, null, 2)
      };
    }

    // JS patch
    const renameMatch = instruction.match(/rename.*?to\s+([a-zA-Z0-9\s\-_]+)/i) || instruction.match(/title\s+to\s+([a-zA-Z0-9\s\-_]+)/i);
    if (renameMatch) {
      const newName = renameMatch[1].trim();
      return {
        title: `Rename App to ${newName}`,
        type: 'js',
        explanation: `Dynamically updates the app header title and browser title to "${newName}".`,
        code: `const titleEl = document.querySelector('.brand-text h1');\nif (titleEl) titleEl.textContent = ${JSON.stringify(newName)};\ndocument.title = ${JSON.stringify(newName + ' — AI Agent Hub')};`
      };
    }
    return {
      title: `JS Patch: ${instruction.slice(0, 28)}`,
      type: 'js',
      explanation: 'Custom JavaScript self-modification hook executed safely on app boot.',
      code: `// Safe live patch for: ${instruction}\nconsole.log('[SathiAI Auto-Code] Patch active:', ${JSON.stringify(instruction)});`
    };
  }

  async function generateSelfPatchUI() {
    const instruction = document.getElementById('modInstruction').value.trim();
    if (!instruction) return toast('Describe what you want to modify first!');
    const selectedType = document.getElementById('modType').value;
    const type = inferModType(instruction, selectedType);
    const btn = document.getElementById('generatePatchBtn');
    const orig = btn.textContent;
    btn.disabled = true;
    btn.textContent = '⏳ AI Coding...';

    let patch;
    try {
      if (state.settings.provider !== 'offline' && (state.settings.geminiKey || state.settings.openaiKey)) {
        const schemaGuide =
          type === 'css'
            ? 'Output ONLY valid raw CSS code (no markdown fences, no explanation). Target variables --accent, --accent-2, --bg, --surface, .btn, .panel-card, .agent-chip.'
            : type === 'widget'
            ? 'Output ONLY a compact self-contained HTML snippet (with optional inline onclick JS) that fits inside a dark mobile card using classes like .input, .btn, .btn-primary, .btn-sm. No markdown fences.'
            : type === 'agent'
            ? 'Output ONLY valid JSON object with keys: name, emoji, role, systemPrompt, suggestions (array of 3 short strings). No markdown fences.'
            : 'Output ONLY valid safe vanilla JavaScript code that modifies the running DOM (e.g. .brand-text h1). No markdown fences, no external imports.';
        const rawCode = await callAI(
          getAgent('coder'),
          `Generate a live self-modification patch of type "${type}" for this request: "${instruction}".\n${schemaGuide}`,
          [],
          'Respond strictly with runnable code only. Do not wrap in markdown or add prose.'
        );
        patch = {
          title: `AI ${type.toUpperCase()}: ${instruction.slice(0, 28)}`,
          type,
          explanation: `Live AI generated ${type.toUpperCase()} patch via your configured API engine.`,
          code: stripCodeFences(rawCode)
        };
      } else {
        await new Promise((r) => setTimeout(r, 320));
        patch = buildOfflinePatch(instruction, type);
      }
    } catch (e) {
      toast('Live API error — using built-in Auto-Coder');
      patch = buildOfflinePatch(instruction, type);
    } finally {
      btn.disabled = false;
      btn.textContent = orig;
    }

    pendingPatch = patch;
    document.getElementById('patchTitleInput').value = patch.title;
    document.getElementById('patchCodeEditor').value = patch.code;
    document.getElementById('patchExplanation').textContent = `Type: ${patch.type.toUpperCase()} • ${patch.explanation}`;
    document.getElementById('patchPreviewWrap').style.display = 'block';
    toast('Patch generated! Review & click Apply.');
  }

  function applyDraftPatch() {
    if (!pendingPatch) return;
    const code = document.getElementById('patchCodeEditor').value.trim();
    const title = document.getElementById('patchTitleInput').value.trim() || pendingPatch.title;
    if (!code) return toast('Code cannot be empty');

    if (pendingPatch.type === 'agent') {
      try {
        const parsed = JSON.parse(code);
        if (!parsed.name || !parsed.systemPrompt) throw new Error('Needs name and systemPrompt');
      } catch (e) {
        return toast(`Invalid Agent JSON: ${e.message}`);
      }
    }

    state.appVersion = (state.appVersion || 0) + 1;
    state.patches.unshift({
      id: 'p_' + uid(),
      version: `v1.${state.appVersion}`,
      title,
      type: pendingPatch.type,
      code,
      enabled: true,
      createdAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    });

    pendingPatch = null;
    document.getElementById('patchPreviewWrap').style.display = 'none';
    document.getElementById('modInstruction').value = '';
    saveState();
    applyAllPatches();
    renderPatchHistory();
    renderAgentStrip();
    toast(`Self-updated to v1.${state.appVersion}!`);
  }

  function applyAllPatches() {
    const badge = document.getElementById('appVersionBadge');
    const enabledCount = (state.patches || []).filter((p) => p.enabled).length;
    if (badge) badge.textContent = enabledCount ? `v1.${state.appVersion || enabledCount}` : 'v1.0';

    if (location.search.includes('safemode=1')) {
      toast('Safe Mode URL active — custom patches paused');
      return;
    }

    // 1. CSS Patches
    let styleEl = document.getElementById('sathiai-live-patches');
    if (!styleEl) {
      styleEl = document.createElement('style');
      styleEl.id = 'sathiai-live-patches';
      document.head.appendChild(styleEl);
    }
    const cssCode = (state.patches || [])
      .filter((p) => p.enabled && p.type === 'css')
      .map((p) => `/* ${p.title} */\n${p.code}`)
      .join('\n\n');
    styleEl.textContent = cssCode;

    // 2. Widget Patches (rendered inside Tools tab)
    const pluginZone = document.getElementById('customPluginZone');
    if (pluginZone) {
      const widgets = (state.patches || []).filter((p) => p.enabled && p.type === 'widget');
      pluginZone.innerHTML = widgets
        .map(
          (w) => `
          <div class="plugin-widget" data-plugin-id="${escapeHtml(w.id)}">
            <div class="plugin-widget-head">
              <span>🧩 ${escapeHtml(w.title)} (${escapeHtml(w.version || 'mod')})</span>
              <span>AI Plugin</span>
            </div>
            <div>${w.code}</div>
          </div>`
        )
        .join('');
    }

    // 3. Agent Patches
    for (const p of (state.patches || []).filter((x) => x.enabled && x.type === 'agent')) {
      try {
        const ag = JSON.parse(p.code);
        const agId = 'auto_' + p.id;
        if (!state.customAgents.some((a) => a.id === agId)) {
          state.customAgents.push({
            id: agId,
            name: ag.name,
            emoji: ag.emoji || '🤖',
            role: ag.role || 'AI Self-Added Agent',
            systemPrompt: ag.systemPrompt,
            suggestions: ag.suggestions || [`Help me with ${ag.name}`]
          });
        }
      } catch { /* ignore invalid */ }
    }

    // 4. JS Patches
    for (const p of (state.patches || []).filter((x) => x.enabled && x.type === 'js')) {
      try {
        // eslint-disable-next-line no-new-func
        new Function(p.code)();
      } catch (e) {
        console.warn('[SathiAI Patch Error]', p.title, e);
      }
    }
  }

  function renderPatchHistory() {
    const list = document.getElementById('patchHistoryList');
    if (!list) return;
    if (!state.patches || state.patches.length === 0) {
      list.innerHTML = `<div class="empty-state">No self-updates yet. Tap a quick chip above or describe a change for AI to auto-code!</div>`;
      return;
    }
    list.innerHTML = state.patches
      .map(
        (p) => `
        <div class="patch-item">
          <div class="patch-item-head">
            <div>
              <strong>${escapeHtml(p.version)} • ${escapeHtml(p.title)}</strong>
              <div class="patch-meta">${escapeHtml(p.type.toUpperCase())} • ${escapeHtml(p.createdAt || '')} • ${p.enabled ? 'ACTIVE' : 'PAUSED'}</div>
            </div>
            <div class="btn-row">
              <button type="button" class="btn btn-secondary btn-sm" data-toggle-patch="${p.id}">${p.enabled ? 'Disable' : 'Enable'}</button>
              <button type="button" class="btn btn-danger btn-sm" data-del-patch="${p.id}">Undo</button>
            </div>
          </div>
          <div class="patch-code-preview">${escapeHtml(p.code)}</div>
        </div>`
      )
      .join('');

    list.querySelectorAll('[data-toggle-patch]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const p = state.patches.find((x) => x.id === btn.dataset.togglePatch);
        if (!p) return;
        p.enabled = !p.enabled;
        saveState();
        applyAllPatches();
        renderPatchHistory();
        toast(p.enabled ? 'Patch enabled' : 'Patch disabled');
      });
    });

    list.querySelectorAll('[data-del-patch]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.delPatch;
        state.patches = state.patches.filter((x) => x.id !== id);
        state.customAgents = state.customAgents.filter((a) => a.id !== 'auto_' + id);
        saveState();
        applyAllPatches();
        renderPatchHistory();
        renderAgentStrip();
        toast('Patch rolled back!');
      });
    });
  }

  function exportUpdatedSource() {
    const activePatches = (state.patches || []).filter((p) => p.enabled);
    const bundle = {
      app: 'SathiAI',
      version: `v1.${state.appVersion || 0}`,
      exportedAt: new Date().toISOString(),
      activePatchesCount: activePatches.length,
      patches: state.patches,
      customAgents: state.customAgents
    };
    downloadFile(`sathiai-self-updates-v1.${state.appVersion || 0}.json`, JSON.stringify(bundle, null, 2), 'application/json');

    const cssInject = activePatches.filter((p) => p.type === 'css').map((p) => `/* ${p.title} */\n${p.code}`).join('\n');
    const jsInject = activePatches.filter((p) => p.type === 'js').map((p) => `// ${p.title}\n${p.code}`).join('\n');
    const snippet = `<!-- Paste inside your GitHub index.html before </head> and </body> -->\n<style id="ai-self-updates">\n${cssInject}\n</style>\n<script id="ai-self-updates-js">\n${jsInject}\n</script>\n`;
    downloadFile(`sathiai-github-patch-v1.${state.appVersion || 0}.html`, snippet, 'text/html');
    toast('Exported updated source & patch bundle!');
  }

  // ---------- Background Autonomous Agent Engine ----------
  let bgWorker = null;
  let bgTickInterval = null;
  const activeTimers = new Map();

  function requestNotifPermission() {
    if (!('Notification' in window)) {
      return toast('Browser notifications not supported on this device');
    }
    if (Notification.permission === 'granted') {
      toast('Notifications already enabled! 🔔');
      new Notification('SathiAI Background Agent', { body: 'You will be notified when background tasks finish.' });
      return;
    }
    Notification.requestPermission().then((perm) => {
      if (perm === 'granted') {
        toast('Background alerts enabled! 🔔');
        const btn = document.getElementById('enableNotifBtn');
        if (btn) btn.textContent = '🔔 On';
      } else {
        toast('Notifications blocked — in-app alerts will still show.');
      }
    });
  }

  function sendBgAlert(title, body) {
    toast(`${title}: ${body.slice(0, 60)}`);
    if ('Notification' in window && Notification.permission === 'granted') {
      try {
        new Notification(title, { body });
      } catch { /* ignore mobile chrome SW-only constraint */ }
    }
  }

  function initBgWorker() {
    try {
      const workerCode = `
        const timers = {};
        self.onmessage = (e) => {
          const { cmd, id, ms } = e.data || {};
          if (cmd === 'schedule') {
            if (timers[id]) clearTimeout(timers[id]);
            timers[id] = setTimeout(() => {
              delete timers[id];
              self.postMessage({ id, event: 'fire' });
            }, Math.max(0, ms || 0));
          } else if (cmd === 'cancel' && timers[id]) {
            clearTimeout(timers[id]);
            delete timers[id];
          }
        };
      `;
      const blob = new Blob([workerCode], { type: 'application/javascript' });
      bgWorker = new Worker(URL.createObjectURL(blob));
      bgWorker.onmessage = (e) => {
        const { id, event } = e.data || {};
        if (event === 'fire') {
          const job = (state.bgJobs || []).find((j) => j.id === id);
          if (job && job.status === 'queued') executeBackgroundJob(job);
        }
      };
    } catch {
      bgWorker = null;
    }
  }

  function scheduleBgTrigger(jobId, delayMs) {
    if (bgWorker) {
      bgWorker.postMessage({ cmd: 'schedule', id: jobId, ms: delayMs });
    } else {
      const t = setTimeout(() => {
        activeTimers.delete(jobId);
        const job = (state.bgJobs || []).find((j) => j.id === jobId);
        if (job && job.status === 'queued') executeBackgroundJob(job);
      }, delayMs);
      activeTimers.set(jobId, t);
    }
  }

  function cancelBgTrigger(jobId) {
    if (bgWorker) bgWorker.postMessage({ cmd: 'cancel', id: jobId });
    if (activeTimers.has(jobId)) {
      clearTimeout(activeTimers.get(jobId));
      activeTimers.delete(jobId);
    }
  }

  function addJobLog(job, message) {
    const stamp = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
    job.logs.push(`[${stamp}] ${message}`);
    if (job.logs.length > 20) job.logs.shift();
  }

  function updateBgBadge() {
    const badge = document.getElementById('bgJobsQuickBtn');
    if (!badge) return;
    const activeCount = (state.bgJobs || []).filter((j) => j.status === 'running' || j.status === 'queued').length;
    if (activeCount > 0) {
      badge.textContent = `⚡ ${activeCount} Live`;
      badge.classList.add('bg-running');
    } else {
      badge.textContent = '⚡ Bg';
      badge.classList.remove('bg-running');
    }
  }

  function dispatchBackgroundJob(command, delaySec = 0, mode = 'auto') {
    if (!state.bgJobs) state.bgJobs = [];
    const job = {
      id: 'bg_' + uid(),
      command: command.trim(),
      mode,
      status: 'queued',
      progress: 0,
      runAt: Date.now() + delaySec * 1000,
      createdAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      logs: [],
      result: ''
    };
    addJobLog(job, delaySec > 0 ? `Scheduled to run in ${delaySec}s (background timer active)` : 'Queued for immediate background execution');
    state.bgJobs.unshift(job);
    saveState();
    renderBgJobs();
    updateBgBadge();
    toast(delaySec > 0 ? `Scheduled in background (${delaySec}s)` : 'Agent started in background! ⚡');
    scheduleBgTrigger(job.id, delaySec * 1000);
  }

  async function executeBackgroundJob(job) {
    job.status = 'running';
    job.progress = 15;
    addJobLog(job, 'Background agent woke up & analyzing command...');
    saveState();
    renderBgJobs();
    updateBgBadge();

    try {
      const cmd = job.command;
      const cl = cmd.toLowerCase();
      await new Promise((r) => setTimeout(r, 450));

      // 1. Reminder Action
      if (/\b(remind|reminder|alarm|timer|yaad dila|break|water|pani)\b/.test(cl) && job.mode !== 'deep') {
        job.progress = 100;
        job.status = 'done';
        job.result = `🔔 Reminder triggered: "${cmd}"`;
        addJobLog(job, 'Reminder notification sent to user.');
        state.vault.unshift({ id: uid(), title: '⏰ Background Reminder', text: cmd, date: new Date().toLocaleDateString() });
        saveState();
        renderVault();
        sendBgAlert('⏰ SathiAI Reminder', cmd);
      }
      // 2. Self-Update App (Theme / Widget / Rename / Agent)
      else if (/\b(theme|emerald|purple|neon|crimson|sunset|round|pill|calculator|quote|currency|npr|widget|rename|add .* agent|fitness|coach)\b/.test(cl) && job.mode !== 'deep') {
        job.progress = 45;
        addJobLog(job, 'Auto-Coder generating self-modification patch...');
        renderBgJobs();
        await new Promise((r) => setTimeout(r, 400));

        const modType = inferModType(cmd, 'auto');
        const patch = buildOfflinePatch(cmd, modType);
        state.appVersion = (state.appVersion || 0) + 1;
        state.patches.unshift({
          id: 'p_' + uid(),
          version: `v1.${state.appVersion}`,
          title: patch.title,
          type: patch.type,
          code: patch.code,
          enabled: true,
          createdAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
        });
        job.progress = 85;
        addJobLog(job, `Applied ${patch.type.toUpperCase()} patch (${patch.title}) as v1.${state.appVersion}`);
        applyAllPatches();
        renderPatchHistory();
        renderAgentStrip();

        job.progress = 100;
        job.status = 'done';
        job.result = `✅ Live action completed! Installed "${patch.title}" (v1.${state.appVersion}).`;
        sendBgAlert('🧬 Self-Update Complete', `Installed: ${patch.title}`);
      }
      // 3. Create Real Tasks in Vault Checklist
      else if (/\b(task|tasks|todo|checklist|list bana|kaam list)\b/.test(cl) && job.mode !== 'deep') {
        job.progress = 50;
        addJobLog(job, 'Breaking goal down into actionable tasks...');
        renderBgJobs();
        await new Promise((r) => setTimeout(r, 400));

        const topic = cmd.replace(/create|make|add|\d+|actionable|tasks?|todos?|checklist|for|list bana/gi, '').trim() || cmd;
        const created = [
          `Define clear objective & scope for ${topic}`,
          `Gather tools, examples & plan first milestone for ${topic}`,
          `Complete first working draft / action block (${topic})`,
          `Review progress, fix issues & collect feedback`,
          `Publish/finish ${topic} and celebrate milestone`
        ];
        created.forEach((t) => state.tasks.unshift({ id: uid(), text: t, done: false }));
        saveState();
        renderVault();

        job.progress = 100;
        job.status = 'done';
        job.result = `✅ Created & added ${created.length} real tasks to Vault → Quick AI Tasks!`;
        addJobLog(job, `Saved ${created.length} tasks to Vault checklist.`);
        sendBgAlert('✅ Tasks Created', `${created.length} tasks added for "${topic.slice(0, 35)}"`);
      }
      // 4. General Autonomous Research / Plan & Save to Vault
      else {
        const agentId = detectBestAgent(cmd);
        const agent = getAgent(agentId);
        job.progress = 40;
        addJobLog(job, `Assigned to ${agent.emoji} ${agent.name} for execution...`);
        renderBgJobs();

        const answer = await callAI(agent, cmd, [], 'Execute this background mission thoroughly and produce a ready-to-save actionable result.');
        job.progress = 85;
        addJobLog(job, 'Saving final output to Vault...');
        renderBgJobs();

        state.vault.unshift({
          id: uid(),
          title: `⚡ Bg Result: ${cmd.slice(0, 38)}`,
          text: answer,
          date: new Date().toLocaleDateString()
        });
        saveState();
        renderVault();

        job.progress = 100;
        job.status = 'done';
        job.result = `✅ Completed by ${agent.emoji} ${agent.name} and saved to Vault!`;
        addJobLog(job, 'Mission finished & saved to Vault.');
        sendBgAlert('⚡ Mission Complete', `${agent.name} finished: ${cmd.slice(0, 45)}`);
      }
    } catch (err) {
      job.status = 'failed';
      job.result = `❌ Failed: ${err.message}`;
      addJobLog(job, `Error: ${err.message}`);
    }

    saveState();
    renderBgJobs();
    updateBgBadge();
  }

  function renderBgJobs() {
    const list = document.getElementById('bgJobList');
    if (!list) return;
    const jobs = state.bgJobs || [];
    if (jobs.length === 0) {
      list.innerHTML = `<div class="empty-state">No background missions yet. Tap a quick chip above or type a command to let the agent work in the background!</div>`;
      return;
    }

    list.innerHTML = jobs
      .map((j) => {
        let eta = '';
        if (j.status === 'queued' && j.runAt > Date.now()) {
          const secs = Math.max(0, Math.ceil((j.runAt - Date.now()) / 1000));
          eta = ` • starts in ${secs}s`;
        }
        return `
          <div class="bg-job-card ${j.status}">
            <div class="bg-job-head">
              <div>
                <div class="bg-job-title">${escapeHtml(j.command)}</div>
                <div class="patch-meta">Created ${escapeHtml(j.createdAt || '')}${escapeHtml(eta)}</div>
              </div>
              <span class="bg-status-pill ${j.status}">${j.status}</span>
            </div>
            <div class="bg-progress-track">
              <div class="bg-progress-fill" style="width:${j.progress || 0}%;"></div>
            </div>
            ${j.result ? `<div class="bg-result-box">${escapeHtml(j.result)}</div>` : ''}
            <div class="bg-log-box">${escapeHtml((j.logs || []).join('\n'))}</div>
            <div class="btn-row" style="margin-top:8px;">
              ${j.status === 'queued' ? `<button type="button" class="btn btn-secondary btn-sm" data-run-now="${j.id}">Run Now</button>` : ''}
              ${j.status === 'done' || j.status === 'failed' ? `<button type="button" class="btn btn-secondary btn-sm" data-rerun-bg="${j.id}">Run Again</button>` : ''}
              <button type="button" class="btn btn-danger btn-sm" data-del-bg="${j.id}">${j.status === 'queued' ? 'Cancel' : 'Remove'}</button>
            </div>
          </div>`;
      })
      .join('');

    list.querySelectorAll('[data-run-now]').forEach((b) => {
      b.addEventListener('click', () => {
        const job = state.bgJobs.find((x) => x.id === b.dataset.runNow);
        if (!job) return;
        cancelBgTrigger(job.id);
        executeBackgroundJob(job);
      });
    });

    list.querySelectorAll('[data-rerun-bg]').forEach((b) => {
      b.addEventListener('click', () => {
        const job = state.bgJobs.find((x) => x.id === b.dataset.rerunBg);
        if (job) dispatchBackgroundJob(job.command, 0, job.mode || 'auto');
      });
    });

    list.querySelectorAll('[data-del-bg]').forEach((b) => {
      b.addEventListener('click', () => {
        const id = b.dataset.delBg;
        cancelBgTrigger(id);
        state.bgJobs = state.bgJobs.filter((x) => x.id !== id);
        saveState();
        renderBgJobs();
        updateBgBadge();
      });
    });
  }

  function startBgScheduler() {
    initBgWorker();
    // Re-schedule any queued jobs after reload
    for (const job of state.bgJobs || []) {
      if (job.status === 'queued') {
        const remaining = Math.max(0, (job.runAt || 0) - Date.now());
        scheduleBgTrigger(job.id, remaining);
      }
    }
    if (bgTickInterval) clearInterval(bgTickInterval);
    bgTickInterval = setInterval(() => {
      const hasQueued = (state.bgJobs || []).some((j) => j.status === 'queued');
      if (hasQueued) renderBgJobs();
    }, 1000);
  }

  // ---------- Continuous Hands-Free Background Voice Mode ----------
  let bgVoiceEnabled = false;
  let bgVoiceRec = null;
  let bgVoiceSpeaking = false;

  function setBgVoiceUI(statusText, transcriptText, mode = 'listen') {
    const bar = document.getElementById('bgVoiceBar');
    const toggleBtn = document.getElementById('bgVoiceToggleBtn');
    const wave = document.getElementById('voiceWave');
    const statusEl = document.getElementById('bgVoiceStatus');
    const transEl = document.getElementById('bgVoiceTranscript');
    const muteBtn = document.getElementById('bgVoiceMuteBtn');

    if (bar) bar.style.display = bgVoiceEnabled ? 'flex' : 'none';
    if (toggleBtn) {
      toggleBtn.classList.toggle('voice-active', bgVoiceEnabled);
      toggleBtn.textContent = bgVoiceEnabled ? '🔴 Live' : '🎙️ Voice';
    }
    if (wave) {
      wave.classList.toggle('speaking', mode === 'speak');
      wave.classList.toggle('paused', mode === 'pause');
    }
    if (statusEl && statusText) statusEl.textContent = statusText;
    if (transEl && transcriptText !== undefined) transEl.textContent = transcriptText;
    if (muteBtn) muteBtn.textContent = state.settings.voiceAutoSpeak !== false ? '🔊 Speak' : '🔇 Muted';
  }

  function startBgVoice() {
    const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRec) {
      toast('Continuous voice is not supported in this browser (try Chrome/Edge).');
      return;
    }
    bgVoiceEnabled = true;
    const wake = state.settings.voiceWakeWord || 'sathi';
    setBgVoiceUI(
      'Listening in background...',
      wake === 'off' ? 'Speak any command anytime' : `Say "${wake} ..." + your command`,
      'listen'
    );

    if (!bgVoiceRec) {
      bgVoiceRec = new SpeechRec();
      bgVoiceRec.continuous = true;
      bgVoiceRec.interimResults = false;

      bgVoiceRec.onresult = (event) => {
        if (!bgVoiceEnabled || bgVoiceSpeaking) return;
        const lastIdx = event.results.length - 1;
        const raw = (event.results[lastIdx]?.[0]?.transcript || '').trim();
        if (!raw) return;
        handleVoiceCommand(raw);
      };

      bgVoiceRec.onerror = (e) => {
        if (!bgVoiceEnabled) return;
        if (e.error === 'not-allowed' || e.error === 'service-not-allowed') {
          toast('Microphone permission denied');
          stopBgVoice();
        }
      };

      bgVoiceRec.onend = () => {
        if (bgVoiceEnabled && !bgVoiceSpeaking) {
          setTimeout(() => {
            if (bgVoiceEnabled && !bgVoiceSpeaking) {
              try {
                bgVoiceRec.lang = state.settings.language === 'nepali' ? 'ne-NP' : 'en-US';
                bgVoiceRec.start();
              } catch { /* already started */ }
            }
          }, 300);
        }
      };
    }

    try {
      bgVoiceRec.lang = state.settings.language === 'nepali' ? 'ne-NP' : 'en-US';
      bgVoiceRec.start();
    } catch { /* already started */ }
    toast('Background Voice Mode ON! 🎙️');
  }

  function stopBgVoice() {
    bgVoiceEnabled = false;
    bgVoiceSpeaking = false;
    try { bgVoiceRec?.stop(); } catch { /* ignore */ }
    if ('speechSynthesis' in window) window.speechSynthesis.cancel();
    setBgVoiceUI('', '', 'pause');
    toast('Background Voice Mode OFF');
  }

  function speakAndResumeVoice(reply) {
    if (state.settings.voiceAutoSpeak === false) return;
    bgVoiceSpeaking = true;
    try { bgVoiceRec?.stop(); } catch { /* ignore */ }
    setBgVoiceUI('Speaking reply...', reply.slice(0, 70), 'speak');
    speakText(reply, () => {
      bgVoiceSpeaking = false;
      if (bgVoiceEnabled) {
        const wake = state.settings.voiceWakeWord || 'sathi';
        setBgVoiceUI('Listening in background...', wake === 'off' ? 'Speak any command anytime' : `Say "${wake} ..." + your command`, 'listen');
        setTimeout(() => {
          if (bgVoiceEnabled && !bgVoiceSpeaking) {
            try { bgVoiceRec.start(); } catch { /* ignore */ }
          }
        }, 250);
      }
    });
  }

  async function handleVoiceCommand(rawText) {
    const wake = state.settings.voiceWakeWord || 'sathi';
    let cmd = rawText.trim();
    const lower = cmd.toLowerCase();

    if (wake !== 'off') {
      const wakeVariants = wake === 'sathi' ? ['hey sathi', 'hi sathi', 'ok sathi', 'sathi', 'sati', 'saathi'] : ['hey jarvis', 'jarvis'];
      const matched = wakeVariants.find((w) => lower.includes(w));
      if (!matched) {
        setBgVoiceUI('Listening (waiting for wake word)...', `Heard: "${cmd.slice(0, 40)}"`, 'listen');
        return;
      }
      cmd = cmd.slice(lower.indexOf(matched) + matched.length).replace(/^[\s,.:;-]+/, '').trim();
      if (!cmd) {
        speakAndResumeVoice('Yes, ma sunirako xu. K kaam garau?');
        return;
      }
    }

    const cl = cmd.toLowerCase();
    setBgVoiceUI('Executing voice command...', cmd, 'speak');

    // Voice control shortcuts
    if (/\b(stop listening|banda gara|turn off voice|voice off)\b/.test(cl)) {
      stopBgVoice();
      return;
    }
    if (/\b(open tools|tools khola)\b/.test(cl)) {
      switchView('tools');
      speakAndResumeVoice('Tools kholiyeko xa.');
      return;
    }
    if (/\b(open vault|vault khola|show tasks)\b/.test(cl)) {
      switchView('vault');
      speakAndResumeVoice('Vault kholiyeko xa.');
      return;
    }
    if (/\b(open workflows|background khola|open auto code)\b/.test(cl)) {
      switchView('workflows');
      speakAndResumeVoice('Workflows ra Background Agent kholiyeko xa.');
      return;
    }
    if (/\b(open settings|settings khola)\b/.test(cl)) {
      switchView('settings');
      speakAndResumeVoice('Settings kholiyeko xa.');
      return;
    }
    if (/\b(open chat|chat khola|home)\b/.test(cl)) {
      switchView('chat');
      speakAndResumeVoice('Agents chat kholiyeko xa.');
      return;
    }

    // Dispatch action commands to Background Autonomous Agent
    if (/\b(remind|alarm|timer|task|todo|checklist|theme|calculator|widget|add .* agent|background|yaad dila)\b/.test(cl)) {
      const delaySec = /\b(10\s*sec|10\s*second)\b/.test(cl) ? 10 : /\b(30\s*sec|30\s*second)\b/.test(cl) ? 30 : /\b(1\s*min|one minute)\b/.test(cl) ? 60 : 0;
      dispatchBackgroundJob(cmd, delaySec, 'auto');
      speakAndResumeVoice(delaySec ? `Background ma ${delaySec} second ko lagi schedule garidiye.` : `Background agent lai kaam diyeko xu: ${cmd}`);
      return;
    }

    // Otherwise run via Auto-Routed AI Agent & speak reply
    const bestId = detectBestAgent(cmd);
    const agent = getAgent(bestId);
    if (!state.chats[agent.id]) state.chats[agent.id] = [];
    const nowTime = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    state.chats[agent.id].push({ role: 'user', text: `🎙️ ${cmd}`, time: nowTime });
    state.activeAgentId = agent.id;
    renderAgentStrip();
    renderChat();

    try {
      const reply = await callAI(agent, cmd, state.chats[agent.id].slice(0, -1));
      state.chats[agent.id].push({
        role: 'assistant',
        text: reply,
        agentLabel: `${agent.emoji} ${agent.name} (Voice)`,
        time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      });
      saveState();
      renderChat();
      speakAndResumeVoice(reply);
    } catch (err) {
      speakAndResumeVoice(`Sorry, error aayo: ${err.message}`);
    }
  }

  function bindBgVoiceUI() {
    document.getElementById('bgVoiceToggleBtn')?.addEventListener('click', () => {
      if (bgVoiceEnabled) stopBgVoice();
      else startBgVoice();
    });
    document.getElementById('bgVoiceStopBtn')?.addEventListener('click', stopBgVoice);
    document.getElementById('bgVoiceMuteBtn')?.addEventListener('click', () => {
      state.settings.voiceAutoSpeak = state.settings.voiceAutoSpeak === false;
      saveState();
      const cb = document.getElementById('voiceAutoSpeak');
      if (cb) cb.checked = state.settings.voiceAutoSpeak;
      setBgVoiceUI(undefined, undefined, bgVoiceSpeaking ? 'speak' : 'listen');
      toast(state.settings.voiceAutoSpeak ? 'Auto-Speak ON' : 'Auto-Speak Muted');
    });
  }

  function initUI() {
    applyTheme();
    updateEngineBadge();
    applyAllPatches();
    renderAgentStrip();
    renderChat();
    renderTools();
    renderWorkflows();
    renderBgJobs();
    updateBgBadge();
    renderPatchHistory();
    renderVault();
    populateSettings();
    switchView(state.activeView || 'chat');
  }

  // Register Service Worker safely
  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  }

  bindEvents();
  bindBgVoiceUI();
  setupVoice();
  startBgScheduler();
  initUI();
})();
