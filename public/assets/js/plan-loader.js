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
        ? " @ " + st.pace_min_km + "\"-"+ st.pace_max_km + "\"/km" : "";
    const tag = st.ui_suffix ? " " + st.ui_suffix : "";
    return (dur + " " + tag + pace).replace(/\s+/g, " ").trim();
}

function FormatWorkoutSpecHtml(spec) {
    if (!spec) return "";
    const mod_badge = spec.variant_tag ? '<span class="workout-mod-badge">[' + spec.variant_tag + ']</span>' : "";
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
            const bytes = BuildFitWorkoutBytes(day.workout_spec, day.iso_date || "", active_min_pace_sec);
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
                if (!day.workout_spec || (day.run && IsStoppedRunText(day.run))) continue;
                entries.push({
                    name: BuildFitFilename(day.iso_date, day.workout_spec),
                    bytes: BuildFitWorkoutBytes(day.workout_spec, day.iso_date || "", active_min_pace_sec)
                });
            }
            if (!entries.length) { alert("Nessun allenamento di corsa esportabile in questa settimana."); return; }
            const zip_bytes = BuildZipStoreBytes(entries);
            TriggerBinaryDownload(zip_bytes, "garmin-fit-sett-" + (w_i + 1) + ".zip", "application/zip");
        });
    }
}

function BindDownloadAiContextButton(athlete_id, season_year, race_slug, plan_data) {
    const btns = document.querySelectorAll("#download-ai-context-btn, .bottom-download-ai-btn");
    if (!btns.length) return;
    for (let b = 0; b < btns.length; b++) {
        btns[b].addEventListener("click", async function () {
            if (typeof ExportPlanContext === "function") {
                await ExportPlanContext(athlete_id, season_year, race_slug, plan_data);
            }
            for (let k = 0; k < btns.length; k++) {
                btns[k].textContent = "✓";
                btns[k].classList.add("copied");
            }
            setTimeout(function () {
                for (let k = 0; k < btns.length; k++) {
                    btns[k].textContent = "↓";
                    btns[k].classList.remove("copied");
                }
            }, 2200);
        });
    }
}

let active_min_pace_sec = null;

function IsStoppedRunText(raw_run) {
    const up = String(raw_run || "").toUpperCase();
    const tok = (window.TRAINING_HUB_UI && window.TRAINING_HUB_UI.schedule_tokens) || {};
    return (tok.stop_markers || []).some(function (m) { return up.indexOf(String(m).toUpperCase()) !== -1; });
}

function GetCurrentItalianWeekday() {
    return window.TrainingHubUI ? window.TrainingHubUI.GetWeekdayNameIt() : "";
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
    if (ex_obj && ex_obj.row_group && !seen_groups[ex_obj.row_group]) {
        seen_groups[ex_obj.row_group] = true;
        return "ex-" + ex_obj.row_group;
    }
    return "";
}

function FormatPlanDateItalian(iso_date) { return window.TrainingHubUI ? window.TrainingHubUI.FormatItalianDate(iso_date) : String(iso_date || ""); }

function ResolveCategoryBadgeMeta(raw_label) {
    const cfg = (window.TRAINING_HUB_UI && window.TRAINING_HUB_UI.category_badges) || {};
    const upper_label = String(raw_label || "").replace(/_/g, " ").replace(/\s+/g, " ").toUpperCase();
    const rules = Array.isArray(cfg.rules) ? cfg.rules : [];
    for (let i = 0; i < rules.length; i++) {
        if (rules[i].match && upper_label.indexOf(String(rules[i].match).toUpperCase()) !== -1) {
            return {
                badge_cls: rules[i].badge_class || cfg.default_class || "badge-default",
                target_href: rules[i].href || cfg.default_href || "#section-strength"
            };
        }
    }
    return {
        badge_cls: cfg.default_class || "badge-default",
        target_href: cfg.default_href || "#section-strength"
    };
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
        const meta = ResolveCategoryBadgeMeta(label);
        const badge_cls = meta.badge_cls;
        const target_href = meta.target_href;

        const fb_pref = ((window.TRAINING_HUB_UI && window.TRAINING_HUB_UI.schedule_tokens) || {}).fallback_prefix || "";
        if (fb_pref && label.indexOf(fb_pref) !== -1) {
            const fb_rx = new RegExp("(" + fb_pref.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "[A-Z0-9_]+)", "g");
            const parts = label.split(fb_rx);
            let pill = '<span class="plan-badge plan-badge-compound ' + badge_cls + '">';
            for (let p = 0; p < parts.length; p++) {
                const seg = parts[p];
                if (!seg) continue;
                if (seg.indexOf(fb_pref) === 0) {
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
    container.classList.remove("is-hidden");

    let html = "<h2>" + (clinical_data.section_title || "1. Quadro Clinico") + "</h2>";
    const blocks = clinical_data.blocks || [];

    for (let idx = 0; idx < blocks.length; idx++) {
        const block = blocks[idx];
        if (window.TrainingHubUI && window.TrainingHubUI.IsCoachOnlyBlock(block)) continue;
        let sub_html = "";
        if (block.sub_items && block.sub_items.length > 0) {
            let kv_rows = "";
            for (let s_idx = 0; s_idx < block.sub_items.length; s_idx++) {
                const m = block.sub_items[s_idx].match(/^<strong>([^<]+):?<\/strong>\s*:?\s*([\s\S]+)$/i);
                kv_rows += m ? "<tr><td>" + m[1].replace(/:$/, "") + "</td><td>" + m[2] + "</td></tr>" : '<tr><td colspan="2">' + block.sub_items[s_idx] + "</td></tr>";
            }
            sub_html = '<table class="prose-kv-table"><thead><tr><th>Voce</th><th>Indicazione operativa</th></tr></thead><tbody>' + kv_rows + "</tbody></table>";
        }
        html += '<div class="card"' + (block.modal ? ' data-modal="' + block.modal + '"' : "") + '><div class="card-title">' + block.title + "</div><p>" + block.content + "</p>" + sub_html + "</div>";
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
    container.classList.remove("is-hidden");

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
                '<th>Area</th>' +
                '<th>Regole Operative &amp; Parametri</th>' +
            "</tr></thead>" +
            "<tbody>" + rows_html + "</tbody>" +
        "</table>";
}

function DetectActiveDietTableName(schedule_data, meta_data) {
    if (!schedule_data || !schedule_data.weeks || !window.TrainingHubUI) return null;
    const today_iso = window.TrainingHubUI.GetLocalIsoDate();
    if (!window.TrainingHubUI.IsDateInPlanWindow(today_iso, meta_data)) return null;
    const tok = (window.TRAINING_HUB_UI && window.TRAINING_HUB_UI.schedule_tokens) || {};
    const def_t = tok.diet_default_table || "Tabella A";
    const sec_t = tok.diet_secondary_table || "Tabella B";
    const carb_t = tok.diet_carboload_table || "Tabella C";
    const carb_days = tok.diet_carboload_weekdays || [];
    const today_wd = GetCurrentItalianWeekday().toLowerCase();
    for (let w = 0; w < schedule_data.weeks.length; w++) {
        const wk = schedule_data.weeks[w];
        if ((wk.days || []).some(function (d) { return d.iso_date === today_iso; })) {
            const tag = wk.diet_tag || def_t;
            if (tag.indexOf(carb_t) !== -1 && carb_days.some(function (wd) { return today_wd.indexOf(wd) !== -1; })) return carb_t;
            return tag.indexOf(sec_t) !== -1 ? sec_t : def_t;
        }
    }
    return null;
}

function RenderNutritionSection(nutrition_data, schedule_data, meta_data) {
    const container = document.getElementById("section-nutrition");
    if (!container || !nutrition_data) {
        return;
    }
    container.classList.remove("is-hidden");

    const active_table_name = DetectActiveDietTableName(schedule_data, meta_data);
    const today_wd = GetCurrentItalianWeekday().toLowerCase();
    let has_diet_anchor = false;

    let html = '<div class="page-break"></div><h2>' + (nutrition_data.section_title || "3. Piani Alimentari") + "</h2>";
    const tables = nutrition_data.tables || [];

    for (let t_idx = 0; t_idx < tables.length; t_idx++) {
        const table = tables[t_idx];
        const is_target_table = Boolean(active_table_name) && table.title.indexOf(active_table_name) !== -1;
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
                    (table.intro ? '<p>' + table.intro + "</p>" : "") +
                    "<ul>" + list_html + "</ul>" +
                    (table.note ? '<p>' + table.note + "</p>" : "") +
                "</div>";
        } else if (table.days) {
            const meal_cols = (window.TRAINING_HUB_UI && window.TRAINING_HUB_UI.nutrition_meal_columns) || [];
            let rows_html = "";
            for (let d_idx = 0; d_idx < table.days.length; d_idx++) {
                const day = table.days[d_idx];
                const is_today_diet = is_target_table && day.day.toLowerCase().indexOf(today_wd) !== -1;
                const row_style = is_today_diet ? ' class="is-today-row"' : "";
                let row_id = "";
                if (is_today_diet && !has_diet_anchor) {
                    row_id = ' id="today-diet"';
                    has_diet_anchor = true;
                }
                const today_badge = is_today_diet ? ' <span class="schedule-today-badge">OGGI</span>' : "";

                if (day.full_row_text) {
                    rows_html += "<tr" + row_id + row_style + "><td><strong>" + day.day + "</strong>" + today_badge + '</td><td colspan="5">' + day.full_row_text + "</td></tr>";
                } else {
                    const meal_cfg = nutrition_data.meal_supplements || {};
                    const fmt = function (txt, col_idx) {
                        const raw = txt || "&mdash;";
                        const by_col = (meal_cfg.by_col && meal_cfg.by_col[String(col_idx)]) || [];
                        const tags = by_col.slice();
                        (meal_cfg.pattern_rules || []).forEach(function (rule) {
                            if (rule.pattern && rule.label && new RegExp(rule.pattern, "i").test(raw)) {
                                tags.unshift(rule.label);
                            }
                        });
                        return raw + tags.map(function (lb) {
                            return '<div class="meal-supp-line"><strong>' + lb + "</strong></div>";
                        }).join("");
                    };
                    const meal_vals = [day.breakfast, day.mid_morning, day.lunch, day.snack, day.dinner];
                    rows_html +=
                        "<tr" + row_id + row_style + ">" +
                            "<td><strong>" + day.day + "</strong>" + today_badge + "</td>" +
                            meal_vals.map(function (mv, mi) {
                                return '<td data-meal-label="' + meal_cols[mi].label + '">' + fmt(mv, mi + 1) + "</td>";
                            }).join("") +
                        "</tr>";
                }
            }
            html +=
                "<table>" +
                    "<thead><tr>" +
                        '<th>Giorno</th>' +
                        meal_cols.map(function (mc) {
                            return '<th>' + mc.label + "</th>";
                        }).join("") +
                    "</tr></thead>" +
                    "<tbody>" + rows_html + "</tbody>" +
                "</table>";
        }
    }

    container.innerHTML = html;
}

function FormatExerciseDose(ex){if(ex.dose)return ex.dose;const p=new Array();if(ex.sets&&ex.reps)p.push(ex.sets+' serie &times; '+ex.reps);else if(ex.reps)p.push(ex.reps);if(ex.side_pause)p.push('pausa lati '+ex.side_pause);if(ex.rest_sec)p.push('recupero '+ex.rest_sec+' s');if(ex.est_min)p.push('~'+ex.est_min+' min');if(ex.notes)p.push(ex.notes);return p.join(' &bull; ');}function ResolveCatalogExercise(r,m){const b=(r&&r.exercise_id&&m[r.exercise_id])||{};return{name:r.prefix?(r.prefix+' '+(r.name||b.name||'')):(r.name||b.name||''),dose:FormatExerciseDose(Object.assign({},b,Object.fromEntries(Object.entries(r||{}).filter(function(kv){return kv[1]!==''&&kv[1]!==null&&kv[1]!==0;})))),load:r.load||b.load||'',cues:r.cues||b.cues||'',yt_id:r.yt_id||b.yt_id||'',yt_start:r.yt_start||b.yt_start||0,row_group:r.row_group||''};}
function RenderStrengthSection(strength_data, catalog_map) {
    const container = document.getElementById("section-strength");
    if (!container || !strength_data) {
        return;
    }
    container.classList.remove("is-hidden");

    let html =
        '<div class="page-break"></div>' +
        "<h2>" + (strength_data.section_title || "4. Forza, Caviglie & Mobilità") + "</h2>" +
        (strength_data.intro ? '<p>' + strength_data.intro + "</p>" : "");

    const routines = strength_data.routines || [];
    const seen_groups = {};
    for (let r_idx = 0; r_idx < routines.length; r_idx++) {
        const routine = routines[r_idx];
        let rows_html = "";
        for (let e_idx = 0; e_idx < routine.exercises.length; e_idx++) {
            const ex = ResolveCatalogExercise(routine.exercises[e_idx], catalog_map || {});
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
                    '<th>Esercizio &amp; Dose</th>' +
                    '<th>Carico / Attrezzo</th>' +
                    '<th>Esecuzione &amp; Focus Tecnico</th>' +
                    '<th>Video</th>' +
                "</tr></thead>" +
                "<tbody>" + rows_html + "</tbody>" +
            "</table>";
    }

    container.innerHTML = html;
}

function RenderScheduleSection(schedule_data, meta_data, reminders_list) {
    const container = document.getElementById("section-schedule");
    if (!container || !schedule_data) {
        return;
    }
    container.classList.remove("is-hidden");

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
        period_banner = '<div class="schedule-period-banner"><span class="schedule-period-badge">' + mode_badge + '</span><span><strong>Finestra Temporale:</strong> ' + start_label + " &rarr; " + end_label + "</span></div>";
    }

    let html =
        '<div class="page-break"></div>' +
        "<h2>" + (schedule_data.section_title || "5. Piano Giorno per Giorno") + "</h2>" +
        period_banner +
        (schedule_data.intro ? '<p>' + schedule_data.intro + "</p>" : "");

    const weeks = schedule_data.weeks || [];
    for (let w_idx = 0; w_idx < weeks.length; w_idx++) {
        const week = weeks[w_idx];
        const has_fit = week.days.some(function (x) { return Boolean(x.workout_spec); });
        const fit_wk_btn = has_fit ? '<button type="button" class="no-print fit-week-btn" data-w="' + w_idx + '" title="Scarica pacchetto .FIT settimanale">&darr; .FIT Settimana</button>' : "";
        html += '<div class="week-header"><div>' + week.header + (week.diet_tag ? " <span>(" + week.diet_tag + ")</span>" : "") + "</div>" + fit_wk_btn + "</div>";

        const week_dates = new Set(week.days.map(function (x) { return x.iso_date; }).filter(Boolean));
        const week_alerts = new Array();
        if (week.warning) week_alerts.push(week.warning);
        (reminders_list || []).forEach(function (rem) {
            if (rem && rem.date && week_dates.has(rem.date) && rem.text) {
                week_alerts.push(rem.text);
            }
        });
        week_alerts.forEach(function (alert_txt) {
            html += '<div class="schedule-warning-banner"><span class="schedule-warning-badge">ATTENZIONE</span><span>' + alert_txt + "</span></div>";
        });

        let rows_html = "";
        for (let d_idx = 0; d_idx < week.days.length; d_idx++) {
            const day = week.days[d_idx];
            const parsed_d = !is_cyclic ? ParseItalianDayRowDate(day.date, week.header) : null;
            const today_iso_now = window.TrainingHubUI ? window.TrainingHubUI.GetLocalIsoDate() : '';
            const in_window = window.TrainingHubUI ? window.TrainingHubUI.IsDateInPlanWindow(today_iso_now, meta_data) : false;
            const is_today_exact = in_window && (day.iso_date ? day.iso_date === today_iso_now : (parsed_d !== null && parsed_d.getTime() === today_midnight));
            const is_today_cyclic = is_cyclic && day.date && day.date.toLowerCase().indexOf(today_weekday) !== -1;
            const is_today = is_today_exact || is_today_cyclic;
            const row_cls = [is_today ? "is-today-row" : "", day.is_race_day ? "is-race-row" : ""].filter(Boolean).join(" ");
            const row_style = row_cls ? ' class="' + row_cls + '"' : "";
            let row_id_attr = "";
            if (is_today && !has_today_anchor) {
                row_id_attr = ' id="today-workout"';
                has_today_anchor = true;
            }
            const today_tag = is_today ? ' <span class="schedule-today-badge">OGGI</span>' : "";
            const shoe_html = day.shoe ? " <em>(" + day.shoe + ")</em>" : "";
            const is_stopped = day.run && IsStoppedRunText(day.run);
            const run_html = (day.workout_spec && !is_stopped) ? FormatWorkoutSpecHtml(day.workout_spec) : day.run;
            const fit_day_btn = (day.workout_spec && !is_stopped) ? '<button type="button" class="no-print fit-day-btn" data-w="' + w_idx + '" data-d="' + d_idx + '" title="Scarica singolo file .FIT">&darr; .fit</button>' : "";
            rows_html +=
                "<tr" + row_id_attr + row_style + ">" +
                    "<td><strong>" + day.date + "</strong>" + today_tag + "</td>" +
                    "<td>" + run_html + shoe_html + fit_day_btn + "</td>" +
                    "<td" + (FormatCategoryBadges(day.gym) === "&mdash;" ? ' class="empty-dash-cell"' : "") + ">" + FormatCategoryBadges(day.gym) + "</td>" +
                    "<td" + (FormatCategoryBadges(day.mobility) === "&mdash;" ? ' class="empty-dash-cell"' : "") + ">" + FormatCategoryBadges(day.mobility) + "</td>" +
                "</tr>";
        }

        html +=
            '<table>' +
                "<thead><tr>" +
                    '<th>' + (is_cyclic ? "Giorno" : "Data") + "</th>" +
                    '<th>Piano Allenamento Corsa &amp; Scarpe</th>' +
                    '<th>Categoria Gym &amp; Caviglie</th>' +
                    '<th>Upper &amp; Mob</th>' +
                "</tr></thead>" +
                "<tbody>" + rows_html + "</tbody>" +
            "</table>";
    }

    container.innerHTML = html;
}

function DetectTodayStrengthAnchor(schedule_data, meta_data) {
    if (!schedule_data || !schedule_data.weeks || !window.TrainingHubUI) {
        return "#section-strength";
    }
    const today_iso_str = window.TrainingHubUI.GetLocalIsoDate();
    if (!window.TrainingHubUI.IsDateInPlanWindow(today_iso_str, meta_data)) {
        return "#section-strength";
    }
    const now_date = new Date();
    const today_ms = new Date(now_date.getFullYear(), now_date.getMonth(), now_date.getDate()).getTime();

    for (let w = 0; w < schedule_data.weeks.length; w++) {
        const wk = schedule_data.weeks[w];
        for (let d = 0; d < wk.days.length; d++) {
            const day = wk.days[d];
            const parsed_d = ParseItalianDayRowDate(day.date, wk.header);
            if (day.iso_date === today_iso_str || (!day.iso_date && parsed_d && parsed_d.getTime() === today_ms)) {
                const gym_txt = (day.gym || "").toUpperCase();
                const mob_txt = (day.mobility || "").toUpperCase();

                const badge_cfg = (window.TRAINING_HUB_UI && window.TRAINING_HUB_UI.category_badges) || {};
                const order = Array.isArray(badge_cfg.today_anchor_order) ? badge_cfg.today_anchor_order : [];
                const combined = gym_txt + " | " + mob_txt;
                for (let o = 0; o < order.length; o++) {
                    if (combined.indexOf(order[o]) !== -1) return ResolveCategoryBadgeMeta(order[o]).target_href;
                }

                return "#section-strength";
            }
        }
    }
    return "#section-strength";
}

async function LoadTrainingPlan() {
    const url_params = new URLSearchParams(window.location.search);
    let athlete_id = url_params.get("athlete") || "";
    let season_year = url_params.get("year") || "";
    let race_slug = url_params.get("race") || "";
    if (!athlete_id) {
        const idx_res = await fetch("data/athletes/index.json");
        const idx_json = idx_res.ok ? await idx_res.json() : {};
        athlete_id = idx_json.default_athlete_id || (idx_json.athletes && idx_json.athletes[0] && idx_json.athletes[0].id) || "";
    }
    let prof_json = null;
    if (athlete_id) {
        const prof_res = await fetch("data/athletes/" + athlete_id + "/profile.json");
        if (prof_res.ok) {
            prof_json = await prof_res.json();
            const ceil_raw = prof_json.training_rules && prof_json.training_rules.paces && prof_json.training_rules.paces.quality_ceiling;
            const ceil_match = ceil_raw ? String(ceil_raw).match(/(\d+:\d{2})/) : null;
            if (ceil_match && typeof ParsePaceToSeconds === "function") active_min_pace_sec = ParsePaceToSeconds(ceil_match[1]);
            const plans = prof_json.plans || [];
            const active_plan = plans.find(function (p) { return p.status === "active"; }) || plans[0];
            if ((!season_year || !race_slug) && active_plan) {
                season_year = season_year || String(active_plan.season_year || "");
                race_slug = race_slug || String(active_plan.plan_id || "");
            }
        }
    }

    const json_path = "data/athletes/" + athlete_id + "/" + season_year + "/" + race_slug + ".json";

    try {
        const response = await fetch(json_path);
        if (!response.ok) {
            throw new Error("HTTP " + response.status);
        }
        const plan_data = await response.json();

        const prof_plans = (prof_json && Array.isArray(prof_json.plans)) ? prof_json.plans : [];
        const match_plan = prof_plans.find(function (p) { return p.plan_id === race_slug && (!season_year || String(p.season_year) === String(season_year)); }) || {};
        const prof_id = match_plan.header_identity || {};
        const plan_id_ov = (plan_data.meta && plan_data.meta.header_identity) || {};
        const hdr_id = { title: plan_id_ov.title || prof_id.title, media: Array.isArray(plan_id_ov.media) ? plan_id_ov.media : prof_id.media };
        const hdr_title = hdr_id.title || plan_data.meta.title;
        if (window.TrainingHubUI) window.TrainingHubUI.SetPageTitle(hdr_title);
        if (window.TrainingHubUI && window.TrainingHubUI.RenderEventHeaderIdentity) {
            window.TrainingHubUI.RenderEventHeaderIdentity(document.getElementById("plan-title"), hdr_title, hdr_id.media || []);
        } else {
            document.getElementById("plan-title").textContent = hdr_title;
        }
        const sub_el = document.getElementById("plan-subtitle");
        const sub_parts = (window.TrainingHubUI && window.TrainingHubUI.StripDistanceSubtitle)
            ? window.TrainingHubUI.StripDistanceSubtitle(plan_data.meta.subtitle || "")
            : String(plan_data.meta.subtitle || "").split("|").map(function (s) { return s.trim(); }).filter(Boolean);
        sub_el.innerHTML = sub_parts.map(function (s) {
            return '<span class="sub-line">' + s.trim() + "</span>";
        }).join("");

        RenderClinicalSection(plan_data.clinical);
        RenderProtocolSection(plan_data.protocol);
        RenderNutritionSection(plan_data.nutrition, plan_data.schedule, plan_data.meta);
        RenderRaceNutritionStrategySection(plan_data.race_nutrition_strategy);
        const trip_btn = document.getElementById("open-trip-guide-btn");
        if (trip_btn) {
            const trip_url = "data/athletes/" + athlete_id + "/" + season_year + "/" + race_slug + "-trip.json";
            fetch(trip_url, { method: "HEAD", cache: "no-store" }).then(function (r) {
                if (!r.ok) return;
                trip_btn.href = "trip.html?athlete=" + encodeURIComponent(athlete_id) + "&year=" + encodeURIComponent(season_year) + "&race=" + encodeURIComponent(race_slug);
                trip_btn.classList.remove("is-hidden");
            }).catch(function () {});
        }
        const cat_res = await fetch((window.TRAINING_HUB_UI && window.TRAINING_HUB_UI.exercise_catalog_path) || "", { cache: "no-store" }).catch(function () { return null; }); const cat_json = cat_res && cat_res.ok ? await cat_res.json() : {}; RenderStrengthSection(plan_data.strength, cat_json.exercises || {});
        const merged_reminders = Array.isArray(plan_data.reminders) ? plan_data.reminders.slice() : new Array();
        const rem_cfg = (window.TRAINING_HUB_UI && window.TRAINING_HUB_UI.reminder_defaults) || {};
        const b_tests = (prof_json && prof_json.clinical_and_hematology && prof_json.clinical_and_hematology.blood_tests) || new Array();
        b_tests.forEach(function (bt) {
            if (bt && bt.status === "scheduled" && bt.date) {
                const bt_lbl = bt.label || rem_cfg.blood_test_label || "";
                merged_reminders.push({ date: bt.date, text: FormatPlanDateItalian(bt.date) + (bt_lbl ? ": " + bt_lbl : "") + (bt.notes ? " (" + bt.notes + ")" : "") + "." });
            }
        });
        RenderScheduleSection(plan_data.schedule, plan_data.meta, merged_reminders);

        const footer_el = document.getElementById("plan-footer");
        if (footer_el) {
            footer_el.innerHTML =
                "<strong>Architettura Dati &amp; Documentazione:</strong> Profilo atleta e regole operative centralizzati in " +
                "<code>data/athletes/" + athlete_id + "/profile.json</code>.";
        }

        BindDownloadAiContextButton(athlete_id, season_year, race_slug, plan_data);
        BindFitDownloadButtons(plan_data.schedule.weeks || []);

        if (typeof window.__th_setup_plan_ui === "function") window.__th_setup_plan_ui();
        if (typeof ResolveYoutubeLinks === "function") {
            ResolveYoutubeLinks();
        }

        const schedule_href = document.getElementById("today-workout") ? "#today-workout" : "#section-schedule";
        const jump_btns = document.querySelectorAll(".jump-primary, .back-to-schedule-btn");
        for (let j = 0; j < jump_btns.length; j++) {
            jump_btns[j].setAttribute("href", schedule_href);
        }
        if (document.getElementById("today-diet")) {
            const diet_btns = document.querySelectorAll('a[href="#section-nutrition"]');
            for (let k = 0; k < diet_btns.length; k++) {
                diet_btns[k].setAttribute("href", "#today-diet");
            }
        }

        const strength_target = DetectTodayStrengthAnchor(plan_data.schedule, plan_data.meta);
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
