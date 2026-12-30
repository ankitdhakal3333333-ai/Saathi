import os, re, shutil, sys

def find_file(root, name):
    for dp, dirs, files in os.walk(root):
        if name in files:
            return os.path.join(dp, name)
    return None

def detect_package(manifest_path, app_dir):
    for gradle in ["build.gradle", "build.gradle.kts"]:
        gp = os.path.join(app_dir, gradle)
        if os.path.exists(gp):
            txt = open(gp, encoding="utf-8").read()
            m = re.search(r'(?:namespace|applicationId)\s*[= ]+["\']([^"\']+)["\']', txt)
            if m:
                return m.group(1)
    mtxt = open(manifest_path, encoding="utf-8").read()
    m = re.search(r'package\s*=\s*"([^"]+)"', mtxt)
    if m:
        return m.group(1)
    return "com.saathi.app"

def patch_manifest(manifest_path):
    txt = open(manifest_path, encoding="utf-8").read()
    perms = [
        "android.permission.INTERNET",
        "android.permission.FOREGROUND_SERVICE",
        "android.permission.FOREGROUND_SERVICE_SPECIAL_USE",
        "android.permission.POST_NOTIFICATIONS",
        "android.permission.SYSTEM_ALERT_WINDOW",
        "android.permission.QUERY_ALL_PACKAGES",
        "android.permission.WAKE_LOCK",
        "android.permission.RECORD_AUDIO",
    ]
    for p in perms:
        if p not in txt:
            txt = re.sub(r'(<manifest[^>]*>)',
                         rf'\1\n    <uses-permission android:name="{p}" />', txt, count=1)

    if "AgentAccessibilityService" not in txt:
        acc_block = """
        <service
            android:name=".AgentAccessibilityService"
            android:exported="true"
            android:permission="android.permission.BIND_ACCESSIBILITY_SERVICE">
            <intent-filter>
                <action android:name="android.accessibilityservice.AccessibilityService" />
            </intent-filter>
            <meta-data
                android:name="android.accessibilityservice"
                android:resource="@xml/agent_accessibility_config" />
        </service>
        <service
            android:name=".AgentService"
            android:exported="false"
            android:foregroundServiceType="specialUse">
            <property
                android:name="android.app.PROPERTY_SPECIAL_USE_FGS_SUBTYPE"
                android:value="User-initiated background AI screen automation agent" />
        </service>
"""
        txt = txt.replace("</application>", acc_block + "    </application>", 1)
    open(manifest_path, "w", encoding="utf-8").write(txt)
    print("Patched AndroidManifest.xml")

def patch_main_activity(java_dir, pkg):
    bridge_path = os.path.join(java_dir, "AgentBridge.java")
    bridge_code = f"""package {pkg};

import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.provider.Settings;
import android.webkit.JavascriptInterface;

public class AgentBridge {{
    private final Context ctx;
    public AgentBridge(Context ctx) {{ this.ctx = ctx.getApplicationContext(); }}

    @JavascriptInterface
    public String start(String goal, String apiKey, boolean vision, String model, int maxSteps) {{
        if (AgentAccessibilityService.instance == null) {{
            return "Enable Accessibility first!";
        }}
        Intent i = new Intent(ctx, AgentService.class);
        i.setAction(AgentService.ACTION_START);
        i.putExtra("goal", goal);
        i.putExtra("apiKey", apiKey);
        i.putExtra("vision", vision);
        i.putExtra("model", model);
        i.putExtra("maxSteps", maxSteps);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {{
            ctx.startForegroundService(i);
        }} else {{
            ctx.startService(i);
        }}
        return "Started!";
    }}

    @JavascriptInterface
    public String stop() {{
        Intent i = new Intent(ctx, AgentService.class);
        i.setAction(AgentService.ACTION_STOP);
        ctx.startService(i);
        return "Stopping...";
    }}

    @JavascriptInterface
    public void setThinkingLevel(String level) {{
        AgentBrain.thinkingLevel = (level == null || level.trim().isEmpty()) ? "LOW" : level.trim().toUpperCase();
    }}

    @JavascriptInterface
    public String status() {{
        return AgentService.lastStatus;
    }}

    @JavascriptInterface
    public String getHistory() {{
        return AgentMemory.getFullHistoryText(ctx);
    }}

    @JavascriptInterface
    public void clearHistory() {{
        AgentMemory.clear(ctx);
    }}

    @JavascriptInterface
    public String powerOff() {{
        Intent i = new Intent(ctx, AgentService.class);
        i.setAction(AgentService.ACTION_POWER_OFF);
        ctx.startService(i);
        return "Powered off";
    }}

    @JavascriptInterface
    public void openAccessibility() {{
        Intent i = new Intent(Settings.ACTION_ACCESSIBILITY_SETTINGS);
        i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        ctx.startActivity(i);
    }}

    @JavascriptInterface
    public void openOverlay() {{
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {{
            Intent i = new Intent(Settings.ACTION_MANAGE_OVERLAY_PERMISSION,
                    Uri.parse("package:" + ctx.getPackageName()));
            i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            ctx.startActivity(i);
        }}
    }}
}}
"""
    open(bridge_path, "w", encoding="utf-8").write(bridge_code)

    for fname in ["MainActivity.java", "MainActivity.kt"]:
        mp = find_file(os.path.dirname(os.path.dirname(java_dir)), fname)
        if mp and os.path.exists(mp):
            src = open(mp, encoding="utf-8").read()
            if "SaathiAgent" in src:
                print(fname + " already wired.")
                return
            if fname.endswith(".java"):
                if "extends BridgeActivity" in src:
                    hook = """
    @Override
    public void onResume() {
        super.onResume();
        try {
            if (getBridge() != null && getBridge().getWebView() != null) {
                getBridge().getWebView().addJavascriptInterface(new AgentBridge(this), "SaathiAgent");
            }
        } catch (Throwable ignored) {}
    }
"""
                    idx = src.rfind("}")
                    src = src[:idx] + hook + "}\n"
                    open(mp, "w", encoding="utf-8").write(src)
                    print("Wired SaathiAgent in Capacitor MainActivity.java")
                    return
                if "addJavascriptInterface" not in src and "setWebViewClient" in src:
                    src = re.sub(
                        r'(\w+)\.setWebViewClient\(',
                        r'\1.addJavascriptInterface(new AgentBridge(this), "SaathiAgent");\n        \1.setWebViewClient(',
                        src, count=1)
                    open(mp, "w", encoding="utf-8").write(src)
                    print("Wired SaathiAgent in WebView MainActivity.java")
                    return
            print(f"Found {mp} — manual WebView hook may be needed if custom.")

def main():
    app_dir = os.path.join("android", "app")
    manifest = os.path.join(app_dir, "src", "main", "AndroidManifest.xml")
    if not os.path.exists(manifest):
        print("android/ not generated yet — will apply automatically in CI.")
        return

    pkg = detect_package(manifest, app_dir)
    print("Detected package:", pkg)
    java_dir = os.path.join(app_dir, "src", "main", "java", *pkg.split("."))
    res_xml = os.path.join(app_dir, "src", "main", "res", "xml")
    os.makedirs(java_dir, exist_ok=True)
    os.makedirs(res_xml, exist_ok=True)

    for jf in ["AgentAccessibilityService.java", "AgentMemory.java", "AgentBrain.java", "FloatingHud.java", "AgentService.java"]:
        src = open(os.path.join("native-android", jf), encoding="utf-8").read().replace("__PKG__", pkg)
        open(os.path.join(java_dir, jf), "w", encoding="utf-8").write(src)
    shutil.copyfile(
        os.path.join("native-android", "agent_accessibility_config.xml"),
        os.path.join(res_xml, "agent_accessibility_config.xml"))

    patch_manifest(manifest)
    patch_main_activity(java_dir, pkg)
    print("Agent v2 applied successfully!")

if __name__ == "__main__":
    main()
