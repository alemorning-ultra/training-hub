from datetime import date
import importlib.util
import json
import os
import shutil
import subprocess
from pathlib import Path

def LoadScriptModule(mod_name, file_name):
    mod_path = os.path.join(os.path.dirname(__file__), file_name)
    spec = importlib.util.spec_from_file_location(mod_name, mod_path)
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod

def AssertTrue(cond, msg):
    if not cond:
        raise AssertionError(msg)

def TestEffortAndSeries(cfg, norm_mod):
    model = cfg["effort_model"]
    profiles = cfg["discipline_profiles"]
    r_road = {"actual_km": 10.0, "best_time_str": "45:00", "elevation_d_plus_m": 0, "terrain_grade": "road", "discipline": "run"}
    r_hill = {"actual_km": 10.0, "best_time_str": "45:00", "elevation_d_plus_m": 260, "terrain_grade": "flow_trail", "discipline": "trail_run"}
    p_road = norm_mod.ComputeEffortPaceSec(r_road, model)
    p_hill = norm_mod.ComputeEffortPaceSec(r_hill, model)
    AssertTrue(abs(p_road - 270.0) < 0.01, f"Passo 10k piano errato: {p_road}")
    AssertTrue(p_hill < p_road, "Il dislivello positivo deve ridurre il passo equivalente")
    races = [
        {"date": "2026-01-10", "race_series_slug": "serie-test", "actual_km": 10.0, "best_time_str": "45:00", "elevation_d_plus_m": 0, "terrain_grade": "road", "discipline": "run", "effort_type": "competitive_max", "finish_status": "finished"},
        {"date": "2026-02-10", "race_series_slug": "serie-test", "actual_km": 10.0, "best_time_str": "44:00", "elevation_d_plus_m": 0, "terrain_grade": "road", "discipline": "run", "effort_type": "competitive_max", "finish_status": "finished"},
        {"date": "2026-02-20", "race_series_slug": "serie-swim", "actual_km": 1.5, "best_time_str": "30:00", "elevation_d_plus_m": 0, "terrain_grade": None, "discipline": "swim", "effort_type": "competitive_max", "finish_status": "finished"},
    ]
    parsed = [date.fromisoformat(r["date"]) for r in races]
    norm_mod.ApplyEffortTrend(races, parsed, model, profiles)
    norm_mod.ApplySeriesComparison(races, parsed, model, profiles)
    AssertTrue(races[1]["relative_effort_index"] > 1.0, "Indice sforzo atteso > 1.0 su gara piu veloce")
    AssertTrue(races[1]["series_prev_date"] == "2026-01-10" and races[1]["series_delta_pct"] < 0, "Delta serie atteso negativo")
    AssertTrue(races[2]["relative_effort_index"] is None and races[2]["series_prev_date"] is None, "Discipline non-corsa escluse dall'effort model")

def TestGarminMapping(cfg, act_mod):
    rules = cfg["garmin_sport_rules"]
    dom_groups = cfg["effort_model"]["domain_groups"]
    profiles = cfg["discipline_profiles"]
    AssertTrue(act_mod.MapSport("Escursionismo", "", rules) == "hike", "Escursionismo deve mappare hike")
    AssertTrue(act_mod.MapSport("Camminata", "", rules) == "walk", "Camminata deve mappare walk")
    AssertTrue(act_mod.MapSport("Altro", "Sessione Rehab", rules) == "rehab_mobility", "Fallback titolo rehab")
    AssertTrue(act_mod.ResolveRaceSport("run", "flow_trail", dom_groups, "road", "run", profiles) == "trail_run", "Dominio offroad deve mappare trail_run")
    AssertTrue(act_mod.ResolveRaceSport("swim", None, dom_groups, "road", "run", profiles) is None, "Nuoto non sovrascrive sport corsa")

def TestJsAthleteScore(cfg):
    if not shutil.which("node"):
        return
    js_code = (
        "const fs = require('fs');"
        "eval(fs.readFileSync('public/assets/js/fit-workout-encoder.js', 'utf8'));"
        "eval(fs.readFileSync('public/assets/js/athlete-report-analytics.js', 'utf8'));"
        "function AvgNums(a, k) { const v = a.map(x => x && x[k]).filter(n => typeof n === 'number' && !isNaN(n)); return v.length ? v.reduce((p, c) => p + c, 0) / v.length : null; }"
        "function AddIsoDays(iso, d) { return new Date(Date.parse(iso + 'T00:00:00Z') + d * 86400000).toISOString().slice(0, 10); }"
        "const rm = " + json.dumps(cfg["recovery_model"]) + ";"
        "const ws = [{date:'2026-03-01',sport:'run',distance_km:10,moving_time_sec:2700,avg_power_w:320,avg_hr_bpm:150},{date:'2026-03-02',sport:'strength',moving_time_sec:1800}];"
        "const wl = [{date:'2026-03-01',sleep_hours:7.5,hrv_status:'BALANCED',fitness_age:36}];"
        "const rc = [{date:'2026-03-10',finish_status:'finished',raced_with_active_pain:false,rolling_load:{races_last_30d:1}}];"
        "const out = ComputeAthleteScore(rc, ws, wl, rm, 45, 2026);"
        "if (out.score === null || out.score < 1 || out.score > 10) process.exit(2);"
    )
    subprocess.run(["node", "-e", js_code], check=True)

def main():
    cfg = json.loads(Path("public/data/project-config.json").read_text(encoding="utf-8-sig"))
    norm_mod = LoadScriptModule("race_history_normalizer", "race-history-normalizer.py")
    act_mod = LoadScriptModule("import_garmin_activities", "import-garmin-activities.py")
    TestEffortAndSeries(cfg, norm_mod)
    TestGarminMapping(cfg, act_mod)
    TestJsAthleteScore(cfg)
    print("TESTS OK")

if __name__ == "__main__":
    main()
