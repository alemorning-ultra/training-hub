const DEFAULT_PLAN_ATHLETE = "alemorning";
const DEFAULT_PLAN_YEAR = "2027";
const DEFAULT_PLAN_RACE = "marganai-100k";

function GetCurrentItalianWeekday() {
    const days = ["Domenica", "Lunedì", "Martedì", "Mercoledì", "Giovedì", "Venerdì", "Sabato"];
    return days[new Date().getDay()];
}

function RenderClinicalSection(clinical_data) {
    const container = document.getElementById("section-clinical");
    if (!container || !clinical_data) {
        return;
    }
    container.style.display = "block";

    let items_html = "";
    const blocks = clinical_data.blocks || [];
    for (let index = 0; index < blocks.length; index++) {
        const block = blocks[index];
        let sub_html = "";
        if (block.sub_items && block.sub_items.length > 0) {
            sub_html += "<ul>";
            for (let sub_idx = 0; sub_idx < block.sub_items.length; sub_idx++) {
                sub_html += "<li>" + block.sub_items[sub_idx] + "</li>";
            }
            sub_html += "</ul>";
        }
        items_html += "<li><strong>" + block.title + ":</strong> " + block.content + sub_html + "</li>";
    }

    let alert_html = "";
    if (clinical_data.alert_box) {
        const alert_items = clinical_data.alert_box.items || [];
        let list_str = "";
        for (let idx = 0; idx < alert_items.length; idx++) {
            list_str += "<li>" + alert_items[idx] + "</li>";
        }
        alert_html =
            '<div class="alert-box">' +
                '<strong class="title">' + clinical_data.alert_box.title + "</strong>" +
                "<ul>" + list_str + "</ul>" +
            "</div>";
    }

    container.innerHTML =
        "<h2>" + (clinical_data.section_title || "1. Quadro Clinico & Profilo") + "</h2>" +
        '<div class="card"><ul>' + items_html + "</ul></div>" +
        alert_html;
}

function RenderProtocolSection(protocol_data) {
    const container = document.getElementById("section-protocol");
    if (!container || !protocol_data) {
        return;
    }
    container.style.display = "block";

    let rows_html = "";
    const rows = protocol_data.rows || [];
    for (let index = 0; index < rows.length; index++) {
        rows_html += "<tr><td><strong>" + rows[index].area + "</strong></td><td>" + rows[index].details + "</td></tr>";
    }

    container.innerHTML =
        "<h2>" + (protocol_data.section_title || "2. Protocollo Operativo") + "</h2>" +
        "<table>" +
            '<thead><tr><th style="width:22%;">Area Operativa</th><th>Protocollo Ufficiale Integrato</th></tr></thead>' +
            "<tbody>" + rows_html + "</tbody>" +
        "</table>";
}

function RenderNutritionSection(nutrition_data) {
    const container = document.getElementById("section-nutrition");
    if (!container || !nutrition_data) {
        return;
    }
    container.style.display = "block";

    let html = '<div class="page-break"></div><h2>' + (nutrition_data.section_title || "3. Piani Alimentari") + "</h2>";
    const tables = nutrition_data.tables || [];

    for (let t_idx = 0; t_idx < tables.length; t_idx++) {
        const table = tables[t_idx];
        html += "<h3>" + table.title + "</h3>";

        if (table.type === "card" && table.items) {
            let list_html = "";
            for (let i = 0; i < table.items.length; i++) {
                list_html += "<li>" + table.items[i] + "</li>";
            }
            html +=
                '<div class="card">' +
                    (table.intro ? '<p style="margin:0 0 5px 0;">' + table.intro + "</p>" : "") +
                    "<ul>" + list_html + "</ul>" +
                    (table.note ? '<p style="margin:5px 0 0 0; font-size:8.3pt; color:var(--muted);">' + table.note + "</p>" : "") +
                "</div>";
        } else if (table.days) {
            let rows_html = "";
            for (let d_idx = 0; d_idx < table.days.length; d_idx++) {
                const day = table.days[d_idx];
                if (day.full_row_text) {
                    rows_html += "<tr><td><strong>" + day.day + '</strong></td><td colspan="5">' + day.full_row_text + "</td></tr>";
                } else {
                    rows_html +=
                        "<tr>" +
                            "<td><strong>" + day.day + "</strong></td>" +
                            "<td>" + (day.breakfast || "&mdash;") + "</td>" +
                            "<td>" + (day.mid_morning || "&mdash;") + "</td>" +
                            "<td>" + (day.lunch || "&mdash;") + "</td>" +
                            "<td>" + (day.snack || "&mdash;") + "</td>" +
                            "<td>" + (day.dinner || "&mdash;") + "</td>" +
                        "</tr>";
                }
            }
            html +=
                "<table>" +
                    "<thead><tr>" +
                        '<th style="width:10%;">Giorno</th>' +
                        '<th style="width:18%;">Colazione</th>' +
                        '<th style="width:16%;">Metà Mattina</th>' +
                        '<th style="width:20%;">Pranzo</th>' +
                        '<th style="width:14%;">Merenda</th>' +
                        '<th style="width:22%;">Cena</th>' +
                    "</tr></thead>" +
                    "<tbody>" + rows_html + "</tbody>" +
                "</table>";
        }
    }

    container.innerHTML = html;
}

function RenderStrengthSection(strength_data) {
    const container = document.getElementById("section-strength");
    if (!container || !strength_data) {
        return;
    }
    container.style.display = "block";

    let html =
        '<div class="page-break"></div>' +
        "<h2>" + (strength_data.section_title || "4. Forza, Caviglie & Mobilità") + "</h2>" +
        (strength_data.intro ? '<p style="margin:0 0 8px 0; font-size:8.5pt;">' + strength_data.intro + "</p>" : "");

    const routines = strength_data.routines || [];
    for (let r_idx = 0; r_idx < routines.length; r_idx++) {
        const routine = routines[r_idx];
        let rows_html = "";
        for (let e_idx = 0; e_idx < routine.exercises.length; e_idx++) {
            const ex = routine.exercises[e_idx];
            const yt_attr = ex.yt_id ? ' data-yt="' + ex.yt_id + '"' : "";
            const grp_cls = ex.row_group ? ' class="row-group-' + ex.row_group + '"' : "";
            rows_html +=
                "<tr" + grp_cls + ">" +
                    "<td><strong>" + ex.name + "</strong><br>" + ex.dose + "</td>" +
                    "<td>" + ex.load + "</td>" +
                    "<td>" + ex.cues + "</td>" +
                    '<td><a class="yt-btn"' + yt_attr + ' href="https://youtube.com" target="_blank">YouTube</a></td>' +
                "</tr>";
        }
        html +=
            "<h3>" + routine.title + "</h3>" +
            "<table>" +
                "<thead><tr>" +
                    '<th style="width:24%;">Esercizio &amp; Dose</th>' +
                    '<th style="width:26%;">Carico / Attrezzo</th>' +
                    '<th style="width:40%;">Esecuzione &amp; Focus Tecnico</th>' +
                    '<th style="width:10%;">Video</th>' +
                "</tr></thead>" +
                "<tbody>" + rows_html + "</tbody>" +
            "</table>";
    }

    container.innerHTML = html;
}

function FormatCategoryBadges(raw_text) {
    if (!raw_text || raw_text === "—" || raw_text === "&mdash;" || raw_text === "-") {
        return "&mdash;";
    }
    const tokens = raw_text.split("+");
    let badges_html = '<div class="tag-list">';
    for (let idx = 0; idx < tokens.length; idx++) {
        const label = tokens[idx].trim();
        if (!label) {
            continue;
        }
        const upper_label = label.toUpperCase();
        let badge_cls = "badge-default";
        if (upper_label.indexOf("GYM") !== -1) {
            badge_cls = "badge-gym";
        } else if (upper_label.indexOf("ANKLE") !== -1) {
            badge_cls = "badge-ankle";
        } else if (upper_label.indexOf("UPPER") !== -1) {
            badge_cls = "badge-upper";
        } else if (upper_label.indexOf("MOB") !== -1) {
            badge_cls = "badge-mob";
        }
        badges_html += '<span class="plan-badge ' + badge_cls + '">' + label + "</span>";
    }
    badges_html += "</div>";
    return badges_html;
}

function FormatPlanDateItalian(iso_date) {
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

function RenderScheduleSection(schedule_data, meta_data) {
    const container = document.getElementById("section-schedule");
    if (!container || !schedule_data) {
        return;
    }
    container.style.display = "block";

    const is_cyclic = meta_data && (meta_data.end_date === "forever" || meta_data.plan_type === "cyclic");
    const today_weekday = GetCurrentItalianWeekday().toLowerCase();

    let period_banner = "";
    if (meta_data && meta_data.start_date) {
        const start_label = FormatPlanDateItalian(meta_data.start_date);
        const end_label = is_cyclic ? "Ciclo Continuo (Settimana Tipo)" : FormatPlanDateItalian(meta_data.end_date);
        const mode_badge = is_cyclic ? "CICLO CONTINUO" : "PREPARAZIONE FINALIZZATA";
        period_banner =
            '<div style="display:inline-flex; align-items:center; gap:8px; background:#eff6ff; border:1px solid #bfdbfe; border-left:4px solid #1d4ed8; color:#1e3a8a; padding:5px 10px; border-radius:4px; margin:2px 0 8px 0; font-size:8.6pt; -webkit-print-color-adjust:exact; print-color-adjust:exact;">' +
                '<span style="background:#1d4ed8; color:#ffffff; font-size:7pt; font-weight:700; padding:2px 6px; border-radius:3px; letter-spacing:0.4px;">' + mode_badge + "</span>" +
                "<span><strong>Finestra Temporale:</strong> " + start_label + " &rarr; " + end_label + "</span>" +
            "</div>";
    }

    let html =
        '<div class="page-break"></div>' +
        "<h2>" + (schedule_data.section_title || "5. Piano Giorno per Giorno") + "</h2>" +
        period_banner +
        (schedule_data.intro ? '<p style="margin:0 0 8px 0; font-size:8.4pt;">' + schedule_data.intro + "</p>" : "");

    const weeks = schedule_data.weeks || [];
    for (let w_idx = 0; w_idx < weeks.length; w_idx++) {
        const week = weeks[w_idx];
        html += '<div class="week-header">' + week.header + (week.diet_tag ? " <span>(" + week.diet_tag + ")</span>" : "") + "</div>";

        if (week.warning) {
            html +=
                '<div style="display:flex; align-items:center; gap:8px; background:#fef2f2; border:1px solid #fecaca; border-left:4px solid #dc2626; color:#991b1b; padding:5px 10px; border-radius:4px; margin:4px 0 6px 0; font-size:8.2pt; font-weight:600; -webkit-print-color-adjust:exact; print-color-adjust:exact;">' +
                    '<span style="background:#dc2626; color:#ffffff; font-size:6.8pt; font-weight:700; padding:2px 6px; border-radius:3px; letter-spacing:0.4px; white-space:nowrap;">ATTENZIONE</span>' +
                    "<span>" + week.warning + "</span>" +
                "</div>";
        }

        let rows_html = "";
        for (let d_idx = 0; d_idx < week.days.length; d_idx++) {
            const day = week.days[d_idx];
            const is_today_cyclic = is_cyclic && day.date && day.date.toLowerCase().indexOf(today_weekday) !== -1;
            const highlight = day.is_race_day || is_today_cyclic;
            const row_style = highlight ? ' style="background:#fdf0e8;"' : "";
            const shoe_html = day.shoe ? " <em>(" + day.shoe + ")</em>" : "";
            rows_html +=
                "<tr" + row_style + ">" +
                    "<td><strong>" + day.date + "</strong></td>" +
                    "<td>" + day.run + shoe_html + "</td>" +
                    "<td>" + FormatCategoryBadges(day.gym) + "</td>" +
                    "<td>" + FormatCategoryBadges(day.mobility) + "</td>" +
                "</tr>";
        }

        html +=
            '<table class="week-table">' +
                "<thead><tr>" +
                    '<th style="width:11%;">' + (is_cyclic ? "Giorno" : "Data") + "</th>" +
                    '<th style="width:53%;">Piano Allenamento Corsa &amp; Scarpe</th>' +
                    '<th style="width:20%;">Categoria Gym &amp; Caviglie</th>' +
                    '<th style="width:16%;">Upper &amp; Mob</th>' +
                "</tr></thead>" +
                "<tbody>" + rows_html + "</tbody>" +
            "</table>";
    }

    container.innerHTML = html;
}

async function LoadTrainingPlan() {
    const url_params = new URLSearchParams(window.location.search);
    const athlete_id = url_params.get("athlete") || DEFAULT_PLAN_ATHLETE;
    const season_year = url_params.get("year") || DEFAULT_PLAN_YEAR;
    const race_slug = url_params.get("race") || DEFAULT_PLAN_RACE;

    const json_path = "data/athletes/" + athlete_id + "/" + season_year + "/" + race_slug + ".json";

    try {
        const response = await fetch(json_path);
        if (!response.ok) {
            throw new Error("HTTP " + response.status);
        }
        const plan_data = await response.json();

        document.getElementById("plan-title").textContent = plan_data.meta.title;
        document.getElementById("plan-subtitle").textContent = plan_data.meta.subtitle;

        RenderClinicalSection(plan_data.clinical);
        RenderProtocolSection(plan_data.protocol);
        RenderNutritionSection(plan_data.nutrition);
        RenderStrengthSection(plan_data.strength);
        RenderScheduleSection(plan_data.schedule, plan_data.meta);

        const footer_el = document.getElementById("plan-footer");
        if (footer_el) {
            footer_el.innerHTML =
                "<strong>Architettura Dati &amp; Documentazione:</strong> Profilo atleta e regole operative centralizzati in " +
                "<code>data/athletes/" + athlete_id + "/profile.json</code> e <code>docs/architecture-and-rules.md</code>.";
        }

        if (typeof ResolveYoutubeLinks === "function") {
            ResolveYoutubeLinks();
        }
    } catch (error) {
        document.getElementById("plan-title").textContent = "Errore caricamento piano";
        document.getElementById("plan-subtitle").textContent = "Verifica il percorso: " + json_path;
    }
}

window.addEventListener("DOMContentLoaded", function () {
    LoadTrainingPlan();
});
