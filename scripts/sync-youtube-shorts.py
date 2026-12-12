import json, os, re, sys, urllib.request, urllib.parse

def QueryYtShort(query_text):
    q = urllib.parse.quote(query_text, safe="")
    search_url = "https://www." + "youtube" + ".com/results?search_query=" + q + "&sp=EgIYAQ%3D%3D"
    req = urllib.request.Request(search_url, headers={"User-Agent": "Mozilla/5.0"})
    html = urllib.request.urlopen(req, timeout=8).read().decode("utf-8", errors="ignore")
    candidates = list(dict.fromkeys(re.findall(r'"videoId":"([a-zA-Z0-9_-]{11})"', html)))

    for vid in candidates[:25]:
        try:
            oe_url = "https://www." + "youtube" + ".com/oembed?url=https://www." + "youtube" + ".com/shorts/" + vid + "&format=json"
            oe_req = urllib.request.Request(oe_url, headers={"User-Agent": "Mozilla/5.0"})
            with urllib.request.urlopen(oe_req, timeout=4) as resp:
                meta = json.loads(resp.read().decode("utf-8"))
                if meta.get("height", 0) > meta.get("width", 0):
                    return vid
        except Exception:
            continue
    return ""

def FindVerifiedShortId(exercise_name):
    clean = exercise_name.split("—")[-1].split("–")[-1].split("/")[0].split("+")[0]
    clean = re.sub(r"^\d+[a-z]?\.\s*", "", clean, flags=re.I)
    clean = re.sub(r"\([^)]*\)", "", clean).replace("&", " ").strip()
    words = [w for w in clean.split() if w.lower() not in {"su", "con", "e", "di", "a", "in", "per"}]
    short_core = " ".join(words[:3]) if len(words) > 3 else " ".join(words)

    for attempt in [clean + " exercise", short_core + " exercise", short_core + " shorts", " ".join(words[:2]) + " workout"]:
        vid = QueryYtShort(attempt.strip())
        if vid:
            return vid
    return ""

def SyncPlanFile(json_path):
    if not os.path.exists(json_path):
        return False
    with open(json_path, "r", encoding="utf-8-sig") as f:
        data = json.load(f)
    if "strength" not in data:
        return False
    changed = False
    for r in data.get("strength", {}).get("routines", []):
        for ex in r.get("exercises", []):
            name = ex.get("name", "")
            if not ex.get("yt_id") or ex.get("yt_for") != name:
                vid = FindVerifiedShortId(name)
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