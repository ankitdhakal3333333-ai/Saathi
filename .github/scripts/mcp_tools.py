import html
import json
import os
import re
import subprocess
import urllib.request

MEMORY_PATH = ".github/memory/facts.json"

def _run(cmd, timeout=20):
    try:
        r = subprocess.run(cmd, capture_output=True, text=True, timeout=timeout)
        out = (r.stdout + ("\n" + r.stderr if r.stderr else "")).strip()
        return out[:4500] if out else "(empty output)"
    except Exception as e:
        return f"error: {e}"

# --- Git MCP-style tools ---
def git_status():
    return _run(["git", "status", "-s"])

def git_log(limit=10):
    n = max(1, min(int(limit or 10), 25))
    return _run(["git", "log", f"-n{n}", "--oneline", "--decorate"])

def git_diff(path=""):
    cmd = ["git", "diff"]
    if path and ".." not in path:
        cmd.extend(["--", path])
    return _run(cmd)

# --- GitHub MCP-style tools (uses built-in GH_TOKEN) ---
def gh_issues(limit=10):
    n = max(1, min(int(limit or 10), 20))
    return _run(["gh", "issue", "list", "-L", str(n), "--state", "all"])

def gh_prs(limit=10):
    n = max(1, min(int(limit or 10), 20))
    return _run(["gh", "pr", "list", "-L", str(n), "--state", "all"])

def gh_ci_logs(limit=5):
    n = max(1, min(int(limit or 5), 10))
    return _run(["gh", "run", "list", "-L", str(n)])

# --- Fetch MCP-style tool (no API key) ---
def fetch_url(url, max_chars=4000):
    u = str(url or "").strip()
    if not (u.startswith("https://") or u.startswith("http://")):
        return "error: only http/https URLs allowed"
    if "169.254.169.254" in u or "localhost" in u or "127.0.0.1" in u:
        return "error: blocked local/metadata URL"
    try:
        req = urllib.request.Request(u, headers={"User-Agent": "SaathiAgent/2.0"})
        with urllib.request.urlopen(req, timeout=15) as resp:
            ctype = resp.headers.get("Content-Type", "")
            raw = resp.read(200_000).decode("utf-8", errors="ignore")
        if "html" in ctype.lower() or "<html" in raw[:300].lower():
            raw = re.sub(r"(?is)<(script|style).*?>.*?</\1>", " ", raw)
            raw = re.sub(r"(?s)<[^>]+>", " ", raw)
            raw = html.unescape(raw)
        text = re.sub(r"\s+", " ", raw).strip()
        return text[:max_chars] if text else "(empty page)"
    except Exception as e:
        return f"fetch error: {e}"

# --- Persistent Memory MCP-style tools ---
def _load_memory():
    if not os.path.exists(MEMORY_PATH):
        return {}
    try:
        return json.load(open(MEMORY_PATH, encoding="utf-8"))
    except Exception:
        return {}

def memory_read():
    data = _load_memory()
    return json.dumps(data, ensure_ascii=False, indent=2) if data else "(memory empty)"

def memory_save(key, value):
    k = str(key or "").strip()[:60]
    v = str(value or "").strip()[:300]
    if not k or not v:
        return False, "key and value required"
    os.makedirs(os.path.dirname(MEMORY_PATH), exist_ok=True)
    data = _load_memory()
    data[k] = v
    if len(data) > 50:
        for old_k in list(data.keys())[:-50]:
            data.pop(old_k, None)
    with open(MEMORY_PATH, "w", encoding="utf-8") as f:
        json.dump(data, f, ensure_ascii=False, indent=2)
    return True, f"Saved memory '{k}'"
