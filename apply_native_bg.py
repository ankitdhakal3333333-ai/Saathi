import shutil
from pathlib import Path

pkg_dir = Path("android/app/src/main/java/com/ankit/saathi")
pkg_dir.mkdir(parents=True, exist_ok=True)
for fname in (
    "SathiBgService.java",
    "SathiBgBridgePlugin.java",
    "SathiAccessibilityService.java",
    "SathiModelCache.java",
    "SathiGoalRunner.java",
):
    shutil.copy2(Path("native-android") / fname, pkg_dir / fname)

xml_dir = Path("android/app/src/main/res/xml")
xml_dir.mkdir(parents=True, exist_ok=True)
shutil.copy2(Path("native-android/sathi_accessibility_config.xml"), xml_dir / "sathi_accessibility_config.xml")
print("OK: Copied all 5 modular native Java files + Accessibility XML")

ma = pkg_dir / "MainActivity.java"
if ma.exists():
    s = ma.read_text(encoding="utf-8")
    if "SathiBgBridgePlugin" not in s:
        if "import android.os.Bundle;" not in s:
            s = s.replace("import com.getcapacitor.BridgeActivity;", "import android.os.Bundle;\nimport com.getcapacitor.BridgeActivity;", 1)
        if "public void onCreate(" in s:
            s = s.replace("super.onCreate(savedInstanceState);", "registerPlugin(SathiBgBridgePlugin.class);\n        super.onCreate(savedInstanceState);", 1)
        else:
            s = s.replace("extends BridgeActivity {", "extends BridgeActivity {\n    @Override\n    public void onCreate(Bundle savedInstanceState) {\n        registerPlugin(SathiBgBridgePlugin.class);\n        super.onCreate(savedInstanceState);\n    }\n", 1)
        ma.write_text(s, encoding="utf-8")
        print("OK: Patched MainActivity.java")

mf = Path("android/app/src/main/AndroidManifest.xml")
if mf.exists():
    m = mf.read_text(encoding="utf-8")
    for p in (
        '<uses-permission android:name="android.permission.FOREGROUND_SERVICE" />',
        '<uses-permission android:name="android.permission.FOREGROUND_SERVICE_MICROPHONE" />',
        '<uses-permission android:name="android.permission.POST_NOTIFICATIONS" />',
        '<uses-permission android:name="android.permission.WAKE_LOCK" />',
    ):
        if p not in m:
            m = m.replace("</manifest>", f"    {p}\n</manifest>", 1)
    if ".SathiBgService" not in m:
        m = m.replace("</application>", '        <service android:name=".SathiBgService" android:exported="false" android:foregroundServiceType="microphone" />\n    </application>', 1)
    acc_svc = '''        <service android:name=".SathiAccessibilityService"
            android:permission="android.permission.BIND_ACCESSIBILITY_SERVICE"
            android:exported="true"
            android:label="SathiAI Screen Agent">
            <intent-filter>
                <action android:name="android.accessibilityservice.AccessibilityService" />
            </intent-filter>
            <meta-data
                android:name="android.accessibilityservice"
                android:resource="@xml/sathi_accessibility_config" />
        </service>'''
    if ".SathiAccessibilityService" not in m:
        m = m.replace("</application>", f"{acc_svc}\n    </application>", 1)
    mf.write_text(m, encoding="utf-8")
    print("OK: Patched AndroidManifest.xml (BgService + AccessibilityService)")


# SATHI_QUERIES_PATCH
try:
    import pathlib as _pl
    _mp = _pl.Path("android/app/src/main/AndroidManifest.xml")
    if _mp.exists():
        _mx = _mp.read_text(encoding="utf-8")
        if "SYSTEM_ALERT_WINDOW" not in _mx and "<application" in _mx:
            _mx = _mx.replace("<application", '    <uses-permission android:name="android.permission.SYSTEM_ALERT_WINDOW" />\n    <application', 1)
            print("OK: Added SYSTEM_ALERT_WINDOW to AndroidManifest.xml")
        if "<queries>" not in _mx and "<application" in _mx:
            _q = """    <queries>
        <package android:name="com.termux" />
        <intent>
            <action android:name="android.intent.action.MAIN" />
            <category android:name="android.intent.category.LAUNCHER" />
        </intent>
    </queries>
    <application"""
            _mp.write_text(_mx.replace("<application", _q, 1), encoding="utf-8")
            print("OK: Added <queries> to AndroidManifest.xml")
except Exception as _e:
    print("WARN queries patch:", _e)
