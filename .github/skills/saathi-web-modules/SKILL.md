---
name: saathi-web-modules
description: Rules for SathiAI web/PWA modules (index.html, app.js, styles.css, bg-service-ui.js, memory-brain.js, web-search.js, prompt-builder.js, ai-adapter.js, plugin-triggers.js).
---

# SaathiAI Web Modules Rules

- Keep Settings UI clean and mobile-first with ON/OFF toggles for optional modules.
- In `bg-service-ui.js`, keep the Background Assistant Sync button focused on Gemini API Key verification (warn if empty, show masked preview like `AIza...xxxx`).
- Do not break existing chat input/send buttons when adding floating or draggable UI widgets.
- When adding a new `<script>` tag to `index.html`, ensure the file is copied into `www/` in `.github/workflows/build-apk.yml`.
- Preserve `localStorage` state keys and avoid destructive schema changes.
