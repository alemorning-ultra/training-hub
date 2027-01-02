"""Pannello Admin locale (solo 127.0.0.1) per export Bundle AI + Diff e Contesto Plan."""
from datetime import datetime
import hashlib
import json
import os
from pathlib import Path
import subprocess
from http.server import BaseHTTPRequestHandler, HTTPServer

ROOT_DIR = Path(__file__).resolve().parents[1]
ATH_DIR = ROOT_DIR / "public" / "data" / "athletes"
DEFAULT_PORT = int(os.environ.get("PORT", 8000))
IS_REMOTE_SERVER = bool(os.environ.get("PORT", "").strip())
SKIP_DIRS = {".git", "__pycache__", "node_modules", ".venv", "venv", "reports"}
SKIP_EXT = {".png", ".jpg", ".jpeg", ".webp", ".ico", ".pdf", ".xlsx", ".xls", ".zip", ".pyc"}


def BuildDataSummaryLines():
    out = ["===== DATA SUMMARY ====="]
    if ATH_DIR.is_dir():
        for fp in sorted(ATH_DIR.rglob("*.json")):
            rel = fp.relative_to(ROOT_DIR).as_posix()
            if rel.endswith("/index.json") or ".local." in fp.name:
                continue
            data = json.loads(fp.read_text(encoding="utf-8-sig"))
            keys = sorted(data.keys()) if isinstance(data, dict) else []
            out.append(rel + " | keys=" + str(keys))
    return out


def BuildDevBundleText(include_diff=True):
    parts = BuildDataSummaryLines()
    if include_diff:
        st = subprocess.check_output(["git", "status", "--short"], cwd=ROOT_DIR, text=True, encoding="utf-8", errors="replace")
        df = subprocess.check_output(["git", "diff"], cwd=ROOT_DIR, text=True, encoding="utf-8", errors="replace")
        parts.append("===== GIT STATUS =====" + chr(10) + st + chr(10) + "===== GIT DIFF =====" + chr(10) + df)
    for fp in sorted(ROOT_DIR.rglob("*")):
        if not fp.is_file() or any(d in SKIP_DIRS for d in fp.parts):
            continue
        rel = fp.relative_to(ROOT_DIR).as_posix()
        if fp.name.startswith("audit_") or fp.name in {".env", "training-hub-dev-context.txt", "coach-bootstrap.json"} or ".local." in fp.name:
            continue
        if fp.suffix.lower() in SKIP_EXT or (rel.startswith("public/data/athletes/") and rel != "public/data/athletes/index.json"):
            continue
        raw_b = fp.read_bytes()
        sha8 = hashlib.sha256(raw_b).hexdigest()[:8]
        parts.append("===== FILE: " + rel + " | SHA256: " + sha8 + " =====" + chr(10) + raw_b.decode("utf-8-sig", errors="replace").replace("\r\n", "\n"))
    return chr(10).join(parts) + chr(10)


def ApplyVerifiedPatch(rel_path, expected_sha8, replacements):
    target = Path(rel_path)
    assert target.is_file(), f'FILE_MISSING: {rel_path}'
    raw = target.read_bytes()
    actual_sha8 = hashlib.sha256(raw).hexdigest()[:8]
    if actual_sha8 != expected_sha8:
        raise SystemExit(f'SYNC_MISMATCH: {rel_path} ({actual_sha8} != {expected_sha8})')
    updated = raw.decode('utf-8-sig').replace('\r\n', '\n')
    for old_block, new_block in replacements:
        assert updated.count(old_block) == 1, f'ANCHOR_COUNT_ERR: {old_block[:60]}'
        updated = updated.replace(old_block, new_block, 1)
    if target.suffix.lower() == '.py':
        compile(updated, rel_path, 'exec')
    elif target.suffix.lower() == '.json':
        json.loads(updated)
    elif target.suffix.lower() == '.js':
        subprocess.run(['node', '--input-type=module', '--check'], input=updated, text=True, encoding='utf-8', check=True)
    target.write_bytes(updated.encode('utf-8'))
    return hashlib.sha256(updated.encode('utf-8')).hexdigest()[:8]


def BuildPlanContextBytes():
    now_dt = datetime.now()
    today_iso = now_dt.strftime("%Y-%m-%d")
    file_date = now_dt.strftime("%d-%m-%Y")
    idx = json.loads((ATH_DIR / "index.json").read_text(encoding="utf-8-sig"))
    aid = idx["default_athlete_id"]
    prof = json.loads((ATH_DIR / aid / "profile.json").read_text(encoding="utf-8-sig"))
    plans = prof.get("plans") or []
    act = next((x for x in plans if x.get("status") == "active"), plans[0])
    yr = str(act["season_year"])
    slug = str(act["plan_id"])
    pdata = json.loads((ATH_DIR / aid / yr / (slug + ".json")).read_text(encoding="utf-8-sig"))
    boot_p = ROOT_DIR / "docs" / "coach-bootstrap.json"
    boot = json.loads(boot_p.read_text(encoding="utf-8-sig")) if boot_p.is_file() else {}
    weeks = (pdata.get("schedule") or {}).get("weeks", [])
    cur_i = next((i for i, w in enumerate(weeks) if any(d.get("iso_date") == today_iso for d in (w.get("days") or []))), -1)
    win_wks = weeks[max(0, cur_i - 1):min(len(weeks), cur_i + 2)] if cur_i >= 0 else weeks[:3]
    cfg_data = json.loads((ROOT_DIR / "public" / "data" / "project-config.json").read_text(encoding="utf-8-sig"))
    dict_data = json.loads((ROOT_DIR / "public" / "data" / "race-strategy-dictionary.v1.json").read_text(encoding="utf-8-sig"))
    cat_data = json.loads((ROOT_DIR / "public" / "data" / "exercise-catalog.json").read_text(encoding="utf-8-sig"))
    last_loads = {}
    for dl in (pdata.get("daily_logs") or []):
        bio = dl.get("biometrics") or {}
        for eid, val in (dl.get("strength_load_overrides") or {}).items():
            if isinstance(val, str) and val.strip():
                last_loads[eid] = {"date": dl.get("date"), "load": val.strip(), "pain_score": bio.get("pain_score")}
    out = {"context_version": "training-hub-plan-context-v4", "context_type": "coach", "exported_date": today_iso, "exported_at": now_dt.isoformat(timespec="seconds"), "athlete_id": aid, "season_year": yr, "race_slug": slug, "project_paths": {"root_dir": ROOT_DIR.name, "profile_json": f"public/data/athletes/{aid}/profile.json", "race_json": f"public/data/athletes/{aid}/{yr}/{slug}.json", "project_config_json": "public/data/project-config.json", "race_strategy_dictionary_json": "public/data/race-strategy-dictionary.v1.json", "exercise_catalog_json": "public/data/exercise-catalog.json", "architecture_md": "docs/architecture-and-rules.md"}, "directives_and_rules": boot.get("directives_and_rules"), "repo_tree_index": boot.get("repo_tree_index", []), "profile": prof, "plan_meta": pdata.get("meta"), "clinical_protocol": pdata.get("clinical"), "operational_protocol": pdata.get("protocol"), "nutrition_tables": (pdata.get("nutrition") or {}).get("tables", []), "project_config": cfg_data, "race_strategy_dictionary": dict_data, "race_nutrition_strategy": pdata.get("race_nutrition_strategy"), "exercise_catalog": cat_data, "strength_routines": (pdata.get("strength") or {}).get("routines", []), "schedule": {"weeks": win_wks}, "effective_prescription_source": "clinical_gate_overrides_schedule", "reminders": pdata.get("reminders", []), "last_strength_loads": last_loads, "daily_logs": (pdata.get("daily_logs") or [])[-7:]}
    return (json.dumps(out, ensure_ascii=False, indent=4) + chr(10)).encode("utf-8"), f"training-hub-plan-context-{aid}-{file_date}.json"


def BuildAdminHtmlPage():
    return '<!DOCTYPE html><html lang=it><head><meta charset=UTF-8><meta name=viewport content=width=device-width><title>Admin Locale - Training Hub</title><style>*{box-sizing:border-box}html,body{margin:0;width:100%;overflow-x:hidden}body{min-height:100dvh;display:flex;align-items:center;justify-content:center;background:#14120e;color:#f2ede2;font-family:system-ui,sans-serif;padding:16px}.card{width:100%;max-width:440px;background:#1e1b14;border:1px solid #6e624a;border-radius:4px;padding:24px 18px;text-align:center}h1{margin:0 0 6px;font-size:1.15rem;letter-spacing:.08em;text-transform:uppercase;color:#e8b26e}.sub{margin:0 0 20px;font-size:.78rem;color:#9e947e}.btn{display:block;margin-top:10px;padding:12px 14px;border:1px solid #6e624a;border-radius:3px;color:#f2ede2;text-decoration:none;font:700 .78rem ui-monospace,monospace;letter-spacing:.06em;text-transform:uppercase}.btn:hover{background:#e8b26e;border-color:#e8b26e;color:#14120e}.pri{background:#e8b26e;border-color:#e8b26e;color:#14120e}.pri:hover{background:#f0c287}</style></head><body><main class=card><h1>Admin Locale</h1><p class=sub>Training Hub &bull; Solo 127.0.0.1</p><a class="btn pri" href=/export-bundle?diff=1>Scarica Bundle AI + Diff</a><a class=btn href=/export-plan>Scarica Contesto Plan</a></main></body></html>'


class _LocalAdminRequestHandler(BaseHTTPRequestHandler):
    def log_message(self, fmt, *args):
        pass

    def do_GET(self):
        if IS_REMOTE_SERVER:
            self.send_response(403)
            self.end_headers()
            return
        if self.path.startswith("/export-bundle"):
            body = BuildDevBundleText(include_diff=("diff=1" in self.path)).encode("utf-8")
            fname = "audit_ai_bundle.txt"
            ctype = "text/plain; charset=utf-8"
        elif self.path.startswith("/export-plan"):
            body, fname = BuildPlanContextBytes()
            ctype = "application/json; charset=utf-8"
        else:
            body = BuildAdminHtmlPage().encode("utf-8")
            fname = ""
            ctype = "text/html; charset=utf-8"
        self.send_response(200)
        self.send_header("Content-Type", ctype)
        if fname:
            self.send_header("Content-Disposition", "attachment; filename=" + fname)
        self.end_headers()
        self.wfile.write(body)


def main():
    host = "127.0.0.1"
    print(f"Admin locale attivo su http://{host}:{DEFAULT_PORT}")
    HTTPServer((host, DEFAULT_PORT), _LocalAdminRequestHandler).serve_forever()


if __name__ == "__main__":
    main()

