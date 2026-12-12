const ATHLETES_INDEX_PATH = "data/athletes/index.json";
const FALLBACK_ATHLETE_ID = "alemorning";
const DEFAULT_SEASON_YEAR = "all";

let current_profile_data = null;

function FormatItalianDate(iso_date) {
    if (!iso_date) {
        return "";
    }
    const parts = iso_date.split("-");
    if (parts.length !== 3) {
        return iso_date;
    }
    const months = [
        "Gennaio", "Febbraio", "Marzo", "Aprile", "Maggio", "Giugno",
        "Luglio", "Agosto", "Settembre", "Ottobre", "Novembre", "Dicembre"
    ];
    const day = parseInt(parts[2], 10);
    const month_name = months[parseInt(parts[1], 10) - 1] || parts[1];
    return day + " " + month_name + " " + parts[0];
}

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
            option.textContent = athletes_list[index].label;
            athlete_select.appendChild(option);
        }

        const default_id = index_data.default_athlete_id || (athletes_list[0] ? athletes_list[0].id : FALLBACK_ATHLETE_ID);
        athlete_select.value = default_id;
        return default_id;
    } catch (error) {
        athlete_select.innerHTML = '<option value="' + FALLBACK_ATHLETE_ID + '">AleMorning</option>';
        return FALLBACK_ATHLETE_ID;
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
        const badge_class = is_active ? "badge badge-active" : "badge badge-archive";
        const badge_text = is_forever
            ? "Ciclico &bull; Dal " + FormatItalianDate(plan.start_date)
            : (is_active ? "In Corso &bull; Stagione " + plan.season_year : "Archivio &bull; Stagione " + plan.season_year);

        const date_range_text = is_forever
            ? "Dal " + FormatItalianDate(plan.start_date) + " &bull; Ciclo Settimanale Continuo"
            : (plan.start_date && plan.end_date
                ? FormatItalianDate(plan.start_date) + " &rarr; " + FormatItalianDate(plan.end_date)
                : FormatItalianDate(plan.race_date));

        const distance_info = (plan.distance_km && plan.elevation_d_plus)
            ? " &bull; " + plan.distance_km + " km | " + plan.elevation_d_plus + " m D+"
            : "";

        const protocol_line = plan.protocol_summary
            ? "<strong>Protocollo:</strong> " + plan.protocol_summary + "<br>"
            : "";
        const goal_line = plan.goal_summary
            ? "<strong>Obiettivo:</strong> " + plan.goal_summary
            : "<strong>Modalità:</strong> " + (is_forever ? "Mantenimento Ciclico Settimanale" : "Preparazione Finalizzata");

        const card = document.createElement("div");
        card.className = "plan-card";
        card.innerHTML =
            "<div>" +
                '<span class="' + badge_class + '">' + badge_text + "</span>" +
                "<h3>" + plan.title + "</h3>" +
                '<div class="plan-meta">' + date_range_text + distance_info + "</div>" +
                '<div class="plan-stats">' + protocol_line + goal_line + "</div>" +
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
                " • " + current_profile_data.personal_info.category +
                " (" + current_profile_data.personal_info.club + ")";
        }

        PopulateYearSelector(current_profile_data.plans || []);
        RenderQuickStatsBar(current_profile_data);
        RenderPlansGrid(current_profile_data.plans || [], DEFAULT_SEASON_YEAR);
    } catch (error) {
        const grid_container = document.getElementById("plans-grid");
        if (grid_container) {
            grid_container.innerHTML =
                '<div class="stat-pill">Impossibile caricare il profilo atleta. Apri tramite GitHub Pages o Live Server.</div>';
        }
    }
}

window.addEventListener("DOMContentLoaded", async function () {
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
            }
        });
    }
});
