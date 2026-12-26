from pathlib import Path
import re

jks = Path("android/app/sathi-debug.jks")
gradle = Path("android/app/build.gradle")
if not jks.exists() or not gradle.exists():
    print("INFO: No sathi-debug.jks or build.gradle found; skipping explicit signing")
    raise SystemExit(0)

s = gradle.read_text(encoding="utf-8")
if "sathi-debug.jks" in s:
    print("SKIP: build.gradle already configured for sathi-debug.jks")
    raise SystemExit(0)

block = """
    signingConfigs {
        debug {
            storeFile file("sathi-debug.jks")
            storePassword "android"
            keyAlias "androiddebugkey"
            keyPassword "android"
        }
    }
"""
m = re.search(r'\bandroid\s*\{', s)
if not m:
    raise SystemExit("ERROR: android { block not found in build.gradle")

s = s[:m.end()] + block + s[m.end():]
# Ensure debug buildType uses signingConfigs.debug
if "buildTypes {" in s and "signingConfig signingConfigs.debug" not in s:
    if re.search(r'\bdebug\s*\{', s):
        s = re.sub(r'(\bdebug\s*\{)', r'\1\n            signingConfig signingConfigs.debug', s, count=1)
    else:
        s = s.replace("buildTypes {", "buildTypes {\n        debug {\n            signingConfig signingConfigs.debug\n        }", 1)

gradle.write_text(s, encoding="utf-8")
print("OK: Explicitly configured signingConfigs.debug -> sathi-debug.jks!")
