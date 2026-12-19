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
    if (btn && inp) btn.style.display = inp.value.length > 0 ? "flex" : "none";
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

    year_select.innerHTML = '<option value="all">Tutte le stagioni</option>';
    const sorted_years = Array.from(years_set).sort().reverse();
    for (let index = 0; index < sorted_years.length; index++) {
        const option = document.createElement("option");
        option.value = sorted_years[index];
        option.textContent = "Stagione " + sorted_years[index];
        year_select.appendChild(option);
    }
}

function RenderQuickStatsBar(profile_data) {
    const stats_bar = document.getElementById("quick-stats-bar");
    if (!stats_bar || !profile_data) {
        return;
    }
    const pbs = profile_data.personal_bests;
    const paces = profile_data.training_rules.paces;
    const tests = profile_data.clinical_and_hematology.blood_tests || [];
    const next_test = tests.find(function (t) { return t.status === "scheduled"; });

    const pb10k = (pbs["10k_road"] || pbs["10k"] || "").split(" ")[0];
    const pbHm = (pbs.half_marathon || "").split(" ")[0];
    stats_bar.innerHTML =
        '<div class="stat-pill"><span>Riferimenti PB</span><strong>10K: ' + pb10k + " &bull; HM: " + pbHm + "</strong></div>" +
        '<div class="stat-pill"><span>Ritmi Base / Medio</span><strong>Z2: ' + paces.z2.split(" ")[0] + " &bull; Medio: " + paces.medio + "</strong></div>" +
        '<div class="stat-pill"><span>Prossimo Controllo Ematico</span><strong>' + (next_test ? FormatItalianDate(next_test.date) : "Nessuno in programma") + "</strong></div>";
}

function RenderPlansGrid(plans_list, selected_year) {
    const grid_container = document.getElementById("plans-grid");
    if (!grid_container) {
        return;
    }
    grid_container.innerHTML = "";

    const filtered_plans = plans_list.filter(function (plan) {
        return selected_year === "all" || String(plan.season_year) === String(selected_year);
    });

    for (let index = 0; index < filtered_plans.length; index++) {
        const plan = filtered_plans[index];
        const is_forever = plan.end_date === "forever" || plan.plan_type === "cyclic";
        const is_active = plan.status === "active" || is_forever;
        const badge_class = is_active ? "badge badge-active" : (plan.status === "planned" ? "badge badge-planned" : "badge badge-archive");
        const st_lbl = window.TrainingHubUI ? window.TrainingHubUI.FormatEnumLabel("plan_status", plan.status || "archived") : (is_active ? "In Corso" : "Archivio");
        const badge_text = is_forever
            ? "Ciclico &bull; Dal " + FormatItalianDate(plan.start_date)
            : (st_lbl + " &bull; Stagione " + plan.season_year);

        const date_range_text = is_forever
            ? "Dal " + FormatItalianDate(plan.start_date) + " &bull; Ciclo Settimanale Continuo"
            : (plan.start_date && plan.end_date
                ? FormatItalianDate(plan.start_date) + " &rarr; " + FormatItalianDate(plan.end_date)
                : FormatItalianDate(plan.race_date));

        const distance_info = (plan.distance_km && plan.elevation_d_plus)
            ? "<br>" + plan.distance_km + "&nbsp;km &bull; " + Number(plan.elevation_d_plus).toLocaleString("it-IT") + "&nbsp;m&nbsp;D+"
            : "";

        const stats_html = plan.file_path ? "" : (
            '<div class="plan-stats">' +
            (plan.protocol_summary ? "<strong>Protocollo:</strong><br>" + plan.protocol_summary + "<br>" : "") +
            (plan.goal_summary ? "<strong>Obiettivo:</strong><br>" + plan.goal_summary : "") +
            "</div>"
        );

        const card = document.createElement("div");
        card.className = "plan-card";
        card.innerHTML =
            "<div>" +
                '<span class="' + badge_class + '">' + badge_text + "</span>" +
                (function () {
                    const hid = plan.header_identity || {};
                    const htitle = hid.title || plan.title;
                    const hmedia = (Array.isArray(hid.media) ? hid.media : []).filter(function (m) { return m && m.src; });
                    const imgs = hmedia.map(function (m) { return '<img class="plan-card-title-logo" src="' + m.src + '" alt="' + String(m.alt || "") + '">'; }).join("");
                    return imgs ? '<h3 class="plan-card-title-with-logo"><span>' + htitle + "</span>" + imgs + "</h3>" : "<h3>" + htitle + "</h3>";
                })() +
                '<div class="plan-meta">' + date_range_text + distance_info + "</div>" +
                stats_html +
            "</div>" +
            '<a class="btn" href="' + plan.file_path + '">Apri Master Plan Completo &rarr;</a>';

        grid_container.appendChild(card);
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
        PopulateYearSelector(current_profile_data.plans || []);
        
        RenderPlansGrid(current_profile_data.plans || [], DEFAULT_SEASON_YEAR);
        RenderRacesHistoryTable(DEFAULT_SEASON_YEAR);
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
            }
        });
    }
});


let current_races_payload = null;
let active_races_filter = "all";
let current_races_page = 1;
let last_races_filter_key = "";
const RACES_PAGE_SIZE = (window.TRAINING_HUB_UI && window.TRAINING_HUB_UI.races_page_size) || 20;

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
        let pager = document.getElementById("races-pagination");
        if (!pager) {
            pager = document.createElement("div");
            pager.id = "races-pagination";
            pager.className = "races-pagination";
            wrap.appendChild(pager);
        }
        if (filtered.length <= RACES_PAGE_SIZE) {
            pager.style.display = "none";
            pager.innerHTML = "";
        } else {
            pager.style.display = "flex";
            const dis_first = current_races_page <= 1 ? " disabled" : "";
            const dis_last = current_races_page >= total_pages ? " disabled" : "";
            pager.innerHTML =
                '<button type="button" class="btn-secondary" id="races-first-page" aria-label="Prima pagina"' + dis_first + ">&laquo;</button>" +
                '<button type="button" class="btn-secondary" id="races-prev-page"' + dis_first + ">&larr; Prec</button>" +
                "<span class=\"races-page-info\"><span>Pag. " + current_races_page + " / " + total_pages + "</span><span class=\"races-page-total\">(" + filtered.length + " gare)</span></span>" +
                '<button type="button" class="btn-secondary" id="races-next-page"' + dis_last + ">Succ &rarr;</button>" +
                '<button type="button" class="btn-secondary" id="races-last-page" aria-label="Ultima pagina"' + dis_last + ">&raquo;</button>";
            const first_b = document.getElementById("races-first-page");
            const prev_b = document.getElementById("races-prev-page");
            const next_b = document.getElementById("races-next-page");
            const last_b = document.getElementById("races-last-page");
            if (first_b) first_b.onclick = function () { current_races_page = 1; window.RenderRacesHistoryTable(selected_year); };
            if (prev_b) prev_b.onclick = function () { current_races_page--; window.RenderRacesHistoryTable(selected_year); };
            if (next_b) next_b.onclick = function () { current_races_page++; window.RenderRacesHistoryTable(selected_year); };
            if (last_b) last_b.onclick = function () { current_races_page = total_pages; window.RenderRacesHistoryTable(selected_year); };
        }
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
            '<button type="button" class="ui-btn" id="close-race-detail-btn" style="padding:5px 10px;font-size:0.66rem;">Chiudi</button></div>' +
            '<div class="app-modal-body" id="race-detail-body"></div>';
        document.body.appendChild(dlg);
        dlg.querySelector("#close-race-detail-btn").addEventListener("click", function () { dlg.close(); });
    }
    const fmtEnum = function (grp, val) {
        if (!val) return null;
        return window.TrainingHubUI ? window.TrainingHubUI.FormatEnumLabel(grp, val) : String(val);
    };
    const fmtEnumList = function (grp, arr) {
        if (!Array.isArray(arr) || !arr.length) return null;
        return arr.map(function (item) { return fmtEnum(grp, item); }).filter(Boolean).join(", ");
    };
    const fin_status = rec.finish_status || "finished";
    const rows = [
        ["Data", FormatItalianDate(rec.date)],
        ["Stagione", rec.season],
        ["Formato evento", fmtEnum("event_format", rec.event_format)],
        ["Fondo / tecnicità", fmtEnum("terrain_grade", rec.terrain_grade)],
        ["Distanza", rec.actual_km !== null && rec.actual_km !== undefined ? rec.actual_km + " km" : null],
        ["Dislivello D+", rec.elevation_d_plus_m !== null && rec.elevation_d_plus_m !== undefined ? rec.elevation_d_plus_m + " m" : null],
        ["Stato arrivo", fmtEnum("finish_status", fin_status)],
        ["Ruolo / impegno", fmtEnum("effort_type", rec.effort_type)],
        ["Tempo", rec.best_time_str],
        ["Passo medio", rec.avg_pace ? rec.avg_pace + "/km" : null],
        ["FC media", rec.avg_hr_bpm ? rec.avg_hr_bpm + " bpm" : null],
        ["Pos. assoluta", rec.pos_overall ? (rec.podium_prize && rec.prize_scope === "overall" ? BuildPrizeBadgeHtml(rec.pos_overall, "Ass.") : rec.pos_overall) : null, Boolean(rec.podium_prize && rec.prize_scope === "overall")],
        ["Pos. categoria", rec.pos_category ? (rec.podium_prize && rec.prize_scope === "category" ? BuildPrizeBadgeHtml(rec.pos_category, "Cat.") : rec.pos_category) : null, Boolean(rec.podium_prize && rec.prize_scope === "category")],
        ["Sforzo relativo", rec.relative_effort_index !== null && rec.relative_effort_index !== undefined ? (window.TrainingHubUI ? window.TrainingHubUI.FormatRelativeEffort(rec.relative_effort_index, rec.trend_threshold_pace) : String(rec.relative_effort_index)) : null],
        ["Confronto serie", rec.series_prev_date && rec.series_delta_pct !== null && rec.series_delta_pct !== undefined ? (window.TrainingHubUI ? window.TrainingHubUI.FormatSeriesDelta(rec.series_prev_date, rec.series_delta_pct) : (rec.series_delta_pct + "%")) : null],
        ["Carico recente", rec.rolling_load ? ("Ultima gara: " + (rec.rolling_load.days_since_prev_race !== null && rec.rolling_load.days_since_prev_race !== undefined ? rec.rolling_load.days_since_prev_race + " gg fa" : "N/D") + " • Ultime 2 sett.: " + rec.rolling_load.races_last_14d + (rec.rolling_load.races_last_14d === 1 ? " gara" : " gare") + " • Ultimo mese: " + rec.rolling_load.races_last_30d + (rec.rolling_load.races_last_30d === 1 ? " gara" : " gare")) : null],
        ["Esito", rec.outcome_category && rec.outcome_category !== "completed" ? fmtEnum("outcome_category", rec.outcome_category) : null],
        ["Insorgenza", fmtEnum("issue_onset", rec.issue_onset)],
        ["Zona / distretto", fmtEnumList("injury_zone", rec.injury_zone)],
        ["Dolore attivo", rec.raced_with_active_pain ? "Sì" : "No"],
        ["Anomalie gara", fmtEnumList("race_anomalies", rec.race_anomalies)],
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
    const enums = (window.TRAINING_HUB_UI && window.TRAINING_HUB_UI.race_enum_labels) || {};
    const fill = function (sel_id, dict) {
        const el = document.getElementById(sel_id);
        if (!el || !dict) return;
        const cur = el.value;
        el.innerHTML = Object.entries(dict).map(function (kv) {
            return '<option value="' + kv[0] + '">' + kv[1] + "</option>";
        }).join("");
        if (cur && dict[cur]) el.value = cur;
    };
    fill("rf-effort", enums.effort_type);
    fill("rf-outcome", enums.outcome_category);
    fill("rf-format", enums.event_format);
    fill("rf-terrain", enums.terrain_grade);
    fill("rf-finish", enums.finish_status);
    const fillOpt = function (id, dict, empty_lbl) {
        const el = document.getElementById(id);
        if (!el || !dict) return;
        el.innerHTML = '<option value="">' + empty_lbl + "</option>" + Object.entries(dict).map(function (kv) {
            return '<option value="' + kv[0] + '">' + kv[1] + "</option>";
        }).join("");
    };
    fillOpt("rf-onset", enums.issue_onset, "Nessun problema / insorgenza");
    fillOpt("rf-zone", enums.injury_zone, "Nessun distretto");
    fillOpt("rf-anomaly", enums.race_anomalies, "Nessuna anomalia");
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
            const open = ip.hidden;
            ip.hidden = !open;
            ib.setAttribute("aria-expanded", open ? "true" : "false");
        });
        rf_sum.appendChild(ib);
        rf_sum.parentNode.insertBefore(ip, rf_sum.nextSibling);
    }
    const dev_btn = document.getElementById("download-dev-context-btn");
    if (dev_btn) {
        dev_btn.addEventListener("click", async function () {
            const ath_sel = document.getElementById("athlete-select");
            const ath_id = ath_sel ? ath_sel.value : FALLBACK_ATHLETE_ID;
            if (typeof ExportDevContext === "function") {
                await ExportDevContext(ath_id);
                dev_btn.textContent = "✓";
                setTimeout(function () { dev_btn.textContent = "↓"; }, 2200);
            }
        });
    }
    const toggle_btn = document.getElementById("toggle-races-btn");
    const panel = document.getElementById("races-history-panel");
    const form = document.getElementById("new-race-form");
    const search_inp = document.getElementById("race-search-input");
    if (search_inp) {
        const onSearch = function () { RenderRacesHistoryTable(document.getElementById("year-select").value); };
        search_inp.addEventListener("input", onSearch);
        search_inp.addEventListener("search", onSearch);
    }
    if (toggle_btn && panel) {
        toggle_btn.addEventListener("click", function () {
            const is_open = panel.style.display !== "none";
            panel.style.display = is_open ? "none" : "block";
            toggle_btn.textContent = is_open ? "Mostra Storico Gare" : "Nascondi Storico Gare";
            if (!is_open) RenderRacesHistoryTable(document.getElementById("year-select").value);
        });
    }
    if (form) {
        form.addEventListener("submit", function (ev) {
            ev.preventDefault();
            if (!current_races_payload) return;
            const d_val = document.getElementById("rf-date").value;
            const fin_v = document.getElementById("rf-finish").value || "finished";
            const onset_v = document.getElementById("rf-onset").value || null;
            const zone_v = document.getElementById("rf-zone").value || null;
            const anom_v = document.getElementById("rf-anomaly").value || null;
            const note_v = document.getElementById("rf-note").value.trim();
            if ((onset_v === "other" || zone_v === "other" || anom_v === "other") && !note_v) {
                alert("Specifica una nota quando selezioni Altro."); return;
            }
            const new_rec = {
                date: d_val,
                season: "Anno " + d_val.slice(0, 4),
                race_name: CleanRaceTitle(document.getElementById("rf-name").value.trim()),
                event_format: document.getElementById("rf-format").value,
                effort_type: document.getElementById("rf-effort").value,
                terrain_grade: document.getElementById("rf-terrain").value,
                outcome_category: document.getElementById("rf-outcome").value,
                pos_overall: parseInt(document.getElementById("rf-pos-all").value, 10) || null,
                pos_category: parseInt(document.getElementById("rf-pos-cat").value, 10) || null,
                prize_scope: document.getElementById("rf-prize-scope").value === "none" ? null : document.getElementById("rf-prize-scope").value,
                podium_prize: document.getElementById("rf-prize-scope").value !== "none",
                actual_km: parseFloat(document.getElementById("rf-km").value) || null,
                elevation_d_plus_m: parseInt(document.getElementById("rf-dplus").value, 10) || null,
                best_time_str: document.getElementById("rf-time").value.trim() || null,
                avg_pace: document.getElementById("rf-pace").value.trim() || null,
                avg_hr_bpm: null,
                raced_with_active_pain: document.getElementById("rf-pain").checked,
                finish_status: fin_v,
                issue_onset: onset_v === "other" ? null : onset_v,
                injury_zone: (zone_v && zone_v !== "other") ? [zone_v] : [],
                race_anomalies: (anom_v && anom_v !== "other") ? [anom_v] : [],
                notes: note_v,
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
            document.body.appendChild(a); a.click(); document.body.removeChild(a);

            form.reset();
        });
    }
}
