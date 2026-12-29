import html
import json
import os
import re
import subprocess
import urllib.parse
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

# --- Web Search MCP-style tool (Brave API + free DuckDuckGo fallback) ---
def web_search(query, limit=5):
    q = str(query or "").strip()
    if not q:
        return "error: empty query"
    n = max(1, min(int(limit or 5), 8))
    brave_key = os.environ.get("BRAVE_API_KEY", "").strip()
    if brave_key:
        try:
            url = f"https://api.search.brave.com/res/v1/web/search?q={urllib.parse.quote(q)}&count={n}"
            req = urllib.request.Request(url, headers={
                "Accept": "application/json",
                "X-Subscription-Token": brave_key,
                "User-Agent": "SaathiAgent/2.0",
            })
            with urllib.request.urlopen(req, timeout=15) as resp:
                data = json.loads(resp.read().decode("utf-8"))
            items = data.get("web", {}).get("results", [])[:n]
            if items:
                out = [f"{i}. {it.get('title','')} — {it.get('url','')}\n   {it.get('description','')[:180]}"
                       for i, it in enumerate(items, 1)]
                return "[Brave Search]\n" + "\n".join(out)
        except Exception as e:
            print(f"Brave search failed, falling back: {e}")

    # Zero-key DuckDuckGo HTML fallback
    try:
        url = f"https://html.duckduckgo.com/html/?q={urllib.parse.quote(q)}"
        req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0 SaathiAgent/2.0"})
        with urllib.request.urlopen(req, timeout=15) as resp:
            raw = resp.read(250_000).decode("utf-8", errors="ignore")
        matches = re.findall(r'<a[^>]*class="result__a"[^>]*href="([^"]+)"[^>]*>(.*?)</a>', raw, re.S)
        snippets = re.findall(r'<a[^>]*class="result__snippet"[^>]*>(.*?)</a>|<div[^>]*class="result__snippet"[^>]*>(.*?)</div>', raw, re.S)
        out = []
        for idx, (href, title_html) in enumerate(matches[:n], 1):
            title = html.unescape(re.sub(r"<[^>]+>", "", title_html)).strip()
            snip = ""
            if idx - 1 < len(snippets):
                raw_s = snippets[idx - 1][0] or snippets[idx - 1][1]
                snip = html.unescape(re.sub(r"<[^>]+>", "", raw_s)).strip()[:180]
            out.append(f"{idx}. {title} — {href}\n   {snip}")
        return ("[Web Search]\n" + "\n".join(out)) if out else f"No web results for '{q}'."
    except Exception as e:
        return f"search error: {e}"

# --- Step 3: Browser Automation (Playwright/Chromium headless) ---
def browser_check(url, wait_ms=2000):
    u = str(url or "").strip()
    if not (u.startswith("https://") or u.startswith("http://")):
        return "error: only http/https URLs allowed"
    if "169.254.169.254" in u or "localhost" in u or "127.0.0.1" in u:
        return "error: blocked local/metadata URL"
    try:
        from playwright.sync_api import sync_playwright
    except Exception:
        return "Browser tool not enabled in this run. Re-run workflow with enable_browser=true (or use fetch_url)."
    try:
        ms = max(300, min(int(wait_ms or 2000), 8000))
        with sync_playwright() as p:
            browser = p.chromium.launch(headless=True)
            page = browser.new_page()
            errors = []
            page.on("pageerror", lambda e: errors.append(str(e)))
            page.on("console", lambda m: errors.append(m.text) if m.type == "error" else None)
            page.goto(u, timeout=20000, wait_until="domcontentloaded")
            page.wait_for_timeout(ms)
            title = page.title()
            body = page.inner_text("body")[:2500]
            browser.close()
        return f"TITLE: {title}\nERRORS: {errors[:8]}\nTEXT:\n{body}"
    except Exception as e:
        return f"browser error: {e}"

# --- Step 3: Cloudflare Workers & Pages ---
def cf_status():
    token = os.environ.get("CLOUDFLARE_API_TOKEN", "").strip()
    acc = os.environ.get("CLOUDFLARE_ACCOUNT_ID", "").strip()
    if not token or not acc:
        return "Cloudflare not configured (add CLOUDFLARE_API_TOKEN and CLOUDFLARE_ACCOUNT_ID in repo Secrets)."
    out = []
    for label, ep in [
        ("Workers", f"https://api.cloudflare.com/client/v4/accounts/{acc}/workers/scripts"),
        ("Pages", f"https://api.cloudflare.com/client/v4/accounts/{acc}/pages/projects"),
    ]:
        try:
            req = urllib.request.Request(ep, headers={
                "Authorization": f"Bearer {token}",
                "Content-Type": "application/json",
            })
            with urllib.request.urlopen(req, timeout=15) as resp:
                data = json.loads(resp.read().decode("utf-8"))
            names = [it.get("id") or it.get("name", "?") for it in data.get("result", [])[:15]]
            out.append(f"{label}: {names}")
        except Exception as e:
            out.append(f"{label} error: {e}")
    return "\n".join(out)

# --- Step 4: Google Drive (Drive API v3) ---
def gdrive_list(query="", limit=10):
    token = os.environ.get("GOOGLE_DRIVE_TOKEN", "").strip()
    if not token:
        return "Google Drive not configured (add GOOGLE_DRIVE_TOKEN OAuth bearer token in repo Secrets)."
    n = max(1, min(int(limit or 10), 20))
    q_param = f"&q={urllib.parse.quote(str(query))}" if str(query or "").strip() else ""
    url = f"https://www.googleapis.com/drive/v3/files?pageSize={n}&fields=files(id,name,mimeType){q_param}"
    try:
        req = urllib.request.Request(url, headers={"Authorization": f"Bearer {token}"})
        with urllib.request.urlopen(req, timeout=15) as resp:
            data = json.loads(resp.read().decode("utf-8"))
        files = data.get("files", [])
        if not files:
            return "(no Drive files found)"
        return "\n".join(f"- {f.get('name')} ({f.get('id')}) [{f.get('mimeType')}]" for f in files)
    except Exception as e:
        return f"gdrive error: {e}"

# --- Step 4: Slack Web API ---
def slack_post(channel, text):
    token = os.environ.get("SLACK_BOT_TOKEN", "").strip()
    if not token:
        return "Slack not configured (add SLACK_BOT_TOKEN in repo Secrets)."
    ch, msg = str(channel or "").strip(), str(text or "").strip()
    if not ch or not msg:
        return "error: channel and text required"
    try:
        body = json.dumps({"channel": ch, "text": msg[:2000]}).encode("utf-8")
        req = urllib.request.Request(
            "https://slack.com/api/chat.postMessage",
            data=body,
            headers={"Authorization": f"Bearer {token}", "Content-Type": "application/json"},
            method="POST",
        )
        with urllib.request.urlopen(req, timeout=15) as resp:
            data = json.loads(resp.read().decode("utf-8"))
        return "Slack sent OK" if data.get("ok") else f"Slack error: {data.get('error')}"
    except Exception as e:
        return f"slack error: {e}"

def slack_read(channel, limit=5):
    token = os.environ.get("SLACK_BOT_TOKEN", "").strip()
    if not token:
        return "Slack not configured (add SLACK_BOT_TOKEN in repo Secrets)."
    ch = str(channel or "").strip()
    if not ch:
        return "error: channel required"
    n = max(1, min(int(limit or 5), 15))
    try:
        url = f"https://slack.com/api/conversations.history?channel={urllib.parse.quote(ch)}&limit={n}"
        req = urllib.request.Request(url, headers={"Authorization": f"Bearer {token}"})
        with urllib.request.urlopen(req, timeout=15) as resp:
            data = json.loads(resp.read().decode("utf-8"))
        if not data.get("ok"):
            return f"Slack error: {data.get('error')}"
        msgs = data.get("messages", [])
        return "\n".join(f"- {m.get('text','')[:200]}" for m in msgs) or "(no messages)"
    except Exception as e:
        return f"slack error: {e}"

# --- Step 4: PostgreSQL (safe read-only SELECT) ---
def pg_query(sql):
    db_url = os.environ.get("POSTGRES_URL", "").strip()
    if not db_url:
        return "PostgreSQL not configured (add POSTGRES_URL in repo Secrets)."
    q = str(sql or "").strip()
    q_low = q.lower().lstrip("(")
    if not (q_low.startswith("select") or q_low.startswith("with") or q_low.startswith("explain")):
        return "error: only read-only SELECT/WITH/EXPLAIN queries allowed"
    return _run(["psql", db_url, "-c", q], timeout=20)
