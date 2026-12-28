---
name: saathi-termux-router
description: Rules for Termux Voice Router and local termux_bridge.py (127.0.0.1:8787). Must stay cleanly separated from the standalone Jarvis Background Assistant.
---

# SaathiAI Termux Router Rules

- Keep `termux_bridge.py` strictly bound to localhost (`127.0.0.1:8787`) with Bearer token auth.
- Termux Voice Router is an optional, separate feature inside the app UI — do NOT couple `SathiBgService.java` (standalone Jarvis) back to `127.0.0.1:8787`.
- Handle `BrokenPipeError` gracefully in HTTP server responses when mobile clients disconnect early.
