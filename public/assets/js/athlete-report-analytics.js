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
