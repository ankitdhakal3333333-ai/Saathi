---
name: saathi-auto-learn
description: Rules for SathiAI daily auto-learn workflow (.github/workflows/auto-learn.yml), memory.json, config.json, and dynamic Gemini model selection/fallback.
---

# SaathiAI Auto-Learn & Model Fallback Rules

- Never hardcode a single deprecated Gemini model; use dynamic model discovery/fallback (e.g., `SathiModelCache.java` on Android and fallback arrays in `app.js` / `auto_learn.py`).
- Keep `memory.json` and `config.json` valid JSON and backward-compatible.
- Never commit API keys, tokens, or keystores into git — use GitHub Secrets (`GEMINI_API_KEY`, `ANDROID_KEYSTORE_BASE64`).
