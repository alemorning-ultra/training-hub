import json, os, re, sys, urllib.request, urllib.parse

BANNED_TITLE_TERMS = (
    "cable", "cavi", "cavo", "carrucola", "pulley", "machine", "macchina",
    "smith", "leg press", "leg extension", "leg curl", "pec deck", "crossover"
)

def DetectEquipmentHint(load_text):
    low = (load_text or "").lower()
    if "kettlebell" in low: return "kettlebell"
    if "ez" in low: return "ez bar"
    if "bilanciere" in low: return "barbell"
    if "manubr" in low: return "dumbbell"
    if "loop band" in low or "elastic" in low: return "resistance band"
    if "corpo libero" in low or "tappetino" in low or "parete" in low: return "bodyweight"
    return "home gym"

def VerifyVerticalOembed(vid):
    try:
        oe_url = "https://www." + "youtube" + ".com/oembed?url=https://www." + "youtube" + ".com/shorts/" + vid + "&format=json"
        oe_req = urllib.request.Request(oe_url, headers={"User-Agent": "Mozilla/5.0"})
        with urllib.request.urlopen(oe_req, timeout=4) as resp:
            meta = json.loads(resp.read().decode("utf-8"))
            title_low = meta.get("title", "").lower()
            if any(term in title_low for term in BANNED_TITLE_TERMS):
                return False
            return meta.get("height", 0) > meta.get("width", 0)
    except Exception:
        return False

def QueryYtShort(query_text):
    q = urllib.parse.quote(query_text, safe="")
    api_key = os.environ.get("YOUTUBE_API_KEY", "").strip()
    candidates = []
    if api_key:
        try:
            api_url = "".join(("https://", "youtube.", "googleapis.com")) + "/youtube/v3/search?part=snippet&type=video&videoDuration=short&maxResults=15&q=" + q + "&key=" + api_key
            with urllib.request.urlopen(api_url, timeout=6) as resp:
                items = json.loads(resp.read().decode("utf-8")).get("items", [])
                candidates = [it["id"]["videoId"] for it in items if it.get("id", {}).get("videoId")]
        except Exception:
            candidates = []
    if not candidates:
        try:
            search_url = "https://www." + "youtube" + ".com/results?search_query=" + q + "&sp=EgIYAQ%3D%3D"
            req = urllib.request.Request(search_url, headers={"User-Agent": "Mozilla/5.0"})
            html = urllib.request.urlopen(req, timeout=8).read().decode("utf-8", errors="ignore")
            candidates = list(dict.fromkeys(re.findall(r'"videoId":"([a-zA-Z0-9_-]{11})"', html)))
        except Exception:
            return ""
    for vid in candidates[:25]:
        if VerifyVerticalOembed(vid):
            return vid
    return ""

def FindVerifiedShortId(exercise_name, load_text=""):
    clean = exercise_name.split("—")[-1].split("–")[-1].split("/")[0].split("+")[0]
    clean = re.sub(r"^\d+[a-z]?\.\s*", "", clean, flags=re.I)
    clean = re.sub(r"\([^)]*\)", "", clean).replace("&", " ").strip()
    words = [w for w in clean.split() if w.lower() not in {"su", "con", "e", "di", "a", "in", "per", "libero"}]
    short_core = " ".join(words[:3]) if len(words) > 3 else " ".join(words)
    equip = DetectEquipmentHint(load_text)
    for attempt in [f"{clean} {equip} exercise", f"{short_core} {equip} shorts", f"{short_core} home gym exercise", f"{' '.join(words[:2])} {equip}"]:
        vid = QueryYtShort(attempt.strip())
        if vid:
            return vid
    return ""

def SyncPlanFile(json_path):
    if not os.path.exists(json_path): return False
    with open(json_path, "r", encoding="utf-8-sig") as f: data = json.load(f)
    if "strength" not in data: return False
    changed = False
    for r in data.get("strength", {}).get("routines", []):
        for ex in r.get("exercises", []):
            name = ex.get("name", "")
            if not ex.get("yt_id") or ex.get("yt_for") != name:
                vid = FindVerifiedShortId(name, ex.get("load", ""))
                if vid:
                    ex["yt_id"] = vid
                    ex["yt_for"] = name
                    changed = True
                    print(f"[YT-SYNC] {name} -> {vid}")
    if changed:
        with open(json_path, "w", encoding="utf-8", newline="\n") as f:
            json.dump(data, f, indent=4, ensure_ascii=False)
            f.write("\n")
    return changed

if __name__ == "__main__":
    for target in sys.argv[1:]:
        SyncPlanFile(target)
