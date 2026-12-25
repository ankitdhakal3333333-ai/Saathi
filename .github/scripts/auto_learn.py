import json, os, urllib.request, urllib.error
from datetime import datetime, timezone
from pathlib import Path

API_KEY = os.environ.get("GEMINI_API_KEY", "").strip()
if not API_KEY:
    print("ERROR: GEMINI_API_KEY secret is not set.")
    raise SystemExit(1)

def pick_models():
    env_model = os.environ.get("GEMINI_MODEL", "").strip()
    if env_model:
        return [env_model]
    try:
        url = f"https://generativelanguage.googleapis.com/v1beta/models?key={API_KEY}"
        with urllib.request.urlopen(url, timeout=20) as resp:
            items = json.loads(resp.read().decode("utf-8")).get("models", [])
        usable = [
            m["name"].replace("models/", "")
            for m in items
            if "generateContent" in m.get("supportedGenerationMethods", [])
            and "gemini" in m.get("name", "")
            and "flash" in m.get("name", "")
        ]
        usable.sort(key=lambda n: ("lite" not in n, "preview" in n, "exp" in n, n))
        if usable:
            return usable[:8]
    except Exception as e:
        print(f"WARN: could not list models: {e}")
    return ["gemini-flash-lite-latest", "gemini-2.5-flash-lite", "gemini-2.0-flash-lite", "gemini-flash-latest"]

cfg_path = Path("config.json")
cfg = json.loads(cfg_path.read_text(encoding="utf-8")) if cfg_path.exists() else {}
topics = cfg.get("autoLearn", {}).get("topics", ["Android app development", "Termux automation", "Python scripting", "Gemini AI agents"])

mem_path = Path("memory.json")
memories = json.loads(mem_path.read_text(encoding="utf-8")) if mem_path.exists() else []
if not isinstance(memories, list):
    memories = []

prompt = (
    "Give 3 short, practical, accurate daily learning tips (1 sentence each) covering these topics: "
    + ", ".join(topics)
    + ". Return ONLY a JSON array of 3 strings. No markdown, no extra text."
)
payload = json.dumps({"contents": [{"parts": [{"text": prompt}]}]}).encode("utf-8")

data = None
last_err = None
for model in pick_models():
    print(f"Trying model: {model}")
    url = f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent?key={API_KEY}"
    req = urllib.request.Request(url, data=payload, headers={"Content-Type": "application/json"}, method="POST")
    try:
        with urllib.request.urlopen(req, timeout=30) as resp:
            data = json.loads(resp.read().decode("utf-8"))
        print(f"SUCCESS with model: {model}")
        break
    except urllib.error.HTTPError as e:
        body = e.read().decode("utf-8", errors="ignore")
        print(f"Model {model} failed ({e.code}): {body[:200]}")
        last_err = e

if data is None:
    raise SystemExit(f"All models failed: {last_err}")

text = data["candidates"][0]["content"]["parts"][0]["text"].strip()
if text.startswith("```"):
    text = text.strip("`").replace("json", "", 1).strip()

tips = json.loads(text)
today = datetime.now(timezone.utc).strftime("%Y-%m-%d")

existing = {m.get("text", "") for m in memories}
added = 0
for tip in tips:
    tip = str(tip).strip()
    if tip and tip not in existing:
        memories.insert(0, {"date": today, "category": "auto-learn", "text": tip})
        existing.add(tip)
        added += 1

memories = memories[:100]
mem_path.write_text(json.dumps(memories, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
print(f"OK: Added {added} new daily learnings (total: {len(memories)})")
