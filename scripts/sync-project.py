import json
import os
import re
import subprocess
import sys

CFG_PATH = os.path.join("public", "data", "project-config.json")
UI_JS_PATH = os.path.join("public", "assets", "js", "ui-config.js")
HTML_PATHS = [os.path.join("public", "index.html"), os.path.join("public", "plan.html")]

def validate_all_json():
    for cur, dirs, files in os.walk("public"):
        dirs[:] = [d for d in dirs if d != "__pycache__"]
        for name in files:
            if name.endswith(".json"):
                with open(os.path.join(cur, name), "r", encoding="utf-8-sig") as f:
                    json.load(f)

def build_ui_js(cfg):
    keys = (
        "version",
        "races_page_size",
        "pb_fields",
        "coach_only_block_titles",
        "export_labels",
        "button_selector",
        "rules_modal",
        "race_enum_labels",
        "effort_model",
    )
    runtime = {k: cfg[k] for k in keys if k in cfg}
    helpers = """window.TrainingHubUI = {
    IsCoachOnlyBlock: function (block) {
        if (!block) return false;
        if (block.audience === "coach") return true;
        if (block.audience === "athlete") return false;
        const up = String(block.title || "").toUpperCase();
        return window.TRAINING_HUB_UI.coach_only_block_titles.some(function (t) {
            return up.indexOf(t) !== -1;
        });
    },
    FormatEnumLabel: function (group, val) {
        if (val === null || val === undefined || val === "") return "";
        const raw = String(val);
        const all = (window.TRAINING_HUB_UI && window.TRAINING_HUB_UI.race_enum_labels) || {};
        const dict = all[group] || {};
        if (dict[raw]) return dict[raw];
        const clean = raw.replace(/_/g, " ");
        return clean.charAt(0).toUpperCase() + clean.slice(1);
    },
    FormatRelativeEffort: function (val, thr_pace) {
        if (val === null || val === undefined || isNaN(Number(val))) return "";
        const num = Number(val);
        const model = (window.TRAINING_HUB_UI && window.TRAINING_HUB_UI.effort_model) || {};
        const bands = Array.isArray(model.labels) ? model.labels.slice().sort(function (a, b) { return Number(b.min) - Number(a.min); }) : [];
        let desc = "Sforzo relativo";
        for (let i = 0; i < bands.length; i++) {
            if (num >= Number(bands[i].min)) {
                desc = bands[i].label;
                break;
            }
        }
        const thr_txt = thr_pace ? " (soglia stimata pre-gara: " + thr_pace + "/km)" : "";
        return desc + " — indice " + num.toFixed(2) + thr_txt;
    },
    FormatRoadPbs: function (pbs) {
        if (!pbs) return "";
        const items = [];
        window.TRAINING_HUB_UI.pb_fields.forEach(function (f) {
            const raw = pbs[f.key] || (f.alt ? pbs[f.alt] : "");
            if (raw) items.push(f.label + ": " + String(raw).split(" ")[0]);
        });
        return items.join(" &bull; ");
    },
    BindButtonHover: function () {
        if (window.__th_hover_bound) return;
        window.__th_hover_bound = true;
        const sel = window.TRAINING_HUB_UI.button_selector;
        let activeEl = null;
        document.addEventListener("pointermove", function (e) {
            if (e.pointerType !== "mouse") return;
            const hit = e.target.closest(sel);
            if (hit === activeEl) return;
            if (activeEl) activeEl.classList.remove("btn-hover-on");
            activeEl = (hit && !hit.disabled) ? hit : null;
            if (activeEl) activeEl.classList.add("btn-hover-on");
        }, true);
        document.addEventListener("mouseleave", function () {
            if (activeEl) { activeEl.classList.remove("btn-hover-on"); activeEl = null; }
        });
    },
    BindModalGuard: function () {
        if (window.__th_modal_guard_bound) return;
        window.__th_modal_guard_bound = true;
        document.addEventListener("cancel", function (e) {
            if (e.target && e.target.tagName === "DIALOG") e.preventDefault();
        }, true);
    }
};
window.TrainingHubUI.BindButtonHover();
window.TrainingHubUI.BindModalGuard();
"""
    return "window.TRAINING_HUB_UI = " + json.dumps(runtime, ensure_ascii=False, indent=4) + ";\n\n" + helpers

from datetime import date

def parse_duration_sec(val):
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

def format_pace(sec_per_km):
    total = int(round(sec_per_km))
    return f"{total // 60}:{total % 60:02d}"

def compute_effort_pace_sec(rec, d_plus_div):
    km = rec.get("actual_km")
    if not isinstance(km, (int, float)) or km <= 0:
        return None
    d_plus = rec.get("elevation_d_plus_m")
    eq_km = float(km) + (float(d_plus) / d_plus_div if isinstance(d_plus, (int, float)) and d_plus > 0 else 0.0)
    if eq_km <= 0:
        return None
    dur = parse_duration_sec(rec.get("best_time_str"))
    if dur and dur > 0:
        return dur / eq_km
    pace_sec = parse_duration_sec(rec.get("avg_pace"))
    if pace_sec and pace_sec > 0:
        return (pace_sec * float(km)) / eq_km
    return None

def apply_effort_trend(races, parsed_dates, model):
    lookback = int(model.get("lookback_days", 90))
    d_plus_div = float(model.get("d_plus_per_km_equiv", 100.0))
    eligible_types = set(model.get("eligible_trend_efforts", ["competitive_max"]))
    steps = sorted(model.get("detraining_steps", []), key=lambda s: int(s["min_gap_days"]))
    pain_factor = float(model.get("active_pain_factor", 1.0))
    history = []
    for idx, r in enumerate(races):
        cur_d = parsed_dates[idx]
        eff_pace = compute_effort_pace_sec(r, d_plus_div)
        window = [p for d, p in history if 0 < (cur_d - d).days <= lookback]
        base_thr = sorted(window)[len(window) // 2] if window else None
        if base_thr is not None:
            gap = (cur_d - history[-1][0]).days
            factor = 1.0
            for st in steps:
                if gap >= int(st["min_gap_days"]):
                    factor = float(st["factor"])
            if r.get("raced_with_active_pain"):
                factor *= pain_factor
            adj_thr = base_thr * factor
            r["trend_threshold_pace"] = format_pace(adj_thr)
            r["relative_effort_index"] = round(adj_thr / eff_pace, 3) if eff_pace else None
        else:
            r["trend_threshold_pace"] = None
            r["relative_effort_index"] = None
        if (
            eff_pace
            and r.get("effort_type") in eligible_types
            and r.get("outcome_category") == "completed"
            and not r.get("raced_with_active_pain")
        ):
            history.append((cur_d, eff_pace))

def normalize_races_histories(check_only=False, effort_model=None):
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
            dur = parse_duration_sec(r.get("best_time_str"))
            km = r.get("actual_km")
            if dur and isinstance(km, (int, float)) and km > 0:
                r["avg_pace"] = format_pace(dur / float(km))
            effort = r.get("effort_type") or ""
            check_keys = ["best_time_str", "avg_pace", "elevation_d_plus_m", "avg_hr_bpm"]
            if effort not in ("dnf", "dns", "non_competitive"):
                check_keys = ["pos_overall", "pos_category"] + check_keys
            r["missing_fields"] = [k for k in check_keys if r.get(k) is None]
            r["incomplete_core_data"] = any(k in r["missing_fields"] for k in ("pos_overall", "best_time_str"))
            r["incomplete_secondary_data"] = any(k in r["missing_fields"] for k in ("pos_category", "elevation_d_plus_m", "avg_hr_bpm"))
        if effort_model:
            apply_effort_trend(races, parsed_dates, effort_model)
        data["total_races"] = len(races)
        data["prized_races"] = sum(1 for r in races if r.get("podium_prize"))
        out = json.dumps(data, ensure_ascii=False, indent=4) + "\n"
        if check_only:
            if raw.replace("\r\n", "\n") != out:
                raise SystemExit(f"races-history non normalizzato: {fp}")
        elif raw.replace("\r\n", "\n") != out:
            with open(fp, "w", encoding="utf-8", newline="\n") as f:
                f.write(out)

def main():
    check_only = "--check" in sys.argv
    validate_all_json()
    with open(CFG_PATH, "r", encoding="utf-8-sig") as f:
        cfg = json.load(f)
    normalize_races_histories(check_only=check_only, effort_model=cfg.get("effort_model"))
    ver = cfg["version"]
    expected_js = build_ui_js(cfg)
    cur_js = open(UI_JS_PATH, "r", encoding="utf-8-sig").read() if os.path.isfile(UI_JS_PATH) else ""
    if check_only:
        if cur_js != expected_js:
            raise SystemExit("ui-config.js disallineato rispetto a project-config.json")
        for hp in HTML_PATHS:
            txt = open(hp, "r", encoding="utf-8-sig").read()
            if re.search(rf"\?v=(?!{re.escape(ver)}\b)", txt):
                raise SystemExit(f"Query string ?v= disallineata in {hp}")
        print("CHECK OK")
        return
    with open(UI_JS_PATH, "w", encoding="utf-8", newline="\n") as f:
        f.write(expected_js)
    for hp in HTML_PATHS:
        txt = open(hp, "r", encoding="utf-8-sig").read()
        txt = re.sub(r"\?v=[^\"']+", f"?v={ver}", txt)
        with open(hp, "w", encoding="utf-8", newline="\n") as f:
            f.write(txt)
    if os.path.isfile(os.path.join("scripts", "pack-dev-context.py")):
        subprocess.run([sys.executable, os.path.join("scripts", "pack-dev-context.py")], check=True)
    print("SYNC OK")

if __name__ == "__main__":
    main()