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


def patch_gradle_okhttp(app_dir):
    for gname in ["build.gradle", "build.gradle.kts"]:
        gp = os.path.join(app_dir, gname)
        if not os.path.exists(gp):
            continue
        txt = open(gp, encoding="utf-8").read()
        if "okhttp3:okhttp" in txt:
            return
        dep_line = '    implementation("com.squareup.okhttp3:okhttp:4.12.0")\n' if gname.endswith(".kts") else "    implementation 'com.squareup.okhttp3:okhttp:4.12.0'\n"
        if "dependencies {" in txt:
            txt = txt.replace("dependencies {\n", "dependencies {\n" + dep_line, 1)
            open(gp, "w", encoding="utf-8").write(txt)
            print("Added OkHttp dependency to", gname)
            return



def patch_ndk_cv(app_dir, pkg):
    src_cpp = os.path.join("native-android", "cpp")
    if not os.path.isdir(src_cpp):
        return
    dst_cpp = os.path.join(app_dir, "src", "main", "cpp")
    os.makedirs(dst_cpp, exist_ok=True)
    jni_pkg = pkg.replace("_", "_1").replace(".", "_")
    for fn in os.listdir(src_cpp):
        fp = os.path.join(src_cpp, fn)
        if os.path.isfile(fp):
            data = open(fp).read().replace("__JNI_PKG__", jni_pkg)
            open(os.path.join(dst_cpp, fn), "w").write(data)
    for gname in ("build.gradle", "build.gradle.kts"):
        gp = os.path.join(app_dir, gname)
        if not os.path.isfile(gp):
            continue
        txt = open(gp).read()
        if "saathi_cv" in txt or "CMakeLists.txt" in txt:
            continue
        if gname.endswith(".kts"):
            block = '    externalNativeBuild {\n        cmake {\n            path = file("src/main/cpp/CMakeLists.txt")\n        }\n    }\n'
        else:
            block = '    externalNativeBuild {\n        cmake {\n            path file("src/main/cpp/CMakeLists.txt")\n        }\n    }\n'
        if "android {" in txt:
            txt = txt.replace("android {", "android {\n" + block, 1)
            open(gp, "w").write(txt)
            print("OK patched CMake NDK in " + gp)

def patch_gradle_shizuku(app_dir):
    for name in ["build.gradle", "build.gradle.kts"]:
        gp = os.path.join(app_dir, name)
        if not os.path.exists(gp):
            continue
        txt = open(gp, encoding="utf-8").read()
        if "dev.rikka.shizuku:api" in txt:
            return
        if name.endswith(".kts"):
            deps = '    implementation("dev.rikka.shizuku:api:13.1.5")\n    implementation("dev.rikka.shizuku:provider:13.1.5")\n    implementation("com.google.mlkit:text-recognition:16.0.1")\n'
        else:
            deps = '    implementation "dev.rikka.shizuku:api:13.1.5"\n    implementation "dev.rikka.shizuku:provider:13.1.5"\n    implementation "com.google.mlkit:text-recognition:16.0.1"\n'
        if "dependencies {" in txt:
            txt = txt.replace("dependencies {", "dependencies {\n" + deps, 1)
            open(gp, "w", encoding="utf-8").write(txt)
            print("OK patched Shizuku deps in " + gp)
            return


def bump_min_sdk(app_dir):
    root_dir = os.path.dirname(app_dir)
    for path in [
        os.path.join(root_dir, "variables.gradle"),
        os.path.join(app_dir, "build.gradle"),
        os.path.join(app_dir, "build.gradle.kts"),
    ]:
        if not os.path.exists(path):
            continue
        txt = open(path, encoding="utf-8").read()
        new_txt = re.sub(r'(minSdk(?:Version)?\s*[= ]\s*)2[0123]\b', r'\g<1>24', txt)
        if new_txt != txt:
            open(path, "w", encoding="utf-8").write(new_txt)
            print("OK bumped minSdk to 23 in " + path)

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
        "android.permission.FOREGROUND_SERVICE_MEDIA_PROJECTION",
        "android.permission.FOREGROUND_SERVICE_MICROPHONE",
    ]
    for p in perms:
        if p not in txt:
            txt = re.sub(r'(<manifest[^>]*>)',
                         rf'\1\n    <uses-permission android:name="{p}" />', txt, count=1)

    if "rikka.shizuku.ShizukuProvider" not in txt:
        shizuku_provider = """
        <provider
            android:name="rikka.shizuku.ShizukuProvider"
            android:authorities="${applicationId}.shizuku"
            android:multiprocess="false"
            android:enabled="true"
            android:exported="true"
            android:permission="android.permission.INTERACT_ACROSS_USERS_FULL" />
"""
        txt = txt.replace("</application>", shizuku_provider + "\n    </application>", 1)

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
        txt = txt.replace("</application>", acc_block + """        <service
            android:name=".LiveScreenService"
            android:exported="false"
            android:foregroundServiceType="mediaProjection|microphone" />
""" + "    </application>", 1)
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
        if (!ShizukuBridge.isReady()) {{
            if (ShizukuBridge.isInstalled()) {{ ShizukuBridge.requestPermission(); }}
            return ShizukuBridge.statusText();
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

    public static android.app.Activity currentActivity = null;
    public static String pendingLiveKey = "";
    public static String pendingLiveThink = "LOW";
    public static final int REQ_MEDIA_PROJECTION = 9412;

    @JavascriptInterface
    public String startLive(String apiKey, String thinkLevel) {{
        if (currentActivity == null) return "Open app screen first.";
        if (apiKey == null || apiKey.trim().isEmpty()) return "Enter Gemini API key first.";
        pendingLiveKey = apiKey.trim();
        pendingLiveThink = (thinkLevel == null || thinkLevel.trim().isEmpty()) ? "LOW" : thinkLevel.trim().toUpperCase();
        if (ShizukuBridge.isReady()) {{
            Intent i = new Intent(ctx, LiveScreenService.class);
            i.setAction(LiveScreenService.ACTION_START);
            i.putExtra("apiKey", pendingLiveKey);
            i.putExtra("thinkLevel", pendingLiveThink);
            i.putExtra("resultCode", 0);
            if (android.os.Build.VERSION.SDK_INT >= 26) ctx.startForegroundService(i);
            else ctx.startService(i);
            return "Starting Live with ⚡ Shizuku (no popup)...";
        }}
        android.media.projection.MediaProjectionManager mpm =
                (android.media.projection.MediaProjectionManager) currentActivity.getSystemService(Context.MEDIA_PROJECTION_SERVICE);
        if (mpm == null) return "MediaProjection unavailable.";
        currentActivity.startActivityForResult(mpm.createScreenCaptureIntent(), REQ_MEDIA_PROJECTION);
        return "Tap 'Start now' on screen capture popup...";
    }}

    @JavascriptInterface
    public String stopLive() {{
        Intent i = new Intent(ctx, LiveScreenService.class);
        i.setAction(LiveScreenService.ACTION_STOP);
        ctx.startService(i);
        return "Stopping Live...";
    }}

    @JavascriptInterface
    public String liveStatus() {{
        return LiveScreenService.lastStatus;
    }}

    public static void handleActivityResult(Context c, int reqCode, int resCode, Intent data) {{
        if (reqCode != REQ_MEDIA_PROJECTION) return;
        if (resCode != android.app.Activity.RESULT_OK || data == null) {{
            LiveScreenService.lastStatus = "Screen capture cancelled";
            return;
        }}
        Intent i = new Intent(c, LiveScreenService.class);
        i.setAction(LiveScreenService.ACTION_START);
        i.putExtra("apiKey", pendingLiveKey);
        i.putExtra("thinkLevel", pendingLiveThink);
        i.putExtra("resultCode", resCode);
        i.putExtra("data", data);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) c.startForegroundService(i);
        else c.startService(i);
    }}

    @JavascriptInterface
    public String requestShizuku() {{
        return ShizukuBridge.requestPermission();
    }}

    @JavascriptInterface
    public String setGameVision(boolean on) {{
        GameVisionEngine.setEnabled(on);
        return on ? "🎮 Game Vision ON (10 modules)" : "Game Vision OFF";
    }}

    @JavascriptInterface
    public String gameVisionStatus() {{
        return GameVisionEngine.isEnabled() ? "ON" : "OFF";
    }}

    @JavascriptInterface
    public String gameSessionSummary() {{
        return GameVisionEngine.getSessionSummary();
    }}

    public String shizukuStatus() {{
        return ShizukuBridge.statusText();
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
    protected void onActivityResult(int requestCode, int resultCode, android.content.Intent data) {
        super.onActivityResult(requestCode, resultCode, data);
        AgentBridge.handleActivityResult(this, requestCode, resultCode, data);
    }

    @Override
    public void onResume() {
        super.onResume();
        try {
            if (getBridge() != null && getBridge().getWebView() != null) {
                AgentBridge.currentActivity = this;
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

    for jf in ["AgentAccessibilityService.java", "AgentMemory.java", "AgentBrain.java", "FloatingHud.java", "AgentService.java", "ShizukuBridge.java", "LiveScreenService.java"]:
        src = open(os.path.join("native-android", jf), encoding="utf-8").read().replace("__PKG__", pkg)
        open(os.path.join(java_dir, jf), "w", encoding="utf-8").write(src)
    shutil.copyfile(
        os.path.join("native-android", "agent_accessibility_config.xml"),
        os.path.join(res_xml, "agent_accessibility_config.xml"))

    patch_gradle_okhttp(app_dir)
    bump_min_sdk(app_dir)

    # auto_copy_all_native_java
    for fn in os.listdir("native-android"):
        if fn.endswith(".java"):
            src_j = os.path.join("native-android", fn)
            dst_j = os.path.join(java_dir, fn)
            if not os.path.isfile(dst_j):
                open(dst_j, "w").write(open(src_j).read().replace("__PKG__", pkg))
                print("Copied " + fn)

    patch_gradle_shizuku(app_dir)
    patch_ndk_cv(app_dir, pkg)
    patch_manifest(manifest)
    patch_main_activity(java_dir, pkg)
    print("Agent v2 applied successfully!")

if __name__ == "__main__":
    main()
