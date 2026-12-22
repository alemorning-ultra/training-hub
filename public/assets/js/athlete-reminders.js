let current_athlete_reminders = [];
let reminder_ticker_timer = null;

function GetReminderConfig() {
    return (window.TRAINING_HUB_UI && window.TRAINING_HUB_UI.reminder_defaults) || {};
}

function ReadLocalTripDraft(athlete_id, year_str, race_slug) {
    try {
        const raw = localStorage.getItem("trip:" + athlete_id + ":" + year_str + ":" + race_slug);
        return raw ? JSON.parse(raw) : { personal: {}, team: {}, extra_expenses: [] };
    } catch (e) {
        return { personal: {}, team: {}, extra_expenses: [] };
    }
}

async function CollectAthleteReminders(athlete_id, profile_data, races_payload) {
    const items = [];
    if (!athlete_id || !profile_data) return items;
    const cfg = GetReminderConfig(), cats = cfg.categories || {}, lbl = cfg.labels || {};
    const today_iso = window.TrainingHubUI ? window.TrainingHubUI.GetLocalIsoDate() : "";
    const fmtDate = function (iso) { return window.TrainingHubUI ? window.TrainingHubUI.FormatItalianDate(iso) : String(iso || ""); };
    ((profile_data.clinical_and_hematology && profile_data.clinical_and_hematology.blood_tests) || []).forEach(function (bt) {
        if (bt && bt.status === "scheduled" && bt.date) {
            items.push({ category: cats.health || "", title: bt.label || cfg.blood_test_label || "", meta: fmtDate(bt.date) + (bt.notes ? " • " + bt.notes : ""), sort_date: bt.date, is_overdue: Boolean(today_iso && bt.date < today_iso), is_future: false });
        }
    });
    const all_plans = (profile_data.plans || []).filter(function (p) { return p && p.status !== "archived"; });
    const plans = all_plans.filter(function (p) { return p.status === "active"; }).slice(0, 1);
    let max_active_log = "";
    const seen = new Set();
    for (let i = 0; i < plans.length; i++) {
        const pl = plans[i], yr = String(pl.season_year || ""), slug = String(pl.plan_id || "");
        if (!yr || !slug) continue;
        const base = "data/athletes/" + encodeURIComponent(athlete_id) + "/" + encodeURIComponent(yr) + "/" + encodeURIComponent(slug);
        const pdata = await FetchOptionalJson(base + ".json");
        if (pdata) {
            const rns = pdata.race_nutrition_strategy || {};
            [rns].concat(Array.isArray(rns.strategies) ? rns.strategies : []).forEach(function (sc) {
                ((sc && sc.inventory_bindings && sc.inventory_bindings.pending_purchase) || []).forEach(function (pp) {
                    const k = [pp.unit || "", pp.spec || "", pp.test_deadline || ""].join("|");
                    if (seen.has(k)) return;
                    seen.add(k);
                    items.push({ category: cats.nutrition || "", title: (pp.required_qty ? pp.required_qty + "x " : "") + (pp.unit || "") + (pp.spec ? " — " + pp.spec : ""), meta: pp.test_deadline ? (lbl.test_by_prefix + fmtDate(pp.test_deadline)) : lbl.to_buy, sort_date: pp.test_deadline || "9999-12-31", is_overdue: Boolean(today_iso && pp.test_deadline && pp.test_deadline < today_iso), is_future: false });
                });
            });
            (pdata.daily_logs || []).forEach(function (lg) {
                const la = (lg && lg.load_actual) || {};
                if (((Number(la.run_km) || 0) > 0 || (Number(la.cross_training_min) || 0) > 0 || la.strength_done) && lg.date && lg.date > max_active_log) max_active_log = lg.date;
            });
        }
    }
    for (let j = 0; j < all_plans.length; j++) {
        const pl = all_plans[j], yr = String(pl.season_year || ""), slug = String(pl.plan_id || "");
        if (!pl.has_trip_guide) continue;
        if (!yr || !slug) continue;
        const base = "data/athletes/" + encodeURIComponent(athlete_id) + "/" + encodeURIComponent(yr) + "/" + encodeURIComponent(slug);
        const tdata = await FetchOptionalJson(base + "-trip.json");
        if (tdata && tdata.meta && tdata.meta.status === "active") {
            const dr = ReadLocalTripDraft(athlete_id, yr, slug), ev = (pl.header_identity && pl.header_identity.title) || pl.title || slug;
            (tdata.sections || []).forEach(function (sec) {
                if (!sec || sec.type !== "checklist") return;
                (sec.items || []).forEach(function (it) {
                    const sc = it.scope === "personal" ? "personal" : "team", sv = dr[sc] && dr[sc][it.id];
                    const st_d = it.start_date || "", due_d = it.due_date || "";
                    if (Boolean(it.checked)) return;
                    const span = (st_d ? (lbl.from_prefix + fmtDate(st_d)) : "") + (due_d ? ((st_d ? lbl.due_prefix : lbl.due_prefix.replace(/^\s*•\s*/, "")) + fmtDate(due_d)) : "");
                    const base_m = span || (pl.race_date ? (lbl.race_prefix + fmtDate(pl.race_date)) : "");
                    const meta_m = (sv && sv.checked) ? (base_m ? base_m + " • " + lbl.local_checked_pending_db : lbl.local_checked_pending_db) : base_m;
                    items.push({ category: sc === "personal" ? (cats.trip_personal || "") : (cats.trip_team || ""), title: ev + ": " + (it.label || it.id), meta: meta_m, sort_date: st_d || due_d || pl.race_date || "9999-12-31", is_overdue: Boolean(today_iso && due_d && due_d < today_iso), is_future: Boolean(st_d && today_iso && st_d > today_iso) });
                });
            });
        }
    }
    const daysSince = function (iso) { return (iso && today_iso) ? Math.floor((Date.parse(today_iso) - Date.parse(iso)) / 86400000) : 9999; };
    const wh = await FetchOptionalJson("data/athletes/" + encodeURIComponent(athlete_id) + "/workouts-history.json");
    let last_wh = "";
    ((wh && Array.isArray(wh.workouts)) ? wh.workouts : []).forEach(function (w) { if (w && w.date && w.date > last_wh) last_wh = w.date; });
    if (daysSince(last_wh) >= (Number(cfg.workouts_sync_max_age_days) || 14)) {
        const ref_w = last_wh ? fmtDate(last_wh) : "inizio";
        items.push({ category: cats.garmin || "", title: lbl.garmin_sync_title, meta: (last_wh ? lbl.garmin_last_prefix + ref_w : "") + lbl.garmin_howto_prefix + ref_w + lbl.garmin_howto_suffix, sort_date: today_iso || "9999-12-31" });
    }
    const wl = await FetchOptionalJson("data/athletes/" + encodeURIComponent(athlete_id) + "/wellness-history.json");
    let last_wl = "";
    ((wl && Array.isArray(wl.days)) ? wl.days : []).forEach(function (d) { if (d && d.date && (d.sleep_hours !== null || d.hrv_ms !== null) && d.date > last_wl) last_wl = d.date; });
    if (daysSince(last_wl) >= (Number(cfg.wellness_sync_max_age_days) || 45)) {
        const ref_l = last_wl ? fmtDate(last_wl) : "inizio";
        items.push({ category: cats.wellness || "", title: lbl.wellness_sync_title, meta: (last_wl ? lbl.wellness_last_prefix + ref_l : "") + lbl.wellness_howto_prefix + ref_l + lbl.wellness_howto_suffix, sort_date: today_iso || "9999-12-31" });
    }
    ((races_payload && races_payload.races) || []).filter(function (r) { return r && Boolean(r.incomplete_core_data); }).forEach(function (r) {
        items.push({ category: cats.races || "", title: lbl.missing_core_prefix + (r.race_name || ""), meta: fmtDate(r.date) + ((r.missing_fields || []).length ? (" • " + r.missing_fields.join(", ")) : ""), sort_date: r.date || "9999-12-31" });
    });
    items.sort(function (a, b) { return String(a.sort_date).localeCompare(String(b.sort_date)); });
    return items;
}

function BuildEl(tag, cls, txt) {
    const el = document.createElement(tag);
    if (cls) el.className = cls;
    if (txt !== undefined) el.textContent = txt;
    return el;
}

function OpenRemindersModal(page_num) {
    const cfg = GetReminderConfig(), lbl = cfg.labels || {}, page_size = Number(cfg.page_size) || 10;
    let dlg = document.getElementById("athlete-reminders-modal");
    if (!dlg) {
        dlg = BuildEl("dialog", "app-modal");
        dlg.id = "athlete-reminders-modal";
        const head = BuildEl("div", "app-modal-head"), st = BuildEl("strong"), cbtn = BuildEl("button", "ui-btn", lbl.close);
        st.id = "athlete-reminders-modal-title"; cbtn.type = "button"; cbtn.id = "close-athlete-reminders-btn";
        cbtn.addEventListener("click", function () { dlg.close(); });
        const body_wrap = BuildEl("div", "app-modal-body"); body_wrap.id = "athlete-reminders-modal-body";
        head.append(st, cbtn); dlg.append(head, body_wrap); document.body.appendChild(dlg);
    }
    dlg.querySelector("#athlete-reminders-modal-title").textContent = cfg.modal_title + " (" + current_athlete_reminders.length + ")";
    const body = dlg.querySelector("#athlete-reminders-modal-body"); body.innerHTML = "";
    const tbl = BuildEl("table", "app-modal-table"), tbody = BuildEl("tbody");
    const total_pages = Math.max(1, Math.ceil(current_athlete_reminders.length / page_size));
    const cur_page = Math.min(total_pages, Math.max(1, Number(page_num) || 1)), start = (cur_page - 1) * page_size;
    current_athlete_reminders.slice(start, start + page_size).forEach(function (it) {
        const tr = BuildEl("tr"), td = BuildEl("td"), t = String(it.title || "");
        const ov = it.is_overdue ? " is-overdue" : "";
        td.append(BuildEl("span", "reminders-ticker-badge" + ov, it.category), BuildEl("strong", "reminders-modal-title" + ov, t ? (t.charAt(0).toUpperCase() + t.slice(1)) : ""));
        if (it.meta) td.appendChild(BuildEl("span", "race-note-sub", it.meta));
        tr.appendChild(td); tbody.appendChild(tr);
    });
    tbl.appendChild(tbody); body.appendChild(tbl);
    if (total_pages > 1) {
        const pager = BuildEl("div", "races-pagination");
        const mk = function (btn_txt, p, dis) { const b = BuildEl("button", "btn-secondary", btn_txt); b.type = "button"; b.disabled = dis; b.onclick = function () { OpenRemindersModal(p); if (window.TrainingHubUI) window.TrainingHubUI.ScrollToPaginationTop(body); }; return b; };
        pager.append(mk(lbl.prev, cur_page - 1, cur_page <= 1), BuildEl("span", "races-page-info", lbl.page_prefix + cur_page + " / " + total_pages), mk(lbl.next, cur_page + 1, cur_page >= total_pages));
        body.appendChild(pager);
    }
    if (!dlg.open) dlg.showModal();
}

function RenderRemindersTicker() {
    const bar = document.getElementById("reminders-ticker-bar");
    if (!bar) return;
    if (reminder_ticker_timer) { clearInterval(reminder_ticker_timer); reminder_ticker_timer = null; }
    const active_items = current_athlete_reminders.filter(function (it) { return !it.is_future; });
    if (!active_items.length) { bar.style.display = "none"; bar.innerHTML = ""; return; }
    const cfg = GetReminderConfig(); bar.style.display = ""; bar.innerHTML = "";
    const row = BuildEl("div", "reminders-ticker-row"), content = BuildEl("div", "reminders-ticker-content"), track = BuildEl("div", "reminders-ticker-track");
    track.style.animationDuration = Math.max(36, active_items.length * 10) + "s";
    for (let copy = 0; copy < 2; copy++) {
        const grp = BuildEl("div", "reminders-ticker-group");
        if (copy === 1) grp.setAttribute("aria-hidden", "true");
        active_items.forEach(function (it) {
            const ov = it.is_overdue ? " is-overdue" : "", item_el = BuildEl("span", "reminders-ticker-item" + ov);
            item_el.append(BuildEl("span", "reminders-ticker-badge" + ov, it.category), BuildEl("span", "", it.title + (it.meta ? " — " + it.meta : "")));
            grp.appendChild(item_el);
        });
        track.appendChild(grp);
    }
    const btn = BuildEl("button", "btn-secondary reminders-ticker-btn", cfg.open_all_label + " (" + current_athlete_reminders.length + ")");
    btn.type = "button"; btn.id = "open-reminders-modal-btn";
    btn.addEventListener("click", function () { OpenRemindersModal(1); });
    content.appendChild(track); row.append(content, btn);
    bar.append(BuildEl("div", "reminders-ticker-head", cfg.ticker_heading), row);
}

async function RefreshAthleteReminders(athlete_id, profile_data, races_payload) {
    current_athlete_reminders = await CollectAthleteReminders(athlete_id, profile_data, races_payload);
    RenderRemindersTicker();
}
