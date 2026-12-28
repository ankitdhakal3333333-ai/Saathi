---
name: saathi-apk-build
description: Build, signing, and CI/CD rules for generating installable SathiAI Android APKs via GitHub Actions (.github/workflows/build-apk.yml).
---

# SaathiAI APK Build Rules

- APKs are built via `.github/workflows/build-apk.yml` (Capacitor + Gradle + Java 17).
- Never break `apply_native_bg.py` or `apply_signing.py` (fixed `sathi-debug.jks` keystore from `ANDROID_KEYSTORE_BASE64` secret avoids package signature conflicts on update).
- Whenever adding a new root-level JS/CSS asset referenced in `index.html`, also copy it into `www/` in `build-apk.yml`.
- Verify builds with: `gh run list --workflow=build-apk.yml -L 3`.
- Keep changes minimal and avoid pushing broken Java syntax (always run `python3 -m py_compile` on modified Python patch scripts).
