from datetime import date, timedelta
from itertools import combinations
import csv
import hashlib
import json
import re
import sys
from pathlib import Path

def ParseSec(raw):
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

def ParseNum(raw, as_int=False):
    val = str(raw or "").strip().lstrip("'").replace(",", "")
    if not val or val == "--":
        return None
    try:
        num = float(val)
    except ValueError:
        return None
    return int(round(num)) if as_int else round(num, 2)

def HrFlags(sport, avg_pace, avg_hr, max_hr):
    max_sus = isinstance(max_hr, (int, float)) and max_hr > 205
    avg_sus = False
    if sport in ("run", "trail_run") and avg_pace and re.match(r"^\d+:\d{2}$", str(avg_pace)):
        pm, ps = str(avg_pace).split(":")
        if int(pm) * 60 + int(ps) <= 330 and isinstance(avg_hr, (int, float)) and avg_hr < 110:
            avg_sus = True
    return avg_sus, max_sus

def MapSport(act_type, title_text, sport_rules):
    for raw in (act_type, title_text):
        t_low = str(raw or "").strip().lower()
        for rule in sport_rules:
            if any(kw in t_low for kw in rule.get("keywords", ())):
                return rule["sport"]
    return "other"

def ResolveRaceSport(discipline, terrain_grade, domain_groups, default_grade, default_disc, disc_profiles):
    disc = discipline or default_disc
    if not ((disc_profiles.get(disc) or {}).get("uses_terrain")):
        return None
    grade = terrain_grade or default_grade
    if grade in (domain_groups.get("offroad") or ()):
        return "trail_run"
    if grade in (domain_groups.get("road") or ()):
        return "run"
    return None

def LinkWorkoutsToRaces(workouts, races, eff_model, disc_profiles):
    domain_groups = eff_model.get("domain_groups") or {}
    default_grade = eff_model.get("default_terrain_grade", "road")
    for w in workouts:
        w["linked_race_date"] = None
    by_day = {}
    disc_sports = eff_model.get("discipline_sports") or {}
    def_disc = eff_model.get("default_discipline", "run")
    allowed_sports = {sp for sps in disc_sports.values() for sp in sps}
    for w in workouts:
        if w["sport"] in allowed_sports and w["distance_km"] > 0:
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
            rc_disc = rc.get("discipline") or def_disc
            leg_sps = {lg.get("sport") for lg in (rc.get("legs") or ()) if lg.get("sport")}
            exp_sps = {sp for ls in leg_sps for sp in (disc_sports.get(ls) or [ls])}
            valid_sp = exp_sps if exp_sps else set(disc_sports.get(rc_disc, ()))
            pool = [w for w in by_day.get(cd, []) if w.get("linked_race_date") is None and w["sport"] in valid_sp]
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
            race_sport = ResolveRaceSport(rc.get("discipline"), rc.get("terrain_grade"), domain_groups, default_grade, def_disc, disc_profiles)
            for w in matched:
                w["linked_race_date"] = r_dt
                if race_sport:
                    w["sport"] = race_sport
    return workouts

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
    cfg_data = json.loads(cfg_path.read_text(encoding="utf-8-sig")) if cfg_path.is_file() else {}
    eff_model = cfg_data.get("effort_model", {})
    disc_profiles = cfg_data.get("discipline_profiles", {})
    sport_rules = cfg_data.get("garmin_sport_rules", [])
    local_imp_p = ath_dir / "garmin-import.local.json"
    local_imp = json.loads(local_imp_p.read_text(encoding="utf-8-sig")) if local_imp_p.is_file() else {}
    exclusions = local_imp.get("garmin_import_exclusions", [])
    splits = local_imp.get("garmin_import_splits", [])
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
            raw_type = str(row.get("Tipo di attività") or "").strip()
            sport = MapSport(raw_type, row.get("Titolo"), sport_rules)
            raw_dist = ParseNum(row.get("Distanza")) or 0.0
            dist_km = round(raw_dist / 1000.0, 2) if sport == "swim" else raw_dist
            if any(ex.get("date") == iso_date and ex.get("raw_type") == raw_type and abs(float(ex.get("distance_km", -1)) - dist_km) <= 0.02 for ex in exclusions):
                continue
            dur_sec = ParseSec(row.get("Tempo totale") or row.get("Tempo")) or 0
            mov_sec = ParseSec(row.get("Tempo in movimento")) or 0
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
                "elevation_d_plus_m": ParseNum(row.get("Ascesa totale"), as_int=True),
                "avg_pace": avg_pace,
                "avg_hr_bpm": (avg_hr := ParseNum(row.get("FC Media"), as_int=True)),
                "max_hr_bpm": (max_hr := ParseNum(row.get("FC max"), as_int=True)),
                "hr_avg_suspect": HrFlags(sport, avg_pace, avg_hr, max_hr)[0],
                "hr_max_suspect": HrFlags(sport, avg_pace, avg_hr, max_hr)[1],
                "aerobic_te": ParseNum(row.get("TE aerobico")),
                "avg_cadence": None if sport == "strength" else ParseNum(row.get("Cadenza pedalata media"), as_int=True),
                "ground_contact_ms": ParseNum(row.get("Tempo medio di contatto con il suolo"), as_int=True),
                "vertical_osc_cm": ParseNum(row.get("Oscillazione verticale media")),
                "avg_power_w": ParseNum(row.get("Potenza media"), as_int=True),
                "linked_race_date": linked_race,
            }

    for sp_grp in splits:
        sp_dt = sp_grp.get("date")
        for leg in sp_grp.get("legs", ()):
            l_hash = hashlib.sha256(f"{sp_dt}|{leg['tag']}|{leg['sport']}|{leg['distance_km']:.2f}|{leg['duration_sec']}".encode("utf-8")).hexdigest()[:12]
            existing[l_hash] = {
                "source_hash": l_hash, "date": sp_dt, "sport": leg["sport"],
                "distance_km": leg["distance_km"], "duration_sec": leg["duration_sec"],
                "moving_time_sec": leg["duration_sec"], "elevation_d_plus_m": leg.get("elevation_d_plus_m"),
                "avg_pace": leg.get("avg_pace"), "avg_hr_bpm": None, "max_hr_bpm": None,
                "hr_avg_suspect": False, "hr_max_suspect": False, "aerobic_te": None,
                "avg_cadence": None, "ground_contact_ms": None, "vertical_osc_cm": None,
                "avg_power_w": None, "linked_race_date": None,
            }
    workouts = sorted(existing.values(), key=lambda x: (x["date"], x["source_hash"]))
    LinkWorkoutsToRaces(workouts, races, eff_model, disc_profiles)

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
