import json, os, urllib.request
from datetime import datetime, timezone
from pathlib import Path

API_KEY = os.environ.get("GEMINI_API_KEY", "").strip()
MODEL = os.environ.get("GEMINI_MODEL", "gemini-2.5-flash").strip()

if not API_KEY:
    print("ERROR: GEMINI_API_KEY secret is not set.")
    raise SystemExit(1)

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

url = f"https://generativelanguage.googleapis.com/v1beta/models/{MODEL}:generateContent?key={API_KEY}"
payload = json.dumps({"contents": [{"parts": [{"text": prompt}]}]}).encode("utf-8")
req = urllib.request.Request(url, data=payload, headers={"Content-Type": "application/json"}, method="POST")

with urllib.request.urlopen(req, timeout=30) as resp:
    data = json.loads(resp.read().decode("utf-8"))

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
