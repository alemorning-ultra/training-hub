function BuildClinicalExport(aid, yr, disp, ws, well, rm, dltSpan, w_map) {
    const b_d = Number(rm.baseline_days) || 30, min_o = Number(rm.min_baseline_obs) || 10;
    const min_s = Number(rm.min_stop_days) || 4, pre_d = Number(rm.pre_window_days) || 5;
    const br = Number(rm.bridge_gap_days) || 1, rhr_t = Number(rm.rhr_alert_delta_bpm) || 1.5;
    const f_max = Number(rm.fast_pace_max_sec) || 260, st_min = Number(rm.steep_grade_min_m_per_km) || 35;
    const inY = function (d) { return yr === "all" || String(d || "").startsWith(yr + "-"); };
    const ws_max = ws.reduce(function (m, x) { return x.date > m ? x.date : m; }, "");
    const wl_max = well.reduce(function (m, x) { return x.date > m ? x.date : m; }, "");
    const sync_end = (ws_max && wl_max) ? (ws_max < wl_max ? ws_max : wl_max) : (ws_max || wl_max);
    const seen = {}, trig_set = new Set(), sys_cnt = {};
    disp.forEach(function (r, idx) {
        const all_z = r.injury_zone || [];
        all_z.filter(function (z) { return String(z).startsWith("systemic_"); }).forEach(function (z) { if (inY(r.date)) sys_cnt[z] = (sys_cnt[z] || 0) + 1; });
        const zs = all_z.filter(function (z) { return !String(z).startsWith("systemic_"); });
        if (r.issue_onset !== "pre_race" || !zs.length) return;
        const fresh = zs.filter(function (z) { return !seen[z] || ((Date.parse(r.date) - Date.parse(seen[z])) / 86400000) > 45; });
        zs.forEach(function (z) { seen[z] = r.date; });
        if (fresh.length && inY(r.date)) trig_set.add((idx > 0 ? disp[idx - 1] : r).date + "|" + r.date);
    });
    const winStats = function (dt) {
        const ps = AddIsoDays(dt, -14), pe = AddIsoDays(dt, 5);
        const pre = ws.filter(function (w) { return w.date >= ps && w.date <= dt; });
        const runs = pre.filter(function (w) { return (w.sport === "run" || w.sport === "trail_run") && (w.distance_km || 0) > 0; });
        const eff = runs.filter(function (w) { return !w.hr_avg_suspect && w.avg_power_w > 0 && w.avg_hr_bpm > 0; }).map(function (w) { return { v: w.avg_power_w / w.avg_hr_bpm }; });
        const mins = function (arr, sp) { return Math.round(arr.filter(function (w) { return w.sport === sp; }).reduce(function (a, w) { return a + (Number(w.moving_time_sec || w.duration_sec) || 0) / 60; }, 0)); };
        const post = ws.filter(function (w) { return w.date > dt && w.date <= pe && !w.linked_race_date; });
        return {
            fast_km_14d: Number(runs.filter(function (w) { const p0 = PaceToSec(w.avg_pace); return p0 !== null && p0 <= f_max; }).reduce(function (a, w) { return a + w.distance_km; }, 0).toFixed(1)),
            steep_km_14d: Number(runs.filter(function (w) { return ((w.elevation_d_plus_m || 0) / w.distance_km) >= st_min; }).reduce(function (a, w) { return a + w.distance_km; }, 0).toFixed(1)),
            gct_ms_14d: AvgNums(runs, "ground_contact_ms"), vosc_cm_14d: AvgNums(runs, "vertical_osc_cm"), w_per_bpm_14d: AvgNums(eff, "v"),
            strength_min_14d: mins(pre, "strength"), rehab_min_14d: mins(pre, "rehab_mobility"),
            post_run_km_5d: Number(post.filter(function (w) { return w.sport === "run" || w.sport === "trail_run"; }).reduce(function (a, w) { return a + (w.distance_km || 0); }, 0).toFixed(1)),
            d_hrv_pre: dltSpan(ps, dt, "hrv_ms"), d_rhr_pre: dltSpan(ps, dt, "resting_hr_bpm"),
            d_hrv_post: dltSpan(AddIsoDays(dt, 1), pe, "hrv_ms"), d_rhr_post: dltSpan(AddIsoDays(dt, 1), pe, "resting_hr_bpm")
        };
    };
    const yr_r = disp.filter(function (r) { return inY(r.date); });
    const triggers = [], clean = [];
    yr_r.forEach(function (r) {
        const hit = Array.from(trig_set).find(function (k) { return k.endsWith("|" + r.date); });
        if (hit) triggers.push({ date: r.date, trigger_date: hit.split("|")[0], race_name: r.race_name, injury_zone: r.injury_zone, stats: winStats(hit.split("|")[0]) });
        else if (!Array.from(trig_set).some(function (k) { return k.startsWith(r.date + "|"); }) && !((r.injury_zone || []).filter(function (z) { return !String(z).startsWith("systemic_"); }).length)) clean.push({ date: r.date, stats: winStats(r.date) });
    });
    const yr_w = well.filter(function (d) { return inY(d.date); });
    const runs_d = new Set(ws.filter(function (w) { return w.sport === "run" || w.sport === "trail_run"; }).map(function (w) { return w.date; }));
    const raw_b = []; let st = "";
    for (let cur = "2024-01-02"; sync_end && cur <= sync_end; cur = AddIsoDays(cur, 1)) {
        if (!runs_d.has(cur)) st = st || cur;
        else if (st) { if ((Date.parse(cur) - Date.parse(st)) / 86400000 >= min_s) raw_b.push([st, AddIsoDays(cur, -1)]); st = ""; }
    }
    if (st && sync_end && (Date.parse(sync_end) - Date.parse(st)) / 86400000 + 1 >= min_s) raw_b.push([st, sync_end]);
    const blocks = [];
    raw_b.forEach(function (b) {
        if (blocks.length && (Date.parse(b[0]) - Date.parse(blocks[blocks.length - 1][1])) / 86400000 - 1 <= br) {
            const dh0 = dltSpan(blocks[blocks.length - 1][0], b[1], "hrv_ms");
            if (dh0 !== null && dh0 < 0) { blocks[blocks.length - 1][1] = b[1]; return; }
        }
        blocks.push(b.slice());
    });
    const rec_blocks = blocks.filter(function (b) { return inY(b[0]) || inY(b[1]); }).map(function (b) {
        const dh = dltSpan(b[0], b[1], "hrv_ms"), dr = dltSpan(b[0], b[1], "resting_hr_bpm");
        const pre_h = dltSpan(AddIsoDays(b[0], -pre_d), AddIsoDays(b[0], -1), "hrv_ms");
        const supp = (dh !== null && dh < 0) || (dr !== null && dr >= rhr_t);
        return { start: b[0], end: b[1], days: Math.round((Date.parse(b[1]) - Date.parse(b[0])) / 86400000) + 1, class: supp ? "suppressed_stop_4plus" : "planned_deload_4plus", subtype: supp ? ((pre_h !== null && pre_h < 0) ? "pre_loaded" : "acute_onset") : null, d_hrv_30d: dh, d_rhr_30d: dr };
    });
    const out_band = yr_w.filter(function (d) { return d.hrv_status && d.hrv_status !== "BALANCED" && d.hrv_status !== "IN_RANGE"; }).length;
    return {
        schema_version: "training-hub-clinical-review-v1", athlete_id: aid, period_key: yr, sync_end: sync_end,
        recovery_model: { baseline_days: b_d, min_baseline_obs: min_o, min_stop_days: min_s, pre_window_days: pre_d, bridge_gap_days: br, rhr_alert_delta_bpm: rhr_t, fast_pace_max_sec: f_max, steep_grade_min_m_per_km: st_min },
        trigger_vs_clean: { triggers: triggers, clean_count: clean.length, clean_stats: clean.map(function (c) { return c.stats; }) },
        wellness_profile: { days: yr_w.length, sleep_hours: AvgNums(yr_w, "sleep_hours"), deep_min: AvgNums(yr_w, "deep_min"), rem_min: AvgNums(yr_w, "rem_min"), awake_min: AvgNums(yr_w, "awake_min"), sleep_score: AvgNums(yr_w, "sleep_score"), sleep_stress: AvgNums(yr_w, "sleep_stress"), respiration_avg: AvgNums(yr_w, "respiration_avg"), hrv_ms: AvgNums(yr_w, "hrv_ms"), hrv_low_ms: AvgNums(yr_w, "hrv_low_ms"), hrv_high_ms: AvgNums(yr_w, "hrv_high_ms"), hrv_out_of_band_days: out_band, resting_hr_bpm: AvgNums(yr_w, "resting_hr_bpm"), fitness_age_avg: AvgNums(yr_w, "fitness_age") },
        systemic_flags: sys_cnt, recovery_blocks: rec_blocks,
        clinical_review_contract: { target_file: "public/data/athletes/" + aid + "/clinical-reviews.json", key: "reviews_by_period." + yr, required_fields: ["reviewed_at", "reviewed_by", "classification", "summary", "red_flags", "actionable_notes", "limitations"] }
    };
}
function AttachSectionSelect(root, tbl, rows, opts) {
    if (rows.length <= 1) { root.appendChild(tbl); return; }
    const sel = MkNode("select", "no-print watch-preview-select");
    sel.id = opts.id;
    sel.setAttribute("aria-label", opts.label);
    const sel_items = [{ value: "all", label: "Tutti", pinned: true }].concat(rows.map(function (r, idx) {
        return { value: String(idx), label: opts.fmt(r), pinned: Boolean(opts.pinIdx !== undefined && idx === opts.pinIdx) };
    }));
    window.TrainingHubUI.PopulateOrderedSelect(sel, sel_items, { default_value: opts.defVal });
    const host = MkNode("div", "no-print"); let page = 1;
    const pp = window.TrainingHubUI ? window.TrainingHubUI.GetPageSize(10, 20) : 10, pgs = Math.max(1, Math.ceil(rows.length / pp));
    const sync = function () {
        const all = sel.value === "all", s0 = (page - 1) * pp;
        Array.from(tbl.querySelectorAll("tbody tr")).forEach(function (tr, i) { tr.classList.toggle("is-report-hidden", all ? (i < s0 || i >= s0 + pp) : (String(i) !== sel.value)); });
        host.innerHTML = "";
        if (all && rows.length > pp && window.TrainingHubUI) host.appendChild(window.TrainingHubUI.BuildPaginationBar({ current_page: page, total_pages: pgs, total_items: rows.length, scroll_anchor: tbl, on_page_change: function (p) { page = p; sync(); } }));
    };
    sel.onchange = function () { page = 1; sync(); }; root.append(sel, tbl, host); sync();
}
function FmtItDate(iso) { return (window.TrainingHubUI && window.TrainingHubUI.FormatItalianDate) ? window.TrainingHubUI.FormatItalianDate(iso) : String(iso || ""); }
function FmtItMonth(ym) { return ym ? FmtItDate(ym + "-01").replace(/^\d+\s+/, "") : ""; }
function FmtZone(z) { return (window.TrainingHubUI && window.TrainingHubUI.FormatEnumLabel) ? window.TrainingHubUI.FormatEnumLabel("injury_zone", z) : String(z || ""); }
function AvgNums(arr, key) {
    const vals = arr.map(function (x) { return x && x[key]; }).filter(function (v) { return typeof v === "number" && !isNaN(v); });
    return vals.length ? (vals.reduce(function (a, b) { return a + b; }, 0) / vals.length) : null;
}
function AddIsoDays(iso, delta) {
    const dt = new Date(Date.parse(iso + "T00:00:00Z") + delta * 86400000);
    return dt.toISOString().slice(0, 10);
}
function PaceToSec(p) {
    const parts = String(p || "").split(":").map(Number);
    return (parts.length >= 2 && !isNaN(parts[0]) && !isNaN(parts[1])) ? (parts[0] * 60 + parts[1]) : null;
}
function MkNode(tag, cls, txt) {
    const el = document.createElement(tag);
    if (cls) el.className = cls;
    if (txt !== undefined) el.textContent = String(txt);
    return el;
}
function MkTable(headers, rows) {
    const tbl = MkNode("table"), th = MkNode("thead"), hr = MkNode("tr"), tb = MkNode("tbody");
    headers.forEach(function (h) { hr.appendChild(MkNode("th", "", h)); });
    th.appendChild(hr);
    rows.forEach(function (r) {
        const tr = MkNode("tr");
        r.forEach(function (v, i) { const td = MkNode("td", "", v); if (i > 0 && headers[i]) td.setAttribute("data-col-label", headers[i]); tr.appendChild(td); });
        tb.appendChild(tr);
    });
    tbl.append(th, tb);
    return tbl;
}
async function LoadAthleteReport() {
    const q = new URLSearchParams(window.location.search);
    let aid = q.get("athlete") || "";
    const yr = q.get("year") || "all";
    if (!aid) {
        const ir = await fetch("data/athletes/index.json").catch(function () { return null; });
        const ij = ir && ir.ok ? await ir.json() : {};
        aid = ij.default_athlete_id || "";
    }
    const base = "data/athletes/" + encodeURIComponent(aid) + "/";
    const getJ = function (f) { return fetch(base + f).then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; }); };
    const [races_j, ws_j, wl_j] = await Promise.all([getJ("races-history.json"), getJ("workouts-history.json"), getJ("wellness-history.json")]);
    const races = (races_j && races_j.races) || [], ws = (ws_j && ws_j.workouts) || [], well = (wl_j && wl_j.days) || [];
    const inYr = function (d) { return yr === "all" || String(d || "").startsWith(yr + "-"); };
    const yrs = Array.from(new Set(races.concat(ws).map(function (x) { return String(x.date || "").slice(0, 4); }).filter(Boolean))).sort().reverse();
    const sel = document.getElementById("report-year-select");
    if (sel) {
        sel.innerHTML = '<option value="all">Tutte le stagioni</option>' + yrs.map(function (y) { return '<option value="' + y + '">Stagione ' + y + "</option>"; }).join("");
        sel.value = yr;
        sel.onchange = function () { window.location.search = "?athlete=" + encodeURIComponent(aid) + "&year=" + encodeURIComponent(sel.value); };
    }
    const rep_title = "Report Atleta (" + (yr === "all" ? "Tutte" : yr) + ")";
    if (window.TrainingHubUI) window.TrainingHubUI.SetPageTitle(rep_title);
    document.getElementById("report-title").textContent = rep_title;
    const w_map = {}; well.forEach(function (d) { if (d && d.date) w_map[d.date] = d; });
    const disp = races.filter(function (r) { return r.finish_status !== "dns"; });
    const yr_races = disp.filter(function (r) { return inYr(r.date); });
    const yr_ws = ws.filter(function (w) { return inYr(w.date); });
    const yr_well = well.filter(function (d) { return inYr(d.date); });
    const sl_a = AvgNums(yr_well, "sleep_hours"), hv_a = AvgNums(yr_well, "hrv_ms"), rh_a = AvgNums(yr_well, "resting_hr_bpm");
    const sub_el = document.getElementById("report-subtitle"); sub_el.innerHTML = "";
    ["Gare: " + yr_races.length, "Attività: " + yr_ws.length, "Sonno: " + (sl_a ? sl_a.toFixed(2) + " h" : "N/D"), "HRV: " + (hv_a ? hv_a.toFixed(1) + " ms" : "N/D"), "RHR: " + (rh_a ? rh_a.toFixed(1) + " bpm" : "N/D")].forEach(function (t) {
        sub_el.appendChild(MkNode("span", "report-meta-item", t));
    });
    const root = document.getElementById("report-body"); root.innerHTML = "";
    const by_s = {};
    yr_races.forEach(function (r) {
        const k = r.season || String(r.date || "").slice(0, 4);
        const b = by_s[k] || (by_s[k] = { n: 0, km: 0, dp: 0, dnf: 0, pain: 0, prize: 0 });
        b.n++; b.km += Number(r.actual_km) || 0; b.dp += Number(r.elevation_d_plus_m) || 0;
        if (r.finish_status === "dnf") b.dnf++;
        if (r.raced_with_active_pain) b.pain++;
        if (r.podium_prize) b.prize++;
    });
    root.appendChild(MkNode("h2", "", "1. Quadro Stagionale Gare"));
    const s_keys = Object.keys(by_s).sort();
    const s_rows = s_keys.map(function (k) { const b = by_s[k]; return [k, b.n, b.prize, b.km.toFixed(1) + " km", Math.round(b.dp) + " m", b.dnf, b.pain]; });
    if (s_keys.length > 1) {
        const st = s_keys.reduce(function (a, k) { const b = by_s[k]; return { n: a.n + b.n, prize: a.prize + b.prize, km: a.km + b.km, dp: a.dp + b.dp, dnf: a.dnf + b.dnf, pain: a.pain + b.pain }; }, { n: 0, prize: 0, km: 0, dp: 0, dnf: 0, pain: 0 });
        s_rows.push(["Totale " + (yr === "all" ? "periodo" : yr), st.n, st.prize, st.km.toFixed(1) + " km", Math.round(st.dp) + " m", st.dnf, st.pain]);
    }
    const s_tbl = MkTable(["Stagione", "Gare", "Premi", "Distanza", "D+", "DNF", "Dolore"], s_rows);
    AttachSectionSelect(root, s_tbl, s_rows, { id: "report-season-select", label: "Seleziona stagione gare", defVal: String(s_rows.length - 1), pinIdx: s_keys.length > 1 ? s_rows.length - 1 : undefined, fmt: function (r) { return r[0]; } });
    const months = {};
    const mSlot = function (m) { return months[m] || (months[m] = { km: 0, dp: 0, str: 0, crs: 0, reh: 0 }); };
    yr_ws.forEach(function (w) {
        if (w.linked_race_date) return;
        const b = mSlot(w.date.slice(0, 7)), mins = (Number(w.moving_time_sec || w.duration_sec) || 0) / 60;
        if (w.sport === "run" || w.sport === "trail_run") { b.km += Number(w.distance_km) || 0; b.dp += Number(w.elevation_d_plus_m) || 0; }
        else if (w.sport === "strength") b.str += mins;
        else if (w.sport === "ride" || w.sport === "virtual_ride" || w.sport === "swim") b.crs += mins;
        else if (w.sport === "rehab_mobility") b.reh += mins;
    });
    yr_races.forEach(function (r) { const b = mSlot(r.date.slice(0, 7)); b.km += Number(r.actual_km) || 0; b.dp += Number(r.elevation_d_plus_m) || 0; });
    root.appendChild(MkNode("h2", "", "2. Carichi Mensili & Wellness"));
    const m_keys = Object.keys(months).sort();
    const m_rows = m_keys.map(function (m) {
        const b = months[m], mw = well.filter(function (d) { return d.date.startsWith(m + "-"); });
        const s = AvgNums(mw, "sleep_hours"), h = AvgNums(mw, "hrv_ms"), rh = AvgNums(mw, "resting_hr_bpm");
        return [FmtItMonth(m), b.km.toFixed(1) + " km", Math.round(b.dp) + " m", Math.round(b.str) + "m", Math.round(b.crs) + "m", Math.round(b.reh) + "m", s ? s.toFixed(1) + "h" : "N/D", h ? h.toFixed(1) : "N/D", rh ? rh.toFixed(1) : "N/D"];
    });
    if (m_keys.length) {
        const tot = m_keys.reduce(function (a, m) { const b = months[m]; return { km: a.km + b.km, dp: a.dp + b.dp, str: a.str + b.str, crs: a.crs + b.crs, reh: a.reh + b.reh }; }, { km: 0, dp: 0, str: 0, crs: 0, reh: 0 });
        m_rows.push(["Totale " + (yr === "all" ? "periodo" : yr), tot.km.toFixed(1) + " km", Math.round(tot.dp) + " m", Math.round(tot.str) + "m", Math.round(tot.crs) + "m", Math.round(tot.reh) + "m", sl_a ? sl_a.toFixed(1) + "h" : "N/D", hv_a ? hv_a.toFixed(1) : "N/D", rh_a ? rh_a.toFixed(1) : "N/D"]);
    }
    const m_tbl = MkTable(["Mese", "Corsa", "D+", "Forza", "Cross", "Rehab", "Sonno", "HRV", "RHR"], m_rows);
    AttachSectionSelect(root, m_tbl, m_rows, { id: "report-month-select", label: "Seleziona mese", defVal: String(m_rows.length - 1), pinIdx: m_keys.length ? m_rows.length - 1 : undefined, fmt: function (r) { return r[0]; } });
    const rm = (window.TRAINING_HUB_UI && window.TRAINING_HUB_UI.recovery_model) || {};
    const b_days = Number(rm.baseline_days) || 30, min_obs = Number(rm.min_baseline_obs) || 10;
    const dltSpan = function (d0, d1, key) {
        const vals = [];
        for (let cur = d0; cur <= d1; cur = AddIsoDays(cur, 1)) {
            const ref = [];
            for (let k = 1; k <= b_days; k++) { const v = (w_map[AddIsoDays(cur, -k)] || {})[key]; if (typeof v === "number") ref.push(v); }
            const cv = (w_map[cur] || {})[key];
            if (typeof cv === "number" && ref.length >= min_obs) vals.push(cv - ref.reduce(function (a, b) { return a + b; }, 0) / ref.length);
        }
        return vals.length ? (vals.reduce(function (a, b) { return a + b; }, 0) / vals.length) : null;
    };
    const seen_z = {}, trig_rows = [];
    disp.forEach(function (r, idx) {
        const zs = (r.injury_zone || []).filter(function (z) { return !String(z).startsWith("systemic_"); });
        if (r.issue_onset !== "pre_race" || !zs.length) return;
        const fresh = zs.filter(function (z) { return !seen_z[z] || ((Date.parse(r.date) - Date.parse(seen_z[z])) / 86400000) > 45; });
        zs.forEach(function (z) { seen_z[z] = r.date; });
        if (!fresh.length || !inYr(r.date)) return;
        const trig = idx > 0 ? disp[idx - 1] : r, pre_s = AddIsoDays(trig.date, -14), post_e = AddIsoDays(trig.date, 5);
        const runs = ws.filter(function (w) { return w.date >= pre_s && w.date <= trig.date && (w.sport === "run" || w.sport === "trail_run") && (w.distance_km || 0) > 0; });
        const fast_max = Number(rm.fast_pace_max_sec) || 260, steep_min = Number(rm.steep_grade_min_m_per_km) || 35;
        const fast = runs.filter(function (w) { const ps = PaceToSec(w.avg_pace); return ps !== null && ps <= fast_max; }).reduce(function (a, w) { return a + w.distance_km; }, 0);
        const steep = runs.filter(function (w) { return ((w.elevation_d_plus_m || 0) / w.distance_km) >= steep_min; }).reduce(function (a, w) { return a + w.distance_km; }, 0);
        const post_km = ws.filter(function (w) { return w.date > trig.date && w.date <= post_e && !w.linked_race_date && (w.sport === "run" || w.sport === "trail_run"); }).reduce(function (a, w) { return a + (w.distance_km || 0); }, 0);
        const dh_pre = dltSpan(pre_s, trig.date, "hrv_ms"), dh_post = dltSpan(AddIsoDays(trig.date, 1), post_e, "hrv_ms");
        trig_rows.push([FmtItDate(trig.date), trig.race_name, fresh.map(FmtZone).join(", "), fast.toFixed(1) + " / " + steep.toFixed(1) + " km", post_km.toFixed(1) + " km", (dh_pre !== null ? (dh_pre >= 0 ? "+" : "") + dh_pre.toFixed(1) : "N/D") + " / " + (dh_post !== null ? (dh_post >= 0 ? "+" : "") + dh_post.toFixed(1) : "N/D") + " ms"]);
    });
    root.appendChild(MkNode("h2", "", "3. Specchietto Problemi Pre-Gara"));
    if (trig_rows.length) {
        const t_tbl = MkTable(["Data trigger", "Gara", "Zona", "14g pre (vel / rip)", "5g post", "dHRV pre/post"], trig_rows);
        AttachSectionSelect(root, t_tbl, trig_rows, { id: "report-trigger-select", label: "Seleziona episodio pre-gara", defVal: "all", fmt: function (r) { return r[0] + " — " + r[1]; } });
    } else {
        root.appendChild(MkNode("p", "pending-strategy-note", "Nessun nuovo esordio muscolo-scheletrico pre_race nella finestra selezionata."));
    }
    const cm = rm.clinical_markers || {}, ct = rm.clinical_texts || {};
    const fmtT = function (k, m) { return Object.keys(m).reduce(function (s, x) { return s.replace("{" + x + "}", m[x]); }, ct[k] || ""); };
    const evalRows = function (pk, p_lbl) {
        const r = BuildClinicalExport(aid, pk, disp, ws, well, rm, dltSpan, w_map);
        const tr = r.trigger_vs_clean.triggers, wp = r.wellness_profile, out = [];
        const push = function (t) { const p = t.split("|"); out.push({ pk: pk, row: [p[0] || t, p[1] || "", p[2] || ""] }); };
        if (tr.length) {
            const nSt = tr.filter(function (x) { return x.stats.steep_km_14d >= cm.steep_trigger_km_14d; }).length;
            const nFa = tr.filter(function (x) { return x.stats.fast_km_14d >= cm.fast_trigger_km_14d; }).length;
            const nPo = tr.filter(function (x) { return x.stats.post_run_km_5d >= cm.post_overload_km_5d; }).length;
            const nAu = tr.filter(function (x) { return (x.stats.d_hrv_post !== null && x.stats.d_hrv_post <= cm.hrv_drop_alert_ms) || (x.stats.d_rhr_post !== null && x.stats.d_rhr_post >= rm.rhr_alert_delta_bpm); }).length;
            if (nSt) push(fmtT("steep", { n: nSt, tot: tr.length, thr: cm.steep_trigger_km_14d }));
            if (nFa) push(fmtT("fast", { n: nFa, tot: tr.length, thr: cm.fast_trigger_km_14d }));
            if (nPo) push(fmtT("post", { n: nPo, tot: tr.length, thr: cm.post_overload_km_5d }));
            if (nAu) push(fmtT("autonomic", { n: nAu, tot: tr.length, h: cm.hrv_drop_alert_ms, r: rm.rhr_alert_delta_bpm }));
        }
        if (wp.sleep_hours !== null && wp.sleep_hours < cm.sleep_min_hours) push(fmtT("sleep", { v: wp.sleep_hours.toFixed(2), thr: cm.sleep_min_hours }));
        if (wp.days > 0 && (wp.hrv_out_of_band_days / wp.days) > cm.hrv_out_of_band_max_ratio) push(fmtT("oob", { pct: Math.round(wp.hrv_out_of_band_days * 100 / wp.days), max_pct: Math.round(cm.hrv_out_of_band_max_ratio * 100) }));
        const sys_k = Object.keys(r.systemic_flags); if (sys_k.length) push(fmtT("systemic", { items: sys_k.map(function (k) { return FmtZone(k) + ": " + r.systemic_flags[k]; }).join(", ") }));
        return out;
    };
    root.appendChild(MkNode("h2", "", "4. Valutazione Clinico-Sportiva"));
    const items = yr === "all" ? evalRows("all", "Tutto il periodo").concat(yrs.slice().reverse().reduce(function (a, y) { return a.concat(evalRows(y, y)); }, [])) : evalRows(yr, yr);
    if (items.length) {
        const c_tbl = MkTable(["Aspetto", "Dato rilevato", "Indicazione"], items.map(function (x) { return x.row; }));
        if (yr === "all" && window.TrainingHubUI) {
            const p_sel = MkNode("select", "no-print watch-preview-select"); p_sel.id = "report-clinical-period-select";
            const opts = [{ value: "MULTI", label: "Tutti", pinned: true }, { value: "all", label: "Tutto il periodo", pinned: true }].concat(yrs.slice().reverse().map(function (y) { return { value: y, label: y, pinned: false }; }));
            window.TrainingHubUI.PopulateOrderedSelect(p_sel, opts, { default_value: "all" });
            const host = MkNode("div", "no-print"); let pg = 1;
            const pp = window.TrainingHubUI.GetPageSize(10, 20);
            const syncC = function () {
                const vis = items.map(function (it, i) { return (p_sel.value === "MULTI" || it.pk === p_sel.value) ? i : -1; }).filter(function (i) { return i >= 0; });
                const s0 = (pg - 1) * pp, keep = new Set(vis.slice(s0, s0 + pp));
                Array.from(c_tbl.querySelectorAll("tbody tr")).forEach(function (tr, i) { tr.classList.toggle("is-report-hidden", !keep.has(i)); });
                host.innerHTML = "";
                if (vis.length > pp) host.appendChild(window.TrainingHubUI.BuildPaginationBar({ current_page: pg, total_pages: Math.ceil(vis.length / pp), total_items: vis.length, scroll_anchor: c_tbl, on_page_change: function (n) { pg = n; syncC(); } }));
            };
            p_sel.onchange = function () { pg = 1; syncC(); }; root.append(p_sel, c_tbl, host); syncC();
        } else root.appendChild(c_tbl);
    } else root.appendChild(MkNode("p", "pending-strategy-note", ct.clear || ""));
}
window.addEventListener("DOMContentLoaded", LoadAthleteReport);
