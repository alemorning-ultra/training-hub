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

function OpenRaceDetailModal(rec) {
    if (!rec) return;
    let dlg = document.getElementById("race-detail-modal");
    if (!dlg) {
        dlg = document.createElement("dialog");
        dlg.id = "race-detail-modal";
        dlg.className = "app-modal";
        dlg.innerHTML =
            '<div class="app-modal-head"><strong id="race-detail-title">Dettaglio Gara</strong>' +
            '<button type="button" class="ui-btn" id="close-race-detail-btn">Chiudi</button></div>' +
            '<div class="app-modal-body" id="race-detail-body"></div>';
        document.body.appendChild(dlg);
        dlg.querySelector("#close-race-detail-btn").addEventListener("click", function () { dlg.close(); });
    }
    const fmt_enum = function (grp, val) {
        if (!val) return null;
        return window.TrainingHubUI ? window.TrainingHubUI.FormatEnumLabel(grp, val) : String(val);
    };
    const fmt_enum_list = function (grp, arr) {
        if (!Array.isArray(arr) || !arr.length) return null;
        return arr.map(function (item) { return fmt_enum(grp, item); }).filter(Boolean).join(", ");
    };
    const fin_status = rec.finish_status || "finished";
    const rows = [
        ["Data", FormatItalianDate(rec.date)],
        ["Stagione", rec.season],
        ["Disciplina", fmt_enum("discipline", rec.discipline)],
        ["Formato evento", fmt_enum("event_format", rec.event_format)],
        ["Fondo / tecnicità", fmt_enum("terrain_grade", rec.terrain_grade)],
        ["Distanza", rec.actual_km !== null && rec.actual_km !== undefined ? rec.actual_km + " km" : null],
        ["Dislivello D+", rec.elevation_d_plus_m !== null && rec.elevation_d_plus_m !== undefined ? rec.elevation_d_plus_m + " m" : null],
        ["Stato arrivo", fmt_enum("finish_status", fin_status)],
        ["Ruolo / impegno", fmt_enum("effort_type", rec.effort_type)],
        ["Tempo", rec.best_time_str],
        ["Passo medio", rec.avg_pace ? rec.avg_pace + "/km" : null],
        ["FC media", rec.avg_hr_bpm ? rec.avg_hr_bpm + " bpm" : null],
        ["Pos. assoluta", rec.pos_overall ? (rec.podium_prize && rec.prize_scope === "overall" ? BuildPrizeBadgeHtml(rec.pos_overall, "Ass.") : rec.pos_overall) : null, Boolean(rec.podium_prize && rec.prize_scope === "overall")],
        ["Pos. categoria", rec.pos_category ? (rec.podium_prize && rec.prize_scope === "category" ? BuildPrizeBadgeHtml(rec.pos_category, "Cat.") : rec.pos_category) : null, Boolean(rec.podium_prize && rec.prize_scope === "category")],
        ["Sforzo relativo", rec.relative_effort_index !== null && rec.relative_effort_index !== undefined ? (window.TrainingHubUI ? window.TrainingHubUI.FormatRelativeEffort(rec.relative_effort_index, rec.trend_threshold_pace) : String(rec.relative_effort_index)) : null],
        ["Confronto serie", rec.series_prev_date && rec.series_delta_pct !== null && rec.series_delta_pct !== undefined ? (window.TrainingHubUI ? window.TrainingHubUI.FormatSeriesDelta(rec.series_prev_date, rec.series_delta_pct) : (rec.series_delta_pct + "%")) : null],
        ["Carico recente", rec.rolling_load ? ("Ultima gara: " + (rec.rolling_load.days_since_prev_race !== null && rec.rolling_load.days_since_prev_race !== undefined ? rec.rolling_load.days_since_prev_race + " gg fa" : "N/D") + " • Ultime 2 sett.: " + rec.rolling_load.races_last_14d + (rec.rolling_load.races_last_14d === 1 ? " gara" : " gare") + " • Ultimo mese: " + rec.rolling_load.races_last_30d + (rec.rolling_load.races_last_30d === 1 ? " gara" : " gare")) : null],
        ["Insorgenza", fmt_enum("issue_onset", rec.issue_onset)],
        ["Zona / distretto", fmt_enum_list("injury_zone", rec.injury_zone)],
        ["Dolore attivo", rec.raced_with_active_pain ? "Sì" : "No"],
        ["Anomalie gara", fmt_enum_list("race_anomalies", rec.race_anomalies)],
        ["Note", rec.notes || null]
    ].filter(function (pair) { return pair[1] !== null && pair[1] !== undefined && pair[1] !== ""; });
    dlg.querySelector("#race-detail-title").textContent = CleanRaceTitle(rec.race_name) || "Dettaglio Gara";
    dlg.querySelector("#race-detail-body").innerHTML =
        '<table class="app-modal-table"><tbody>' +
        rows.map(function (pair) { return "<tr" + (pair[2] ? ' class="is-prized-row"' : "") + "><td>" + pair[0] + "</td><td>" + pair[1] + "</td></tr>"; }).join("") +
        "</tbody></table>";
    dlg.showModal();
}

function PopulateRaceFormEnums() {
    InitRaceEntryWizard();
}

function InitRaceEntryWizard() {
    const host = document.getElementById("new-race-form");
    if (!host) return;
    const enums = (window.TRAINING_HUB_UI && window.TRAINING_HUB_UI.race_enum_labels) || {};
    const empty_state = function () {
        return {
            step: 1, date: "", race_name: "", discipline: "run", event_format: "competitive",
            effort_type: "competitive_max", finish_status: "finished",
            terrain_grade: "road", actual_km: "", elevation_d_plus_m: "",
            best_time_str: "", avg_pace: "", pos_overall: "", pos_category: "",
            prize_scope: "none", legs: [], issue_onset: "", injury_zone: [],
            raced_with_active_pain: false, race_anomalies: [], notes: "", error: ""
        };
    };
    const st = empty_state();
    const mk = function (tag, cls, txt) {
        const el = document.createElement(tag);
        if (cls) el.className = cls;
        if (txt !== undefined) el.textContent = txt;
        return el;
    };
    const wrap_field = function (lbl, ctrl, full) {
        const box = mk("div", full ? "race-wiz-field race-wiz-field-full" : "race-wiz-field");
        box.appendChild(mk("span", "race-wiz-label", lbl));
        box.appendChild(ctrl);
        return box;
    };
    const mk_select = function (dict, cur, empty_lbl, onChg) {
        const sel = mk("select");
        if (empty_lbl !== null) {
            const o0 = mk("option", "", empty_lbl);
            o0.value = "";
            sel.appendChild(o0);
        }
        Object.entries(dict || {}).forEach(function (kv) {
            const o = mk("option", "", kv[1]);
            o.value = kv[0];
            sel.appendChild(o);
        });
        sel.value = cur;
        sel.addEventListener("change", function () { onChg(sel.value); });
        return sel;
    };
    const mk_input = function (val, ph, onInp, inp_mode) {
        const inp = mk("input");
        inp.type = "text";
        inp.autocomplete = "off";
        if (inp_mode) inp.inputMode = inp_mode;
        inp.placeholder = ph || "";
        inp.value = val;
        inp.addEventListener("input", function () { onInp(inp.value); });
        return inp;
    };
    const toggle_arr = function (arr, key) {
        const idx = arr.indexOf(key);
        if (idx >= 0) arr.splice(idx, 1);
        else arr.push(key);
    };
    const is_valid_time = function (v) {
        return !v || /^(?:(\d{1,2}):)?([0-5]?\d):([0-5]\d)$/.test(v);
    };
    const is_valid_pace = function (v) {
        return !v || /^\d{1,2}:[0-5]\d$/.test(v);
    };
    const is_valid_dec = function (v) {
        return !v || (/^\d+(?:[.,]\d{1,2})?$/.test(v) && Number(v.replace(",", ".")) > 0);
    };
    const is_valid_non_neg_int = function (v) {
        return !v || /^\d+$/.test(v);
    };
    const is_valid_pos_int = function (v) {
        return !v || (/^\d+$/.test(v) && parseInt(v, 10) >= 1);
    };
    const validate_step = function (step_num) {
        const errs = [];
        if (step_num === 1) {
            if (!/^\d{4}-\d{2}-\d{2}$/.test(st.date.trim())) errs.push("Inserisci una data valida (AAAA-MM-GG).");
            if (st.race_name.trim().length < 2) errs.push("Inserisci il nome della gara (almeno 2 caratteri).");
            if (!st.discipline || !st.event_format || !st.effort_type || !st.finish_status) errs.push("Seleziona disciplina, formato, ruolo e stato arrivo.");
        } else if (step_num === 2 && st.finish_status !== "dns") {
            const d_pf = ((window.TRAINING_HUB_UI && window.TRAINING_HUB_UI.discipline_profiles) || {})[st.discipline] || { uses_terrain: true, dplus_mode: "required", pace_mode: "per_km" };
            const need_full = st.finish_status === "finished" && st.effort_type !== "pacer_duty" && st.event_format !== "non_competitive";
            const need_partial = st.finish_status === "finished" && st.effort_type !== "pacer_duty" && st.event_format === "non_competitive";
            const km_s = st.actual_km.trim();
            const dp_s = st.elevation_d_plus_m.trim();
            const tm_s = st.best_time_str.trim();
            const pc_s = st.avg_pace.trim();
            const pa_s = st.pos_overall.trim();
            if ((need_full || need_partial) && !km_s) errs.push("Distanza GPS obbligatoria.");
            else if (!is_valid_dec(km_s)) errs.push("Distanza GPS non valida (numero > 0, max 2 decimali).");
            if (d_pf.dplus_mode === "required" && (need_full || need_partial) && dp_s === "") errs.push("Dislivello D+ obbligatorio.");
            else if (!is_valid_non_neg_int(dp_s)) errs.push("Dislivello D+ non valido (intero >= 0).");
            if ((need_full || need_partial) && !tm_s) errs.push("Tempo obbligatorio.");
            else if (!is_valid_time(tm_s)) errs.push("Tempo non valido (usa MM:SS oppure HH:MM:SS).");
            if (d_pf.pace_mode !== "none" && need_full && !pc_s) errs.push("Passo medio obbligatorio.");
            else if (d_pf.pace_mode !== "none" && !is_valid_pace(pc_s)) errs.push("Passo medio non valido (usa MM:SS).");
            if (d_pf.min_distinct_sports) {
                const distinct_sp = new Set();
                st.legs.forEach(function (lg, idx) {
                    const l_km = String(lg.distance_km || "").trim();
                    const l_tm = String(lg.duration_str || "").trim();
                    if (!lg.sport || !l_km || !is_valid_dec(l_km) || !l_tm || !is_valid_time(l_tm)) {
                        errs.push("Frazione " + (idx + 1) + ": sport, km (> 0) e tempo (MM:SS o HH:MM:SS) obbligatori.");
                    } else {
                        const l_pf = ((window.TRAINING_HUB_UI && window.TRAINING_HUB_UI.discipline_profiles) || {})[lg.sport];
                        distinct_sp.add((l_pf && l_pf.sport_group) || lg.sport);
                    }
                });
                if (distinct_sp.size < d_pf.min_distinct_sports) {
                    errs.push("Servono almeno " + d_pf.min_distinct_sports + " discipline distinte nelle frazioni.");
                }
            }
            if (need_full && !pa_s) errs.push("Posizione assoluta obbligatoria.");
            else if (!is_valid_pos_int(pa_s)) errs.push("Posizione assoluta non valida (intero >= 1).");
            if (!is_valid_pos_int(st.pos_category.trim())) errs.push("Posizione categoria non valida (intero >= 1).");
            const pc_cat_s = st.pos_category.trim();
            if (is_valid_pos_int(pa_s) && is_valid_pos_int(pc_cat_s) && pa_s && pc_cat_s && parseInt(pc_cat_s, 10) > parseInt(pa_s, 10)) {
                errs.push("Posizione categoria non puo essere peggiore della posizione assoluta.");
            }
            if (st.prize_scope === "overall" && !pa_s) errs.push("Premio assoluto richiede la posizione assoluta.");
            if (st.prize_scope === "category" && !pc_cat_s) errs.push("Premio categoria richiede la posizione categoria.");
            if (km_s && tm_s && pc_s && is_valid_dec(km_s) && is_valid_time(tm_s) && is_valid_pace(pc_s)) {
                const tp = tm_s.split(":").map(Number);
                const t_sec = tp.length === 3 ? (tp[0] * 3600 + tp[1] * 60 + tp[2]) : (tp[0] * 60 + tp[1]);
                const pp = pc_s.split(":").map(Number);
                const p_sec = pp[0] * 60 + pp[1];
                const denom = parseFloat(km_s.replace(",", ".")) * (d_pf.pace_mode === "per_100m" ? 10 : 1);
                const calc_sec = t_sec / denom;
                if (Math.abs(calc_sec - p_sec) > 5) errs.push("Passo medio incoerente con tempo e distanza GPS.");
            }
        } else if (step_num === 3 && st.finish_status !== "dns") {
            if (st.issue_onset && st.issue_onset !== "other" && !st.injury_zone.length) {
                errs.push("Seleziona almeno una zona o fattore limitante.");
            }
        } else if (step_num === 4) {
            const needs_note = st.issue_onset === "other" || st.injury_zone.indexOf("other") >= 0 || st.race_anomalies.indexOf("other") >= 0;
            if (needs_note && !st.notes.trim()) errs.push("Compila il campo note quando selezioni Altro.");
        }
        return errs;
    };
    const save_race = function () {
        for (let s = 1; s <= 4; s++) {
            const errs = validate_step(s);
            if (errs.length) {
                st.step = s;
                st.error = errs.join(" · ");
                render();
                return;
            }
        }
        if (!current_races_payload) return;
        const clean_zones = st.issue_onset && st.issue_onset !== "other"
            ? st.injury_zone.filter(function (z) { return z !== "other"; })
            : [];
        const clean_anoms = st.race_anomalies.filter(function (a) { return a !== "other"; });
        const km_v = st.actual_km.trim();
        const dp_v = st.elevation_d_plus_m.trim();
        const iso_d = st.date.trim();
        const d_parts = iso_d.split("-").map(Number);
        const start_yr = (d_parts[1] === 12 && d_parts[2] >= 7) ? d_parts[0] : (d_parts[0] - 1);
        const season_lbl = "Anno " + start_yr + "-" + String(start_yr + 1).slice(-2);
        const clean_title = CleanRaceTitle(st.race_name.trim());
        const slug_stop = new Set(["a", "al", "alla", "con", "da", "dal", "dei", "del", "della", "di", "e", "il", "in", "is", "la", "po"]);
        const slug_toks = Array.from(new Set(
            clean_title.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "")
                .split(/[^a-z0-9]+/).filter(function (t) { return t && !slug_stop.has(t); })
        )).sort();
        const km_num = km_v ? parseFloat(km_v.replace(",", ".")) : null;
        const time_clean = st.best_time_str.trim() || null;
        const save_pf = ((window.TRAINING_HUB_UI && window.TRAINING_HUB_UI.discipline_profiles) || {})[st.discipline] || { pace_mode: "per_km" };
        const pace_denom = km_num ? (km_num * (save_pf.pace_mode === "per_100m" ? 10 : 1)) : null;
        const exact_pace = save_pf.pace_mode === "none" ? null : (ComputeFallbackPace(time_clean, pace_denom) || (st.avg_pace.trim() || null));
        const new_rec = {
            date: iso_d,
            season: season_lbl,
            race_name: clean_title,
            effort_type: st.effort_type,
            pos_overall: st.pos_overall.trim() ? parseInt(st.pos_overall.trim(), 10) : null,
            pos_category: st.pos_category.trim() ? parseInt(st.pos_category.trim(), 10) : null,
            podium_prize: st.prize_scope !== "none",
            actual_km: km_num,
            elevation_d_plus_m: dp_v !== "" ? parseInt(dp_v, 10) : null,
            best_time_str: time_clean,
            avg_pace: exact_pace,
            avg_hr_bpm: null,
            raced_with_active_pain: Boolean(st.issue_onset && st.raced_with_active_pain),
            rolling_load: { days_since_prev_race: null, races_last_14d: 0, races_last_30d: 0 },
            prize_scope: st.prize_scope === "none" ? null : st.prize_scope,
            race_series_slug: slug_toks.join("-") || "gara",
            trend_threshold_pace: null,
            relative_effort_index: null,
            series_prev_date: null,
            series_delta_pct: null,
            discipline: st.discipline,
            event_format: st.event_format,
            audit_verified: true,
            terrain_grade: (((window.TRAINING_HUB_UI && window.TRAINING_HUB_UI.discipline_profiles) || {})[st.discipline] || {}).uses_terrain ? st.terrain_grade : null,
            legs: st.legs.filter(function (lg) { return lg.distance_km || lg.duration_str; }).map(function (lg) {
                const out_l = { sport: lg.sport, distance_km: lg.distance_km ? parseFloat(String(lg.distance_km).replace(",", ".")) : null, duration_str: String(lg.duration_str || "").trim() || null };
                if (lg.elevation_d_plus_m !== "") out_l.elevation_d_plus_m = parseInt(lg.elevation_d_plus_m, 10);
                return out_l;
            }),
            finish_status: st.finish_status,
            issue_onset: (st.issue_onset && st.issue_onset !== "other") ? st.issue_onset : null,
            injury_zone: clean_zones,
            race_anomalies: clean_anoms,
            notes: st.notes.trim()
        };
        ComputeDataCompleteness(new_rec);
        current_races_payload.races.push(new_rec);
        current_races_payload.races.sort(function (a, b) { return a.date.localeCompare(b.date); });
        current_races_payload.total_races = current_races_payload.races.length;
        current_races_payload.prized_races = current_races_payload.races.filter(function (x) { return x.podium_prize; }).length;
        RenderRacesHistoryTable(document.getElementById("year-select").value);
        const blob = new Blob([JSON.stringify(current_races_payload, null, 4) + "\n"], { type: "application/json" });
        const a = document.createElement("a");
        a.href = URL.createObjectURL(blob);
        a.download = (current_races_payload.athlete_id || "athlete") + "-races-history.json";
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        Object.assign(st, empty_state());
        render();
    };
    const render = function () {
        host.innerHTML = "";
        const titles = [
            "Passo 1 di 4 — Gara e assetto",
            "Passo 2 di 4 — Percorso e risultato",
            "Passo 3 di 4 — Stato fisico e fattori",
            "Passo 4 di 4 — Imprevisti e note"
        ];
        host.appendChild(mk("div", "race-wiz-progress", titles[st.step - 1]));
        const grid = mk("div", "race-wiz-grid");
        if (st.step === 1) {
            const d_inp = mk("input");
            d_inp.type = "date";
            d_inp.dataset.noClear = "1";
            d_inp.value = st.date;
            d_inp.addEventListener("change", function () { st.date = d_inp.value; st.error = ""; });
            d_inp.addEventListener("click", function (ev) {
                if (typeof d_inp.showPicker === "function") {
                    ev.preventDefault();
                    try { d_inp.showPicker(); } catch (e) {}
                }
            });
            grid.appendChild(wrap_field("Data gara *", d_inp, false));
            grid.appendChild(wrap_field("Nome gara *", mk_input(st.race_name, "Es. Trail del Marganai", function (v) { st.race_name = v; }), false));
            grid.appendChild(wrap_field("Disciplina", mk_select(enums.discipline, st.discipline, null, function (v) {
                const profs = (window.TRAINING_HUB_UI && window.TRAINING_HUB_UI.discipline_profiles) || {};
                const pf = profs[v] || {};
                st.discipline = v;
                if (pf.default_terrain_grade) st.terrain_grade = pf.default_terrain_grade;
                st.legs = pf.min_distinct_sports ? [{ sport: (pf.default_legs && pf.default_legs[0]) || "run", distance_km: "", duration_str: "", elevation_d_plus_m: "" }] : [];
                st.error = "";
            }), false));
            grid.appendChild(wrap_field("Formato evento", mk_select(enums.event_format, st.event_format, null, function (v) { st.event_format = v; }), false));
            grid.appendChild(wrap_field("Ruolo / impegno", mk_select(enums.effort_type, st.effort_type, null, function (v) { st.effort_type = v; }), false));
            grid.appendChild(wrap_field("Stato arrivo", mk_select(enums.finish_status, st.finish_status, null, function (v) { st.finish_status = v; }), false));
        } else if (st.step === 2) {
            const ui_pf = ((window.TRAINING_HUB_UI && window.TRAINING_HUB_UI.discipline_profiles) || {})[st.discipline] || { uses_terrain: true, dplus_mode: "required", pace_mode: "per_km" };
            if (ui_pf.min_distinct_sports) {
                if (!st.legs.length) st.legs.push({ sport: "run", distance_km: "", duration_str: "", elevation_d_plus_m: "" });
                const l_box = mk("div", "race-wiz-chips");
                st.legs.forEach(function (lg, li) {
                    const row_w = mk("div", "race-wiz-grid");
                    row_w.appendChild(mk_select(enums.leg_sport, lg.sport, null, function (v) { lg.sport = v; }));
                    row_w.appendChild(mk_input(lg.distance_km, "km frazione *", function (v) { lg.distance_km = v; }, "decimal"));
                    row_w.appendChild(mk_input(lg.duration_str, "tempo MM:SS *", function (v) { lg.duration_str = v; }));
                    if (st.legs.length > 1) {
                        const rm_b = mk("button", "ui-btn race-wiz-chip", "Rimuovi"); rm_b.type = "button";
                        rm_b.addEventListener("click", function () { st.legs.splice(li, 1); render(); });
                        row_w.appendChild(rm_b);
                    }
                    l_box.appendChild(row_w);
                });
                const add_b = mk("button", "ui-btn race-wiz-chip", "+ Aggiungi frazione"); add_b.type = "button";
                add_b.addEventListener("click", function () { st.legs.push({ sport: "run", distance_km: "", duration_str: "", elevation_d_plus_m: "" }); render(); });
                l_box.appendChild(add_b);
                grid.appendChild(wrap_field("Frazioni (min. " + ui_pf.min_distinct_sports + " discipline distinte) *", l_box, true));
            }
            if (ui_pf.uses_terrain) grid.appendChild(wrap_field("Fondo / tecnicità", mk_select(enums.terrain_grade, st.terrain_grade, null, function (v) { st.terrain_grade = v; }), false));
            const req_full = st.finish_status === "finished" && st.effort_type !== "pacer_duty" && st.event_format !== "non_competitive";
            const req_base = st.finish_status === "finished" && st.effort_type !== "pacer_duty";
            const star_b = req_base ? " *" : "";
            const star_f = req_full ? " *" : "";
            grid.appendChild(wrap_field("Distanza GPS (km)" + star_b, mk_input(st.actual_km, "Es. 21.1", function (v) { st.actual_km = v; }, "decimal"), false));
            if (ui_pf.dplus_mode !== "none") {
                const dp_star = (ui_pf.dplus_mode === "required" && req_base) ? " *" : "";
                grid.appendChild(wrap_field("Dislivello D+ (m)" + dp_star, mk_input(st.elevation_d_plus_m, ui_pf.dplus_mode === "required" ? "Es. 450" : "Opzionale", function (v) { st.elevation_d_plus_m = v; }, "numeric"), false));
            }
            grid.appendChild(wrap_field("Tempo (MM:SS o HH:MM:SS)" + star_b, mk_input(st.best_time_str, "Es. 1:28:40", function (v) { st.best_time_str = v; }), false));
            if (ui_pf.pace_mode !== "none") {
                const pc_lbl = ui_pf.pace_mode === "per_100m" ? "Passo medio (MM:SS / 100m)" : "Passo medio (MM:SS)";
                grid.appendChild(wrap_field(pc_lbl + star_f, mk_input(st.avg_pace, ui_pf.pace_mode === "per_100m" ? "Es. 1:50" : "Es. 4:12", function (v) { st.avg_pace = v; }), false));
            }
            grid.appendChild(wrap_field("Pos. assoluta" + star_f, mk_input(st.pos_overall, req_full ? "Es. 25" : "Opzionale", function (v) { st.pos_overall = v; }, "numeric"), false));
            grid.appendChild(wrap_field("Pos. categoria", mk_input(st.pos_category, "Opzionale", function (v) { st.pos_category = v; }, "numeric"), false));
            const prize_dict = Object.assign({ none: "Nessuna premiazione" }, enums.prize_scope || {});
            grid.appendChild(wrap_field("Premiazione", mk_select(prize_dict, st.prize_scope, null, function (v) { st.prize_scope = v; }), false));

        } else if (st.step === 3) {
            grid.appendChild(wrap_field("Stato fisico / andamento", mk_select(enums.issue_onset, st.issue_onset, "Nessun problema fisico", function (v) {
                st.issue_onset = v;
                if (!v || v === "other") {
                    st.injury_zone = [];
                    st.raced_with_active_pain = false;
                } else if (v === "in_race") {
                    st.raced_with_active_pain = false;
                }
                st.error = "";
                render();
            }), true));
            if (st.issue_onset && st.issue_onset !== "other") {
                const chips = mk("div", "race-wiz-chips");
                Object.entries(enums.injury_zone || {}).forEach(function (kv) {
                    const b = mk("button", "ui-btn race-wiz-chip" + (st.injury_zone.indexOf(kv[0]) >= 0 ? " is-selected" : ""), kv[1]);
                    b.type = "button";
                    b.addEventListener("click", function () {
                        toggle_arr(st.injury_zone, kv[0]);
                        st.error = "";
                        render();
                    });
                    chips.appendChild(b);
                });
                grid.appendChild(wrap_field("Zone o fattori limitanti (scelta multipla) *", chips, true));
                const has_anat = st.injury_zone.some(function (z) { return z.indexOf("systemic_") !== 0 && z !== "other"; });
                if (has_anat && st.issue_onset !== "in_race") {
                    const p_wrap = mk("div", "race-wiz-chips");
                    const p_btn = mk("button", "ui-btn race-wiz-chip" + (st.raced_with_active_pain ? " is-selected" : ""), "Dolore attivo alla partenza");
                    p_btn.type = "button";
                    p_btn.setAttribute("aria-pressed", String(st.raced_with_active_pain));
                    p_btn.addEventListener("click", function () {
                        st.raced_with_active_pain = !st.raced_with_active_pain;
                        render();
                    });
                    p_wrap.appendChild(p_btn);
                    grid.appendChild(wrap_field("Dolore alla partenza", p_wrap, true));
                }
            }
        } else {
            const a_chips = mk("div", "race-wiz-chips");
            Object.entries(enums.race_anomalies || {}).forEach(function (kv) {
                const b = mk("button", "ui-btn race-wiz-chip" + (st.race_anomalies.indexOf(kv[0]) >= 0 ? " is-selected" : ""), kv[1]);
                b.type = "button";
                b.addEventListener("click", function () {
                    toggle_arr(st.race_anomalies, kv[0]);
                    st.error = "";
                    render();
                });
                a_chips.appendChild(b);
            });
            grid.appendChild(wrap_field("Imprevisti di gara (opzionale, scelta multipla)", a_chips, true));
            grid.appendChild(wrap_field("Note libere (escluse da filtri e analisi)", mk_input(st.notes, "Dettaglio facoltativo (obbligatorio se hai scelto Altro / aggiungi nuovo)", function (v) { st.notes = v; }), true));
        }
        host.appendChild(grid);
        const err_el = mk("div", "race-wiz-error" + (st.error ? " is-visible" : ""), st.error);
        err_el.setAttribute("role", "alert");
        host.appendChild(err_el);
        const nav = mk("div", "race-wiz-nav");
        const back_btn = mk("button", "btn-secondary", "← Indietro");
        back_btn.type = "button";
        back_btn.classList.toggle("is-invisible", st.step <= 1);
        back_btn.addEventListener("click", function () {
            st.error = "";
            st.step = (st.step === 4 && st.finish_status === "dns") ? 1 : Math.max(1, st.step - 1);
            render();
        });
        nav.appendChild(back_btn);
        if (st.step < 4) {
            const next_btn = mk("button", "btn", "Avanti →");
            next_btn.type = "button";
            next_btn.addEventListener("click", function () {
                const errs = validate_step(st.step);
                if (errs.length) {
                    st.error = errs.join(" · ");
                    render();
                    return;
                }
                st.error = "";
                st.step = (st.step === 1 && st.finish_status === "dns") ? 4 : Math.min(4, st.step + 1);
                render();
            });
            nav.appendChild(next_btn);
        } else {
            const save_btn = mk("button", "btn", "Salva e scarica JSON ↓");
            save_btn.type = "button";
            save_btn.addEventListener("click", save_race);
            nav.appendChild(save_btn);
        }
        host.appendChild(nav);
    };
    render();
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
    ((current_workouts_payload && current_workouts_payload.workouts) || []).forEach(function (w) {
        if (!w || w.linked_race_date || (yr !== "all" && !String(w.date || "").startsWith(yr))) return;
        const sec = Number(w.moving_time_sec || w.duration_sec) || 0;
        const km = Number(w.distance_km) || 0;
        const dp = Number(w.elevation_d_plus_m) || 0;
        if (w.sport === "run") { stats.road_km += km; stats.road_dp += dp; }
        else if (w.sport === "trail_run") { stats.trail_km += km; stats.trail_dp += dp; }
        else if (w.sport === "strength") { stats.str_n += 1; stats.str_s += sec; }
        else if (w.sport === "ride" || w.sport === "virtual_ride") { stats.bike_km += km; stats.bike_s += sec; }
        else if (w.sport === "swim") { stats.swim_km += km; stats.swim_s += sec; }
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
