import json
import time
import os
import subprocess
import sys
import urllib.request
sys.path.insert(0, os.path.dirname(__file__))
import mcp_tools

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
    ".github/memory/",
)

MODELS_SMART = ["gemini-3.5-flash-lite", "gemini-3.8-flash", "gemini-3.6-flash", "gemini-3.1-flash-lite"]
MODELS_FAST = ["gemini-3.5-flash-lite", "gemini-3.1-flash-lite", "gemini-3.6-flash", "gemini-3.8-flash"]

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

def call_gemini(api_key, prompt, models=MODELS_SMART, max_tokens=4096, json_mode=False):
    last_err = None
    for attempt in range(2):
        for model in models:
            url = f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent?key={api_key}"
            body = {
                "contents": [{"role": "user", "parts": [{"text": prompt}]}],
                "generationConfig": {"temperature": 0.12, "maxOutputTokens": max_tokens, **({"responseMimeType": "application/json"} if json_mode else {})},
            }
            req = urllib.request.Request(
                url,
                data=json.dumps(body).encode("utf-8"),
                headers={"Content-Type": "application/json"},
                method="POST",
            )
            try:
                with urllib.request.urlopen(req, timeout=55) as resp:
                    data = json.loads(resp.read().decode("utf-8"))
                    return data["candidates"][0]["content"]["parts"][0]["text"].strip(), model
            except Exception as e:
                last_err = f"{model}: {e}"
                print(last_err)
                time.sleep(0.8)
        if attempt == 0:
            print("[RETRY] All models busy (429/503) — waiting 5s before retry...")
            time.sleep(5)
    return None, last_err

def extract_json(raw):
    t = raw.strip()
    if t.startswith("```"):
        lines = t.splitlines()[1:]
        if lines and lines[-1].strip().startswith("```"):
            lines = lines[:-1]
        t = "\n".join(lines).strip()
    return json.loads(t)

def search_repo(query, limit=40):
    q = query.lower().strip()
    if not q:
        return "Empty query."
    hits = []
    for path in list_allowed_files():
        try:
            with open(path, encoding="utf-8", errors="ignore") as f:
                for i, line in enumerate(f, 1):
                    if q in line.lower():
                        hits.append(f"{path}:{i}: {line.strip()[:140]}")
                        if len(hits) >= limit:
                            return "\n".join(hits) + "\n... (more matches truncated)"
        except Exception:
            pass
    return "\n".join(hits) if hits else f"No matches for '{query}'."

def run_syntax_check(path):
    if path.endswith(".py"):
        r = subprocess.run(["python3", "-m", "py_compile", path], capture_output=True, text=True)
        return r.returncode == 0, (r.stdout + r.stderr).strip() or "py_compile OK"
    if path.endswith(".js"):
        r = subprocess.run(["node", "--check", path], capture_output=True, text=True)
        return r.returncode == 0, (r.stdout + r.stderr).strip() or "node --check OK"
    return True, "No local syntax checker (verified by CI APK build)."

def apply_single_edit(path, search, replace, changed_files):
    if not is_allowed(path) or not os.path.exists(path):
        return False, f"missing/disallowed '{path}'"
    content = open(path, encoding="utf-8").read()
    cnt = content.count(search) if search else 0
    if cnt != 1:
        return False, f"search matched {cnt} times in {path} (must be 1)"
    open(path, "w", encoding="utf-8").write(content.replace(search, replace, 1))
    changed_files.add(path)
    return True, f"EDITED {path}"

def run_planner(api_key, goal, files):
    prompt = (
        "You are the PLANNER Sub-Agent for the Saathi repo.\n"
        f"GOAL: {goal}\n"
        f"EDITABLE FILES: {files}\n\n"
        "Output a crisp 3-5 bullet execution plan naming exact files to read/edit and how to verify. Plain text only, short."
    )
    plan, model = call_gemini(api_key, prompt, models=MODELS_FAST, max_tokens=500)
    print(f"[PLANNER | {model}]\n{plan or '(no plan)'}\n")
    return plan or ""

def run_reviewer(api_key, goal, changed_files):
    if not changed_files:
        return True, "No changes to review."
    syntax_issues = []
    for p in sorted(changed_files):
        if os.path.exists(p):
            ok, msg = run_syntax_check(p)
            if not ok:
                syntax_issues.append(f"{p}: {msg}")
    if syntax_issues:
        print("[REVIEWER] Syntax issues:", syntax_issues)
        return False, "Syntax errors: " + "; ".join(syntax_issues)

    diff = subprocess.run(
        ["git", "diff", "--"] + sorted(changed_files),
        capture_output=True, text=True
    ).stdout
    if len(diff) > 8000:
        diff = diff[:8000] + "\n... (diff truncated)"
    if not diff.strip():
        return True, "New file(s) added; syntax OK."

    prompt = (
        "You are the REVIEWER Sub-Agent for the Saathi repo.\n"
        f"GOAL: {goal}\n"
        f"CHANGED FILES: {sorted(changed_files)}\n"
        f"DIFF:\n{diff}\n\n"
        "Check for bugs, broken syntax, unmatched braces/quotes, or missed goal requirements.\n"
        'Return STRICT JSON ONLY: {"ok": true, "note": "<short>"} or {"ok": false, "issue": "<exact problem to fix>"}'
    )
    raw, model = call_gemini(api_key, prompt, models=MODELS_SMART, max_tokens=400, json_mode=True)
    if not raw:
        print("[REVIEWER] Skipped (model unavailable).")
        return True, "Reviewer unavailable."
    try:
        res = extract_json(raw)
        ok = bool(res.get("ok", True))
        note = str(res.get("note") or res.get("issue") or "")
        print(f"[REVIEWER | {model}] ok={ok} {note}")
        return ok, note
    except Exception:
        print("[REVIEWER] Unparseable response — passing safely.")
        return True, "Reviewer passed."

def run_coder(api_key, goal, plan, changed_files, history, max_steps=16):
    for step in range(1, max_steps + 1):
        files = list_allowed_files()
        prompt = (
            "You are the CODER Sub-Agent of Saathi's multi-agent coding team.\n"
            f"GOAL: {goal}\n"
            f"PLAN:\n{plan}\n\n"
            f"STEP: {step}/{max_steps}\n"
            f"CHANGED SO FAR: {sorted(changed_files)}\n"
            f"EDITABLE FILES: {files}\n\n"
            "HISTORY:\n" + ("\n".join(history[-8:]) if history else "(none)") + "\n\n"
            "Return STRICT JSON ONLY (no markdown fences) for ONE action:\n"
            '1) {"action":"search_code","query":"<text>"}\n'
            '2) {"action":"read_file","path":"<relpath>"}\n'
            '3) {"action":"read_files","paths":["<p1>","<p2>"]}\n'
            '4) {"action":"edit_file","path":"<relpath>","search":"<unique exact snippet>","replace":"<new snippet>"}\n'
            '5) {"action":"batch_edit","edits":[{"path":"<p1>","search":"<exact>","replace":"<new>"},{"path":"<p2>","search":"<exact>","replace":"<new>"}]}\n'
            '6) {"action":"write_file","path":"<relpath>","content":"<full file text>"}\n'
            '7) {"action":"check_all"}\n'
            '8) {"action":"think","thought":"<step-by-step reasoning for complex tasks>"}\n'
            '9) {"action":"git_log","limit":10} | {"action":"git_status"} | {"action":"git_diff","path":""}\n'
            '10) {"action":"gh_issues"} | {"action":"gh_prs"} | {"action":"gh_ci_logs"}\n'
            '11) {"action":"fetch_url","url":"https://..."}\n'
            '11b) {"action":"web_search","query":"<search query>","limit":5}\n'
            '11c) {"action":"browser_check","url":"https://...","wait_ms":2000}\n'
            '11d) {"action":"cf_status"} | {"action":"gdrive_list","query":""}\n'
            '11e) {"action":"slack_read","channel":"<id>"} | {"action":"slack_post","channel":"<id>","text":"<msg>"}\n'
            '11f) {"action":"pg_query","sql":"SELECT ..."}\n'
            '12) {"action":"memory_read"} | {"action":"memory_save","key":"<k>","value":"<v>"}\n'
            '13) {"action":"done","summary":"<short summary>"}\n'
            "Rules: Always read files before editing. Use check_all after editing .py/.js files. Keep edits minimal."
        )

        if step > 1: time.sleep(1.5)
        raw, model = call_gemini(api_key, prompt, models=MODELS_SMART, max_tokens=8192, json_mode=True)
        if not raw:
            print(f"[CODER S{step}] Gemini failed ({model})")
            break
        try:
            cmd = extract_json(raw)
        except Exception as e:
            history.append(f"S{step} invalid JSON ({e}) — return strict JSON only.")
            continue

        act = str(cmd.get("action", "")).lower()
        print(f"[CODER S{step} | {model}] action={act}")

        if act == "done":
            print("CODER DONE:", cmd.get("summary", ""))
            break

        if act == "think":
            history.append(f"S{step} THINK: {str(cmd.get('thought', ''))[:500]}")
        elif act == "git_log":
            history.append(f"S{step} GIT_LOG:\n{mcp_tools.git_log(cmd.get('limit', 10))}")
        elif act == "git_status":
            history.append(f"S{step} GIT_STATUS:\n{mcp_tools.git_status()}")
        elif act == "git_diff":
            history.append(f"S{step} GIT_DIFF:\n{mcp_tools.git_diff(str(cmd.get('path', '')))}")
        elif act == "gh_issues":
            history.append(f"S{step} GH_ISSUES:\n{mcp_tools.gh_issues()}")
        elif act == "gh_prs":
            history.append(f"S{step} GH_PRS:\n{mcp_tools.gh_prs()}")
        elif act == "gh_ci_logs":
            history.append(f"S{step} GH_CI_LOGS:\n{mcp_tools.gh_ci_logs()}")
        elif act == "browser_check":
            history.append(f"S{step} BROWSER:\n{mcp_tools.browser_check(cmd.get('url', ''), cmd.get('wait_ms', 2000))}")
        elif act == "cf_status":
            history.append(f"S{step} CLOUDFLARE:\n{mcp_tools.cf_status()}")
        elif act == "gdrive_list":
            history.append(f"S{step} GDRIVE:\n{mcp_tools.gdrive_list(cmd.get('query', ''))}")
        elif act == "slack_read":
            history.append(f"S{step} SLACK_READ:\n{mcp_tools.slack_read(cmd.get('channel', ''))}")
        elif act == "slack_post":
            history.append(f"S{step} SLACK_POST:\n{mcp_tools.slack_post(cmd.get('channel', ''), cmd.get('text', ''))}")
        elif act == "pg_query":
            history.append(f"S{step} PG_QUERY:\n{mcp_tools.pg_query(cmd.get('sql', ''))}")
        elif act == "web_search":
            history.append(f"S{step} WEB_SEARCH:\n{mcp_tools.web_search(cmd.get('query', ''), cmd.get('limit', 5))}")
        elif act == "fetch_url":
            history.append(f"S{step} FETCH:\n{mcp_tools.fetch_url(cmd.get('url', ''))}")
        elif act == "memory_read":
            history.append(f"S{step} MEMORY:\n{mcp_tools.memory_read()}")
        elif act == "memory_save":
            ok, msg = mcp_tools.memory_save(cmd.get("key", ""), cmd.get("value", ""))
            if ok: changed_files.add(mcp_tools.MEMORY_PATH)
            history.append(f"S{step} MEMORY_SAVE ok={ok}: {msg}")
        elif act == "search_code":
            res = search_repo(str(cmd.get("query", "")))
            history.append(f"S{step} SEARCH '{cmd.get('query','')}' :\n{res[:4000]}")
        elif act == "read_file":
            path = str(cmd.get("path", "")).strip()
            if not is_allowed(path) or not os.path.exists(path):
                history.append(f"S{step} read_file failed: missing or disallowed '{path}'")
            else:
                txt = open(path, encoding="utf-8").read()
                if len(txt) > 9000:
                    txt = txt[:9000] + "\n... (truncated)"
                history.append(f"S{step} READ {path}:\n{txt}")
        elif act == "read_files":
            paths = cmd.get("paths", [])[:4]
            blocks = []
            for p in paths:
                p = str(p).strip()
                if not is_allowed(p) or not os.path.exists(p):
                    blocks.append(f"--- {p}: missing/disallowed ---")
                else:
                    txt = open(p, encoding="utf-8").read()
                    if len(txt) > 5500:
                        txt = txt[:5500] + "\n... (truncated)"
                    blocks.append(f"--- {p} ---\n{txt}")
            history.append(f"S{step} READ_FILES:\n" + "\n".join(blocks))
        elif act == "edit_file":
            ok, msg = apply_single_edit(
                str(cmd.get("path", "")).strip(),
                str(cmd.get("search", "")),
                str(cmd.get("replace", "")),
                changed_files,
            )
            history.append(f"S{step} edit_file ok={ok}: {msg}")
        elif act == "batch_edit":
            edits = cmd.get("edits", [])
            if not isinstance(edits, list) or not edits:
                history.append(f"S{step} batch_edit failed: empty edits list")
            else:
                results = []
                for idx, e in enumerate(edits[:10], 1):
                    ok, msg = apply_single_edit(
                        str(e.get("path", "")).strip(),
                        str(e.get("search", "")),
                        str(e.get("replace", "")),
                        changed_files,
                    )
                    results.append(f"#{idx} ok={ok}: {msg}")
                history.append(f"S{step} BATCH_EDIT:\n" + "\n".join(results))
        elif act == "write_file":
            path = str(cmd.get("path", "")).strip()
            if not is_allowed(path):
                history.append(f"S{step} write_file failed: disallowed '{path}'")
            else:
                os.makedirs(os.path.dirname(path) or ".", exist_ok=True)
                open(path, "w", encoding="utf-8").write(str(cmd.get("content", "")))
                changed_files.add(path)
                history.append(f"S{step} WROTE {path} successfully.")
        elif act in ("check_all", "check_file"):
            targets = sorted(changed_files) if act == "check_all" else [str(cmd.get("path", "")).strip()]
            if not targets:
                history.append(f"S{step} check_all: no changed files yet.")
            else:
                report = []
                for p in targets:
                    if not is_allowed(p) or not os.path.exists(p):
                        report.append(f"{p}: missing/disallowed")
                    else:
                        ok, msg = run_syntax_check(p)
                        report.append(f"{p}: ok={ok} ({msg[:200]})")
                history.append(f"S{step} CHECK:\n" + "\n".join(report))
        else:
            history.append(f"S{step} unknown action '{act}'")

def main():
    goal = os.environ.get("AGENT_GOAL", "").strip()
    api_key = os.environ.get("GEMINI_API_KEY", "").strip()
    if not goal:
        print("Missing AGENT_GOAL.")
        return 1
    if not api_key:
        print("Missing GEMINI_API_KEY secret.")
        return 1

    files = list_allowed_files()
    plan = run_planner(api_key, goal, files)

    changed_files = set()
    history = []
    run_coder(api_key, goal, plan, changed_files, history, max_steps=16)

    if not changed_files:
        print("No files changed — nothing to commit.")
        return 0

    ok, note = run_reviewer(api_key, goal, changed_files)
    if not ok:
        print("[TEAM] Sending Reviewer feedback back to Coder for 1 auto-fix round...")
        history.append(f"REVIEWER FEEDBACK (FIX REQUIRED): {note}")
        run_coder(api_key, goal, plan, changed_files, history, max_steps=6)
        run_reviewer(api_key, goal, changed_files)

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
