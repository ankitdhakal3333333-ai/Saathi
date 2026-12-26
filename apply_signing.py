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

# 1) Add debug signingConfig directly inside android { ... }
signing_block = """
    signingConfigs {
        debug {
            storeFile file("sathi-debug.jks")
            storePassword "android"
            keyAlias "androiddebugkey"
            keyPassword "android"
        }
    }
"""
m_android = re.search(r'\bandroid\s*\{', s)
if not m_android:
    raise SystemExit("ERROR: android { block not found in build.gradle")

# 2) Ensure buildTypes { debug { signingConfig signingConfigs.debug } }
m_bt = re.search(r'\bbuildTypes\s*\{', s)
if m_bt:
    after_bt = s[m_bt.end():]
    m_dbg = re.search(r'(\bdebug\s*\{)', after_bt)
    if m_dbg:
        pos = m_bt.end() + m_dbg.end()
        s = s[:pos] + "\n            signingConfig signingConfigs.debug" + s[pos:]
    else:
        pos = m_bt.end()
        s = s[:pos] + "\n        debug {\n            signingConfig signingConfigs.debug\n        }" + s[pos:]

# Insert signingConfigs AFTER patching buildTypes so positions stay exact
m_android = re.search(r'\bandroid\s*\{', s)
s = s[:m_android.end()] + signing_block + s[m_android.end():]

gradle.write_text(s, encoding="utf-8")
print("OK: Cleanly configured signingConfigs.debug -> sathi-debug.jks!")
