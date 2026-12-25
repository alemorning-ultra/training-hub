function MedNums(arr, key) {
    const v = arr.map(function (x) { return key ? (x && x[key]) : x; }).filter(function (n) { return typeof n === "number" && !isNaN(n); }).sort(function (a, b) { return a - b; });
    if (!v.length) return null;
    const m = Math.floor(v.length / 2);
    return v.length % 2 ? v[m] : (v[m - 1] + v[m]) / 2;
}
function ComputeAthleteScore(r_sub, w_sub, wl_sub, rm, age_val, ref_yr) {
    const sm = rm.athlete_score_model || {}, wt = sm.weights || {}, sw = sm.sub_weights || {};
    const cl = function (v) { return Math.max(1, Math.min(10, v)); };
    const unit = function (x) { return Math.max(0, Math.min(1, x)); };
    const rnd = function (v) { return v === null ? null : Number(v.toFixed(1)); };
    const runs = w_sub.filter(function (w) { return w.sport === "run" && !w.hr_avg_suspect && w.avg_power_w > 0 && w.avg_hr_bpm > 0; }).map(function (w) { return { v: w.avg_power_w / w.avg_hr_bpm }; });
    const eff = AvgNums(runs, "v"), e_min = Number(sm.eff_min), e_max = Number(sm.eff_max);
    const s_eff = eff !== null ? cl(1 + 9 * (eff - e_min) / Math.max(0.1, e_max - e_min)) : null;
    const fa_rows = wl_sub.filter(function (d) { return typeof d.fitness_age === "number" && !isNaN(d.fitness_age) && d.date; });
    const fa = AvgNums(fa_rows, "fitness_age"), fa_tgt = Math.max(1, Number(sm.fitness_age_gap_target));
    const fa_yr = fa_rows.length ? (fa_rows.reduce(function (a, d) { return a + Number(String(d.date).slice(0, 4)); }, 0) / fa_rows.length) : ref_yr;
    const eff_age = (typeof age_val === "number" && typeof ref_yr === "number") ? (age_val - (ref_yr - fa_yr)) : age_val;
    const s_fa = (typeof eff_age === "number" && fa !== null) ? cl(1 + 9 * unit((eff_age - fa) / fa_tgt)) : null;
    const eng_parts = [s_eff, s_fa].filter(function (v) { return v !== null; });
    const s_eng = eng_parts.length ? cl(eng_parts.reduce(function (a, b) { return a + b; }, 0) / eng_parts.length) : null;
    let s_race_dur = null;
    if (r_sub.length) {
        const dnf_r = r_sub.filter(function (r) { return r.finish_status === "dnf"; }).length / r_sub.length;
        const pain_r = r_sub.filter(function (r) {
            const anat_in_race = r.issue_onset === "in_race" && (r.injury_zone || []).some(function (z) { return !String(z).startsWith("systemic_"); });
            return Boolean(r.raced_with_active_pain) || anat_in_race;
        }).length / r_sub.length;
        s_race_dur = cl(10 * (1 - 0.8 * pain_r) * (1 - 0.5 * dnf_r));
    }
    const non_race = w_sub.filter(function (w) { return !w.linked_race_date; });
    const tot_sec = non_race.reduce(function (a, w) { return a + (Number(w.moving_time_sec || w.duration_sec) || 0); }, 0);
    const sup_sec = non_race.filter(function (w) { return w.sport === "strength" || w.sport === "rehab_mobility"; }).reduce(function (a, w) { return a + (Number(w.moving_time_sec || w.duration_sec) || 0); }, 0);
    const s_sup = tot_sec > 0 ? (1 + 9 * unit((sup_sec / tot_sec) / Number(sm.support_ratio_target))) : null;
    const w_dr = Number(sw.durability_race), w_ds = Number(sw.durability_support);
    const s_dur = (s_race_dur !== null && s_sup !== null) ? cl((w_dr * s_race_dur + w_ds * s_sup) / (w_dr + w_ds)) : (s_race_dur !== null ? cl(s_race_dur) : (s_sup !== null ? cl(s_sup) : null));
    const hrv_rows = wl_sub.filter(function (d) { return d.hrv_status; });
    const bal_set = new Set(rm.hrv_balanced_statuses || []);
    const s_hrv = hrv_rows.length ? cl(1 + 9 * (hrv_rows.filter(function (d) { return bal_set.has(d.hrv_status); }).length / hrv_rows.length)) : null;
    const sl = AvgNums(wl_sub, "sleep_hours"), sl_t = Number((rm.clinical_markers || {}).sleep_min_hours), sl_f = Number(sm.sleep_floor_hours);
    const s_sleep = sl !== null ? (1 + 9 * unit((sl - sl_f) / Math.max(0.1, sl_t - sl_f))) : null;
    const w_ah = Number(sw.autonomic_hrv), w_as = Number(sw.autonomic_sleep);
    const s_aut = (s_hrv !== null && s_sleep !== null) ? cl((w_ah * s_hrv + w_as * s_sleep) / (w_ah + w_as)) : (s_hrv !== null ? cl(s_hrv) : (s_sleep !== null ? cl(s_sleep) : null));
    const lbm = sm.load_balance_model || {}, cm_lb = rm.clinical_markers || {};
    const iso_wk = function (iso) {
        const dt = new Date(Date.parse(iso + "T00:00:00Z"));
        const dn = (dt.getUTCDay() + 6) % 7;
        dt.setUTCDate(dt.getUTCDate() - dn + 3);
        const ft = new Date(Date.UTC(dt.getUTCFullYear(), 0, 4));
        const wk = 1 + Math.round(((dt - ft) / 86400000 - 3 + ((ft.getUTCDay() + 6) % 7)) / 7);
        return dt.getUTCFullYear() + "-W" + String(wk).padStart(2, "0");
    };
    const wk_km = {}, wk_oob = {};
    non_race.forEach(function (w) { if ((w.sport === "run" || w.sport === "trail_run") && w.date) { const k = iso_wk(w.date); wk_km[k] = (wk_km[k] || 0) + (Number(w.distance_km) || 0); } });
    r_sub.forEach(function (r) { if (r.date) { const k = iso_wk(r.date); wk_km[k] = (wk_km[k] || 0) + (Number(r.actual_km) || 0); } });
    wl_sub.forEach(function (d) { if (d.date && d.hrv_status && !bal_set.has(d.hrv_status)) wk_oob[iso_wk(d.date)] = true; });
    const wks = Object.keys(wk_km).sort(), pw = Number(lbm.deload_prev_weeks);
    let elig = 0, deload = 0;
    for (let i = pw; i < wks.length; i++) {
        let psum = 0; for (let j = i - pw; j < i; j++) psum += wk_km[wks[j]];
        const prev_avg = psum / pw;
        if (prev_avg >= Number(lbm.deload_min_prev_km)) {
            elig++;
            if (wk_km[wks[i]] <= prev_avg * Number(lbm.deload_ratio) && !wk_oob[wks[i]]) deload++;
        }
    }
    const s_del = elig >= Number(lbm.deload_min_eligible_weeks) ? cl(1 + 9 * unit((deload / elig) / Number(lbm.deload_target_share))) : null;
    const s_spc = r_sub.length ? cl(1 + 9 * (r_sub.filter(function (r) { return Number((r.rolling_load || {}).races_last_30d || 0) < Number(cm_lb.dense_races_30d); }).length / r_sub.length)) : null;
    const f_max_lb = Number(rm.fast_pace_max_sec), st_min_lb = Number(rm.steep_grade_min_m_per_km);
    const pre_lb = Number(lbm.taper_pre_days), post_lb = Number(lbm.taper_post_days);
    const ok_tap = r_sub.filter(function (r) {
        const ps = AddIsoDays(r.date, -pre_lb), pe = AddIsoDays(r.date, post_lb);
        const pre_r = w_sub.filter(function (w) { return w.date >= ps && w.date < r.date && (w.sport === "run" || w.sport === "trail_run") && (w.distance_km || 0) > 0; });
        const stp = pre_r.filter(function (w) { return ((w.elevation_d_plus_m || 0) / w.distance_km) >= st_min_lb; }).reduce(function (a, w) { return a + w.distance_km; }, 0);
        const fst = pre_r.filter(function (w) { const pc = ParsePaceToSeconds(w.avg_pace); return pc !== null && pc <= f_max_lb; }).reduce(function (a, w) { return a + w.distance_km; }, 0);
        const pst = non_race.filter(function (w) { return w.date > r.date && w.date <= pe && (w.sport === "run" || w.sport === "trail_run"); }).reduce(function (a, w) { return a + (Number(w.distance_km) || 0); }, 0);
        return stp < Number(cm_lb.steep_trigger_km_14d) && fst < Number(cm_lb.fast_trigger_km_14d) && pst < Number(cm_lb.post_overload_km_5d);
    }).length;
    const s_tap = r_sub.length ? cl(1 + 9 * (ok_tap / r_sub.length)) : null;
    const lb_parts = [s_del, s_spc, s_tap].filter(function (v) { return v !== null; });
    const s_lb = lb_parts.length ? cl(lb_parts.reduce(function (a, b) { return a + b; }, 0) / lb_parts.length) : null;
    const avail = [["engine", s_eng], ["durability", s_dur], ["autonomic", s_aut], ["load_balance", s_lb]].filter(function (p) { return p[1] !== null && Number(wt[p[0]]) > 0; });
    const min_pil = Number(sm.min_pillars);
    const w_sum = avail.reduce(function (a, p) { return a + Number(wt[p[0]]); }, 0);
    const tot = (avail.length >= min_pil && w_sum > 0) ? avail.reduce(function (a, p) { return a + p[1] * (Number(wt[p[0]]) / w_sum); }, 0) : null;
    return { score: rnd(tot), engine: rnd(s_eng), durability: rnd(s_dur), autonomic: rnd(s_aut), load_balance: rnd(s_lb) };
}
function RenderScoreTrendSvg(pts) {
    const ns = "http://" + "www.w3." + "org/2000/svg";
    const w = 520, h = 228;
    const svg = document.createElementNS(ns, "svg");
    svg.setAttribute("viewBox", "0 0 " + w + " " + h);
    svg.setAttribute("class", "report-trend-svg");
    const el = function (t, a) { const n = document.createElementNS(ns, t); Object.keys(a).forEach(function (k) { n.setAttribute(k, a[k]); }); return n; };
    const y_title = el("text", { x: 34, y: 16, "text-anchor": "start", fill: "var(--muted)", "font-size": 12 }); y_title.textContent = "Voto (1–10)"; svg.appendChild(y_title);
    const y_of = function (v) { return 168 - ((v - 1) / 9) * 130; };
    [1, 4, 7, 10].forEach(function (ref) {
        const ry = y_of(ref);
        svg.appendChild(el("line", { x1: 34, y1: ry, x2: w - 14, y2: ry, stroke: "var(--border)", "stroke-width": 1, "stroke-dasharray": ref === 1 ? "none" : "4 4" }));
        const rl = el("text", { x: 28, y: ry + 4, "text-anchor": "end", fill: "var(--muted)", "font-size": 12 }); rl.textContent = String(ref); svg.appendChild(rl);
    });
    if (!pts.length) return svg;
    const step = pts.length > 1 ? (w - 76) / (pts.length - 1) : 0, skip = pts.length > 6 ? Math.ceil(pts.length / 5) : 1;
    const xy = pts.map(function (p, i) { return [48 + i * step, y_of(p.score)]; });
    svg.appendChild(el("polyline", { fill: "none", stroke: "var(--accent)", "stroke-width": 2.8, points: xy.map(function (c) { return c[0].toFixed(1) + "," + c[1].toFixed(1); }).join(" ") }));
    pts.forEach(function (p, i) {
        const show = i === 0 || i === pts.length - 1 || i % skip === 0;
        svg.appendChild(el("circle", { cx: xy[i][0], cy: xy[i][1], r: show ? 4.2 : 2.8, fill: "var(--accent)" }));
        if (!show) return;
        const t1 = el("text", { x: xy[i][0], y: 190, "text-anchor": "middle", fill: "var(--text)", "font-size": 11 }); t1.textContent = p.top; svg.appendChild(t1);
        const t2 = el("text", { x: xy[i][0], y: 205, "text-anchor": "middle", fill: "var(--muted)", "font-size": 10 }); t2.textContent = p.yr; svg.appendChild(t2);
        const tv = el("text", { x: xy[i][0], y: xy[i][1] - 9, "text-anchor": "middle", fill: "var(--text)", "font-size": 12, "font-weight": 700 }); tv.textContent = p.score.toFixed(1); svg.appendChild(tv);
    });
    const x_title = el("text", { x: w / 2, y: 223, "text-anchor": "middle", fill: "var(--muted)", "font-size": 11 }); x_title.textContent = "Trimestre"; svg.appendChild(x_title);
    return svg;
}
function BuildClinicalExport(aid, yr, disp, ws, well, rm, dlt_span) {
    const b_d = Number(rm.baseline_days) || 30, min_o = Number(rm.min_baseline_obs) || 10;
    const min_s = Number(rm.min_stop_days) || 4, pre_d = Number(rm.pre_window_days) || 5;
    const br = Number(rm.bridge_gap_days) || 1, rhr_t = Number(rm.rhr_alert_delta_bpm) || 1.5;
    const f_max = Number(rm.fast_pace_max_sec) || 260, st_min = Number(rm.steep_grade_min_m_per_km) || 35;
    const in_y = function (d) { return yr === "all" || String(d || "").startsWith(yr + "-"); };
    const ws_max = ws.reduce(function (m, x) { return x.date > m ? x.date : m; }, "");
    const wl_max = well.reduce(function (m, x) { return x.date > m ? x.date : m; }, "");
    const sync_end = (ws_max && wl_max) ? (ws_max < wl_max ? ws_max : wl_max) : (ws_max || wl_max);
    const seen = {}, trig_set = new Set(), sys_cnt = {};
    disp.forEach(function (r, idx) {
        const all_z = r.injury_zone || [];
        all_z.filter(function (z) { return String(z).startsWith("systemic_"); }).forEach(function (z) { if (in_y(r.date)) sys_cnt[z] = (sys_cnt[z] || 0) + 1; });
        const zs = all_z.filter(function (z) { return !String(z).startsWith("systemic_"); });
        if (r.issue_onset !== "pre_race" || !zs.length) return;
        const fresh = zs.filter(function (z) { return !seen[z] || ((Date.parse(r.date) - Date.parse(seen[z])) / 86400000) > Number(rm.recurrence_window_days); });
        zs.forEach(function (z) { seen[z] = r.date; });
        if (fresh.length && in_y(r.date)) trig_set.add((idx > 0 ? disp[idx - 1] : r).date + "|" + r.date);
    });
    const win_stats = function (dt) {
        const ps = AddIsoDays(dt, -14), pe = AddIsoDays(dt, 5);
        const pre = ws.filter(function (w) { return w.date >= ps && w.date <= dt; });
        const runs = pre.filter(function (w) { return (w.sport === "run" || w.sport === "trail_run") && (w.distance_km || 0) > 0; });
        const eff = runs.filter(function (w) { return !w.hr_avg_suspect && w.avg_power_w > 0 && w.avg_hr_bpm > 0; }).map(function (w) { return { v: w.avg_power_w / w.avg_hr_bpm }; });
        const mins = function (arr, sp) { return Math.round(arr.filter(function (w) { return w.sport === sp; }).reduce(function (a, w) { return a + (Number(w.moving_time_sec || w.duration_sec) || 0) / 60; }, 0)); };
        const post = ws.filter(function (w) { return w.date > dt && w.date <= pe && !w.linked_race_date; });
        return {
            fast_km_14d: Number(runs.filter(function (w) { const p0 = ParsePaceToSeconds(w.avg_pace); return p0 !== null && p0 <= f_max; }).reduce(function (a, w) { return a + w.distance_km; }, 0).toFixed(1)),
            steep_km_14d: Number(runs.filter(function (w) { return ((w.elevation_d_plus_m || 0) / w.distance_km) >= st_min; }).reduce(function (a, w) { return a + w.distance_km; }, 0).toFixed(1)),
            gct_ms_14d: AvgNums(runs, "ground_contact_ms"), vosc_cm_14d: AvgNums(runs, "vertical_osc_cm"), w_per_bpm_14d: AvgNums(eff, "v"),
            strength_min_14d: mins(pre, "strength"), rehab_min_14d: mins(pre, "rehab_mobility"),
            post_run_km_5d: Number(post.filter(function (w) { return w.sport === "run" || w.sport === "trail_run"; }).reduce(function (a, w) { return a + (w.distance_km || 0); }, 0).toFixed(1)),
            d_hrv_pre: dlt_span(ps, dt, "hrv_ms"), d_rhr_pre: dlt_span(ps, dt, "resting_hr_bpm"),
            d_hrv_post: dlt_span(AddIsoDays(dt, 1), pe, "hrv_ms"), d_rhr_post: dlt_span(AddIsoDays(dt, 1), pe, "resting_hr_bpm")
        };
    };
    const yr_r = disp.filter(function (r) { return in_y(r.date); });
    const triggers = [], clean = [];
    yr_r.forEach(function (r) {
        const hit = Array.from(trig_set).find(function (k) { return k.endsWith("|" + r.date); });
        if (hit) triggers.push({ date: r.date, trigger_date: hit.split("|")[0], race_name: r.race_name, injury_zone: r.injury_zone, stats: win_stats(hit.split("|")[0]) });
        else if (!Array.from(trig_set).some(function (k) { return k.startsWith(r.date + "|"); }) && !((r.injury_zone || []).filter(function (z) { return !String(z).startsWith("systemic_"); }).length)) clean.push({ date: r.date, stats: win_stats(r.date) });
    });
    const yr_w = well.filter(function (d) { return in_y(d.date); });
    const runs_d = new Set(ws.filter(function (w) { return w.sport === "run" || w.sport === "trail_run"; }).map(function (w) { return w.date; }));
    const raw_b = []; let st = "";
    const ws_min = ws.reduce(function (m, x) { return (!m || x.date < m) ? x.date : m; }, "");
    const wl_min = well.reduce(function (m, x) { return (!m || x.date < m) ? x.date : m; }, "");
    const sync_start = (ws_min && wl_min) ? (ws_min > wl_min ? ws_min : wl_min) : (ws_min || wl_min);
    for (let cur = sync_start; sync_start && sync_end && cur <= sync_end; cur = AddIsoDays(cur, 1)) {
        if (!runs_d.has(cur)) st = st || cur;
        else if (st) { if ((Date.parse(cur) - Date.parse(st)) / 86400000 >= min_s) raw_b.push([st, AddIsoDays(cur, -1)]); st = ""; }
    }
    if (st && sync_end && (Date.parse(sync_end) - Date.parse(st)) / 86400000 + 1 >= min_s) raw_b.push([st, sync_end]);
    const blocks = [];
    raw_b.forEach(function (b) {
        if (blocks.length && (Date.parse(b[0]) - Date.parse(blocks[blocks.length - 1][1])) / 86400000 - 1 <= br) {
            const dh0 = dlt_span(blocks[blocks.length - 1][0], b[1], "hrv_ms");
            if (dh0 !== null && dh0 < 0) { blocks[blocks.length - 1][1] = b[1]; return; }
        }
        blocks.push(b.slice());
    });
    const rec_blocks = blocks.filter(function (b) { return in_y(b[0]) || in_y(b[1]); }).map(function (b) {
        const dh = dlt_span(b[0], b[1], "hrv_ms"), dr = dlt_span(b[0], b[1], "resting_hr_bpm");
        const pre_h = dlt_span(AddIsoDays(b[0], -pre_d), AddIsoDays(b[0], -1), "hrv_ms");
        const supp = (dh !== null && dh < 0) || (dr !== null && dr >= rhr_t);
        return { start: b[0], end: b[1], days: Math.round((Date.parse(b[1]) - Date.parse(b[0])) / 86400000) + 1, class: supp ? "suppressed_stop_4plus" : "planned_deload_4plus", subtype: supp ? ((pre_h !== null && pre_h < 0) ? "pre_loaded" : "acute_onset") : null, d_hrv_30d: dh, d_rhr_30d: dr };
    });
    const bal_set = new Set(rm.hrv_balanced_statuses || []);
    const out_band = yr_w.filter(function (d) { return d.hrv_status && !bal_set.has(d.hrv_status); }).length;
    return {
        athlete_id: aid, period_key: yr, sync_end: sync_end,
        recovery_model: { baseline_days: b_d, min_baseline_obs: min_o, min_stop_days: min_s, pre_window_days: pre_d, bridge_gap_days: br, rhr_alert_delta_bpm: rhr_t, fast_pace_max_sec: f_max, steep_grade_min_m_per_km: st_min },
        trigger_vs_clean: { triggers: triggers, clean_count: clean.length, clean_stats: clean.map(function (c) { return c.stats; }) },
        wellness_profile: { days: yr_w.length, sleep_hours: AvgNums(yr_w, "sleep_hours"), deep_min: AvgNums(yr_w, "deep_min"), rem_min: AvgNums(yr_w, "rem_min"), awake_min: AvgNums(yr_w, "awake_min"), sleep_score: AvgNums(yr_w, "sleep_score"), sleep_stress: AvgNums(yr_w, "sleep_stress"), respiration_avg: AvgNums(yr_w, "respiration_avg"), hrv_ms: AvgNums(yr_w, "hrv_ms"), hrv_low_ms: AvgNums(yr_w, "hrv_low_ms"), hrv_high_ms: AvgNums(yr_w, "hrv_high_ms"), hrv_out_of_band_days: out_band, resting_hr_bpm: AvgNums(yr_w, "resting_hr_bpm"), fitness_age_avg: AvgNums(yr_w, "fitness_age") },
        systemic_flags: sys_cnt, recovery_blocks: rec_blocks
    };
}
function AttachSectionSelect(root, tbl, rows, opts) {
    if (rows.length <= 1) { root.appendChild(tbl); return; }
    const sel = MkNode("select", "no-print watch-preview-select");
    sel.id = opts.id;
    sel.setAttribute("aria-label", opts.label);
    const sel_items = [{ value: "all", label: "Espandi tutti", pinned: true }].concat(rows.map(function (r, idx) {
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
function FmtHM(mins) { const m = Math.max(0, Math.round(Number(mins) || 0)); return Math.floor(m / 60) + "h " + String(m % 60).padStart(2, "0") + "m"; }
function FmtZone(z) { return (window.TrainingHubUI && window.TrainingHubUI.FormatEnumLabel) ? window.TrainingHubUI.FormatEnumLabel("injury_zone", z) : String(z || ""); }
function AvgNums(arr, key) {
    const vals = arr.map(function (x) { return x && x[key]; }).filter(function (v) { return typeof v === "number" && !isNaN(v); });
    return vals.length ? (vals.reduce(function (a, b) { return a + b; }, 0) / vals.length) : null;
}
function AddIsoDays(iso, delta) {
    const dt = new Date(Date.parse(iso + "T00:00:00Z") + delta * 86400000);
    return dt.toISOString().slice(0, 10);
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
    const get_j = function (f) { return fetch(base + f).then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; }); };
    const [prof_j, races_j, ws_j, wl_j] = await Promise.all([get_j("profile.json"), get_j("races-history.json"), get_j("workouts-history.json"), get_j("wellness-history.json")]);
    const races = (races_j && races_j.races) || [], ws = (ws_j && ws_j.workouts) || [], well = (wl_j && wl_j.days) || [];
    const in_yr = function (d) { return yr === "all" || String(d || "").startsWith(yr + "-"); };
    const yrs = Array.from(new Set(races.concat(ws).map(function (x) { return String(x.date || "").slice(0, 4); }).filter(Boolean))).sort().reverse();
    const sel = document.getElementById("report-year-select");
    if (sel) {
        sel.innerHTML = '<option value="all">Storico</option>' + yrs.map(function (y) { return '<option value="' + y + '">Stagione ' + y + "</option>"; }).join("");
        sel.value = yr;
        sel.onchange = function () { window.location.search = "?athlete=" + encodeURIComponent(aid) + "&year=" + encodeURIComponent(sel.value); };
    }
    const rep_title = "Report Atleta (" + (yr === "all" ? "Storico" : yr) + ")";
    if (window.TrainingHubUI) window.TrainingHubUI.SetPageTitle(rep_title);
    document.getElementById("report-title").textContent = rep_title;
    const w_map = {}; well.forEach(function (d) { if (d && d.date) w_map[d.date] = d; });
    const disp = races.filter(function (r) { return r.finish_status !== "dns"; });
    const yr_races = disp.filter(function (r) { return in_yr(r.date); });
    const yr_ws = ws.filter(function (w) { return in_yr(w.date); });
    const yr_well = well.filter(function (d) { return in_yr(d.date); });
    const sl_a = AvgNums(yr_well, "sleep_hours"), hv_a = AvgNums(yr_well, "hrv_ms"), rh_a = AvgNums(yr_well, "resting_hr_bpm"), fa_a = AvgNums(yr_well, "fitness_age");
    const sub_el = document.getElementById("report-subtitle"); sub_el.innerHTML = "";
    const root = document.getElementById("report-body"); root.innerHTML = "";
    const by_s = {};
    yr_races.forEach(function (r) {
        const k = r.season || String(r.date || "").slice(0, 4);
        const b = by_s[k] || (by_s[k] = { n: 0, km: 0, dp: 0, dnf: 0, pain: 0, prize: 0, ov: 0, ct: 0, list: [] });
        b.n++; b.km += Number(r.actual_km) || 0; b.dp += Number(r.elevation_d_plus_m) || 0; b.list.push(r);
        if (r.finish_status === "dnf") b.dnf++;
        if (r.raced_with_active_pain) b.pain++;
        if (r.podium_prize) {
            b.prize++;
            if (r.prize_scope === "overall") b.ov++;
            else if (r.prize_scope === "category") b.ct++;
        }
    });
    const rm = (window.TRAINING_HUB_UI && window.TRAINING_HUB_UI.recovery_model) || {};
    const b_days = Number(rm.baseline_days) || 30, min_obs = Number(rm.min_baseline_obs) || 10;
    const dlt_span = function (d0, d1, key) {
        const vals = [];
        for (let cur = d0; cur <= d1; cur = AddIsoDays(cur, 1)) {
            const ref = [];
            for (let k = 1; k <= b_days; k++) { const v = (w_map[AddIsoDays(cur, -k)] || {})[key]; if (typeof v === "number") ref.push(v); }
            const cv = (w_map[cur] || {})[key];
            if (typeof cv === "number" && ref.length >= min_obs) vals.push(cv - ref.reduce(function (a, b) { return a + b; }, 0) / ref.length);
        }
        return vals.length ? (vals.reduce(function (a, b) { return a + b; }, 0) / vals.length) : null;
    };
    const ch1_h = MkNode("h2", "", "1. Valutazione & Indice Atleta");
    root.appendChild(ch1_h);
    const leg_txt = ((rm.athlete_score_model || {}).score_legend_help) || "";
    if (leg_txt) {
        const leg_btn = MkNode("button", "no-print trip-info-btn", "i");
        leg_btn.type = "button";
        leg_btn.title = "Legenda indice atleta";
        leg_btn.setAttribute("aria-label", "Legenda indice atleta");
        leg_btn.setAttribute("aria-expanded", "false");
        const leg_panel = MkNode("div", "no-print trip-info-panel", leg_txt);
        leg_panel.hidden = true;
        leg_btn.onclick = function (ev) {
            ev.stopPropagation();
            const open = leg_panel.hidden;
            leg_panel.hidden = !open;
            leg_btn.setAttribute("aria-expanded", open ? "true" : "false");
        };
        ch1_h.appendChild(leg_btn);
        root.appendChild(leg_panel);
    }
    const s5_sel = MkNode("select", "no-print watch-preview-select"); s5_sel.id = "report-profile-period-select";
    const s5_opts = [{ value: "all", label: "Globale dello storico", pinned: true }].concat(yrs.slice().reverse().map(function (y) { return { value: y, label: y, pinned: false }; }));
    if (yr === "all" && window.TrainingHubUI) { window.TrainingHubUI.PopulateOrderedSelect(s5_sel, s5_opts, { default_value: "all" }); root.appendChild(s5_sel); }
    const s5_box = MkNode("div"); root.appendChild(s5_box);
    const render_s5 = function (pk) {
        s5_box.innerHTML = "";
        const eff = pk === "MULTI" ? "all" : pk;
        const in_p = function (d) { return eff === "all" || String(d || "").startsWith(eff + "-"); };
        const r_p = disp.filter(function (x) { return in_p(x.date); }), w_period = ws.filter(function (x) { return in_p(x.date); }), l_period = well.filter(function (x) { return in_p(x.date); });
        const sc = ComputeAthleteScore(r_p, w_period, l_period, rm, prof_j && prof_j.personal_info && prof_j.personal_info.age, Number(String((prof_j && prof_j.current_status && prof_j.current_status.last_updated) || "").slice(0, 4)) || new Date().getFullYear());
        const fmt_sc = function (v) { return v !== null ? v.toFixed(1) : "N/D"; };
        const sc_tbl = MkTable(["Voto globale", "Motore", "Solidità meccanica", "Recupero biologico", "Carico/scarico"], [[sc.score !== null ? (sc.score.toFixed(1) + " / 10") : "N/D", fmt_sc(sc.engine), fmt_sc(sc.durability), fmt_sc(sc.autonomic), fmt_sc(sc.load_balance)]]); sc_tbl.classList.add("report-score-table"); s5_box.appendChild(sc_tbl);
        const q_names = ["Gen–Mar", "Apr–Giu", "Lug–Set", "Ott–Dic"];
        const qs = Array.from(new Set(w_period.concat(l_period).map(function (x) { return x.date.slice(0, 4) + "-T" + (Math.floor((Number(x.date.slice(5, 7)) - 1) / 3) + 1); }))).sort();
        const qp = qs.map(function (ql) { const y0 = ql.slice(0, 4), qn = Number(ql.slice(-1)), in_q = function (d) { return d.startsWith(y0 + "-") && (Math.floor((Number(d.slice(5, 7)) - 1) / 3) + 1) === qn; }; return { top: q_names[qn - 1] || ql, yr: y0, score: ComputeAthleteScore(disp.filter(function (x) { return in_q(x.date); }), ws.filter(function (x) { return in_q(x.date); }), well.filter(function (x) { return in_q(x.date); }), rm, prof_j && prof_j.personal_info && prof_j.personal_info.age, Number(String((prof_j && prof_j.current_status && prof_j.current_status.last_updated) || "").slice(0, 4)) || new Date().getFullYear()).score }; }).filter(function (p) { return p.score !== null; });
        const gc = MkNode("div", "card"), sv = RenderScoreTrendSvg(qp), zb = MkNode("button", "no-print btn-secondary report-zoom-btn", "Zoom +"); zb.type = "button";
        let zm = false; zb.onclick = function () { zm = !zm; gc.classList.toggle("is-zoomed", zm); if (zm) sv.setAttribute("width", String(Math.max(680, qp.length * 78))); else sv.removeAttribute("width"); zb.textContent = zm ? "Vista intera" : "Zoom +"; };
        if (qp.length > 5) gc.appendChild(zb); gc.appendChild(sv); s5_box.appendChild(gc);
    };
    s5_sel.onchange = function () { render_s5(s5_sel.value); };
    render_s5(yr === "all" ? "all" : yr);
    root.appendChild(MkNode("h2", "", "2. Gare & Carichi Mensili"));
    root.appendChild(MkNode("h3", "", "Quadro stagionale gare"));
    const em_s = (window.TRAINING_HUB_UI && window.TRAINING_HUB_UI.effort_model) || {};
    const dg_cfg = em_s.domain_groups || {};
    const off_dom = new Set(dg_cfg.offroad || []);
    const def_tgr = em_s.default_terrain_grade || "";
    const dp_map = (window.TRAINING_HUB_UI && window.TRAINING_HUB_UI.discipline_profiles) || {};
    const disc_dict = ((window.TRAINING_HUB_UI && window.TRAINING_HUB_UI.race_enum_labels) || {}).discipline || {};
    const disc_of = function (r) {
        const raw_d = r.discipline || em_s.default_discipline || "run";
        if ((dp_map[raw_d] || {}).uses_terrain) {
            return off_dom.has(r.terrain_grade || def_tgr) ? "trail_run" : "run";
        }
        return raw_d;
    };
    const active_discs = Object.keys(disc_dict).filter(function (dk) {
        return yr_races.some(function (r) { return disc_of(r) === dk; });
    });
    const fmt_disc_cell = function (r_list, dk) {
        const sub = r_list.filter(function (r) { return disc_of(r) === dk; });
        if (!sub.length) return "";
        const d_km = sub.reduce(function (a, r) { return a + (Number(r.actual_km) || 0); }, 0);
        const d_dp = Math.round(sub.reduce(function (a, r) { return a + (Number(r.elevation_d_plus_m) || 0); }, 0));
        const show_dp = ((dp_map[dk] || {}).dplus_mode !== "none") && d_dp > 0;
        return d_km.toFixed(1) + " km" + (show_dp ? " (" + d_dp + " m D+)" : "");
    };
    const s_tot_defs = (window.TRAINING_HUB_UI && Array.isArray(window.TRAINING_HUB_UI.season_summary_totals)) ? window.TRAINING_HUB_UI.season_summary_totals : [];
    const s_keys = Object.keys(by_s).sort();
    const build_s_row = function (label, r_list, bag) {
        const t_cells = s_tot_defs.map(function (td) { return bag[td.key]; });
        const d_cells = active_discs.map(function (dk) { return fmt_disc_cell(r_list, dk); });
        return [label].concat(t_cells, d_cells);
    };
    const s_rows = s_keys.map(function (k) { return build_s_row(k, by_s[k].list, by_s[k]); });
    if (s_keys.length > 1) {
        const st = {};
        s_tot_defs.forEach(function (td) { st[td.key] = s_keys.reduce(function (a, k) { return a + (Number(by_s[k][td.key]) || 0); }, 0); });
        s_rows.push(build_s_row("Totale " + (yr === "all" ? "storico" : yr), yr_races, st));
    }
    const s_hdrs = ["Stagione"].concat(s_tot_defs.map(function (td) { return td.label; }), active_discs.map(function (dk) { return disc_dict[dk] || dk; }));
    const s_tbl = MkTable(s_hdrs, s_rows);
    s_tbl.classList.add("report-season-table");
    Array.from(s_tbl.querySelectorAll("tbody tr")).forEach(function (tr) {
        Array.from(tr.children).forEach(function (td, ci) {
            if (td.textContent === "") td.classList.add("empty-dash-cell");
            if (ci > 0 && ci <= s_tot_defs.length) td.setAttribute("data-season-group", "total");
            else if (ci > s_tot_defs.length) td.setAttribute("data-season-group", "discipline");
        });
    });
    AttachSectionSelect(root, s_tbl, s_rows, { id: "report-season-select", label: "Seleziona stagione gare", defVal: String(s_rows.length - 1), pinIdx: s_keys.length > 1 ? s_rows.length - 1 : undefined, fmt: function (r) { return r[0]; } });
    const months = {};
    const m_cols = (window.TRAINING_HUB_UI && Array.isArray(window.TRAINING_HUB_UI.monthly_sport_columns)) ? window.TRAINING_HUB_UI.monthly_sport_columns : [];
    const em_cfg = (window.TRAINING_HUB_UI && window.TRAINING_HUB_UI.effort_model) || {};
    const dom_map = em_cfg.domain_groups || {}, def_gr = em_cfg.default_terrain_grade || "";
    const m_slot = function (m) { return months[m] || (months[m] = { cols: {}, kms: {}, dps: {}, cnts: {} }); };
    yr_ws.forEach(function (w) {
        if (w.linked_race_date) return;
        const b = m_slot(w.date.slice(0, 7)), mins = (Number(w.moving_time_sec || w.duration_sec) || 0) / 60;
        m_cols.forEach(function (mc) {
            if (Array.isArray(mc.sports) && mc.sports.indexOf(w.sport) >= 0) {
                b.cols[mc.key] = (b.cols[mc.key] || 0) + (mc.unit === "km_dplus" ? (Number(w.distance_km) || 0) : mins);
                b.kms[mc.key] = (b.kms[mc.key] || 0) + (Number(w.distance_km) || 0);
                b.dps[mc.key] = (b.dps[mc.key] || 0) + (Number(w.elevation_d_plus_m) || 0);
                b.cnts[mc.key] = (b.cnts[mc.key] || 0) + 1;
            }
        });
    });
    const def_disc = em_cfg.default_discipline || "run";
    yr_races.forEach(function (r) {
        const b = m_slot(r.date.slice(0, 7)), gr = r.terrain_grade || def_gr, disc = r.discipline || def_disc;
        m_cols.forEach(function (mc) {
            const is_foot = Boolean(dp_map[disc] && dp_map[disc].uses_terrain);
            const d_sps = Array.isArray((em_cfg.discipline_sports || {})[disc]) ? em_cfg.discipline_sports[disc] : [];
            const match_run = is_foot && mc.race_domain && Array.isArray(dom_map[mc.race_domain]) && dom_map[mc.race_domain].indexOf(gr) >= 0;
            const match_other = !is_foot && Array.isArray(mc.sports) && d_sps.some(function (s0) { return mc.sports.indexOf(s0) >= 0; });
            if (match_run || match_other) {
                b.cols[mc.key] = (b.cols[mc.key] || 0) + (mc.unit === "km_dplus" ? (Number(r.actual_km) || 0) : 0);
                b.kms[mc.key] = (b.kms[mc.key] || 0) + (Number(r.actual_km) || 0);
                b.dps[mc.key] = (b.dps[mc.key] || 0) + (Number(r.elevation_d_plus_m) || 0);
                b.cnts[mc.key] = (b.cnts[mc.key] || 0) + 1;
            }
        });
    });
    root.appendChild(MkNode("h3", "", "Carichi mensili e wellness"));
    const sc_a = AvgNums(yr_well, "sleep_score");
    const fmt_dur_cnt = function (mins, cnt) { return FmtHM(mins) + (cnt > 0 ? " (" + cnt + ")" : ""); };
    const m_keys = Object.keys(months).sort();
    const m_rows = m_keys.map(function (m) {
        const b = months[m], mw = well.filter(function (d) { return d.date.startsWith(m + "-"); });
        const s = AvgNums(mw, "sleep_hours"), ssc = AvgNums(mw, "sleep_score"), h = AvgNums(mw, "hrv_ms"), rh = AvgNums(mw, "resting_hr_bpm"), fa = AvgNums(mw, "fitness_age");
        const fmt_mc = function (src, mc) {
            if (mc.unit === "km_dplus") return (src.cols[mc.key] || 0).toFixed(1) + " km (" + Math.round(src.dps[mc.key] || 0) + " m D+)";
            if (mc.unit === "km_time_count") return (src.kms[mc.key] || 0).toFixed(mc.km_decimals || 1) + " km • " + fmt_dur_cnt(src.cols[mc.key] || 0, mc.show_count ? (src.cnts[mc.key] || 0) : 0);
            return fmt_dur_cnt(src.cols[mc.key] || 0, mc.show_count ? (src.cnts[mc.key] || 0) : 0);
        };
        const col_cells = m_cols.map(function (mc) { return fmt_mc(b, mc); });
        return [FmtItMonth(m)].concat(col_cells, [s ? (s.toFixed(1) + "h" + (ssc ? " (" + Math.round(ssc) + ")" : "")) : "N/D", h ? h.toFixed(1) : "N/D", rh ? rh.toFixed(1) : "N/D", fa ? fa.toFixed(1) : "N/D"]);
    });
    if (m_keys.length) {
        const tot = m_keys.reduce(function (a, m) {
            const b = months[m];
            m_cols.forEach(function (mc) { a.cols[mc.key] = (a.cols[mc.key] || 0) + (b.cols[mc.key] || 0); a.kms[mc.key] = (a.kms[mc.key] || 0) + (b.kms[mc.key] || 0); a.dps[mc.key] = (a.dps[mc.key] || 0) + (b.dps[mc.key] || 0); a.cnts[mc.key] = (a.cnts[mc.key] || 0) + (b.cnts[mc.key] || 0); });
            return a;
        }, { cols: {}, kms: {}, dps: {}, cnts: {} });
        const tot_cells = m_cols.map(function (mc) {
            if (mc.unit === "km_dplus") return (tot.cols[mc.key] || 0).toFixed(1) + " km (" + Math.round(tot.dps[mc.key] || 0) + " m D+)";
            if (mc.unit === "km_time_count") return (tot.kms[mc.key] || 0).toFixed(mc.km_decimals || 1) + " km • " + fmt_dur_cnt(tot.cols[mc.key] || 0, mc.show_count ? (tot.cnts[mc.key] || 0) : 0);
            return fmt_dur_cnt(tot.cols[mc.key] || 0, mc.show_count ? (tot.cnts[mc.key] || 0) : 0);
        });
        m_rows.push(["Totale " + (yr === "all" ? "storico" : yr)].concat(tot_cells, [sl_a ? (sl_a.toFixed(1) + "h" + (sc_a ? " (" + Math.round(sc_a) + ")" : "")) : "N/D", hv_a ? hv_a.toFixed(1) : "N/D", rh_a ? rh_a.toFixed(1) : "N/D", fa_a ? fa_a.toFixed(1) : "N/D"]));
    }
    const m_hdrs = ["Mese"].concat(m_cols.map(function (mc) { return mc.label; }), ["Sonno (score)", "HRV", "FC riposo", "Età fitness"]);
    const m_tbl = MkTable(m_hdrs, m_rows);
    AttachSectionSelect(root, m_tbl, m_rows, { id: "report-month-select", label: "Seleziona mese", defVal: String(m_rows.length - 1), pinIdx: m_keys.length ? m_rows.length - 1 : undefined, fmt: function (r) { return r[0]; } });
    const bio_rows = [["run", "Strada"], ["trail_run", "Trail"]].map(function (pair) {
        const sub = yr_ws.filter(function (w) { return w.sport === pair[0] && (w.distance_km || 0) > 0; });
        if (!sub.length) return null;
        const eff = sub.filter(function (w) { return !w.hr_avg_suspect && w.avg_power_w > 0 && w.avg_hr_bpm > 0; }).map(function (w) { return { v: w.avg_power_w / w.avg_hr_bpm }; });
        const g = AvgNums(sub, "ground_contact_ms"), v = AvgNums(sub, "vertical_osc_cm"), e = AvgNums(eff, "v");
        return [pair[1], sub.length, g ? Math.round(g) + " ms" : "N/D", v ? v.toFixed(1) + " cm" : "N/D", e ? e.toFixed(2) + " W/bpm" : "N/D"];
    }).filter(Boolean);
    if (bio_rows.length) {
        root.appendChild(MkNode("h3", "", "Tecnica di corsa"));
        root.appendChild(MkTable(["Fondo", "Uscite", "Contatto", "Oscillazione", "Efficienza"], bio_rows));
    }
    const ec = rm.event_chain || {}, cm_r = rm.clinical_markers || {};
    const fmt_ec = function (k, mp) { return Object.keys(mp || {}).reduce(function (s, x) { return s.replace("{" + x + "}", mp[x]); }, ec[k] || ""); };
    const fmt_int = function (n) { return Math.round(n).toLocaleString("it-IT"); };
    const origin_set = new Set(ec.origin_onsets || []), carry_set = new Set(ec.carry_onsets || []);
    const rec_win = Number(rm.recurrence_window_days) || 45;
    const fast_max = Number(rm.fast_pace_max_sec) || 260, steep_min = Number(rm.steep_grade_min_m_per_km) || 35;
    const rei_hi = Number(((rm.athlete_score_model || {}).narrative_rules || {}).rei_high_threshold) || 1.0;
    const chains = Array.isArray(ec.kinetic_chains) ? ec.kinetic_chains : [];
    const same_chain = function (z1, z2) { return z1 === z2 || chains.some(function (ch) { return ch.indexOf(z1) >= 0 && ch.indexOf(z2) >= 0; }); };
    const anat_of = function (r) { return (r.injury_zone || []).filter(function (z) { return !String(z).startsWith("systemic_"); }); };
    const span_load = function (d0, d1, min_km_override, min_dp_override) {
        const arr = ws.filter(function (w) { return w.date > d0 && w.date < d1 && !w.linked_race_date && (w.sport === "run" || w.sport === "trail_run"); });
        const mid_races = disp.filter(function (rc) { return rc.date > d0 && rc.date < d1; });
        const km = arr.reduce(function (a, w) { return a + (Number(w.distance_km) || 0); }, 0) + mid_races.reduce(function (a, rc) { return a + (Number(rc.actual_km) || 0); }, 0);
        const dp = arr.reduce(function (a, w) { return a + (Number(w.elevation_d_plus_m) || 0); }, 0) + mid_races.reduce(function (a, rc) { return a + (Number(rc.elevation_d_plus_m) || 0); }, 0);
        const km_thr = min_km_override !== undefined ? Number(min_km_override) : Number(cm_r.between_overload_km || 0);
        const dp_thr = min_dp_override !== undefined ? Number(min_dp_override) : Number(cm_r.between_overload_dplus_m || 0);
        if (km < km_thr && dp < dp_thr) return "";
        const km_s = fmt_int(km);
        return dp >= dp_thr ? fmt_ec("load_km_dplus", { km: km_s, dp: fmt_int(dp) }) : fmt_ec("load_km_only", { km: km_s });
    };
    const seen_z = {}, active_chain_events = [], trig_rows = [];
    disp.forEach(function (r, idx) {
        const zs = anat_of(r);
        if (!zs.length) return;
        const is_orig = origin_set.has(r.issue_onset), is_carry = carry_set.has(r.issue_onset);
        if (!is_orig && !is_carry) return;
        if (is_orig && r.finish_status === "dnf") {
            const has_followup = disp.slice(idx + 1).some(function (nx) {
                const gap = (Date.parse(nx.date) - Date.parse(r.date)) / 86400000;
                return gap > 0 && gap <= rec_win && anat_of(nx).some(function (nz) { return zs.some(function (oz) { return same_chain(oz, nz); }); });
            });
            if (!has_followup) return;
        }
        const fresh = zs.filter(function (z) { return !seen_z[z] || ((Date.parse(r.date) - Date.parse(seen_z[z])) / 86400000) > rec_win; });
        const prev_chain = active_chain_events.slice().reverse().find(function (ev) {
            const gap = (Date.parse(r.date) - Date.parse(ev.date)) / 86400000;
            return gap > 0 && gap <= rec_win && zs.some(function (nz) { return ev.zones.some(function (oz) { return same_chain(oz, nz); }); });
        }) || null;
        zs.forEach(function (z) { seen_z[z] = r.date; });
        active_chain_events.push({ date: r.date, race_name: r.race_name, zones: zs });
        if (!fresh.length || !in_yr(r.date)) return;
        let cause_txt = "";
        if (is_orig) {
            const clean_note = String(r.notes || "").trim();
            cause_txt = clean_note ? (clean_note.replace(/\.+$/, "") + ".") : (r.finish_status === "dnf" ? (ec.origin_default_dnf || "") : (ec.origin_default_finished || ""));
        } else if (prev_chain) {
            const gap_days = Math.round((Date.parse(r.date) - Date.parse(prev_chain.date)) / 86400000);
            const mid_s = span_load(prev_chain.date, r.date, cm_r.carry_min_km, cm_r.carry_min_dplus_m);
            cause_txt = fmt_ec("carry_tpl", { days: gap_days, race: prev_chain.race_name, mid: mid_s ? fmt_ec("carry_mid_tpl", { load: mid_s }) : "" });
        } else {
            const trig = idx > 0 ? disp[idx - 1] : r;
            const pre_s = AddIsoDays(trig.date, -14);
            const runs = ws.filter(function (w) { return w.date >= pre_s && w.date <= trig.date && (w.sport === "run" || w.sport === "trail_run") && (w.distance_km || 0) > 0; });
            const fast = runs.filter(function (w) { const ps = ParsePaceToSeconds(w.avg_pace); return ps !== null && ps <= fast_max; }).reduce(function (a, w) { return a + w.distance_km; }, 0);
            const steep = runs.filter(function (w) { return ((w.elevation_d_plus_m || 0) / w.distance_km) >= steep_min; }).reduce(function (a, w) { return a + w.distance_km; }, 0);
            const high_pre = fast >= Number(cm_r.fast_trigger_km_14d || 0) || steep >= Number(cm_r.steep_trigger_km_14d || 0);
            const high_rei = typeof trig.relative_effort_index === "number" && trig.relative_effort_index >= rei_hi;
            const mid_s = trig !== r ? span_load(trig.date, r.date) : "";
            if (trig !== r) {
                const race_lbl = trig.race_name + (high_rei ? (ec.cumul_high_suffix || "") : "");
                const head = fmt_ec(high_pre ? "cumul_pre_race" : "cumul_race_only", { race: race_lbl });
                cause_txt = mid_s ? fmt_ec("cumul_join_both", { head: head, mid: fmt_ec("cumul_mid_tpl", { load: mid_s }) }) : (head + ".");
            } else {
                cause_txt = mid_s ? (fmt_ec("cumul_mid_tpl", { load: mid_s }) + ".") : (ec.cumul_fallback || "");
            }
        }
        trig_rows.push({ date: r.date, row: [FmtItDate(r.date) + " — " + r.race_name, fresh.map(FmtZone).join(", "), cause_txt] });
    });
    root.appendChild(MkNode("h2", "", "3. Eventi critici e valutazione clinica"));
    const ch3_sel = MkNode("select", "no-print watch-preview-select");
    ch3_sel.id = "report-clinical-period-select";
    ch3_sel.setAttribute("aria-label", "Periodo sezione clinica");
    const ch3_opts = [{ value: "MULTI", label: "Espandi tutti", pinned: true }, { value: "all", label: "Globale dello storico", pinned: true }].concat(yrs.slice().reverse().map(function (y) { return { value: y, label: y, pinned: false }; }));
    if (yr === "all" && window.TrainingHubUI) {
        window.TrainingHubUI.PopulateOrderedSelect(ch3_sel, ch3_opts, { default_value: "all" });
        root.appendChild(ch3_sel);
    }
    const ch3_box = MkNode("div");
    root.appendChild(ch3_box);
    const cm = rm.clinical_markers || {}, ct = rm.clinical_texts || {};
    const fmt_t = function (k, mp) { const d = Object.assign({}, mp || {}); if (d.n !== undefined && d.lbl === undefined) d.lbl = Number(d.n) === 1 ? "caso" : "casi"; return Object.keys(d).reduce(function (s, x) { return s.replace("{" + x + "}", d[x]); }, ct[k] || ""); };
    const eval_rows = function (pk) {
        const r = BuildClinicalExport(aid, pk, disp, ws, well, rm, dlt_span);
        const tr = r.trigger_vs_clean.triggers, wp = r.wellness_profile, out = [];
        const push = function (t) { const p = t.split("|"); out.push({ pk: pk, row: [p[0] || t, p[1] || "", p[2] || ""] }); };
        if (tr.length) {
            const n_st = tr.filter(function (x) { return x.stats.steep_km_14d >= cm.steep_trigger_km_14d; }).length;
            const n_fa = tr.filter(function (x) { return x.stats.fast_km_14d >= cm.fast_trigger_km_14d; }).length;
            const n_po = tr.filter(function (x) { return x.stats.post_run_km_5d >= cm.post_overload_km_5d; }).length;
            const n_au = tr.filter(function (x) { return (x.stats.d_hrv_post !== null && x.stats.d_hrv_post <= cm.hrv_drop_alert_ms) || (x.stats.d_rhr_post !== null && x.stats.d_rhr_post >= rm.rhr_alert_delta_bpm); }).length;
            if (n_st) push(fmt_t("steep", { n: n_st, tot: tr.length, thr: cm.steep_trigger_km_14d }));
            if (n_fa) push(fmt_t("fast", { n: n_fa, tot: tr.length, thr: cm.fast_trigger_km_14d }));
            if (n_po) push(fmt_t("post", { n: n_po, tot: tr.length, thr: cm.post_overload_km_5d }));
            if (n_au) push(fmt_t("autonomic", { n: n_au, tot: tr.length, h: cm.hrv_drop_alert_ms, r: rm.rhr_alert_delta_bpm }));
        }
        if (wp.sleep_hours !== null && wp.sleep_hours < cm.sleep_min_hours) push(fmt_t("sleep", { v: wp.sleep_hours.toFixed(2), thr: cm.sleep_min_hours }));
        if (wp.days > 0 && (wp.hrv_out_of_band_days / wp.days) > cm.hrv_out_of_band_max_ratio) push(fmt_t("oob", { pct: Math.round(wp.hrv_out_of_band_days * 100 / wp.days), max_pct: Math.round(cm.hrv_out_of_band_max_ratio * 100) }));
        const r_pk = disp.filter(function (rc) { return pk === "all" || String(rc.date || "").startsWith(pk + "-"); });
        const d_thr = Number(cm.dense_races_30d);
        const d_cnt = d_thr > 0 ? r_pk.filter(function (rc) { return Number((rc.rolling_load || {}).races_last_30d || 0) >= d_thr; }).length : 0;
        if (d_cnt > 0) push(fmt_t("density", { n: d_cnt, thr: d_thr }));
        const w_pk = ws.filter(function (w) { return pk === "all" || String(w.date || "").startsWith(pk + "-"); });
        const sup_n = w_pk.filter(function (w) { return w.sport === "strength" || w.sport === "rehab_mobility"; }).length;
        const sup_tgt = Number((rm.athlete_score_model || {}).support_ratio_target);
        if (w_pk.length && (sup_n / w_pk.length) < sup_tgt) push(fmt_t("support", { pct: (sup_n * 100 / w_pk.length).toFixed(1).replace(".", ","), tgt: Math.round(sup_tgt * 100) }));
        const sys_k = Object.keys(r.systemic_flags); if (sys_k.length) push(fmt_t("systemic", { items: sys_k.map(function (k) { return FmtZone(k) + ": " + r.systemic_flags[k]; }).join(", ") }));
        return out;
    };
    const fmt_pk = function (k) { return k === "all" ? "Globale dello storico" : String(k); };
    const mount_paged = function (title_txt, headers, rows_data, empty_txt, note_txt, group_keys) {
        ch3_box.appendChild(MkNode("h3", "", title_txt));
        if (note_txt) ch3_box.appendChild(MkNode("p", "pending-strategy-note", note_txt));
        if (!rows_data.length) {
            if (empty_txt) ch3_box.appendChild(MkNode("p", "pending-strategy-note", empty_txt));
            return;
        }
        const tbl = MkTable(headers, rows_data);
        if (Array.isArray(group_keys)) {
            Array.from(tbl.querySelectorAll("tbody tr")).forEach(function (tr, idx) {
                if (idx > 0 && group_keys[idx] !== group_keys[idx - 1]) tr.classList.add("is-period-start");
            });
        }
        const host = MkNode("div", "no-print");
        const pp = window.TrainingHubUI ? window.TrainingHubUI.GetPageSize(10, 20) : 10;
        let pg = 1;
        const sync_pg = function () {
            const s0 = (pg - 1) * pp;
            Array.from(tbl.querySelectorAll("tbody tr")).forEach(function (tr, i) { tr.classList.toggle("is-report-hidden", i < s0 || i >= s0 + pp); });
            host.innerHTML = "";
            if (rows_data.length > pp && window.TrainingHubUI) {
                host.appendChild(window.TrainingHubUI.BuildPaginationBar({ current_page: pg, total_pages: Math.ceil(rows_data.length / pp), total_items: rows_data.length, scroll_anchor: tbl, on_page_change: function (n) { pg = n; sync_pg(); } }));
            }
        };
        ch3_box.append(tbl, host);
        sync_pg();
    };
    const render_ch3 = function (pk) {
        ch3_box.innerHTML = "";
        const eff = pk === "MULTI" ? "all" : pk;
        const in_pk = function (d) { return eff === "all" || String(d || "").startsWith(eff + "-"); };
        const vis_trigs = trig_rows.filter(function (item) { return in_pk(item.date); }).map(function (item) { return item.row; });
        mount_paged("Eventi critici rilevati", ["Evento", "Sintomo", "Causa"], vis_trigs, "Nessun nuovo esordio muscolo-scheletrico nella finestra selezionata.", "");
        const is_multi = pk === "MULTI";
        const c_list = is_multi ? ["all"].concat(yrs.slice().reverse()) : [eff];
        const merged_items = c_list.reduce(function (acc, k) {
            return acc.concat(eval_rows(k));
        }, []);
        const c_rows = merged_items.map(function (x) { return is_multi ? [fmt_pk(x.pk) + " — " + x.row[0], x.row[1], x.row[2]] : x.row; });
        mount_paged("Segnali d'allarme", ["Segnale", "Dato rilevato", "Azione"], c_rows, ct.clear || "", "", is_multi ? merged_items.map(function (x) { return x.pk; }) : null);
    };
    ch3_sel.onchange = function () { render_ch3(ch3_sel.value); };
    render_ch3(yr === "all" ? "all" : yr);
    const h2s = Array.from(root.querySelectorAll("h2"));
    if (h2s.length > 1 && window.TrainingHubUI) {
        const idx_sel = MkNode("select", "no-print watch-preview-select");
        idx_sel.id = "report-index-select";
        idx_sel.setAttribute("aria-label", "Indice sezioni");
        const idx_items = [{ value: "", label: "Indice sezioni", pinned: true }].concat(h2s.map(function (h, i) {
            h.id = "report-sec-" + (i + 1);
            return { value: h.id, label: h.textContent, pinned: false };
        }));
        window.TrainingHubUI.PopulateOrderedSelect(idx_sel, idx_items, { reverse_detail: false, default_value: "" });
        idx_sel.onchange = function () {
            const target = idx_sel.value ? document.getElementById(idx_sel.value) : null;
            if (target) target.scrollIntoView({ behavior: "smooth", block: "start" });
        };
        root.insertBefore(idx_sel, h2s[0]);
    }
}
window.addEventListener("DOMContentLoaded", LoadAthleteReport);
