import json
import sys
from collections import Counter, defaultdict
from datetime import date, timedelta
from pathlib import Path
from statistics import mean

def PaceSec(p):
    if not p or ":" not in str(p):
        return None
    m, s = str(p).split(":")[:2]
    return int(m) * 60 + int(s)

def BuildRecoverySection(year, ws, well, rm):
    if not well or not ws:
        return ["", "3. BLOCCHI PAUSA & RECUPERO (N/D)"]
    b_days, min_obs = int(rm.get("baseline_days", 30)), int(rm.get("min_baseline_obs", 10))
    min_stop, pre_d = int(rm.get("min_stop_days", 4)), int(rm.get("pre_window_days", 5))
    bridge, rhr_thr = int(rm.get("bridge_gap_days", 1)), float(rm.get("rhr_alert_delta_bpm", 1.5))
    w_map = {d["date"]: d for d in well if d.get("date")}
    sync_end = date.fromisoformat(min(max(w["date"] for w in ws), max(w_map)))
    cur = date.fromisoformat(max(min(w["date"] for w in ws), min(w_map)))
    runs = {w["date"] for w in ws if w.get("sport") in ("run", "trail_run")}
    def Dlt(d0, d1, key):
        vals, d = [], d0
        while d <= d1:
            ref = [w_map[(d - timedelta(days=k)).isoformat()].get(key) for k in range(1, b_days + 1) if (d - timedelta(days=k)).isoformat() in w_map]
            ref = [x for x in ref if isinstance(x, (int, float))]
            cur_v = (w_map.get(d.isoformat()) or {}).get(key)
            if isinstance(cur_v, (int, float)) and len(ref) >= min_obs:
                vals.append(cur_v - mean(ref))
            d += timedelta(days=1)
        return mean(vals) if vals else None
    raw_b, st = [], None
    while cur <= sync_end:
        if cur.isoformat() not in runs:
            st = st or cur
        elif st:
            if (cur - st).days >= min_stop:
                raw_b.append([st, cur - timedelta(days=1)])
            st = None
        cur += timedelta(days=1)
    if st and (sync_end - st).days + 1 >= min_stop:
        raw_b.append([st, sync_end])
    merged = []
    for s, e in raw_b:
        if merged and (s - merged[-1][1]).days - 1 <= bridge:
            dh = Dlt(merged[-1][0], e, "hrv_ms")
            if dh is not None and dh < 0:
                merged[-1][1] = e
                continue
        merged.append([s, e])
    out = ["", f"3. BLOCCHI PAUSA & RECUPERO (sync_end={sync_end.isoformat()})"]
    for s, e in merged:
        if not (s.isoformat().startswith(year + "-") or e.isoformat().startswith(year + "-")):
            continue
        dh, dr = Dlt(s, e, "hrv_ms"), Dlt(s, e, "resting_hr_bpm")
        pre_h = Dlt(s - timedelta(days=pre_d), s - timedelta(days=1), "hrv_ms")
        supp = (dh is not None and dh < 0) or (dr is not None and dr >= rhr_thr)
        cls = f"suppressed_stop_4plus ({'pre_loaded' if (pre_h is not None and pre_h < 0) else 'acute_onset'})" if supp else "planned_deload_4plus"
        out.append(f"  {s} -> {e} ({(e - s).days + 1}g) | {cls} | dHRV={f'{dh:+.1f}ms' if dh is not None else 'N/D'} | dRHR={f'{dr:+.1f}' if dr is not None else 'N/D'}")
    return out

def main():
    year = sys.argv[1] if len(sys.argv) >= 2 else str(date.today().year)
    athlete_id = sys.argv[2] if len(sys.argv) >= 3 else json.loads(Path("public/data/athletes/index.json").read_text(encoding="utf-8-sig"))["default_athlete_id"]
    ath_dir = Path("public/data/athletes") / athlete_id
    races = json.loads((ath_dir / "races-history.json").read_text(encoding="utf-8-sig"))["races"]
    ws = json.loads((ath_dir / "workouts-history.json").read_text(encoding="utf-8-sig"))["workouts"]
    wp = ath_dir / "wellness-history.json"
    well = json.loads(wp.read_text(encoding="utf-8-sig")).get("days", []) if wp.is_file() else []
    def WAvg(rows, key):
        vals = [x[key] for x in rows if isinstance(x.get(key), (int, float))]
        return f"{mean(vals):.1f}" if vals else "N/D"

    cfg_all = json.loads(Path("public/data/project-config.json").read_text(encoding="utf-8-sig"))
    rm = cfg_all.get("recovery_model", {})
    m_cols = cfg_all.get("monthly_sport_columns", [])
    disp = [r for r in races if r.get("finish_status") != "dns"]
    yr_races = [r for r in disp if r["date"].startswith(year + "-")]
    yr_comp = [r for r in yr_races if r.get("effort_type") == "competitive_max"]
    yr_ws = [w for w in ws if w["date"].startswith(year + "-")]

    em_cfg = cfg_all.get("effort_model") or {}
    dom_map = em_cfg.get("domain_groups") or {}
    def_gr = em_cfg.get("default_terrain_grade", "")
    months = defaultdict(lambda: {"cols": defaultdict(float), "kms": defaultdict(float), "dps": defaultdict(int), "cnts": defaultdict(int)})
    for w in yr_ws:
        if w.get("linked_race_date"):
            continue
        m = w["date"][:7]
        sp = w["sport"]
        mins = float(w.get("moving_time_sec") or w.get("duration_sec") or 0) / 60.0
        for mc in m_cols:
            if sp in mc.get("sports", ()):
                months[m]["cols"][mc["key"]] += float(w.get("distance_km") or 0.0) if mc.get("unit") == "km_dplus" else mins
                months[m]["kms"][mc["key"]] += float(w.get("distance_km") or 0.0)
                months[m]["dps"][mc["key"]] += int(w.get("elevation_d_plus_m") or 0)
                months[m]["cnts"][mc["key"]] += 1

    for r in yr_races:
        m = r["date"][:7]
        gr = r.get("terrain_grade") or def_gr
        for mc in m_cols:
            dom = mc.get("race_domain")
            if dom and gr in dom_map.get(dom, ()):
                months[m]["cols"][mc["key"]] += float(r.get("actual_km") or 0.0)
                months[m]["dps"][mc["key"]] += int(r.get("elevation_d_plus_m") or 0)
                months[m]["cnts"][mc["key"]] += 1

    n_disp = len(yr_races)
    n_comp = len(yr_comp)
    prized = sum(1 for r in yr_races if r.get("podium_prize"))
    dnf = sum(1 for r in yr_races if r.get("finish_status") == "dnf")
    pain = sum(1 for r in yr_races if r.get("raced_with_active_pain"))
    pct_d = f"{prized / n_disp * 100:.1f}%" if n_disp else "0.0%"
    pct_c = f"{prized / n_comp * 100:.1f}%" if n_comp else "0.0%"

    lines = [
        f"REPORT ANNUALE GARE E ALLENAMENTI — {year} ({athlete_id})",
        f"Gare disputate: {n_disp} (competitive_max: {n_comp}) | Premi: {prized} ({pct_d} disp / {pct_c} comp) | DNF: {dnf} | Partenze con dolore: {pain}",
        f"Attivita Garmin nell'anno: {len(yr_ws)} | Per sport: {dict(Counter(w['sport'] for w in yr_ws).most_common())}",
        "",
        "1. ANDAMENTO MENSILE (DEDUPLICATO SU linked_race_date)",
    ]
    for m in sorted(months):
        v = months[m]
        mw = [x for x in well if x["date"].startswith(m + "-")]
        sport_parts = " | ".join(
            mc["label"] + "=" + (
                f"{v['cols'][mc['key']]:5.1f}km ({v['dps'][mc['key']]}m D+)"
                if mc.get("unit") == "km_dplus"
                else (
                    f"{v['kms'][mc['key']]:5.{int(mc.get('km_decimals', 1))}f}km "
                    if mc.get("unit") == "km_time_count"
                    else ""
                )
                + str(round(v["cols"][mc["key"]])).rjust(4) + "m"
                + (" (" + str(v["cnts"][mc["key"]]).rjust(2) + ")" if mc.get("show_count") else "")
            )
            for mc in m_cols
            if v["cols"][mc["key"]] > 0 or v["kms"][mc["key"]] > 0 or v["cnts"][mc["key"]] > 0
        )
        lines.append(
            f"  {m}: {sport_parts}"
            f" | sonno={WAvg(mw, 'sleep_hours')}h | HRV={WAvg(mw, 'hrv_ms')}ms | RHR={WAvg(mw, 'resting_hr_bpm')}"
        )

    lines.extend(["", "2. TRIGGER PRE_RACE (ANCORATI ALLA GARA PRECEDENTE)"])
    last_seen = {}
    found = 0
    for i, r in enumerate(disp):
        onset = r.get("issue_onset")
        zs = [z for z in (r.get("injury_zone") or []) if not z.startswith("systemic_")]
        if onset != "pre_race" or not zs:
            continue
        cur_dt = date.fromisoformat(r["date"])
        new_zs = [z for z in zs if z not in last_seen or (cur_dt - last_seen[z]).days > int(rm["recurrence_window_days"])]
        for z in zs:
            last_seen[z] = cur_dt
        if not new_zs or not r["date"].startswith(year + "-"):
            continue
        found += 1
        trig = disp[i - 1] if i > 0 else r
        tdt = date.fromisoformat(trig["date"])
        pre_s = (tdt - timedelta(days=14)).isoformat()
        post_e = (tdt + timedelta(days=5)).isoformat()
        runs = [w for w in ws if pre_s <= w["date"] <= trig["date"] and w["sport"] in ("run", "trail_run") and (w.get("distance_km") or 0) > 0]
        fast_km = sum(w["distance_km"] for w in runs if (PaceSec(w.get("avg_pace")) or 999) <= int(rm["fast_pace_max_sec"]))
        steep_km = sum(w["distance_km"] for w in runs if (w.get("elevation_d_plus_m") or 0) / w["distance_km"] >= float(rm["steep_grade_min_m_per_km"]))
        gct = [w["ground_contact_ms"] for w in runs if w.get("ground_contact_ms")]
        eff = [w["avg_power_w"] / w["avg_hr_bpm"] for w in runs if w.get("avg_power_w") and w.get("avg_hr_bpm")]
        post = [w for w in ws if trig["date"] < w["date"] <= post_e and not w.get("linked_race_date")]
        post_km = sum(w["distance_km"] for w in post if w["sport"] in ("run", "trail_run"))
        post_str = sum((w.get("moving_time_sec") or w.get("duration_sec") or 0) / 60.0 for w in post if w["sport"] == "strength")
        post_reh = sum((w.get("moving_time_sec") or w.get("duration_sec") or 0) / 60.0 for w in post if w["sport"] == "rehab_mobility")
        gct_s = f"{mean(gct):.1f}ms" if gct else "N/D"
        eff_s = f"{mean(eff):.2f}W/bpm" if eff else "N/D"
        lines.append(
            f"  Esordio {r['date']} {r['race_name']} ({', '.join(new_zs)}) <- Trigger {trig['date']} {trig['race_name']} "
            f"| 14g pre: veloce={fast_km:.1f}km, ripido={steep_km:.1f}km, GCT={gct_s}, eff={eff_s} "
            f"| 5g post: corsa={post_km:.1f}km, forza={post_str:.0f}m, rehab={post_reh:.0f}m"
            f" | bio pre/post: sonno={WAvg([x for x in well if pre_s <= x['date'] <= trig['date']], 'sleep_hours')}h/{WAvg([x for x in well if trig['date'] < x['date'] <= post_e], 'sleep_hours')}h"
            f", HRV={WAvg([x for x in well if pre_s <= x['date'] <= trig['date']], 'hrv_ms')}/{WAvg([x for x in well if trig['date'] < x['date'] <= post_e], 'hrv_ms')}ms"
            f", RHR={WAvg([x for x in well if pre_s <= x['date'] <= trig['date']], 'resting_hr_bpm')}/{WAvg([x for x in well if trig['date'] < x['date'] <= post_e], 'resting_hr_bpm')}"
        )
    if not found:
        lines.append("  Nessun nuovo esordio muscolo-scheletrico pre_race nell'anno.")

    lines.extend(BuildRecoverySection(year, ws, well, rm))
    out_dir = Path("reports/annual")
    out_dir.mkdir(parents=True, exist_ok=True)
    out_p = out_dir / f"analisi-annuale-{year}.txt"
    with open(out_p, "w", encoding="utf-8", newline="\n") as f:
        f.write("\n".join(lines) + "\n")
    print(f"OK: {out_p}")

if __name__ == "__main__":
    main()
