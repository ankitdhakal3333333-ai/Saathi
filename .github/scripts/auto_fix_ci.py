import json
import os
import subprocess
import sys
import urllib.request

ALLOWED_PREFIXES = (
    "native-android/",
    "agent-v2-ui.js",
    "apply_agent_v2.py",
    ".github/workflows/build-apk.yml",
    "app.js",
    "index.html",
    "styles.css",
)

def is_allowed(path):
    p = path.replace("\\", "/").lstrip("./")
    if ".." in p:
        return False
    return any(p == pref or p.startswith(pref) for pref in ALLOWED_PREFIXES)

def call_gemini(api_key, prompt):
    models = ["gemini-3.8-flash", "gemini-3.5-flash-lite", "gemini-3.6-flash"]
    for model in models:
        url = f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent?key={api_key}"
        body = {
            "contents": [{"role": "user", "parts": [{"text": prompt}]}],
            "generationConfig": {"temperature": 0.1, "maxOutputTokens": 1200},
        }
        req = urllib.request.Request(
            url,
            data=json.dumps(body).encode("utf-8"),
            headers={"Content-Type": "application/json"},
            method="POST",
        )
        try:
            with urllib.request.urlopen(req, timeout=30) as resp:
                data = json.loads(resp.read().decode("utf-8"))
                txt = data["candidates"][0]["content"]["parts"][0]["text"].strip()
                return txt, model
        except Exception as e:
            print(f"Model {model} failed: {e}")
    return None, None

def main():
    api_key = os.environ.get("GEMINI_API_KEY", "").strip()
    run_id = os.environ.get("FAILED_RUN_ID", "").strip()
    if not api_key:
        print("GEMINI_API_KEY secret not set — skipping auto-fix.")
        return 0
    if not run_id:
        print("Missing FAILED_RUN_ID — skipping.")
        return 0

    head_msg = subprocess.check_output(
        ["git", "log", "-1", "--pretty=%s"], text=True
    ).strip()
    if head_msg.startswith("fix(auto-ci):"):
        print("Last commit was already fix(auto-ci): — anti-loop guard triggered, skipping.")
        return 0

    log_proc = subprocess.run(
        ["gh", "run", "view", run_id, "--log-failed"],
        text=True, capture_output=True
    )
    log_tail = "\n".join((log_proc.stdout or log_proc.stderr).splitlines()[-120:])
    if not log_tail.strip():
        print("Empty failed log — skipping.")
        return 0

    # List allowed existing files so model knows exact paths
    files = []
    for root, _, fnames in os.walk("."):
        if "/.git" in root or root.startswith("./.git"):
            continue
        for f in fnames:
            rel = os.path.join(root, f).lstrip("./")
            if is_allowed(rel):
                files.append(rel)

    prompt = (
        "You are an autonomous CI Auto-Fix engineer for the Saathi Android repo.\n"
        "Analyze the failed GitHub Actions log below and propose ONE minimal, exact search/replace fix.\n"
        f"Editable files: {files}\n\n"
        "FAILED LOG (tail):\n"
        f"{log_tail}\n\n"
        "Respond with STRICT JSON ONLY (no markdown fences):\n"
        '{"file": "<exact relative path>", "reason": "<short 5-8 word reason>", "search": "<exact existing snippet to match uniquely>", "replace": "<fixed replacement snippet>"}\n'
        'If the failure cannot be safely fixed with one edit, respond: {"skip": true, "reason": "..."}'
    )

    raw, model = call_gemini(api_key, prompt)
    if not raw:
        print("No model response — skipping.")
        return 0

    cleaned = raw.strip()
    if cleaned.startswith("```"):
        cleaned = "\n".join(cleaned.splitlines()[1:])
        if cleaned.endswith("```"):
            cleaned = "\n".join(cleaned.splitlines()[:-1])
    cleaned = cleaned.strip()

    try:
        patch = json.loads(cleaned)
    except Exception as e:
        print(f"Bad JSON from {model}: {e}\n{cleaned[:400]}")
        return 0

    if patch.get("skip"):
        print(f"AI skipped auto-fix: {patch.get('reason')}")
        return 0

    target = str(patch.get("file", "")).strip()
    search = str(patch.get("search", ""))
    replace = str(patch.get("replace", ""))
    reason = str(patch.get("reason", "fix build failure")).strip()[:60]

    if not target or not is_allowed(target) or not os.path.exists(target):
        print(f"Disallowed or missing file: {target}")
        return 0
    if not search or search == replace:
        print("Empty or no-op patch — skipping.")
        return 0

    content = open(target, encoding="utf-8").read()
    count = content.count(search)
    if count != 1:
        print(f"Search snippet matched {count} times in {target} (must be 1) — skipping safely.")
        return 0

    open(target, "w", encoding="utf-8").write(content.replace(search, replace, 1))
    print(f"Applied fix by {model} to {target}: {reason}")

    subprocess.check_call(["git", "config", "user.name", "saathi-auto-ci[bot]"])
    subprocess.check_call(["git", "config", "user.email", "saathi-auto-ci[bot]@users.noreply.github.com"])
    subprocess.check_call(["git", "add", target])
    subprocess.check_call(["git", "commit", "-m", f"fix(auto-ci): {reason}"])
    subprocess.check_call(["git", "push", "origin", "HEAD:main"])
    print("Committed and pushed auto-fix!")
    return 0

if __name__ == "__main__":
    sys.exit(main())
