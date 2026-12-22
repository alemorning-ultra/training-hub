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
    document.title = "report-" + aid + "-" + yr;
    document.getElementById("report-title").textContent = "Report Atleta (" + (yr === "all" ? "Tutte" : yr) + ")";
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
}
window.addEventListener("DOMContentLoaded", LoadAthleteReport);
