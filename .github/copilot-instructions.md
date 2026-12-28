# SathiAI Repository Instructions

SathiAI is a hybrid web/PWA + Capacitor native Android AI assistant with a standalone background Jarvis agent (`SathiBgService.java`), Accessibility screen agent (`SathiAccessibilityService.java`), and an optional separate Termux Voice Router.

## Specialized Agent Skills
Load the relevant skill from `.github/skills/` before making changes:
- `.github/skills/saathi-coding-agent/SKILL.md` — Autonomous thinking + step-by-step coding agent
- `.github/skills/saathi-native-android/SKILL.md` — Native Java modules, Accessibility, Android 10+ rules
- `.github/skills/saathi-apk-build/SKILL.md` — GitHub Actions APK build & signing
- `.github/skills/saathi-web-modules/SKILL.md` — Frontend/PWA modules & Settings UI
- `.github/skills/saathi-termux-router/SKILL.md` — Optional Termux Bridge (`127.0.0.1:8787`)
- `.github/skills/saathi-auto-learn/SKILL.md` — Daily auto-learn, `memory.json`, dynamic Gemini models

## Hard Rules
- Keep `SathiBgService.java` standalone (no Termux Bridge calls inside Jarvis).
- Keep all native Java files in `package com.ankit.saathi;` and Java 17 compatible.
- Never commit secrets or API keys.
