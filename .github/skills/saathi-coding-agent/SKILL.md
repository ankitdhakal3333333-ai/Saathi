---
name: saathi-coding-agent
description: Rules for SathiAI Jarvis autonomous thinking and step-by-step coding agent (SathiGoalRunner.java and SathiBgService.java). Use when modifying goal runner, coding prompts, typing/appending, or pause/resume checkpoints.
---

# SaathiAI Coding Agent Rules

- Use a 2-line reasoning format:
  - `THOUGHT: <short reason about what is visible on screen and next step>`
  - `ACTION: <exact action>`
- Never return `DONE:` on Step 1 before executing at least one real `ACTION:`.
- For coding inside editors (Acode, Notes, VS Code), prefer step-by-step `TYPE|` / `APPEND|` (appending clean runnable code without markdown backticks) instead of one blind `PASTE|`.
- Preserve multi-line code payloads in `executeActionLine()` — never truncate at the first newline.
- Keep `maxSteps` suited for long-term tasks (25+ steps), with auto-retry on transient API/network errors and rolling history trimming.
- Persist task checkpoints (`goal_text`, `goal_step`, `goal_history`) in `SharedPreferences` so `stop`/`pause` and `resume` work reliably.
- Keep Jarvis standalone: do not emit or execute `ACTION: TERMUX|` calls inside `SathiBgService.java`.
