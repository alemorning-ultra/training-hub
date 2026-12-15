function FormatStepSummary(st) {
    if (st.type === "repeat" && Array.isArray(st.steps)) {
        const inner = st.steps.map(FormatStepSummary).join(" + ");
        return (st.repeat_count || 1) + "&times;(" + inner + ")";
    }
    let dur = "";
    if (st.duration_type === "distance" && st.duration_m) {
        dur = st.duration_m >= 1000 ? (st.duration_m / 1000) + " km" : st.duration_m + "m";
    } else if (st.duration_type === "time" && st.duration_sec) {
        const m = Math.floor(st.duration_sec / 60);
        const s = st.duration_sec % 60;
        dur = s > 0 ? m + "'" + String(s).padStart(2, "0") + "\"" : m + "'";
    } else if (st.label_duration) {
        dur = st.label_duration;
    }
    const pace = (st.target_type === "pace" && st.pace_min_km && st.pace_max_km)
        ? " @ " + st.pace_min_km + "\"-\"" + st.pace_max_km + "\"/km" : "";
    const tag = st.ui_suffix ? " " + st.ui_suffix : "";
    return (dur + " " + tag + pace).replace(/\s+/g, " ").trim();
}

function FormatWorkoutSpecHtml(spec) {
    if (!spec) return "";
    const mod_badge = spec.variant_tag ? '<span style="background:#dc2626;color:#fff;font-size:6.8pt;padding:1px 4px;border-radius:3px;margin-right:4px;">[' + spec.variant_tag + ']</span>' : "";
    const title_part = spec.label ? "<strong>" + spec.label + ":</strong> " : "";
    const steps_txt = (spec.steps || []).map(FormatStepSummary).join(" + ");
    const notes_txt = spec.notes ? " " + spec.notes : "";
    return mod_badge + title_part + steps_txt + notes_txt;
}

function BuildFitFilename(iso_date, spec) {
    const safe_title = (spec.title || "Workout").replace(/[^a-zA-Z0-9_-]+/g, "_").replace(/^_+|_+$/g, "");
    return (iso_date || "workout") + "_" + safe_title + ".fit";
}

function BindFitDownloadButtons(weeks_data) {
    const day_btns = document.querySelectorAll(".fit-day-btn");
    for (let i = 0; i < day_btns.length; i++) {
        day_btns[i].addEventListener("click", function () {
            const w_i = parseInt(this.getAttribute("data-w"), 10);
            const d_i = parseInt(this.getAttribute("data-d"), 10);
            const day = weeks_data[w_i].days[d_i];
            if (!day || !day.workout_spec || typeof BuildFitWorkoutBytes !== "function") return;
            const bytes = BuildFitWorkoutBytes(day.workout_spec, day.iso_date || "");
            TriggerBinaryDownload(bytes, BuildFitFilename(day.iso_date, day.workout_spec), "application/octet-stream");
        });
    }
    const wk_btns = document.querySelectorAll(".fit-week-btn");
    for (let j = 0; j < wk_btns.length; j++) {
        wk_btns[j].addEventListener("click", function () {
            const w_i = parseInt(this.getAttribute("data-w"), 10);
            const wk = weeks_data[w_i];
            const entries = [];
            for (let d = 0; d < wk.days.length; d++) {
                const day = wk.days[d];
                if (!day.workout_spec || (day.run && day.run.toUpperCase().indexOf("STOP TOTALE") !== -1)) continue;
                entries.push({
                    name: BuildFitFilename(day.iso_date, day.workout_spec),
                    bytes: BuildFitWorkoutBytes(day.workout_spec, day.iso_date || "")
                });
            }
            if (!entries.length) { alert("Nessun allenamento di corsa esportabile in questa settimana."); return; }
            const zip_bytes = BuildZipStoreBytes(entries);
            TriggerBinaryDownload(zip_bytes, "garmin-fit-sett-" + (w_i + 1) + ".zip", "application/zip");
        });
    }
}

function BuildAiContextPayload(athlete_id, season_year, race_slug, profile_data, plan_data, rules_md) {
    const today_row = document.getElementById("today-workout");
    const today_summary = today_row ? today_row.innerText.replace(/\s+/g, " ").trim() : "N/D";
    const logs = (plan_data.daily_logs || []).slice(-7);
    const active_weeks = (plan_data.schedule && plan_data.schedule.weeks) ? plan_data.schedule.weeks.slice(0, 3) : [];
    const all_routines = (plan_data.strength && plan_data.strength.routines) ? plan_data.strength.routines : [];
    const project_paths = {
        root_dir: "training-hub",
        profile_json: "public/data/athletes/" + athlete_id + "/profile.json",
        race_json: "public/data/athletes/" + athlete_id + "/" + season_year + "/" + race_slug + ".json",
        plan_loader_js: "public/assets/js/plan-loader.js",
        architecture_md: "docs/architecture-and-rules.md"
    };
    const invariant_directives = [
        "ROLE: HEAD_ENDURANCE_COACH_AND_BIOMECHANIST (Domain: Sport/Health) | TECHNICAL_EXECUTOR (Domain: Code/PM = User)",
        "SYCOPHANCY_MODE: DISABLED | PLEASANTRIES: DISABLED | ZERO_UNSOLICITED_PROPOSALS: TRUE",
        "HIERARCHY_LEVEL_0 (CLINICAL_GUARD): CONTEXT_MODE_SWITCHER (3 exclusive modes: COACH_CLINICAL default for sport/health, DEV_ARCHITECT for pure code with clinical gates frozen, AUDIT_CRITIQUE for risks only; if a DEV question touches physical load/distance/duration/pace/recovery, immediately switch to COACH_CLINICAL before answering); SESSION_START_CHECK (always request daily_check on Turn 1 and auto-detect missing days between recent_daily_logs and today; allow bulk 'all ok' backfill ONLY if pain_score <= 1/10, giving_way is false, and no clinical stop is active); NO_BLIND_PLAN_EDIT (never edit loads/paces/shoes/gates without validated daily_check); OVERRIDE_RESPONSE (start with REJECTED: + exact physiological/biomechanical reason on any attempt to bypass gates, pace ceiling >=4:15/km, shoe bans, or session compression).",
        "HIERARCHY_LEVEL_1 (USER_SEQUENCE_OVERRIDE & READ_FIRST): SEQUENCE_LOCK (execute ONLY requested step and STOP, zero unsolicited next steps/git commands); INFO_ONLY_INPUT_RULE (acknowledge and analyze personal habits/context ONLY and STOP, never ask to update files); CRITIQUE_ONLY_RULE (output strictly risks/anomalies and STOP); READ_FIRST (profile.json and race.json paths and live state are embedded in this single-file handoff; ask for local files ONLY when editing unattached JS/CSS/HTML/MD files).",
        "CODING_&_ENV_RULES: Execute PowerShell (py) commands directly from root folder training-hub/; UTF-8 WITHOUT BOM ([System.IO.File]::WriteAllText(..., [System.Text.UTF8Encoding]::new($false)), read with encoding='utf-8-sig'); 4 spaces indentation (no tabs); English code identifiers (UPPER_SNAKE_CASE constants, snake_case vars, PascalCase functions, _PascalCase classes, kebab-case files); Italian UI/comments; English git commits; short Python chunks (max ~45 lines) without escaped $ or nested triple backticks; auto-removing .py scripts to update profile.json and <race>.json.",
        "DAY_BY_DAY_FALLBACK_SWAP (keep future schedule rows strictly on clean standard labels; swap standard -> RIPIEGO_ANCA / RIPIEGO_UPPER_1 / RIPIEGO_UPPER_2 ONLY on today's row during daily_check; keep Section E ordered RIPIEGO ANCA -> RIPIEGO UPPER 1 -> RIPIEGO UPPER 2)."
    ];
    const payload = {
        context_version: "training-hub-single-file-handoff-v3",
        athlete_id: athlete_id,
        season_year: season_year,
        race_slug: race_slug,
        project_paths: project_paths,
        invariant_directives: invariant_directives,
        architecture_and_rules_md: rules_md || null,
        profile: profile_data || null,
        plan_meta: plan_data.meta || null,
        clinical_protocol: plan_data.clinical || null,
        operational_protocol: plan_data.protocol || null,
        nutrition_tables: (plan_data.nutrition && plan_data.nutrition.tables) ? plan_data.nutrition.tables : [],
        strength_routines: all_routines,
        active_schedule_weeks: active_weeks,
        today_schedule_row: today_summary,
        recent_daily_logs: logs
    };
    return "TRAINING_HUB_CONTEXT_HANDOFF:\n" + JSON.stringify(payload, null, 2);
}

function BindDownloadAiContextButton(athlete_id, season_year, race_slug, plan_data) {
    const btns = document.querySelectorAll("#download-ai-context-btn, .bottom-download-ai-btn");
    if (!btns.length) return;
    for (let b = 0; b < btns.length; b++) {
        btns[b].addEventListener("click", async function () {
        let profile_data = null;
        let rules_md = null;
        try {
            const p_res = await fetch("data/athletes/" + athlete_id + "/profile.json");
            if (p_res.ok) profile_data = await p_res.json();
        } catch (e) {}
        try {
            const r_res = await fetch("../docs/architecture-and-rules.md");
            if (r_res.ok) rules_md = await r_res.text();
        } catch (e) {}
        const raw_text = BuildAiContextPayload(athlete_id, season_year, race_slug, profile_data, plan_data, rules_md);
        const json_only = raw_text.replace(/^TRAINING_HUB_CONTEXT_HANDOFF:\n/, "");
        const now_d = new Date();
        const dd = String(now_d.getDate()).padStart(2, "0");
        const mm = String(now_d.getMonth() + 1).padStart(2, "0");
        const yyyy = now_d.getFullYear();
        const slug_prefix = athlete_id === "alemorning" ? "ale-morning" : athlete_id;
        const file_name = slug_prefix + "-context-" + dd + "-" + mm + "-" + yyyy + ".json";
        const blob = new Blob([json_only], { type: "application/json;charset=utf-8" });
        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.href = url;
        link.download = file_name;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(url);
        for (let k = 0; k < btns.length; k++) {
            btns[k].textContent = "Scaricato!";
            btns[k].classList.add("copied");
        }
        setTimeout(function () {
            for (let k = 0; k < btns.length; k++) {
                btns[k].textContent = "Scarica Contesto AI";
                btns[k].classList.remove("copied");
            }
        }, 2200);
    });
    }
}

const DEFAULT_PLAN_ATHLETE = "alemorning";
const DEFAULT_PLAN_YEAR = "2027";
const DEFAULT_PLAN_RACE = "marganai-100k";

function GetCurrentItalianWeekday() {
    const days = ["Domenica", "Lunedì", "Martedì", "Mercoledì", "Giovedì", "Venerdì", "Sabato"];
    return days[new Date().getDay()];
}

function ParseItalianDayRowDate(date_label, week_header) {
    if (!date_label) {
        return null;
    }
    const months_map = {
        "gen": 0, "feb": 1, "mar": 2, "apr": 3, "mag": 4, "giu": 5,
        "lug": 6, "ago": 7, "set": 8, "ott": 9, "nov": 10, "dic": 11
    };
    const parts = date_label.trim().split(/\s+/);
    if (parts.length < 3) {
        return null;
    }
    const day_num = parseInt(parts[1], 10);
    const month_key = parts[2].toLowerCase().slice(0, 3);
    const month_idx = months_map[month_key];
    if (isNaN(day_num) || month_idx === undefined) {
        return null;
    }
    let year_num = new Date().getFullYear();
    if (week_header) {
        const year_matches = week_header.match(/20[0-9]{2}/g);
        if (year_matches && year_matches.length > 0) {
            if (year_matches.length > 1 && month_idx === 11) {
                year_num = parseInt(year_matches[0], 10);
            } else {
                year_num = parseInt(year_matches[year_matches.length - 1], 10);
            }
        }
    }
    return new Date(year_num, month_idx, day_num);
}

function GetExerciseAnchorId(ex_obj, seen_groups) {
    const low = (ex_obj && ex_obj.name ? ex_obj.name : "").toLowerCase();
    if (low.indexOf("ripiego") === -1 && low.indexOf("upper 1") !== -1 && low.indexOf("1. rematore") !== -1) return "ex-upper-1";
    if (low.indexOf("upper 2") !== -1 && low.indexOf("1. distensioni") !== -1) return "ex-upper-2";
    if (low.indexOf("core") !== -1 && low.indexOf("1. crunch") !== -1) return "ex-core-10";
    if (low.indexOf("ankle-pro") !== -1 && low.indexOf("1. peroneal") !== -1) return "ex-ankle-pro";
    if (low.indexOf("mob-10") !== -1 && low.indexOf("1. 90/90") !== -1) return "ex-mob-10";
    if (low.indexOf("wall sit") !== -1) return "ex-gym-b2";
    if (ex_obj && ex_obj.row_group && !seen_groups[ex_obj.row_group]) {
        seen_groups[ex_obj.row_group] = true;
        return "ex-" + ex_obj.row_group;
    }
    return "";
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

function FormatCategoryBadges(raw_text) {
    if (!raw_text || raw_text === "—" || raw_text === "&mdash;" || raw_text === "-") {
        return "&mdash;";
    }
    const tokens = raw_text.split(/\+(?![^()]*\))/);
    let badges_html = '<div class="tag-list">';
    for (let idx = 0; idx < tokens.length; idx++) {
        const label = tokens[idx].trim();
        if (!label) {
            continue;
        }
        const upper_label = label.toUpperCase();
        let badge_cls = "badge-default";
        let target_href = "#section-strength";

        if (upper_label.indexOf("GYM-A1") !== -1) {
            badge_cls = "badge-gym";
            target_href = "#routine-0";
        } else if (upper_label.indexOf("GYM-B1") !== -1) {
            badge_cls = "badge-gym";
            target_href = "#routine-1";
        } else if (upper_label.indexOf("GYM-B2") !== -1) {
            badge_cls = "badge-gym";
            target_href = "#routine-2";
        } else if (upper_label.indexOf("RIPIEGO ANCA") !== -1) {
            badge_cls = "badge-mob";
            target_href = "#ex-ripiego-anca";
        } else if (upper_label.indexOf("RIPIEGO GAMBE") !== -1) {
            badge_cls = "badge-mob";
            target_href = "#ex-ripiego-gambe";
        } else if (upper_label.indexOf("RIPIEGO UPPER 1") !== -1) {
            badge_cls = "badge-mob";
            target_href = "#ex-ripiego-upper-1";
        } else if (upper_label.indexOf("RIPIEGO UPPER 2") !== -1) {
            badge_cls = "badge-mob";
            target_href = "#ex-ripiego-upper-2";
        } else if (upper_label.indexOf("RIPIEGO UPPER") !== -1) {
            badge_cls = "badge-mob";
            target_href = "#ex-ripiego-upper-1";
        } else if (upper_label.indexOf("RIPIEGO") !== -1) {
            badge_cls = "badge-mob";
            target_href = "#routine-5";
        } else if (upper_label.indexOf("ANKLE") !== -1) {
            badge_cls = "badge-ankle";
            target_href = "#ex-ankle-pro";
        } else if (upper_label.indexOf("MOB") !== -1) {
            badge_cls = "badge-mob";
            target_href = "#ex-mob-10";
        } else if (upper_label.indexOf("CORE") !== -1) {
            badge_cls = "badge-core";
            target_href = "#ex-core-10";
        } else if (upper_label.indexOf("UPPER") !== -1) {
            badge_cls = "badge-upper";
            if (upper_label.indexOf("UPPER 2") !== -1) {
                target_href = "#ex-upper-2";
            } else {
                target_href = "#ex-upper-1";
            }
        } else if (upper_label.indexOf("GYM") !== -1) {
            badge_cls = "badge-gym";
        }

        if (label.indexOf("RIPIEGO_") !== -1) {
            const parts = label.split(/(RIPIEGO_[A-Z0-9_]+)/g);
            let pill = '<span class="plan-badge plan-badge-compound ' + badge_cls + '">';
            for (let p = 0; p < parts.length; p++) {
                const seg = parts[p];
                if (!seg) continue;
                if (seg.indexOf("RIPIEGO_") === 0) {
                    const slug = seg.toLowerCase().replace(/_/g, "-");
                    pill += '<a href="#ex-' + slug + '" class="badge-sub-link">' + seg + "</a>";
                } else {
                    pill += '<a href="' + target_href + '" class="badge-main-link">' + seg + "</a>";
                }
            }
            badges_html += pill + "</span>";
        } else {
            badges_html += '<a href="' + target_href + '" class="plan-badge ' + badge_cls + '">' + label + "</a>";
        }
    }
    badges_html += "</div>";
    return badges_html;
}

function RenderClinicalSection(clinical_data) {
    const container = document.getElementById("section-clinical");
    if (!container || !clinical_data) {
        return;
    }
    container.style.display = "block";

    let html = "<h2>" + (clinical_data.section_title || "1. Quadro Clinico") + "</h2>";
    const blocks = clinical_data.blocks || [];

    for (let idx = 0; idx < blocks.length; idx++) {
        const block = blocks[idx];
        let sub_html = "";
        if (block.sub_items && block.sub_items.length > 0) {
            sub_html = "<ul>";
            for (let s_idx = 0; s_idx < block.sub_items.length; s_idx++) {
                sub_html += "<li>" + block.sub_items[s_idx] + "</li>";
            }
            sub_html += "</ul>";
        }
        html +=
            '<div class="card">' +
                '<div class="card-title">' + block.title + "</div>" +
                "<p>" + block.content + "</p>" +
                sub_html +
            "</div>";
    }

    if (clinical_data.alert_box) {
        let alert_items = "";
        for (let a_idx = 0; a_idx < clinical_data.alert_box.items.length; a_idx++) {
            alert_items += "<li>" + clinical_data.alert_box.items[a_idx] + "</li>";
        }
        html +=
            '<div class="alert-box">' +
                '<div class="alert-title">' + clinical_data.alert_box.title + "</div>" +
                "<ul>" + alert_items + "</ul>" +
            "</div>";
    }

    container.innerHTML = html;
}

function RenderProtocolSection(protocol_data) {
    const container = document.getElementById("section-protocol");
    if (!container || !protocol_data) {
        return;
    }
    container.style.display = "block";

    let rows_html = "";
    const rows = protocol_data.rows || [];
    for (let idx = 0; idx < rows.length; idx++) {
        rows_html +=
            "<tr>" +
                "<td><strong>" + rows[idx].area + "</strong></td>" +
                "<td>" + rows[idx].details + "</td>" +
            "</tr>";
    }

    container.innerHTML =
        "<h2>" + (protocol_data.section_title || "2. Protocollo Operativo") + "</h2>" +
        "<table>" +
            "<thead><tr>" +
                '<th style="width:18%;">Area</th>' +
                '<th style="width:82%;">Regole Operative &amp; Parametri</th>' +
            "</tr></thead>" +
            "<tbody>" + rows_html + "</tbody>" +
        "</table>";
}

function DetectActiveDietTableName(schedule_data) {
    if (!schedule_data || !schedule_data.weeks) {
        return "Tabella A";
    }
    const now_date = new Date();
    const today_ms = new Date(now_date.getFullYear(), now_date.getMonth(), now_date.getDate()).getTime();
    const today_wd = GetCurrentItalianWeekday().toLowerCase();

    for (let w = 0; w < schedule_data.weeks.length; w++) {
        const wk = schedule_data.weeks[w];
        for (let d = 0; d < wk.days.length; d++) {
            const parsed_d = ParseItalianDayRowDate(wk.days[d].date, wk.header);
            if (parsed_d && parsed_d.getTime() === today_ms) {
                const tag = wk.diet_tag || "Tabella A";
                if (tag.indexOf("Tabella C") !== -1 && (today_wd.indexOf("gioved") !== -1 || today_wd.indexOf("venerd") !== -1)) {
                    return "Tabella C";
                }
                if (tag.indexOf("Tabella B") !== -1) {
                    return "Tabella B";
                }
                return "Tabella A";
            }
        }
    }
    return "Tabella A";
}

function RenderNutritionSection(nutrition_data, schedule_data) {
    const container = document.getElementById("section-nutrition");
    if (!container || !nutrition_data) {
        return;
    }
    container.style.display = "block";

    const active_table_name = DetectActiveDietTableName(schedule_data);
    const today_wd = GetCurrentItalianWeekday().toLowerCase();
    let has_diet_anchor = false;

    let html = '<div class="page-break"></div><h2>' + (nutrition_data.section_title || "3. Piani Alimentari") + "</h2>";
    const tables = nutrition_data.tables || [];

    for (let t_idx = 0; t_idx < tables.length; t_idx++) {
        const table = tables[t_idx];
        const is_target_table = table.title.indexOf(active_table_name) !== -1;
        const table_id_attr = (is_target_table && table.type === "card" && !has_diet_anchor) ? ' id="today-diet"' : "";
        if (table_id_attr) {
            has_diet_anchor = true;
        }
        html += "<h3" + table_id_attr + ">" + table.title + "</h3>";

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
                const is_today_diet = is_target_table && day.day.toLowerCase().indexOf(today_wd) !== -1;
                const row_style = is_today_diet ? ' style="background:#fdf0e8; border-color:#c2410c;"' : "";
                let row_id = "";
                if (is_today_diet && !has_diet_anchor) {
                    row_id = ' id="today-diet"';
                    has_diet_anchor = true;
                }
                const today_badge = is_today_diet ? ' <span style="background:#c2410c; color:#ffffff; font-size:7pt; padding:1px 5px; border-radius:3px; margin-left:4px; vertical-align:middle;">OGGI</span>' : "";

                if (day.full_row_text) {
                    rows_html += "<tr" + row_id + row_style + "><td><strong>" + day.day + "</strong>" + today_badge + '</td><td colspan="5">' + day.full_row_text + "</td></tr>";
                } else {
                    rows_html +=
                        "<tr" + row_id + row_style + ">" +
                            "<td><strong>" + day.day + "</strong>" + today_badge + "</td>" +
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
    const seen_groups = {};
    for (let r_idx = 0; r_idx < routines.length; r_idx++) {
        const routine = routines[r_idx];
        let rows_html = "";
        for (let e_idx = 0; e_idx < routine.exercises.length; e_idx++) {
            const ex = routine.exercises[e_idx];
            const yt_attr = ex.yt_id ? ' data-yt="' + ex.yt_id + '" data-start="' + (ex.yt_start || 0) + '"' : "";
            const grp_cls = ex.row_group ? ' class="row-group-' + ex.row_group + '"' : "";
            const ex_anchor = GetExerciseAnchorId(ex, seen_groups);
            const id_attr = ex_anchor ? ' id="' + ex_anchor + '"' : "";
            rows_html +=
                "<tr" + id_attr + grp_cls + ">" +
                    "<td><strong>" + ex.name + "</strong><br>" + ex.dose + "</td>" +
                    "<td>" + ex.load + "</td>" +
                    "<td>" + ex.cues + "</td>" +
                    '<td><a class="yt-btn"' + yt_attr + ' href="https://youtube.com" target="_blank">YouTube</a></td>' +
                "</tr>";
        }
        html +=
            '<h3 id="routine-' + r_idx + '">' + routine.title + "</h3>" +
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

function RenderScheduleSection(schedule_data, meta_data) {
    const container = document.getElementById("section-schedule");
    if (!container || !schedule_data) {
        return;
    }
    container.style.display = "block";

    const is_cyclic = meta_data && (meta_data.end_date === "forever" || meta_data.plan_type === "cyclic");
    const today_weekday = GetCurrentItalianWeekday().toLowerCase();
    const now_date = new Date();
    const today_midnight = new Date(now_date.getFullYear(), now_date.getMonth(), now_date.getDate()).getTime();
    let has_today_anchor = false;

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
        const has_fit = week.days.some(function (x) { return Boolean(x.workout_spec); });
        const fit_wk_btn = has_fit ? '<button type="button" class="no-print fit-week-btn" data-w="' + w_idx + '" title="Scarica pacchetto .FIT settimanale per Garmin Fenix 8">&darr; .FIT Settimana</button>' : "";
        html += '<div class="week-header"><div>' + week.header + (week.diet_tag ? " <span>(" + week.diet_tag + ")</span>" : "") + "</div>" + fit_wk_btn + "</div>";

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
            const parsed_d = !is_cyclic ? ParseItalianDayRowDate(day.date, week.header) : null;
            const is_today_exact = parsed_d !== null && parsed_d.getTime() === today_midnight;
            const is_today_cyclic = is_cyclic && day.date && day.date.toLowerCase().indexOf(today_weekday) !== -1;
            const is_today = is_today_exact || is_today_cyclic;
            const highlight = day.is_race_day || is_today;
            const row_style = highlight ? ' style="background:#fdf0e8; border-color:#c2410c;"' : "";
            let row_id_attr = "";
            if (is_today && !has_today_anchor) {
                row_id_attr = ' id="today-workout"';
                has_today_anchor = true;
            }
            const today_tag = is_today ? ' <span style="background:#c2410c; color:#ffffff; font-size:7pt; padding:1px 5px; border-radius:3px; margin-left:4px; vertical-align:middle;">OGGI</span>' : "";
            const shoe_html = day.shoe ? " <em>(" + day.shoe + ")</em>" : "";
            const is_stopped = day.run && day.run.toUpperCase().indexOf("STOP TOTALE") !== -1;
            const run_html = (day.workout_spec && !is_stopped) ? FormatWorkoutSpecHtml(day.workout_spec) : day.run;
            const fit_day_btn = (day.workout_spec && !is_stopped) ? '<button type="button" class="no-print fit-day-btn" data-w="' + w_idx + '" data-d="' + d_idx + '" title="Scarica singolo file .FIT per Garmin Fenix 8">&darr; .fit</button>' : "";
            rows_html +=
                "<tr" + row_id_attr + row_style + ">" +
                    "<td><strong>" + day.date + "</strong>" + today_tag + "</td>" +
                    "<td>" + run_html + shoe_html + fit_day_btn + "</td>" +
                    "<td>" + FormatCategoryBadges(day.gym) + "</td>" +
                    "<td>" + FormatCategoryBadges(day.mobility) + "</td>" +
                "</tr>";
        }

        html +=
            '<table style="margin-bottom:4px;">' +
                "<thead><tr>" +
                    '<th style="width:11%;">' + (is_cyclic ? "Giorno" : "Data") + "</th>" +
                    '<th style="width:57%;">Piano Allenamento Corsa &amp; Scarpe</th>' +
                    '<th style="width:17%;">Categoria Gym &amp; Caviglie</th>' +
                    '<th style="width:15%;">Upper &amp; Mob</th>' +
                "</tr></thead>" +
                "<tbody>" + rows_html + "</tbody>" +
            "</table>";
    }

    container.innerHTML = html;
}

function DetectTodayStrengthAnchor(schedule_data) {
    if (!schedule_data || !schedule_data.weeks) {
        return "#section-strength";
    }
    const now_date = new Date();
    const today_ms = new Date(now_date.getFullYear(), now_date.getMonth(), now_date.getDate()).getTime();

    for (let w = 0; w < schedule_data.weeks.length; w++) {
        const wk = schedule_data.weeks[w];
        for (let d = 0; d < wk.days.length; d++) {
            const day = wk.days[d];
            const parsed_d = ParseItalianDayRowDate(day.date, wk.header);
            if (parsed_d && parsed_d.getTime() === today_ms) {
                const gym_txt = (day.gym || "").toUpperCase();
                const mob_txt = (day.mobility || "").toUpperCase();

                if (gym_txt.indexOf("GYM-A1") !== -1) return "#routine-0";
                if (gym_txt.indexOf("GYM-B1") !== -1) return "#routine-1";
                if (gym_txt.indexOf("GYM-B2") !== -1) return "#routine-2";
                if (gym_txt.indexOf("ANKLE") !== -1) return "#ex-ankle-pro";

                if (mob_txt.indexOf("UPPER 2") !== -1) return "#ex-upper-2";
                if (mob_txt.indexOf("UPPER 1") !== -1) return "#ex-upper-1";
                if (mob_txt.indexOf("MOB") !== -1) return "#ex-mob-10";
                if (mob_txt.indexOf("CORE") !== -1) return "#ex-core-10";

                return "#section-strength";
            }
        }
    }
    return "#section-strength";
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
        RenderNutritionSection(plan_data.nutrition, plan_data.schedule);
        RenderStrengthSection(plan_data.strength);
        RenderScheduleSection(plan_data.schedule, plan_data.meta);

        const footer_el = document.getElementById("plan-footer");
        if (footer_el) {
            footer_el.innerHTML =
                "<strong>Architettura Dati &amp; Documentazione:</strong> Profilo atleta e regole operative centralizzati in " +
                "<code>data/athletes/" + athlete_id + "/profile.json</code> e <code>docs/architecture-and-rules.md</code>.";
        }

        BindDownloadAiContextButton(athlete_id, season_year, race_slug, plan_data);
        BindFitDownloadButtons(plan_data.schedule.weeks || []);

        if (typeof ResolveYoutubeLinks === "function") {
            ResolveYoutubeLinks();
        }

        if (document.getElementById("today-workout")) {
            const jump_btns = document.querySelectorAll(".jump-primary, .back-to-schedule-btn");
            for (let j = 0; j < jump_btns.length; j++) {
                jump_btns[j].setAttribute("href", "#today-workout");
            }
        }
        if (document.getElementById("today-diet")) {
            const diet_btns = document.querySelectorAll('a[href="#section-nutrition"]');
            for (let k = 0; k < diet_btns.length; k++) {
                diet_btns[k].setAttribute("href", "#today-diet");
            }
        }

        const strength_target = DetectTodayStrengthAnchor(plan_data.schedule);
        if (strength_target !== "#section-strength") {
            const strength_btns = document.querySelectorAll('a[href="#section-strength"]');
            for (let s = 0; s < strength_btns.length; s++) {
                strength_btns[s].setAttribute("href", strength_target);
            }
        }
    } catch (error) {
        document.getElementById("plan-title").textContent = "Errore caricamento piano";
        document.getElementById("plan-subtitle").textContent = "Verifica il percorso: " + json_path;
    }
}

function HighlightSelectedExerciseGroup() {
    const prev_active = document.querySelectorAll(".active-target-group, .active-target-first");
    for (let i = 0; i < prev_active.length; i++) {
        prev_active[i].classList.remove("active-target-group", "active-target-first");
    }
    const current_hash = window.location.hash;
    if (!current_hash) {
        return;
    }
    if (current_hash.indexOf("#routine-") === 0) {
        const heading_el = document.querySelector(current_hash);
        const tbl_el = heading_el ? heading_el.nextElementSibling : null;
        const tbody_rows = tbl_el ? tbl_el.querySelectorAll("tbody tr") : [];
        for (let r = 0; r < tbody_rows.length; r++) {
            tbody_rows[r].classList.add("active-target-group");
            if (r === 0) {
                tbody_rows[r].classList.add("active-target-first");
            }
        }
        return;
    }
    if (current_hash.indexOf("#ex-") !== 0) {
        return;
    }
    const target_row = document.querySelector(current_hash);
    if (!target_row) {
        return;
    }
    target_row.classList.add("active-target-group", "active-target-first");
    let row_group_cls = "";
    for (let c = 0; c < target_row.classList.length; c++) {
        if (target_row.classList[c].indexOf("row-group-") === 0) {
            row_group_cls = target_row.classList[c];
            break;
        }
    }
    const group_rows = row_group_cls ? document.querySelectorAll("tr." + row_group_cls) : [];
    if (group_rows.length > 0) {
        for (let g = 0; g < group_rows.length; g++) {
            group_rows[g].classList.add("active-target-group");
        }
    } else if (target_row.nextElementSibling && target_row.nextElementSibling.tagName === "TR") {
        target_row.nextElementSibling.classList.add("active-target-group");
    }
}

window.addEventListener("hashchange", HighlightSelectedExerciseGroup);

window.addEventListener("DOMContentLoaded", function () {
    LoadTrainingPlan();
});
