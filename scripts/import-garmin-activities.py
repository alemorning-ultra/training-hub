from datetime import date, timedelta
from itertools import combinations
import csv
import hashlib
import json
import re
import sys
from pathlib import Path

def parse_sec(raw):
    val = str(raw or "").strip().lstrip("'")
    if not val or val == "--":
        return None
    parts = val.split(":")
    try:
        nums = [float(x) for x in parts]
    except ValueError:
        return None
    if len(nums) == 3:
        return int(round(nums[0] * 3600 + nums[1] * 60 + nums[2]))
    if len(nums) == 2:
        return int(round(nums[0] * 60 + nums[1]))
    return None

def parse_num(raw, as_int=False):
    val = str(raw or "").strip().lstrip("'").replace(",", "")
    if not val or val == "--":
        return None
    try:
        num = float(val)
    except ValueError:
        return None
    return int(round(num)) if as_int else round(num, 2)

def hr_flags(sport, avg_pace, avg_hr, max_hr):
    max_sus = isinstance(max_hr, (int, float)) and max_hr > 205
    avg_sus = False
    if sport in ("run", "trail_run") and avg_pace and re.match(r"^\d+:\d{2}$", str(avg_pace)):
        pm, ps = str(avg_pace).split(":")
        if int(pm) * 60 + int(ps) <= 330 and isinstance(avg_hr, (int, float)) and avg_hr < 110:
            avg_sus = True
    return avg_sus, max_sus

def map_sport(act_type):
    t_low = str(act_type or "").strip().lower()
    if "trail" in t_low:
        return "trail_run"
    if "corsa" in t_low or "run" in t_low:
        return "run"
    if "nuoto" in t_low or "swim" in t_low:
        return "swim"
    if "ciclismo indoor" in t_low or "virtual" in t_low:
        return "virtual_ride"
    if "ciclismo" in t_low or "bici" in t_low or "cycl" in t_low:
        return "ride"
    if "camminata" in t_low or "walk" in t_low or "escursion" in t_low or "hik" in t_low:
        return "walk"
    if "rehab" in t_low or "mobilit" in t_low or "mobility" in t_low:
        return "rehab_mobility"
    if "forza" in t_low or "strength" in t_low:
        return "strength"
    return "other"

def resolve_race_sport(terrain_grade, domain_groups, default_grade):
    grade = terrain_grade or default_grade
    if grade in (domain_groups.get("offroad") or ()):
        return "trail_run"
    if grade in (domain_groups.get("road") or ()):
        return "run"
    return None

def main():
    if len(sys.argv) < 2:
        raise SystemExit("Uso: py scripts/import-garmin-activities.py <percorso.csv> [athlete_id]")
    csv_path = Path(sys.argv[1])
    athlete_id = sys.argv[2] if len(sys.argv) >= 3 else json.loads(Path("public/data/athletes/index.json").read_text(encoding="utf-8-sig"))["default_athlete_id"]
    ath_dir = Path("public/data/athletes") / athlete_id
    out_path = ath_dir / "workouts-history.json"
    races_path = ath_dir / "races-history.json"

    races = []
    if races_path.is_file():
        races = json.loads(races_path.read_text(encoding="utf-8-sig")).get("races", [])
    cfg_path = Path("public/data/project-config.json")
    eff_model = json.loads(cfg_path.read_text(encoding="utf-8-sig")).get("effort_model", {}) if cfg_path.is_file() else {}
    domain_groups = eff_model.get("domain_groups") or {}
    default_grade = eff_model.get("default_terrain_grade", "road")

    existing = {}
    if out_path.is_file():
        for item in json.loads(out_path.read_text(encoding="utf-8-sig")).get("workouts", []):
            existing[item["source_hash"]] = item

    with open(csv_path, "r", encoding="utf-8-sig", newline="") as f:
        for row in csv.DictReader(f):
            raw_dt = str(row.get("Data") or "").strip()
            if not re.match(r"^\d{4}-\d{2}-\d{2}", raw_dt):
                continue
            iso_date = raw_dt[:10]
            sport = map_sport(row.get("Tipo di attività"))
            raw_dist = parse_num(row.get("Distanza")) or 0.0
            dist_km = round(raw_dist / 1000.0, 2) if sport == "swim" else raw_dist
            dur_sec = parse_sec(row.get("Tempo")) or 0
            mov_sec = parse_sec(row.get("Tempo in movimento")) or 0
            eff_mov = mov_sec if mov_sec > 0 else dur_sec
            raw_sig = f"{raw_dt}|{dist_km:.2f}|{dur_sec}"
            src_hash = hashlib.sha256(raw_sig.encode("utf-8")).hexdigest()[:12]
            avg_spd = str(row.get("Velocità media") or "").strip()
            avg_pace = avg_spd if sport in ("run", "trail_run", "walk") and re.match(r"^\d+:\d{2}$", avg_spd) else None
            linked_race = None
            existing[src_hash] = {
                "source_hash": src_hash,
                "date": iso_date,
                "sport": sport,
                "distance_km": dist_km,
                "duration_sec": dur_sec,
                "moving_time_sec": eff_mov,
                "elevation_d_plus_m": parse_num(row.get("Ascesa totale"), as_int=True),
                "avg_pace": avg_pace,
                "avg_hr_bpm": (avg_hr := parse_num(row.get("FC Media"), as_int=True)),
                "max_hr_bpm": (max_hr := parse_num(row.get("FC max"), as_int=True)),
                "hr_avg_suspect": hr_flags(sport, avg_pace, avg_hr, max_hr)[0],
                "hr_max_suspect": hr_flags(sport, avg_pace, avg_hr, max_hr)[1],
                "aerobic_te": parse_num(row.get("TE aerobico")),
                "avg_cadence": None if sport == "strength" else parse_num(row.get("Cadenza pedalata media"), as_int=True),
                "ground_contact_ms": parse_num(row.get("Tempo medio di contatto con il suolo"), as_int=True),
                "vertical_osc_cm": parse_num(row.get("Oscillazione verticale media")),
                "avg_power_w": parse_num(row.get("Potenza media"), as_int=True),
                "linked_race_date": linked_race,
            }

    workouts = sorted(existing.values(), key=lambda x: (x["date"], x["source_hash"]))
    for w in workouts:
        w["linked_race_date"] = None
    by_day = {}
    for w in workouts:
        if w["sport"] in ("run", "trail_run") and w["distance_km"] > 0:
            by_day.setdefault(w["date"], []).append(w)
    for rc in races:
        r_dt, r_km = rc.get("date"), rc.get("actual_km")
        if not (r_dt and isinstance(r_km, (int, float)) and r_km > 0):
            continue
        r_obj = date.fromisoformat(r_dt)
        cand_dates = [r_dt, (r_obj - timedelta(days=1)).isoformat(), (r_obj + timedelta(days=1)).isoformat()]
        target = float(r_km)
        matched = None
        for cd in cand_dates:
            pool = [w for w in by_day.get(cd, []) if w.get("linked_race_date") is None]
            if not pool:
                continue
            best = None
            for k in range(1, min(len(pool), 6) + 1):
                tol = 0.15 if k == 1 else 0.05
                for comb in combinations(pool, k):
                    tot = sum(x["distance_km"] for x in comb)
                    rel = abs(tot - target) / max(tot, target)
                    if rel <= tol:
                        score = (round(rel, 4), k)
                        if best is None or score < best[0]:
                            best = (score, comb)
            if best is not None:
                matched = best[1]
                break
        if matched is not None:
            race_sport = resolve_race_sport(rc.get("terrain_grade"), domain_groups, default_grade)
            for w in matched:
                w["linked_race_date"] = r_dt
                if race_sport:
                    w["sport"] = race_sport

    payload = {
        "schema_version": "training-hub-ml-workouts-v1",
        "athlete_id": athlete_id,
        "total_workouts": len(workouts),
        "workouts": workouts,
    }
    with open(out_path, "w", encoding="utf-8", newline="\n") as f:
        f.write(json.dumps(payload, ensure_ascii=False, indent=4) + "\n")
    linked = sum(1 for w in workouts if w.get("linked_race_date"))
    print(f"OK: {out_path} ({len(workouts)} attivita, {linked} tracce collegate a gare)")

if __name__ == "__main__":
    main()
