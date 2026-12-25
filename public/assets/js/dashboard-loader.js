function ComputeDataCompleteness(rec) {
    const cr = (window.TRAINING_HUB_UI && window.TRAINING_HUB_UI.completeness_rules) || {};
    const exempt = new Set(cr.exempt_efforts || []);
    const exempt_fin = new Set(cr.exempt_finish_statuses || []);
    const fin_st = rec.finish_status || "finished";
    const eff = rec.effort_type;
    const missing = [];
    let core_missing = false;
    const is_blank = function (v) { return v === null || v === undefined || v === ''; };
    const unavail = new Set(Array.isArray(rec.unavailable_fields) ? rec.unavailable_fields : []);
    if (Array.isArray(rec.not_applicable_fields)) rec.not_applicable_fields.forEach(function (k) { unavail.add(k); });
    if (rec.podium_prize && cr.skip_secondary_by_prize_scope && Array.isArray(cr.skip_secondary_by_prize_scope[rec.prize_scope])) {
        cr.skip_secondary_by_prize_scope[rec.prize_scope].forEach(function (k) { unavail.add(k); });
    }
    if (!exempt.has(eff) && !exempt_fin.has(fin_st) && rec.event_format !== 'non_competitive' && eff !== 'non_competitive') {
        (cr.core_fields || []).forEach(function (k) { if (!unavail.has(k) && is_blank(rec[k])) { missing.push(k); core_missing = true; } });
        (cr.secondary_fields || []).forEach(function (k) { if (!unavail.has(k) && is_blank(rec[k])) missing.push(k); });
    } else if (!exempt.has(eff) && !exempt_fin.has(fin_st) && (rec.event_format === 'non_competitive' || eff === 'non_competitive')) {
        (cr.partial_fields || []).forEach(function (k) { if (!unavail.has(k) && is_blank(rec[k])) missing.push(k); });
    }
    rec.incomplete_core_data = core_missing;
    rec.incomplete_secondary_data = !core_missing && missing.length > 0;
    rec.missing_fields = missing;
    return rec;
}

function CleanRaceTitle(raw_name) {
    if (!raw_name) return "";
    return String(raw_name)
        .replace(/\s*\b\d+(?:[.,]\d+)?\s*(?:km|k)\b/gi, "")
        .replace(/\s{2,}/g, " ")
        .replace(/^[\s\-\u2013\u2014]+|[\s\-\u2013\u2014]+$/g, "");
}

window.OnRaceSearchChange = function OnRaceSearchChange() {
    const inp = document.getElementById("race-search-input");
    const btn = document.getElementById("clear-race-search-btn");
    if (btn && inp) btn.classList.toggle("is-hidden", inp.value.length === 0);
    const yr_el = document.getElementById("year-select");
    if (typeof window.RenderRacesHistoryTable === "function") {
        window.RenderRacesHistoryTable(yr_el ? yr_el.value : "all");
    }
};

window.ClearRaceSearch = function ClearRaceSearch() {
    const inp = document.getElementById("race-search-input");
    if (inp) {
        inp.value = "";
        inp.focus();
    }
    window.OnRaceSearchChange();
};

function ComputeFallbackPace(time_str, km_val) {
    if (!time_str || !km_val || Number(km_val) <= 0) return null;
    const p = String(time_str).split(":").map(Number);
    if (p.some(isNaN)) return null;
    const sec = p.length === 3 ? (p[0] * 3600 + p[1] * 60 + p[2]) : (p.length === 2 ? (p[0] * 60 + p[1]) : 0);
    if (!sec) return null;
    const spk = Math.round(sec / Number(km_val));
    return Math.floor(spk / 60) + ":" + String(spk % 60).padStart(2, "0");
}

function BuildPrizeBadgeHtml(pos_num, label_suffix) {
    let cls = "prize-other";
    let icon = "&#127941;";
    if (pos_num === 1) { cls = "prize-gold"; icon = "&#129351;"; }
    else if (pos_num === 2) { cls = "prize-silver"; icon = "&#129352;"; }
    else if (pos_num === 3) { cls = "prize-bronze"; icon = "&#129353;"; }
    return '<span class="prize-badge ' + cls + '">' + icon + ' ' + pos_num + '&deg; ' + label_suffix + '</span>';
}

const ATHLETES_INDEX_PATH = "data/athletes/index.json";
const FALLBACK_ATHLETE_ID = "";
const DEFAULT_SEASON_YEAR = "all";

let current_profile_data = null;

function FormatItalianDate(iso_date) { return window.TrainingHubUI ? window.TrainingHubUI.FormatItalianDate(iso_date) : String(iso_date || ""); }

async function PopulateAthleteSelector() {
    const athlete_select = document.getElementById("athlete-select");
    if (!athlete_select) {
        return FALLBACK_ATHLETE_ID;
    }

    try {
        const response = await fetch(ATHLETES_INDEX_PATH);
        if (!response.ok) {
            throw new Error("HTTP " + response.status);
        }
        const index_data = await response.json();
        const athletes_list = index_data.athletes || [];

        athlete_select.innerHTML = "";
        for (let index = 0; index < athletes_list.length; index++) {
            const option = document.createElement("option");
            option.value = athletes_list[index].id;
            option.textContent = String(athletes_list[index].label || "").replace(/\s*\([^)]*\)/g, "").trim();
            athlete_select.appendChild(option);
        }

        const req_id = new URLSearchParams(window.location.search).get("athlete") || "";
        const valid_req = athletes_list.some(function (a) { return a.id === req_id; });
        const default_id = valid_req ? req_id : (index_data.default_athlete_id || (athletes_list[0] ? athletes_list[0].id : FALLBACK_ATHLETE_ID));
        athlete_select.value = default_id;
        return default_id;
    } catch (error) {
        athlete_select.innerHTML = "";
        return "";
    }
}

function PopulateYearSelector(plans_list) {
    const year_select = document.getElementById("year-select");
    if (!year_select) {
        return;
    }
    const years_set = new Set();
    for (let index = 0; index < plans_list.length; index++) {
        if (plans_list[index].season_year) {
            years_set.add(String(plans_list[index].season_year));
        }
    }
    if (current_races_payload && Array.isArray(current_races_payload.races)) {
        for (let r = 0; r < current_races_payload.races.length; r++) {
            if (current_races_payload.races[r].date) years_set.add(current_races_payload.races[r].date.slice(0, 4));
        }
    }

    year_select.innerHTML = '<option value="all">Storico</option>';
    const sorted_years = Array.from(years_set).sort().reverse();
    for (let index = 0; index < sorted_years.length; index++) {
        const option = document.createElement("option");
        option.value = sorted_years[index];
        option.textContent = "Stagione " + sorted_years[index];
        year_select.appendChild(option);
    }
}

const PLANS_PAGE_SIZE = 6;

function GetPlanSortRank(pl) {
    if (pl.status === "active" || pl.end_date === "forever" || pl.plan_type === "cyclic") return 0;
    if (pl.status === "planned") return 1;
    return 2;
}

function ComparePlanStartAsc(a, b) {
    return String(a.start_date || a.race_date || "").localeCompare(String(b.start_date || b.race_date || ""));
}

function RenderPlansGrid(plans_list, selected_year, preferred_plan_id, page_num) {
    const grid_container = document.getElementById("plans-grid");
    const plan_select = document.getElementById("plan-select");
    if (!grid_container) return;
    grid_container.innerHTML = "";
    const prev_pager = document.getElementById("plans-pagination");
    if (prev_pager) prev_pager.remove();

    const filtered_plans = plans_list.filter(function (pl) {
        return selected_year === "all" || String(pl.season_year) === String(selected_year);
    });
    if (!filtered_plans.length) {
        if (plan_select) { plan_select.innerHTML = ""; plan_select.classList.add("is-hidden"); }
        return;
    }

    const select_plans = filtered_plans.slice().sort(function (a, b) {
        const ra = GetPlanSortRank(a);
        const rb = GetPlanSortRank(b);
        if (ra !== rb) return ra - rb;
        return ra === 2 ? ComparePlanStartAsc(b, a) : ComparePlanStartAsc(a, b);
    });
    const show_all = preferred_plan_id === "__all__" && select_plans.length > 1;
    const default_plan = select_plans.find(function (pl) { return pl.plan_id === preferred_plan_id; }) || select_plans[0];

    if (plan_select) {
        plan_select.classList.remove("is-hidden");
        const opts = select_plans.map(function (pl) {
            const lbl = (pl.header_identity && pl.header_identity.title) || pl.title;
            const st = window.TrainingHubUI ? window.TrainingHubUI.FormatEnumLabel("plan_status", pl.status || "archived") : (pl.status || "");
            return '<option value="' + pl.plan_id + '">' + lbl + (st ? " (" + st + ")" : "") + "</option>";
        });
        if (select_plans.length > 1) {
            opts.push('<option value="__all__">Tutti i piani (' + select_plans.length + ")</option>");
        }
        plan_select.innerHTML = opts.join("");
        plan_select.value = show_all ? "__all__" : default_plan.plan_id;
        plan_select.onchange = function () {
            try { sessionStorage.setItem("th:selected_plan:" + ((current_profile_data && current_profile_data.athlete_id) || ""), plan_select.value); } catch (e) {}
            RenderPlansGrid(plans_list, selected_year, plan_select.value, 1);
        };
    }

    const all_cards = show_all ? filtered_plans.slice().sort(ComparePlanStartAsc) : [default_plan];
    const total_pages = Math.max(1, Math.ceil(all_cards.length / PLANS_PAGE_SIZE));
    const current_page = Math.min(Math.max(1, Number(page_num) || 1), total_pages);
    const start_idx = (current_page - 1) * PLANS_PAGE_SIZE;
    const cards_to_render = all_cards.slice(start_idx, start_idx + PLANS_PAGE_SIZE);

    cards_to_render.forEach(function (plan) {
        const is_forever = plan.end_date === "forever" || plan.plan_type === "cyclic";
        const is_active = plan.status === "active" || is_forever;
        const badge_class = is_active ? "badge badge-active" : (plan.status === "planned" ? "badge badge-planned" : "badge badge-archive");
        const st_lbl = window.TrainingHubUI ? window.TrainingHubUI.FormatEnumLabel("plan_status", plan.status || "archived") : (is_active ? "In Corso" : "Archivio");
        const badge_text = is_forever ? ("Ciclico &bull; Dal " + FormatItalianDate(plan.start_date)) : (st_lbl + " &bull; Stagione " + plan.season_year);
        const date_range_text = is_forever
            ? ("Dal " + FormatItalianDate(plan.start_date) + " &bull; Ciclo Settimanale Continuo")
            : (plan.start_date && plan.end_date ? (FormatItalianDate(plan.start_date) + " &rarr; " + FormatItalianDate(plan.end_date)) : FormatItalianDate(plan.race_date));
        const distance_info = (plan.distance_km && plan.elevation_d_plus)
            ? ("<br>" + plan.distance_km + "&nbsp;km &bull; " + Number(plan.elevation_d_plus).toLocaleString("it-IT") + "&nbsp;m&nbsp;D+") : "";
        const hid = plan.header_identity || {};
        const htitle = hid.title || plan.title;
        const imgs = (Array.isArray(hid.media) ? hid.media : []).filter(function (m) { return m && m.src; })
            .map(function (m) { return '<img class="plan-card-title-logo" src="' + m.src + '" alt="' + String(m.alt || "") + '">'; }).join("");
        const title_html = imgs ? ('<h3 class="plan-card-title-with-logo"><span>' + htitle + "</span>" + imgs + "</h3>") : ("<h3>" + htitle + "</h3>");
        const card = document.createElement("div");
        card.className = "plan-card";
        card.innerHTML = '<div><span class="' + badge_class + '">' + badge_text + "</span>" + title_html + '<div class="plan-meta">' + date_range_text + distance_info + '</div></div><a class="btn" href="' + plan.file_path + '">Apri Master Plan Completo &rarr;</a>';
        grid_container.appendChild(card);
    });

    if (show_all && total_pages > 1 && window.TrainingHubUI) {
        const hd = document.querySelector(".plan-select-wrap") && document.querySelector(".plan-select-wrap").previousElementSibling;
        grid_container.insertAdjacentElement("afterend", window.TrainingHubUI.BuildPaginationBar({ id: "plans-pagination", current_page: current_page, total_pages: total_pages, total_items: all_cards.length, item_label: "piani", scroll_anchor: hd || plan_select || grid_container, on_page_change: function (p) { RenderPlansGrid(plans_list, selected_year, "__all__", p); } }));
    }
}

async function LoadAthleteProfile(athlete_id) {
    const subtitle_el = document.getElementById("header-subtitle");
    try {
        const response = await fetch("data/athletes/" + athlete_id + "/profile.json");
        if (!response.ok) {
            throw new Error("HTTP " + response.status);
        }
        current_profile_data = await response.json();

        if (subtitle_el) {
            subtitle_el.textContent =
                current_profile_data.personal_info.name +
                " • " + current_profile_data.personal_info.category;
        }

        await LoadRacesHistory(athlete_id);
        await LoadWorkoutsHistory(athlete_id);
        PopulateYearSelector(current_profile_data.plans || []);
        
        let saved_plan_id = "";
        try { saved_plan_id = sessionStorage.getItem("th:selected_plan:" + athlete_id) || ""; } catch (e) {}
        RenderPlansGrid(current_profile_data.plans || [], DEFAULT_SEASON_YEAR, saved_plan_id);
        RenderRacesHistoryTable(DEFAULT_SEASON_YEAR);
        RenderSportYearSummary(DEFAULT_SEASON_YEAR);
        if (typeof RefreshAthleteReminders === 'function') await RefreshAthleteReminders(athlete_id, current_profile_data, current_races_payload);
    } catch (error) {
        const grid_container = document.getElementById("plans-grid");
        if (grid_container) {
            grid_container.innerHTML =
                '<div class="stat-pill">Impossibile caricare il profilo atleta. Apri tramite GitHub Pages o Live Server.</div>';
        }
    }
}

window.addEventListener("DOMContentLoaded", async function () {
    BindHistoryControls();
    const initial_athlete_id = await PopulateAthleteSelector();
    await LoadAthleteProfile(initial_athlete_id);

    const athlete_select = document.getElementById("athlete-select");
    if (athlete_select) {
        athlete_select.addEventListener("change", function (event) {
            LoadAthleteProfile(event.target.value);
        });
    }

    const year_select = document.getElementById("year-select");
    if (year_select) {
        year_select.addEventListener("change", function (event) {
            if (current_profile_data) {
                RenderPlansGrid(current_profile_data.plans || [], event.target.value);
                RenderRacesHistoryTable(event.target.value);
                RenderSportYearSummary(event.target.value);
            }
        });
    }
});


let current_races_payload = null;
let active_races_filter = "all";
let current_races_page = 1;
let last_races_filter_key = "";
const RACES_PAGE_SIZE = window.TrainingHubUI ? window.TrainingHubUI.GetPageSize(10, 20) : 20;

async function LoadRacesHistory(athlete_id) {
    try {
        const res = await fetch("data/athletes/" + athlete_id + "/races-history.json");
        if (!res.ok) { current_races_payload = { athlete_id: athlete_id, races: [] }; return; }
        current_races_payload = await res.json();
    } catch (e) {
        current_races_payload = { athlete_id: athlete_id, races: [] };
    }
}

window.RenderRacesHistoryTable = function RenderRacesHistoryTable(selected_year) {
    const tbody = document.getElementById("races-tbody");
    const kpi_bar = document.getElementById("races-kpi-bar");
    if (!tbody || !current_races_payload) return;
    const all_races = current_races_payload.races || [];
    const q_el = document.getElementById("race-search-input");
    const q_txt = q_el ? q_el.value.trim().toLowerCase() : "";
    const base_filtered = all_races.filter(function (r) {
        const yr_ok = selected_year === "all" || (r.date && r.date.startsWith(String(selected_year)));
        const q_ok = !q_txt || (r.race_name && r.race_name.toLowerCase().includes(q_txt)) || (r.race_series_slug && r.race_series_slug.includes(q_txt));
        return yr_ok && q_ok;
    }).slice().reverse();

    const filtered = base_filtered.filter(function (r) {
        if (active_races_filter === "prizes") return Boolean(r.podium_prize);
        if (active_races_filter === "dnf") return r.finish_status === "dnf";
        return true;
    });

    const run_base = base_filtered.filter(function (r) { return r.finish_status !== "dns"; });
    const run_filtered = filtered.filter(function (r) { return r.finish_status !== "dns"; });
    const prizes_cnt = run_base.filter(function (r) { return r.podium_prize; }).length;
    const dnf_cnt = run_base.filter(function (r) { return r.finish_status === "dnf"; }).length;
    const tot_km = run_filtered.reduce(function (acc, r) { return acc + (Number(r.actual_km) || 0); }, 0);
    const tot_dplus = run_filtered.reduce(function (acc, r) { return acc + (Number(r.elevation_d_plus_m) || 0); }, 0);
    if (kpi_bar) {
        kpi_bar.innerHTML =
            '<div class="stat-pill"><span>Gare Disputate</span><strong>' + run_base.length + '</strong></div>' +
            '<div class="stat-pill stat-pill-accent"><span>Premiazioni &#127942;</span><strong>' + prizes_cnt + '</strong></div>' +
            '<div class="stat-pill stat-pill-danger"><span>Ritiri (DNF)</span><strong>' + dnf_cnt + '</strong></div>' +
            '<div class="stat-pill"><span>Distanza &amp; D+ Gara</span><strong>' + tot_km.toFixed(1) + '&nbsp;km<br>' + tot_dplus.toLocaleString("it-IT") + '&nbsp;m&nbsp;D+</strong></div>' +
            (function () { const txt = window.TrainingHubUI ? window.TrainingHubUI.FormatRoadPbs(current_profile_data && current_profile_data.personal_bests) : ""; return txt ? '<div class="stat-pill"><span>Riferimenti PB</span><strong>' + txt + "</strong></div>" : ""; })();
        BindKpiRaceFilters(selected_year);
    }

    const filter_key = String(selected_year) + "|" + active_races_filter + "|" + q_txt;
    if (filter_key !== last_races_filter_key) {
        current_races_page = 1;
        last_races_filter_key = filter_key;
    }
    const total_pages = Math.max(1, Math.ceil(filtered.length / RACES_PAGE_SIZE));
    if (current_races_page > total_pages) current_races_page = total_pages;
    const page_start = (current_races_page - 1) * RACES_PAGE_SIZE;
    const page_items = filtered.slice(page_start, page_start + RACES_PAGE_SIZE);

    tbody.innerHTML = "";
    for (let i = 0; i < page_items.length; i++) {
        const r = page_items[i];
        const tr = document.createElement("tr");
        if (r.podium_prize) tr.className = "race-row-prize";
        else if (r.finish_status === "dnf") tr.className = "race-row-dnf";

        let pos_html = "&mdash;";
        if (r.finish_status === "dns") {
            pos_html = '<span class="dns-badge">DNS</span>';
        } else if (r.finish_status === "dnf") {
            pos_html = '<span class="dnf-badge">DNF</span>';
        } else if (r.pos_overall || r.pos_category || r.podium_prize) {
            const badges = [];
            const is_ov_prize = r.podium_prize && r.prize_scope === "overall";
            const is_cat_prize = r.podium_prize && r.prize_scope === "category";
            if (r.pos_overall) {
                badges.push(is_ov_prize
                    ? BuildPrizeBadgeHtml(r.pos_overall, "Ass.")
                    : '<span class="pos-badge-neutral">' + r.pos_overall + '&deg; Ass.</span>');
            }
            if (r.pos_category) {
                badges.push(is_cat_prize
                    ? BuildPrizeBadgeHtml(r.pos_category, "Cat.")
                    : '<span class="pos-badge-neutral">' + r.pos_category + '&deg; Cat.</span>');
            }
            if (!badges.length && r.podium_prize) badges.push('<span class="prize-badge">&#127942; Premiato</span>');
            pos_html = '<div class="pos-badges-wrap">' + badges.join("") + '</div>';
        } else if (r.effort_type === "pacer_duty") {
            pos_html = '<span class="badge badge-archive">Pacer</span>';
        }

        const dist_txt = (r.actual_km ? r.actual_km + " km" : "N/D") + (r.elevation_d_plus_m ? " &bull; " + r.elevation_d_plus_m + " m D+" : "");
        const eff_pace = r.avg_pace || (r.finish_status !== "dnf" ? ComputeFallbackPace(r.best_time_str, r.actual_km) : null);
        const time_txt = (r.best_time_str || "N/D") + (eff_pace ? " (" + eff_pace + "/km)" : "");
        tr.innerHTML =
            "<td><strong>" + FormatItalianDate(r.date) + "</strong></td>" +
            "<td><strong>" + CleanRaceTitle(r.race_name) + "</strong></td>" +
            "<td>" + dist_txt + "</td>" +
            "<td>" + time_txt + "</td>" +
            "<td>" + pos_html + "</td>";
        tr.onclick = function () { OpenRaceDetailModal(r); };
        tbody.appendChild(tr);
    }

    const wrap = tbody.closest(".table-wrap");
    if (wrap) {
        const old_pg = document.getElementById("races-pagination"); if (old_pg) old_pg.remove();
        if (filtered.length > RACES_PAGE_SIZE && window.TrainingHubUI) wrap.appendChild(window.TrainingHubUI.BuildPaginationBar({ id: "races-pagination", current_page: current_races_page, total_pages: total_pages, total_items: filtered.length, item_label: "gare", scroll_anchor: wrap, on_page_change: function (p) { current_races_page = p; window.RenderRacesHistoryTable(selected_year); } }));
    }
}

function BindKpiRaceFilters(selected_year) {
    const bar = document.getElementById("races-kpi-bar");
    if (!bar) return;
    const pills = bar.querySelectorAll(".stat-pill");
    const modes = ["all", "prizes", "dnf"];
    modes.forEach(function (mode, i) {
        const el = pills[i];
        if (!el) return;
        el.classList.add("stat-pill-filter");
        el.classList.toggle("is-active", active_races_filter === mode);
        el.setAttribute("role", "button");
        el.setAttribute("tabindex", "0");
        el.setAttribute("aria-pressed", String(active_races_filter === mode));
        const toggle = function () {
            active_races_filter = (mode !== "all" && active_races_filter === mode) ? "all" : mode;
            current_races_page = 1;
            window.RenderRacesHistoryTable(selected_year);
        };
        el.onclick = toggle;
        el.onkeydown = function (e) {
            if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                toggle();
            }
        };
    });
}

function BindHistoryControls() {
    PopulateRaceFormEnums();
    const rf_sum = document.querySelector(".race-form-box summary");
    const rf_help = window.TRAINING_HUB_UI && window.TRAINING_HUB_UI.race_form_info_help;
    if (rf_sum && rf_help && !rf_sum.querySelector(".trip-info-btn")) {
        const ib = document.createElement("button");
        ib.type = "button";
        ib.className = "no-print trip-info-btn";
        ib.textContent = "i";
        ib.setAttribute("aria-label", "Legenda inserimento gara");
        ib.setAttribute("aria-expanded", "false");
        const ip = document.createElement("div");
        ip.className = "no-print trip-info-panel";
        ip.textContent = rf_help;
        ip.hidden = true;
        ib.addEventListener("click", function (ev) {
            ev.preventDefault();
            ev.stopPropagation();
            const det = rf_sum.parentElement;
            const open = ip.hidden;
            ip.hidden = !open;
            if (open && det) det.open = true;
            ib.setAttribute("aria-expanded", open ? "true" : "false");
        });
        rf_sum.appendChild(ib);
        rf_sum.parentNode.insertBefore(ip, rf_sum.nextSibling);
    }
    const dev_btn = document.getElementById("download-dev-context-btn");
    if (dev_btn) {
        dev_btn.addEventListener("click", async function () {
            if (typeof ExportDevContext === "function") {
                await ExportDevContext();
                dev_btn.textContent = "✓";
                setTimeout(function () { dev_btn.textContent = "↓"; }, 2200);
            }
        });
    }
    const toggle_btn = document.getElementById("toggle-races-btn");
    const panel = document.getElementById("races-history-panel");
    const search_inp = document.getElementById("race-search-input");
    if (search_inp) {
        const on_search = function () { RenderRacesHistoryTable(document.getElementById("year-select").value); };
        search_inp.addEventListener("input", on_search);
        search_inp.addEventListener("search", on_search);
    }
    if (toggle_btn && panel) {
        toggle_btn.addEventListener("click", function () {
            const is_hidden = panel.classList.toggle("is-hidden");
            toggle_btn.textContent = is_hidden ? "Mostra Storico Gare" : "Nascondi Storico Gare";
            if (!is_hidden) RenderRacesHistoryTable(document.getElementById("year-select").value);
        });
    }
}

let current_workouts_payload = null;

async function LoadWorkoutsHistory(athlete_id) {
    try {
        const res = await fetch("data/athletes/" + athlete_id + "/workouts-history.json");
        current_workouts_payload = res.ok ? await res.json() : { athlete_id: athlete_id, workouts: [] };
    } catch (e) {
        current_workouts_payload = { athlete_id: athlete_id, workouts: [] };
    }
}

function FormatDurationHoursMin(total_sec) {
    const mins = Math.round((Number(total_sec) || 0) / 60);
    return Math.floor(mins / 60) + "h " + String(mins % 60).padStart(2, "0") + "m";
}

function RenderSportYearSummary(selected_year) {
    const rep_btn = document.getElementById("open-athlete-report-btn");
    if (rep_btn) {
        const aid = (current_profile_data && current_profile_data.athlete_id) || "";
        const yr_val = String(selected_year || "all");
        rep_btn.href = "report.html?athlete=" + encodeURIComponent(aid) + "&year=" + encodeURIComponent(yr_val);
        rep_btn.textContent = "Report Atleta (" + (yr_val === "all" ? "Storico" : yr_val) + ")";
    }
    const bar = document.getElementById("sport-year-kpi-bar");
    if (!bar) return;
    const yr = String(selected_year || "all");
    const em = (window.TRAINING_HUB_UI && window.TRAINING_HUB_UI.effort_model) || {};
    const dg = em.domain_groups || {};
    const offroad = new Set(Array.isArray(dg.offroad) ? dg.offroad : []);
    const def_grade = em.default_terrain_grade || "road";
    const stats = { road_km: 0, road_dp: 0, trail_km: 0, trail_dp: 0, str_n: 0, str_s: 0, bike_km: 0, bike_s: 0, swim_km: 0, swim_s: 0 };
    const m_cols = (window.TRAINING_HUB_UI && Array.isArray(window.TRAINING_HUB_UI.monthly_sport_columns)) ? window.TRAINING_HUB_UI.monthly_sport_columns : [];
    const dp_cfg = (window.TRAINING_HUB_UI && window.TRAINING_HUB_UI.discipline_profiles) || {};
    ((current_workouts_payload && current_workouts_payload.workouts) || []).forEach(function (w) {
        if (!w || w.linked_race_date || (yr !== "all" && !String(w.date || "").startsWith(yr))) return;
        const sec = Number(w.moving_time_sec || w.duration_sec) || 0;
        const km = Number(w.distance_km) || 0;
        const dp = Number(w.elevation_d_plus_m) || 0;
        const col = m_cols.find(function (mc) { return Array.isArray(mc.sports) && mc.sports.indexOf(w.sport) >= 0; });
        const bkt = (dp_cfg[w.sport] || {}).summary_bucket || (col ? col.key : "");
        if (col && col.race_domain === "road") { stats.road_km += km; stats.road_dp += dp; }
        else if (col && col.race_domain === "offroad") { stats.trail_km += km; stats.trail_dp += dp; }
        else if (col && !col.unit) { stats.str_n += 1; stats.str_s += sec; }
        else if (bkt === "bike" || (col && (col.key === "ride" || col.key === "virtual_ride"))) { stats.bike_km += km; stats.bike_s += sec; }
        else if (bkt === "swim") { stats.swim_km += km; stats.swim_s += sec; }
    });
    const def_disc = em.default_discipline || "run";
    ((current_races_payload && current_races_payload.races) || []).forEach(function (r) {
        if (!r || r.finish_status === "dns" || (yr !== "all" && !String(r.date || "").startsWith(yr))) return;
        const disc = r.discipline || def_disc;
        const km = Number(r.actual_km) || 0;
        const dp = Number(r.elevation_d_plus_m) || 0;
        const bkt = (((window.TRAINING_HUB_UI && window.TRAINING_HUB_UI.discipline_profiles) || {})[disc] || {}).summary_bucket || "foot";
        if (bkt === "swim") { stats.swim_km += km; }
        else if (bkt === "bike") { stats.bike_km += km; }
        else if (bkt === "foot") {
            if (offroad.has(r.terrain_grade || def_grade)) { stats.trail_km += km; stats.trail_dp += dp; }
            else { stats.road_km += km; stats.road_dp += dp; }
        }
    });
    bar.innerHTML =
        '<div class="stat-pill"><span>Corsa Strada</span><strong>' + stats.road_km.toFixed(1) + "&nbsp;km<br>" + Math.round(stats.road_dp).toLocaleString("it-IT") + "&nbsp;m&nbsp;D+</strong></div>" +
        '<div class="stat-pill"><span>Corsa Trail</span><strong>' + stats.trail_km.toFixed(1) + "&nbsp;km<br>" + Math.round(stats.trail_dp).toLocaleString("it-IT") + "&nbsp;m&nbsp;D+</strong></div>" +
        '<div class="stat-pill"><span>Corsa Totale</span><strong>' + (stats.road_km + stats.trail_km).toFixed(1) + "&nbsp;km<br>" + Math.round(stats.road_dp + stats.trail_dp).toLocaleString("it-IT") + "&nbsp;m&nbsp;D+</strong></div>" +
        '<div class="stat-pill"><span>Forza</span><strong>' + stats.str_n + " sedute<br>" + FormatDurationHoursMin(stats.str_s) + "</strong></div>" +
        '<div class="stat-pill"><span>Bici</span><strong>' + stats.bike_km.toFixed(1) + "&nbsp;km<br>" + FormatDurationHoursMin(stats.bike_s) + "</strong></div>" +
        '<div class="stat-pill"><span>Nuoto</span><strong>' + stats.swim_km.toFixed(2) + "&nbsp;km<br>" + FormatDurationHoursMin(stats.swim_s) + "</strong></div>";
}

window.addEventListener("DOMContentLoaded", function () {
    const btn = document.getElementById("toggle-sport-year-btn");
    const panel = document.getElementById("sport-year-panel");
    if (!btn || !panel) return;
    btn.addEventListener("click", function () {
        const is_hidden = panel.classList.toggle("is-hidden");
        btn.textContent = is_hidden ? "Mostra Anno di Sport" : "Nascondi Anno di Sport";
        if (!is_hidden) RenderSportYearSummary(document.getElementById("year-select").value);
    });
});
