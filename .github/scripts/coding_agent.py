import json
import os
import subprocess
import sys
import urllib.request

ALLOWED_PREFIXES = (
    "native-android/",
    "agent-v2-ui.js",
    "apply_agent_v2.py",
    "app.js",
    "index.html",
    "styles.css",
    "sw.js",
    "memory-brain.js",
    "web-search.js",
    ".github/skills/",
)

MODELS = ["gemini-3.8-flash", "gemini-3.5-flash-lite", "gemini-3.6-flash"]

def is_allowed(path):
    p = path.replace("\\", "/").lstrip("./")
    if not p or ".." in p or p.startswith(".git/"):
        return False
    return any(p == pref or p.startswith(pref) for pref in ALLOWED_PREFIXES)

def list_allowed_files():
    out = []
    for root, dirs, files in os.walk("."):
        dirs[:] = [d for d in dirs if d not in (".git", "node_modules", "android")]
        for f in files:
            rel = os.path.join(root, f).replace("\\", "/").lstrip("./")
            if is_allowed(rel):
                out.append(rel)
    return sorted(out)

def call_gemini(api_key, prompt):
    last_err = None
    for model in MODELS:
        url = f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent?key={api_key}"
        body = {
            "contents": [{"role": "user", "parts": [{"text": prompt}]}],
            "generationConfig": {"temperature": 0.15, "maxOutputTokens": 4096},
        }
        req = urllib.request.Request(
            url,
            data=json.dumps(body).encode("utf-8"),
            headers={"Content-Type": "application/json"},
            method="POST",
        )
        try:
            with urllib.request.urlopen(req, timeout=45) as resp:
                data = json.loads(resp.read().decode("utf-8"))
                return data["candidates"][0]["content"]["parts"][0]["text"].strip(), model
        except Exception as e:
            last_err = f"{model}: {e}"
            print(last_err)
    return None, last_err

def extract_json(raw):
    t = raw.strip()
    if t.startswith("```"):
        lines = t.splitlines()[1:]
        if lines and lines[-1].strip().startswith("```"):
            lines = lines[:-1]
        t = "\n".join(lines).strip()
    return json.loads(t)

def run_syntax_check(path):
    if path.endswith(".py"):
        r = subprocess.run(["python3", "-m", "py_compile", path], capture_output=True, text=True)
        return r.returncode == 0, (r.stdout + r.stderr).strip() or "py_compile OK"
    if path.endswith(".js"):
        r = subprocess.run(["node", "--check", path], capture_output=True, text=True)
        return r.returncode == 0, (r.stdout + r.stderr).strip() or "node --check OK"
    return True, "No local syntax checker for this extension (verified by CI APK build)."

def main():
    goal = os.environ.get("AGENT_GOAL", "").strip()
    api_key = os.environ.get("GEMINI_API_KEY", "").strip()
    if not goal:
        print("Missing AGENT_GOAL.")
        return 1
    if not api_key:
        print("Missing GEMINI_API_KEY secret.")
        return 1

    changed_files = set()
    history = []
    max_steps = 8

    for step in range(1, max_steps + 1):
        files = list_allowed_files()
        prompt = (
            "You are Saathi Cloud Autonomous Coding Agent.\n"
            f"GOAL: {goal}\n"
            f"STEP: {step}/{max_steps}\n"
            f"EDITABLE FILES: {files}\n\n"
            "HISTORY:\n" + ("\n".join(history[-6:]) if history else "(none)") + "\n\n"
            "Return STRICT JSON ONLY (no markdown fences) for ONE action:\n"
            '1) {"action":"read_file","path":"<relpath>"}\n'
            '2) {"action":"edit_file","path":"<relpath>","search":"<unique exact snippet>","replace":"<new snippet>"}\n'
            '3) {"action":"write_file","path":"<relpath>","content":"<full file text>"}\n'
            '4) {"action":"check_file","path":"<relpath>"}\n'
            '5) {"action":"done","summary":"<short summary>"}\n'
            "Rules: Always read a file before editing it. Run check_file after editing .py/.js files. Keep changes minimal."
        )

        raw, model = call_gemini(api_key, prompt)
        if not raw:
            print(f"Step {step}: Gemini failed ({model})")
            break

        try:
            cmd = extract_json(raw)
        except Exception as e:
            history.append(f"S{step} invalid JSON ({e}) — return strict JSON only.")
            continue

        act = str(cmd.get("action", "")).lower()
        path = str(cmd.get("path", "")).strip()
        print(f"[S{step} | {model}] action={act} path={path}")

        if act == "done":
            print("DONE:", cmd.get("summary", ""))
            break

        if act == "read_file":
            if not is_allowed(path) or not os.path.exists(path):
                history.append(f"S{step} read_file failed: missing or disallowed '{path}'")
            else:
                txt = open(path, encoding="utf-8").read()
                if len(txt) > 9000:
                    txt = txt[:9000] + "\n... (truncated)"
                history.append(f"S{step} READ {path}:\n{txt}")
        elif act == "edit_file":
            if not is_allowed(path) or not os.path.exists(path):
                history.append(f"S{step} edit_file failed: missing or disallowed '{path}'")
            else:
                content = open(path, encoding="utf-8").read()
                search = str(cmd.get("search", ""))
                replace = str(cmd.get("replace", ""))
                cnt = content.count(search) if search else 0
                if cnt != 1:
                    history.append(f"S{step} edit_file failed: search matched {cnt} times in {path} (must be 1)")
                else:
                    open(path, "w", encoding="utf-8").write(content.replace(search, replace, 1))
                    changed_files.add(path)
                    history.append(f"S{step} EDITED {path} successfully.")
        elif act == "write_file":
            if not is_allowed(path):
                history.append(f"S{step} write_file failed: disallowed '{path}'")
            else:
                os.makedirs(os.path.dirname(path) or ".", exist_ok=True)
                open(path, "w", encoding="utf-8").write(str(cmd.get("content", "")))
                changed_files.add(path)
                history.append(f"S{step} WROTE {path} successfully.")
        elif act == "check_file":
            if not is_allowed(path) or not os.path.exists(path):
                history.append(f"S{step} check_file failed: missing '{path}'")
            else:
                ok, msg = run_syntax_check(path)
                history.append(f"S{step} CHECK {path} ok={ok}: {msg[:400]}")
        else:
            history.append(f"S{step} unknown action '{act}'")

    if not changed_files:
        print("No files changed — nothing to commit.")
        return 0

    short_goal = goal[:55].replace("\n", " ")
    subprocess.check_call(["git", "config", "user.name", "saathi-coding-agent[bot]"])
    subprocess.check_call(["git", "config", "user.email", "saathi-coding-agent[bot]@users.noreply.github.com"])
    for f in sorted(changed_files):
        subprocess.check_call(["git", "add", f])
    subprocess.check_call(["git", "commit", "-m", f"feat(cloud-coder): {short_goal}"])
    subprocess.check_call(["git", "push", "origin", "HEAD:main"])
    print("Committed & pushed:", sorted(changed_files))
    return 0

if __name__ == "__main__":
    sys.exit(main())
