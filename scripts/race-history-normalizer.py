import json
import os
from datetime import date

def ParseDurationSec(val):
    if not val or not isinstance(val, str):
        return None
    parts = val.strip().split(":")
    try:
        nums = [float(x) for x in parts]
    except ValueError:
        return None
    if len(nums) == 2:
        return nums[0] * 60.0 + nums[1]
    if len(nums) == 3:
        return nums[0] * 3600.0 + nums[1] * 60.0 + nums[2]
    return None

def FormatPace(sec_per_km):
    total = int(round(sec_per_km))
    return f"{total // 60}:{total % 60:02d}"

def ComputeEffortPaceSec(rec, model):
    km = rec.get("actual_km")
    if not isinstance(km, (int, float)) or km <= 0:
        return None
    d_plus_div = float(model.get("d_plus_per_km_equiv", 130.0))
    ref_km = float(model.get("reference_km", 10.0))
    fatigue_exp = float(model.get("fatigue_exponent", 1.06))
    d_plus = rec.get("elevation_d_plus_m")
    d_val = float(d_plus) if isinstance(d_plus, (int, float)) and d_plus > 0 else 0.0
    eq_km = float(km) + (d_val / d_plus_div)
    if eq_km <= 0:
        return None
    dur = ParseDurationSec(rec.get("best_time_str"))
    if dur and dur > 0:
        raw_eq_pace = dur / eq_km
    else:
        pace_sec = ParseDurationSec(rec.get("avg_pace"))
        if not pace_sec or pace_sec <= 0:
            return None
        raw_eq_pace = (pace_sec * float(km)) / eq_km
    terrain_factors = model.get("terrain_factors") or {}
    t_grade = rec.get("terrain_grade")
    eff_grade = t_grade or model.get("default_terrain_grade", "road")
    if eff_grade in terrain_factors:
        raw_eq_pace /= float(terrain_factors[eff_grade])
    return raw_eq_pace * ((ref_km / eq_km) ** (fatigue_exp - 1.0))

def ApplyEffortTrend(races, parsed_dates, model, disc_profiles=None):
    lookback = int(model.get("lookback_days", 90))
    pct = float(model.get("trend_percentile", 0.5))
    eligible_types = set(model.get("eligible_trend_efforts", ["competitive_max"]))
    steps = sorted(model.get("detraining_steps", []), key=lambda s: int(s["min_gap_days"]))
    pain_factor = float(model.get("active_pain_factor", 1.0))
    history = []
    last_active_date = None
    for idx, r in enumerate(races):
        cur_d = parsed_dates[idx]
        eff_pace = ComputeEffortPaceSec(r, model)
        dom_groups = model.get("domain_groups") or {}
        cur_grade = r.get("terrain_grade") or model.get("default_terrain_grade", "road")
        cur_disc = r.get("discipline") or model.get("default_discipline", "run")
        if not ((disc_profiles or {}).get(cur_disc) or {}).get("effort_enabled"):
            r["trend_threshold_pace"] = None
            r["relative_effort_index"] = None
            continue
        cur_dom = next((dg for dg, gs in dom_groups.items() if cur_grade in gs), cur_grade)
        dom_win = sorted(p for d, p, dm in history if dm == cur_dom and 0 < (cur_d - d).days <= lookback)
        window = dom_win if dom_win else sorted(p for d, p, _ in history if 0 < (cur_d - d).days <= lookback)
        if window:
            q_idx = min(len(window) - 1, max(0, int(round((len(window) - 1) * pct))))
            base_thr = window[q_idx]
            gap = (cur_d - last_active_date).days if last_active_date else 0
            factor = 1.0
            for st in steps:
                if gap >= int(st["min_gap_days"]):
                    factor = float(st["factor"])
            if r.get("raced_with_active_pain"):
                factor *= pain_factor
            adj_thr = base_thr * factor
            km_val = float(r["actual_km"])
            d_plus = r.get("elevation_d_plus_m")
            d_val = float(d_plus) if isinstance(d_plus, (int, float)) and d_plus > 0 else 0.0
            d_plus_div = float(model.get("d_plus_per_km_equiv", 130.0))
            ref_km = float(model.get("reference_km", 10.0))
            fatigue_exp = float(model.get("fatigue_exponent", 1.06))
            eq_km = km_val + (d_val / d_plus_div)
            t_factors = model.get("terrain_factors") or {}
            t_grade = r.get("terrain_grade")
            eff_grade = t_grade or model.get("default_terrain_grade", "road")
            t_mult = float(t_factors.get(eff_grade, 1.0))
            course_thr_sec = (adj_thr / ((ref_km / eq_km) ** (fatigue_exp - 1.0))) * t_mult * (eq_km / km_val)
            r["trend_threshold_pace"] = FormatPace(course_thr_sec)
            r["relative_effort_index"] = round(adj_thr / eff_pace, 3) if eff_pace else None
        else:
            r["trend_threshold_pace"] = None
            r["relative_effort_index"] = None
        if r.get("finish_status", "finished") != "dns" and isinstance(r.get("actual_km"), (int, float)) and r["actual_km"] > 0:
            last_active_date = cur_d
        if (
            eff_pace
            and r.get("effort_type") in eligible_types
            and r.get("finish_status", "finished") == "finished" and r.get("issue_onset") not in ("pre_race", "in_race")
            and not r.get("raced_with_active_pain")
        ):
            history.append((cur_d, eff_pace, cur_dom))

def ApplySeriesComparison(races, parsed_dates, model, disc_profiles=None):
    eligible_types = set(model.get("eligible_trend_efforts", ["competitive_max"]))
    max_km_delta = float(model.get("series_max_km_delta_ratio", 0.15))
    by_slug = {}
    for idx, r in enumerate(races):
        cur_d = parsed_dates[idx]
        slug = r.get("race_series_slug")
        km = r.get("actual_km")
        eff_pace = ComputeEffortPaceSec(r, model)
        is_eligible = (
            bool(slug)
            and isinstance(km, (int, float))
            and km > 0
            and bool(eff_pace)
            and r.get("effort_type") in eligible_types
            and r.get("finish_status", "finished") == "finished" and r.get("issue_onset") not in ("pre_race", "in_race")
        )
        r["series_prev_date"] = None
        r["series_delta_pct"] = None
        cur_disc = r.get("discipline") or model.get("default_discipline", "run")
        if not is_eligible or not ((disc_profiles or {}).get(cur_disc) or {}).get("effort_enabled"):
            continue
        prev_entries = by_slug.get(slug, [])
        match = None
        for p_date, p_km, p_pace in reversed(prev_entries):
            if p_date >= cur_d:
                continue
            km_ratio = abs(float(km) - float(p_km)) / max(float(km), float(p_km))
            if km_ratio <= max_km_delta:
                match = (p_date, p_pace)
                break
        if match:
            p_date, p_pace = match
            r["series_prev_date"] = p_date.isoformat()
            r["series_delta_pct"] = round(((eff_pace - p_pace) / p_pace) * 100.0, 2)
        by_slug.setdefault(slug, []).append((cur_d, float(km), eff_pace))

def NormalizeRacesHistories(check_only=False, effort_model=None, completeness_rules=None, disc_profiles=None):
    athletes_root = os.path.join("public", "data", "athletes")
    if not os.path.isdir(athletes_root):
        return
    for name in sorted(os.listdir(athletes_root)):
        fp = os.path.join(athletes_root, name, "races-history.json")
        if not os.path.isfile(fp):
            continue
        with open(fp, "r", encoding="utf-8-sig") as f:
            raw = f.read()
        data = json.loads(raw)
        races = data.get("races", [])
        parsed_dates = [date.fromisoformat(r["date"]) for r in races]
        for idx, r in enumerate(races):
            cur_d = parsed_dates[idx]
            prev_dates = [d for j, d in enumerate(parsed_dates) if j < idx and d <= cur_d]
            days_prev = (cur_d - prev_dates[-1]).days if prev_dates else None
            r["rolling_load"] = {
                "days_since_prev_race": days_prev,
                "races_last_14d": sum(1 for d in prev_dates if 0 <= (cur_d - d).days <= 14),
                "races_last_30d": sum(1 for d in prev_dates if 0 <= (cur_d - d).days <= 30),
            }
            dur = ParseDurationSec(r.get("best_time_str"))
            km = r.get("actual_km")
            r_disc = r.get("discipline") or (effort_model or {}).get("default_discipline", "run")
            if dur and isinstance(km, (int, float)) and km > 0:
                p_mode = ((disc_profiles or {}).get(r_disc) or {}).get("pace_mode", "none")
                if p_mode == "per_km":
                    r["avg_pace"] = FormatPace(dur / float(km))
                elif p_mode == "per_100m":
                    r["avg_pace"] = FormatPace(dur / (float(km) * 10.0))
                else:
                    r["avg_pace"] = None
            if r.get("effort_type") == "non_competitive":
                r["event_format"] = "non_competitive"
                r["effort_type"] = "training_controlled"
            elif "event_format" not in r:
                r["event_format"] = "competitive"
            if not r.get("discipline"):
                r["discipline"] = (effort_model or {}).get("default_discipline", "run")
            effort = r.get("effort_type") or ""
            ev_fmt = r.get("event_format") or "competitive"
            missing = []
            core_missing = False
            cr = completeness_rules or {}
            exempt = set(cr.get("exempt_efforts", ("pacer_duty",)))
            exempt_fin = set(cr.get("exempt_finish_statuses", ("dnf", "dns")))
            fin_st = r.get("finish_status") or "finished"
            d_prof = (disc_profiles or {}).get(r_disc) or {}
            auto_na = []
            if not d_prof.get("uses_terrain", True):
                auto_na.append("terrain_grade")
            if d_prof.get("dplus_mode") == "none":
                auto_na.append("elevation_d_plus_m")
            if d_prof.get("pace_mode") == "none":
                auto_na.append("avg_pace")
            if auto_na:
                cur_na = list(r.get("not_applicable_fields") or ())
                for k_na in auto_na:
                    if k_na not in cur_na:
                        cur_na.append(k_na)
                r["not_applicable_fields"] = cur_na
            unavail = set(r.get("unavailable_fields") or ()) | set(r.get("not_applicable_fields") or ())
            if r.get("podium_prize"):
                unavail.update((cr.get("skip_secondary_by_prize_scope") or {}).get(r.get("prize_scope") or "", ()))
            if effort not in exempt and fin_st not in exempt_fin and ev_fmt != "non_competitive":
                for k in cr.get("core_fields", ("actual_km", "best_time_str", "avg_pace", "pos_overall")):
                    if k not in unavail and r.get(k) in (None, ""):
                        missing.append(k)
                        core_missing = True
                for k in cr.get("secondary_fields", ("pos_category", "elevation_d_plus_m", "avg_hr_bpm")):
                    if k not in unavail and r.get(k) in (None, ""):
                        missing.append(k)
            elif ev_fmt == "non_competitive" and effort not in exempt and fin_st not in exempt_fin:
                for k in cr.get("partial_fields", ("actual_km", "best_time_str", "elevation_d_plus_m", "avg_hr_bpm")):
                    if k not in unavail and r.get(k) in (None, ""):
                        missing.append(k)
            r["missing_fields"] = missing
            r["incomplete_core_data"] = core_missing
            r["incomplete_secondary_data"] = (not core_missing) and bool(missing)
        if effort_model:
            ApplyEffortTrend(races, parsed_dates, effort_model, disc_profiles)
            ApplySeriesComparison(races, parsed_dates, effort_model, disc_profiles)
        data["total_races"] = len(races)
        data["prized_races"] = sum(1 for r in races if r.get("podium_prize"))
        out = json.dumps(data, ensure_ascii=False, indent=4) + "\n"
        if check_only:
            if raw.replace("\r\n", "\n") != out:
                raise SystemExit(f"races-history non normalizzato: {fp}")
        elif raw.replace("\r\n", "\n") != out:
            with open(fp, "w", encoding="utf-8", newline="\n") as f:
                f.write(out)
