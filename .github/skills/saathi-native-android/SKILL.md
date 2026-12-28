---
name: saathi-native-android
description: Guidelines for native Android Java modules under native-android/ (package com.ankit.saathi), Accessibility Service, overlay permissions, and background app launching on Android 10+.
---

# SaathiAI Native Android Rules

- All Java files in `native-android/` must use `package com.ankit.saathi;` and remain Java 17 compatible.
- Current modular files (copied by `apply_native_bg.py`):
  - `SathiBgService.java`
  - `SathiBgBridgePlugin.java`
  - `SathiAccessibilityService.java`
  - `SathiModelCache.java`
  - `SathiGoalRunner.java`
  - `sathi_accessibility_config.xml`
- If adding a new native file, update the copy list inside `apply_native_bg.py`.
- Always call `acc.dismissShade()` + short delay (~450–500ms) before `click`, `tap`, `type`, `paste`, `read screen`, or starting a `goal:`/`code:` run from the notification shade.
- Keep `android.permission.SYSTEM_ALERT_WINDOW` and `<queries>` (including `com.termux`) in `AndroidManifest.xml` for Android 10+/11+ app visibility and launching.
- In `SathiAccessibilityService.java`, keep auto-rebind in `onAccessibilityEvent` (`if (instance == null) instance = this;`) and safe guard in `onDestroy` (`if (instance == this) instance = null;`).
- Prefer launching apps via `SathiAccessibilityService.instance` with fallback to `SathiBgService`, and support `queryIntentActivities` fallback by app label/package.
