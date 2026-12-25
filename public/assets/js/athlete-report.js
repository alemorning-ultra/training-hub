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
    const m_raw = m_keys.map(function (m) {
        const b = months[m], mw = well.filter(function (d) { return d.date.startsWith(m + "-"); });
        const s = AvgNums(mw, "sleep_hours"), ssc = AvgNums(mw, "sleep_score"), h = AvgNums(mw, "hrv_ms"), rh = AvgNums(mw, "resting_hr_bpm"), fa = AvgNums(mw, "fitness_age");
        const fmt_mc = function (src, mc) {
            const v_main = src.cols[mc.key] || 0;
            const v_km = src.kms[mc.key] || 0;
            if (v_main <= 0 && v_km <= 0 && !(src.cnts[mc.key] || 0)) return "";
            if (mc.unit === "km_dplus") return v_main.toFixed(1) + " km (" + Math.round(src.dps[mc.key] || 0) + " m D+)";
            if (mc.unit === "km_time_count") return v_km.toFixed(mc.km_decimals || 1) + " km • " + fmt_dur_cnt(v_main, mc.show_count ? (src.cnts[mc.key] || 0) : 0);
            return fmt_dur_cnt(v_main, mc.show_count ? (src.cnts[mc.key] || 0) : 0);
        };
        return { label: FmtItMonth(m), src: b, fmt: fmt_mc, tail: [s ? (s.toFixed(1) + "h" + (ssc ? " (" + Math.round(ssc) + ")" : "")) : "N/D", h ? h.toFixed(1) : "N/D", rh ? rh.toFixed(1) : "N/D", fa ? fa.toFixed(1) : "N/D"] };
    });
    const m_tot = m_keys.reduce(function (a, m) {
        const b = months[m];
        m_cols.forEach(function (mc) { a.cols[mc.key] = (a.cols[mc.key] || 0) + (b.cols[mc.key] || 0); a.kms[mc.key] = (a.kms[mc.key] || 0) + (b.kms[mc.key] || 0); a.dps[mc.key] = (a.dps[mc.key] || 0) + (b.dps[mc.key] || 0); a.cnts[mc.key] = (a.cnts[mc.key] || 0) + (b.cnts[mc.key] || 0); });
        return a;
    }, { cols: {}, kms: {}, dps: {}, cnts: {} });
    const active_m_cols = m_cols.filter(function (mc) { return (m_tot.cols[mc.key] || 0) > 0 || (m_tot.kms[mc.key] || 0) > 0 || (m_tot.cnts[mc.key] || 0) > 0; });
    const m_rows = m_raw.map(function (it) { return [it.label].concat(active_m_cols.map(function (mc) { return it.fmt(it.src, mc); }), it.tail); });
    if (m_keys.length && m_raw.length) {
        const tot_fmt = m_raw[0].fmt;
        m_rows.push(["Totale " + (yr === "all" ? "storico" : yr)].concat(active_m_cols.map(function (mc) { return tot_fmt(m_tot, mc); }), [sl_a ? (sl_a.toFixed(1) + "h" + (sc_a ? " (" + Math.round(sc_a) + ")" : "")) : "N/D", hv_a ? hv_a.toFixed(1) : "N/D", rh_a ? rh_a.toFixed(1) : "N/D", fa_a ? fa_a.toFixed(1) : "N/D"]));
    }
    const m_hdrs = ["Mese"].concat(active_m_cols.map(function (mc) { return mc.label; }), ["Sonno (score)", "HRV", "FC riposo", "Età fitness"]);
    const m_tbl = MkTable(m_hdrs, m_rows);
    AttachSectionSelect(root, m_tbl, m_rows, { id: "report-month-select", label: "Seleziona mese", defVal: String(m_rows.length - 1), pinIdx: m_keys.length ? m_rows.length - 1 : undefined, fmt: function (r) { return r[0]; } });
    const bio_rows = Object.keys(dp_map).filter(function (dk) { return Boolean((dp_map[dk] || {}).uses_terrain); }).map(function (dk) {
        const sub = yr_ws.filter(function (w) { return w.sport === dk && (w.distance_km || 0) > 0; });
        if (!sub.length) return null;
        const eff = sub.filter(function (w) { return !w.hr_avg_suspect && w.avg_power_w > 0 && w.avg_hr_bpm > 0; }).map(function (w) { return { v: w.avg_power_w / w.avg_hr_bpm }; });
        const g = AvgNums(sub, "ground_contact_ms"), v = AvgNums(sub, "vertical_osc_cm"), e = AvgNums(eff, "v");
        return [disc_dict[dk] || dk, sub.length, g ? Math.round(g) + " ms" : "N/D", v ? v.toFixed(1) + " cm" : "N/D", e ? e.toFixed(2) + " W/bpm" : "N/D"];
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
