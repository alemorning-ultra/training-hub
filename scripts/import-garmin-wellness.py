import json, struct, sys, zipfile
from datetime import datetime, timedelta, timezone
from pathlib import Path

def load_fit_hrv(base, slot):
    up_dir = base / "DI-Connect-Uploaded-Files"
    if not up_dir.is_dir(): return
    ep, st_map = datetime(1989, 12, 31, tzinfo=timezone.utc), {1: "NONE", 2: "POOR", 3: "BALANCED", 4: "LOW", 5: "UNBALANCED"}
    for zp in sorted(up_dir.rglob("*.zip")):
        with zipfile.ZipFile(zp) as zf:
            for info in zf.infolist():
                if not info.filename.lower().endswith(".fit") or info.file_size > 25000: continue
                raw = zf.read(info.filename)
                if len(raw) < 16 or raw[8:12] != b".FIT": continue
                pos, end, defs = raw[0], len(raw) - 2, {}
                while pos < end:
                    rh = raw[pos]
                    if rh & 0x40:
                        lm, arch, nf = rh & 0x0F, raw[pos + 2], raw[pos + 5]
                        gmn = struct.unpack("<H" if arch == 0 else ">H", raw[pos + 3:pos + 5])[0]
                        pos += 6
                        flds = [(raw[pos + i * 3], raw[pos + i * 3 + 1]) for i in range(nf)]
                        pos += nf * 3 + (1 + raw[pos + nf * 3] * 3 if (rh & 0x20) and pos + nf * 3 < end else 0)
                        defs[lm] = (gmn, "<" if arch == 0 else ">", flds)
                    else:
                        lm = ((rh >> 5) & 3) if (rh & 0x80) else (rh & 0x0F)
                        pos += 1
                        if lm not in defs: break
                        gmn, bo, flds = defs[lm]
                        sz = sum(f[1] for f in flds)
                        if gmn == 370 and pos + sz <= end:
                            vals, off = {}, pos
                            for fn, fs in flds:
                                ch = raw[off:off + fs]; off += fs
                                vals[fn] = struct.unpack(bo + "I", ch)[0] if fs == 4 else (struct.unpack(bo + "H", ch)[0] if fs == 2 else ch[0])
                            ts = vals.get(253)
                            if ts and ts != 0xFFFFFFFF:
                                rec = slot((ep + timedelta(seconds=ts)).date().isoformat())
                                if rec["hrv_ms"] is None and vals.get(1) not in (None, 0xFFFF): rec["hrv_ms"] = round(vals[1] / 128.0, 1)
                                if rec["hrv_low_ms"] is None and vals.get(4) not in (None, 0xFFFF): rec["hrv_low_ms"] = round(vals[4] / 128.0, 1)
                                if rec["hrv_high_ms"] is None and vals.get(5) not in (None, 0xFFFF): rec["hrv_high_ms"] = round(vals[5] / 128.0, 1)
                                if not rec["hrv_status"] and vals.get(6) in st_map: rec["hrv_status"] = st_map[vals[6]]
                        pos += sz

def main():
    if len(sys.argv) < 2:
        raise SystemExit("Uso: py scripts/import-garmin-wellness.py <DI_CONNECT> [athlete_id]")
    base = Path(sys.argv[1])
    athlete_id = sys.argv[2] if len(sys.argv) >= 3 else json.loads(Path("public/data/athletes/index.json").read_text(encoding="utf-8-sig"))["default_athlete_id"]
    out_path = Path("public/data/athletes") / athlete_id / "wellness-history.json"
    by_date = {r["date"]: r for r in json.loads(out_path.read_text(encoding="utf-8-sig")).get("days", [])} if out_path.is_file() else {}
    def slot(dt):
        return by_date.setdefault(dt, {"date": dt, "sleep_hours": None, "deep_min": None, "light_min": None, "rem_min": None, "awake_min": None, "sleep_score": None, "sleep_stress": None, "respiration_avg": None, "hrv_ms": None, "hrv_low_ms": None, "hrv_high_ms": None, "hrv_status": None, "spo2_pct": None, "resting_hr_bpm": None, "fitness_age": None})
    for fp in sorted((base / "DI-Connect-Wellness").glob("*_sleepData.json")):
        for row in json.loads(fp.read_text(encoding="utf-8-sig")):
            dt = row.get("calendarDate") if isinstance(row, dict) else None
            if not dt: continue
            rec = slot(dt)
            deep, light, rem, awake = (int(row.get(k) or 0) for k in ("deepSleepSeconds", "lightSleepSeconds", "remSleepSeconds", "awakeSleepSeconds"))
            if deep + light + rem > 0:
                rec["sleep_hours"], rec["deep_min"], rec["light_min"], rec["rem_min"], rec["awake_min"] = round((deep + light + rem) / 3600.0, 2), round(deep / 60.0), round(light / 60.0), round(rem / 60.0), round(awake / 60.0)
            sc = (row.get("sleepScores") or {}).get("overallScore")
            if sc is not None: rec["sleep_score"] = int(sc)
            if row.get("avgSleepStress") is not None: rec["sleep_stress"] = round(float(row["avgSleepStress"]), 1)
            if row.get("averageRespiration") is not None: rec["respiration_avg"] = round(float(row["averageRespiration"]), 1)
    for fp in sorted((base / "DI-Connect-Wellness").glob("*_healthStatusData.json")):
        for row in json.loads(fp.read_text(encoding="utf-8-sig")):
            dt = row.get("calendarDate") if isinstance(row, dict) else None
            if not dt: continue
            rec = slot(dt)
            for m in (row.get("metrics") or ()):
                mt, mv = m.get("type"), m.get("value")
                if mt == "HRV":
                    if mv is not None: rec["hrv_ms"] = round(float(mv), 1)
                    if m.get("baselineLowerLimit") is not None: rec["hrv_low_ms"] = round(float(m["baselineLowerLimit"]), 1)
                    if m.get("baselineUpperLimit") is not None: rec["hrv_high_ms"] = round(float(m["baselineUpperLimit"]), 1)
                    if m.get("status"): rec["hrv_status"] = str(m["status"])
                elif mt == "SPO2" and mv is not None:
                    rec["spo2_pct"] = round(float(mv), 1)
                elif mt == "HR" and mv is not None and rec["resting_hr_bpm"] is None:
                    rec["resting_hr_bpm"] = round(float(mv))
    uds_files = sorted((base / "DI-Connect-Aggregator").glob("UDSFile_*.json"))
    spans = [fp.stem.split("_")[1:3] for fp in uds_files if len(fp.stem.split("_")) >= 3]
    for (_, prev_end), (cur_start, _) in zip(spans, spans[1:]):
        if cur_start > prev_end:
            print(f"AVVISO UDS GAP: {prev_end} -> {cur_start}")
    for fp in uds_files:
        for row in json.loads(fp.read_text(encoding="utf-8-sig")):
            dt = row.get("calendarDate") if isinstance(row, dict) else None
            rhr = row.get("restingHeartRate") if isinstance(row, dict) else None
            if dt and rhr is None: rhr = row.get("currentDayRestingHeartRate")
            if dt and rhr is not None: slot(dt)["resting_hr_bpm"] = round(float(rhr))
    for fp in sorted((base / "DI-Connect-Wellness").glob("*_fitnessAgeData.json")):
        raw_fa = json.loads(fp.read_text(encoding="utf-8-sig"))
        for row in (raw_fa if isinstance(raw_fa, list) else [raw_fa]):
            if not isinstance(row, dict): continue
            dt = str(row.get("calendarDate") or row.get("asOfDateGmt") or "")[:10]
            fa = next((row[k] for k in ("currentBioAge", "fitnessAge", "currentFitnessAge", "biometricAge") if isinstance(row.get(k), (int, float))), None)
            if len(dt) == 10:
                rec = slot(dt)
                if fa is not None: rec["fitness_age"] = round(float(fa), 1)
                if rec["resting_hr_bpm"] is None and isinstance(row.get("rhr"), (int, float)): rec["resting_hr_bpm"] = round(float(row["rhr"]))
    load_fit_hrv(base, slot)
    days = [by_date[k] for k in sorted(by_date)]
    out_path.parent.mkdir(parents=True, exist_ok=True)
    with open(out_path, "w", encoding="utf-8", newline="\n") as f:
        f.write(json.dumps({"schema_version": "training-hub-ml-wellness-v1", "athlete_id": athlete_id, "total_days": len(days), "days": days}, ensure_ascii=False, indent=4) + "\n")
    print(f"OK: {out_path} ({len(days)} giorni)")

if __name__ == "__main__":
    main()
