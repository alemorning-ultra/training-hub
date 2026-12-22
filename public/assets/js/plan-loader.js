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
    container.style.display = "block";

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
    container.style.display = "block";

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
                    (table.intro ? '<p style="margin:0 0 5px 0;">' + table.intro + "</p>" : "") +
                    "<ul>" + list_html + "</ul>" +
                    (table.note ? '<p style="margin:5px 0 0 0; font-size:8.3pt; color:var(--muted);">' + table.note + "</p>" : "") +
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
                        '<th style="width:10%;">Giorno</th>' +
                        meal_cols.map(function (mc) {
                            return '<th style="width:' + mc.width + ';">' + mc.label + "</th>";
                        }).join("") +
                    "</tr></thead>" +
                    "<tbody>" + rows_html + "</tbody>" +
                "</table>";
        }
    }

    container.innerHTML = html;
}

async function RenderRaceNutritionStrategySection(raw_strategy_data, active_idx) {
    const btn = document.getElementById("open-race-strategy-modal-btn");
    if (!btn) {
        return;
    }
    if (!raw_strategy_data) {
        btn.style.display = "none";
        return;
    }
    const list_mode = Array.isArray(raw_strategy_data.strategies) && raw_strategy_data.strategies.length > 0;
    const profiles = list_mode ? raw_strategy_data.strategies : new Array(raw_strategy_data);
    const sel_idx = Math.min(profiles.length - 1, Math.max(0, Number(active_idx) || 0));
    const active_profile = list_mode ? (profiles.at(sel_idx) || {}) : raw_strategy_data;
    const strategy_data = list_mode
        ? Object.assign(
            {},
            active_profile,
            {
                section_title: active_profile.section_title || raw_strategy_data.section_title,
                dictionary_path: active_profile.dictionary_path || raw_strategy_data.dictionary_path,
                inventory_bindings: active_profile.inventory_bindings || raw_strategy_data.inventory_bindings
            }
        )
        : raw_strategy_data;
    btn.style.display = "";
    let dlg = document.getElementById("race-strategy-modal");
    if (!dlg) {
        dlg = document.createElement("dialog");
        dlg.id = "race-strategy-modal";
        dlg.className = "app-modal";
        dlg.innerHTML =
            '<div class="app-modal-head"><strong id="race-strategy-modal-title"></strong>' +
            '<button type="button" class="ui-btn" id="close-race-strategy-modal-btn">Chiudi</button></div>' +
            '<div class="app-modal-body" id="race-strategy-modal-body"></div>';
        document.body.appendChild(dlg);
        dlg.querySelector("#close-race-strategy-modal-btn").addEventListener("click", function () { dlg.close(); });
    }
    const modal_title = strategy_data.section_title || raw_strategy_data.section_title || "Strategia Nutrizione Gara";
    dlg.querySelector("#race-strategy-modal-title").textContent = modal_title;
    const body_el = dlg.querySelector("#race-strategy-modal-body");
    const switcher_html = profiles.length > 1
        ? '<div class="card"><div class="card-title">Profilo Strategia</div><select id="race-strategy-profile-select" class="watch-preview-select">' +
          profiles.map(function (pf, i) {
              const p_lbl = pf.label || (pf.race_ref && pf.race_ref.race_id) || ("Profilo " + (i + 1));
              return '<option value="' + i + '"' + (i === sel_idx ? " selected" : "") + ">" + p_lbl + "</option>";
          }).join("") +
          "</select></div>"
        : "";
    if (Array.isArray(strategy_data.checkpoints) && strategy_data.checkpoints.length) {
        const exp_cfg = strategy_data.export_profile || {};
        const unit_key = exp_cfg.distance_unit || "km";
        const fit_name = exp_cfg.course_fit_filename || "course.fit";
        const FormatRange = function (v) {
            if (Array.isArray(v)) return v[0] === v[1] ? String(v[0]) : (v[0] + "-" + v[1]);
            return String(v !== undefined && v !== null ? v : 0);
        };
        const dict_url = String(strategy_data.dictionary_path || "data/race-strategy-dictionary.v1.json").replace(/^public\//, "");
        const dict_res = await fetch(dict_url, { cache: "no-store" }).catch(function () { return null; });
        const dict_data = dict_res && dict_res.ok ? await dict_res.json() : {};
        const iu = dict_data.intake_units || {};
        const tok = function (k) { return (iu[k] && iu[k].token) || k; };
        const sr = dict_data.slot_roles || {};
        const h2o_tok = (sr.WATER_PRIMARY && sr.WATER_PRIMARY.default_code) || "WATER_PRIMARY";
        const carb_tok = (sr.CARB_ACTIVE && sr.CARB_ACTIVE.default_code) || "CARB_ACTIVE";
        const bkp_tok = (sr.CARB_DRY_BACKUP && sr.CARB_DRY_BACKUP.default_code) || "CARB_DRY_BACKUP";
        const HasPositiveQty = function (v) { return Array.isArray(v) ? v.some(function (n) { return Number(n) > 0; }) : Number(v) > 0; };
        const FormatKitParts = function (kit_obj) {
            if (!kit_obj) return new Array();
            const out = new Array();
            if (HasPositiveQty(kit_obj.water_flasks)) out.push(kit_obj.water_flasks + " " + h2o_tok);
            if (HasPositiveQty(kit_obj.carb_flasks)) out.push(kit_obj.carb_flasks + " " + carb_tok);
            if (HasPositiveQty(kit_obj.dry_backup_flasks)) out.push(kit_obj.dry_backup_flasks + " " + bkp_tok);
            if (HasPositiveQty(kit_obj.gels)) out.push(kit_obj.gels + " " + tok("GEL"));
            if (HasPositiveQty(kit_obj.salt_caps)) out.push(FormatRange(kit_obj.salt_caps) + " " + tok("ELECTROLYTE_CAP"));
            if (HasPositiveQty(kit_obj.caffeine_doses_100mg)) out.push(kit_obj.caffeine_doses_100mg + " " + tok("CAFFEINE_CAP"));
            if (HasPositiveQty(kit_obj.food_portions)) out.push(kit_obj.food_portions + " " + tok("REAL_FOOD"));
            return out;
        };
        const cp_list = strategy_data.checkpoints;
        const cp_rows = cp_list.map(function (cp, idx) {
            const dist_val = cp[unit_key] !== undefined ? cp[unit_key] : cp.km;
            const next_cp = cp_list[idx + 1];
            const next_dist = next_cp ? (next_cp[unit_key] !== undefined ? next_cp[unit_key] : next_cp.km) : null;
            const seg_lbl = next_dist !== null ? (" (" + dist_val + " &rarr; " + next_dist + " " + unit_key + ")") : "";
            const clean_note = String(cp.garmin_note || "").replace(new RegExp("^" + cp.code + "\\s*:?\\s*", "i"), "");
            const b = cp.during_budget;
            const b_parts = [];
            if (b && HasPositiveQty(b.gels)) b_parts.push(b.gels + " " + tok("GEL"));
            if (b && HasPositiveQty(b.drink_halves)) b_parts.push(b.drink_halves + "x " + tok("CARB_MIX_HALF"));
            if (b && HasPositiveQty(b.salt_caps)) b_parts.push(FormatRange(b.salt_caps) + " " + tok("ELECTROLYTE_CAP"));
            if (b && b.alarm_refs && b.alarm_refs.length) b_parts.push(b.alarm_refs.join(", "));
            const b_txt = b_parts.length ? "<br><span>Durante la tratta" + seg_lbl + ": " + b_parts.join(" &bull; ") + "</span>" : "";
            const dk_parts = FormatKitParts(cp.dropbag_kit);
            const dk_txt = dk_parts.length ? "<br><span>DROPBAG: " + dk_parts.join(" &bull; ") + "</span>" : "";
            return "<tr><td>" + cp.code + "<br>" + dist_val + " " + unit_key + "</td><td><strong>Al ristoro:</strong> " + clean_note + b_txt + dk_txt + "</td></tr>";
        }).join("");
        const setup_rows = [];
        const loop_obj = strategy_data.recurring_loop || {};
        const loop_steps_cfg = Array.isArray(loop_obj.steps) ? loop_obj.steps : [];
        const native_timers = Array.isArray(loop_obj.native_timers) ? loop_obj.native_timers : [];
        if (native_timers.length) {
            native_timers.forEach(function (tm) {
                setup_rows.push("<tr><td>TIMER</td><td>Ogni " + tm.period_min + "'</td><td>" + tm.garmin_label + "</td></tr>");
            });
        } else if (loop_obj.fallback_single_timer_min) {
            const cycle_lbl = loop_steps_cfg.map(function (st) { return st.garmin_label; }).join(" / ");
            setup_rows.push("<tr><td>TIMER</td><td>Ogni " + loop_obj.fallback_single_timer_min + "'</td><td>" + cycle_lbl + "</td></tr>");
        }
        const alarms_cfg = Array.isArray(strategy_data.clock_alarms) ? strategy_data.clock_alarms : [];
        alarms_cfg.forEach(function (al) {
            setup_rows.push("<tr><td>SVEGLIA</td><td>" + al.local_time + "</td><td>" + al.garmin_label + "</td></tr>");
        });
        const kit_lines = new Array();
        const sk_parts = FormatKitParts(strategy_data.start_kit);
        if (sk_parts.length) {
            kit_lines.push('<p class="setup-kit-line">START: ' + sk_parts.join(" &bull; ") + "</p>");
        }
        cp_list.forEach(function (cp) {
            const bag_parts = FormatKitParts(cp.dropbag_kit);
            if (bag_parts.length) {
                kit_lines.push('<p class="setup-kit-line">DROPBAG (' + cp.code + "): " + bag_parts.join(" &bull; ") + "</p>");
            }
        });
        const off_note = kit_lines.join("") + (loop_obj.disable_generic_nutrition_alerts
            ? '<p class="setup-off-alert">Disattivare avvisi automatici Mangia / Bevi</p>'
            : "");
        const setup_alert_html = setup_rows.length
            ? '<div class="alert-box"><div class="alert-title">Setup Manuale Pre-Gara</div>' +
              '<table class="app-modal-table" style="margin:0;"><thead><tr><th>Tipo</th><th>Quando</th><th>Etichetta</th></tr></thead><tbody>' +
              setup_rows.join("") + "</tbody></table>" + off_note + "</div>"
            : "";
        body_el.innerHTML =
            switcher_html +
            '<div class="card"><div class="card-title">Esportazione COURSE .FIT (GPX generico)</div>' +
            '<input type="file" id="course-gpx-file-input" accept=".gpx,application/gpx+xml">' +
            '<button type="button" class="ui-btn fit-day-btn" id="export-course-fit-btn">&darr; Esporta COURSE .fit</button>' +
            '<div id="course-fit-export-msg" class="pending-strategy-note"></div></div>' +
            setup_alert_html +
            '<div class="card"><div class="card-title" id="watch-preview-title">Anteprima Dispositivo</div><select id="watch-preview-select" class="watch-preview-select"></select><div class="watch-preview-dial"><div class="watch-preview-meta" id="watch-preview-meta"></div><div class="watch-preview-label" id="watch-preview-label"></div><div class="watch-preview-note" id="watch-preview-note"></div></div></div>' +
            '<div class="card"><div class="card-title">Checkpoint (' + strategy_data.checkpoints.length + ')</div><table class="app-modal-table"><tbody>' + cp_rows + "</tbody></table></div>";
        const sim_items = [];
        const pre_m = exp_cfg.course_point_pre_alert_m;
        const ref = strategy_data.race_ref || {};
        const start_dt = ref.start_local ? new Date(ref.start_local) : null;
        const has_start = Boolean(start_dt && !isNaN(start_dt.getTime()));
        const dur_raw = ref.target_duration_min;
        const total_min = Array.isArray(dur_raw) ? ((Number(dur_raw[0]) + Number(dur_raw[1])) / 2) : (Number(dur_raw) || 0);
        const max_dist = cp_list.reduce(function (mx, c) {
            const v = Number(c[unit_key] !== undefined ? c[unit_key] : c.km) || 0;
            return Math.max(mx, v);
        }, 0);
        const fmtClock = function (off_m) {
            if (!has_start) return "+" + Math.round(off_m) + "'";
            const dt = new Date(start_dt.getTime() + Math.round(off_m) * 60000);
            return String(dt.getHours()).padStart(2, "0") + ":" + String(dt.getMinutes()).padStart(2, "0");
        };
        const loop_cfg = strategy_data.recurring_loop || {};
        const native_list = Array.isArray(loop_cfg.native_timers) ? loop_cfg.native_timers : [];
        const period_min = Number(loop_cfg.period_min) || 0;
        const loop_steps = Array.isArray(loop_cfg.steps) ? loop_cfg.steps : [];
        if (native_list.length && total_min > 0) {
            native_list.forEach(function (tm, t_idx) {
                const p_min = Number(tm.period_min) || 0;
                if (p_min <= 0) return;
                for (let t_m = p_min; t_m <= total_min; t_m += p_min) {
                    const clk = fmtClock(t_m);
                    sim_items.push({ t: t_m, prio: t_idx, opt: clk + " TIMER - " + tm.garmin_label, meta: "AVVISO | " + clk + " (+" + Math.round(t_m) + "')", label: tm.garmin_label, note: "" });
                }
            });
        } else if (period_min > 0 && loop_steps.length && total_min > 0) {
            for (let base_m = 0; base_m <= total_min; base_m += period_min) {
                loop_steps.forEach(function (st) {
                    const t_m = base_m + (Number(st.offset_min) || 0);
                    if (t_m > total_min) return;
                    const clk = fmtClock(t_m);
                    sim_items.push({ t: t_m, prio: 1, opt: clk + " TIMER - " + st.garmin_label, meta: "AVVISO | " + clk + " (+" + Math.round(t_m) + "')", label: st.garmin_label, note: "" });
                });
            }
        }
        (strategy_data.clock_alarms || []).forEach(function (al) {
            const parts = String(al.local_time || "").split(":").map(Number);
            let t_m = 0;
            if (has_start && parts.length === 2 && !isNaN(parts[0]) && !isNaN(parts[1])) {
                const start_tod = start_dt.getHours() * 60 + start_dt.getMinutes();
                const al_tod = parts[0] * 60 + parts[1];
                t_m = (al_tod >= start_tod ? (al_tod - start_tod) : (1440 - start_tod + al_tod)) + (Math.max(0, Number(al.day_offset) || 0) * 1440);
            }
            sim_items.push({ t: t_m, prio: 0, opt: al.local_time + " SVEGLIA - " + al.garmin_label, meta: "SVEGLIA | " + al.local_time + " (+" + Math.round(t_m) + "')", label: al.garmin_label, note: "" });
        });
        cp_list.forEach(function (cp) {
            const d_val = Number(cp[unit_key] !== undefined ? cp[unit_key] : cp.km) || 0;
            const t_m = (max_dist > 0 && total_min > 0) ? ((d_val / max_dist) * total_min) : d_val;
            const clk = fmtClock(t_m);
            const m_txt = clk + " | " + (pre_m ? ("TRA " + pre_m + " M | ") : "") + d_val + " " + String(unit_key).toUpperCase();
            sim_items.push({ t: t_m, prio: 2, opt: clk + " " + cp.code + " (" + d_val + " " + unit_key + ") - " + cp.garmin_label, meta: m_txt, label: cp.garmin_label, note: cp.garmin_note || "" });
        });
        sim_items.sort(function (a, b) { return a.t !== b.t ? (a.t - b.t) : (a.prio - b.prio); });
        const sim_sel = body_el.querySelector("#watch-preview-select");
        const sim_title = body_el.querySelector("#watch-preview-title");
        if (sim_title && dict_data.target_device) sim_title.textContent = "Anteprima " + String(dict_data.target_device).replace(/_/g, " ");
        const drawSim = function (i) {
            const it = sim_items[i];
            if (!it) return;
            body_el.querySelector("#watch-preview-meta").textContent = it.meta;
            body_el.querySelector("#watch-preview-label").textContent = it.label;
            body_el.querySelector("#watch-preview-note").textContent = it.note;
        };
        sim_sel.innerHTML = sim_items.map(function (it, i) { return '<option value="' + i + '">' + it.opt + "</option>"; }).join("");
        sim_sel.addEventListener("change", function () { drawSim(Number(this.value) || 0); });
        drawSim(0);
        body_el.querySelector("#export-course-fit-btn").addEventListener("click", async function () {
            const msg_el = body_el.querySelector("#course-fit-export-msg");
            const file_inp = body_el.querySelector("#course-gpx-file-input");
            const gpx_file = file_inp && file_inp.files && file_inp.files.item(0);
            if (!gpx_file) { msg_el.textContent = "Seleziona prima un file .gpx."; return; }
            try {
                const gpx_text = await gpx_file.text();
                TriggerBinaryDownload(BuildFitCourseBytes(gpx_text, strategy_data, dict_data), fit_name, "application/octet-stream");
                msg_el.textContent = "File .fit esportato.";
            } catch (err) {
                msg_el.textContent = "Errore: " + err.message;
            }
        });
    } else {
        const items = Array.isArray(strategy_data.items) ? strategy_data.items : [];
        body_el.innerHTML = switcher_html + (items.length
            ? "<ul>" + items.map(function (it) { return "<li>" + it + "</li>"; }).join("") + "</ul>"
            : '<p class="pending-strategy-note">In attesa di definizione da parte del coach.</p>');
    }
    const prof_sel = body_el.querySelector("#race-strategy-profile-select");
    if (prof_sel) {
        prof_sel.addEventListener("change", function () {
            RenderRaceNutritionStrategySection(raw_strategy_data, Number(this.value) || 0);
        });
    }
    btn.onclick = function () { dlg.showModal(); };
}

function FormatExerciseDose(ex){if(ex.dose)return ex.dose;const p=new Array();if(ex.sets&&ex.reps)p.push(ex.sets+' serie &times; '+ex.reps);else if(ex.reps)p.push(ex.reps);if(ex.side_pause)p.push('pausa lati '+ex.side_pause);if(ex.rest_sec)p.push('recupero '+ex.rest_sec+' s');if(ex.est_min)p.push('~'+ex.est_min+' min');if(ex.notes)p.push(ex.notes);return p.join(' &bull; ');}function ResolveCatalogExercise(r,m){const b=(r&&r.exercise_id&&m[r.exercise_id])||{};return{name:r.prefix?(r.prefix+' '+(r.name||b.name||'')):(r.name||b.name||''),dose:FormatExerciseDose(Object.assign({},b,Object.fromEntries(Object.entries(r||{}).filter(function(kv){return kv[1]!==''&&kv[1]!==null&&kv[1]!==0;})))),load:r.load||b.load||'',cues:r.cues||b.cues||'',yt_id:r.yt_id||b.yt_id||'',yt_start:r.yt_start||b.yt_start||0,row_group:r.row_group||''};}
function RenderStrengthSection(strength_data, catalog_map) {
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

function RenderScheduleSection(schedule_data, meta_data, reminders_list) {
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
        period_banner = '<div class="schedule-period-banner"><span class="schedule-period-badge">' + mode_badge + '</span><span><strong>Finestra Temporale:</strong> ' + start_label + " &rarr; " + end_label + "</span></div>";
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
                trip_btn.style.display = "";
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
(function InitRulesModalAndRenumber() {

    function normalizeLists(root) {
        let rule_idx = 1;
        root.querySelectorAll("ul").forEach(function (ul) {
            const rows = Array.from(ul.children)
                .filter(function (li) { return li.tagName === "LI"; })
                .map(function (li) {
                    const raw = li.innerHTML.trim();
                    const m = raw.match(/^<strong>([^<]+?):?<\/strong>\s*:?\s*([\s\S]+)$/i);
                    return m
                        ? "<tr><td>" + m[1].replace(/:$/, "").replace(/^Regola\s+\d+/i, function () { return "Regola " + (rule_idx++); }) + "</td><td>" + m[2] + "</td></tr>"
                        : '<tr><td colspan="2">' + raw + "</td></tr>";
                });
            if (!rows.length) return;
            const tbl = document.createElement("table");
            tbl.innerHTML = "<tbody>" + rows.join("") + "</tbody>";
            ul.replaceWith(tbl);
        });
    }

    function collectRulesNodes() {
        const cfg = (window.TRAINING_HUB_UI && window.TRAINING_HUB_UI.rules_modal) || {};
        const pats = cfg.include_patterns || [];
        const keepRe = new RegExp(pats.join("|"), "i");
        const stripList = cfg.strip_intro_patterns || [];
        const overrides = cfg.title_overrides || {};
        const frag = document.createDocumentFragment();
        document.querySelectorAll("#section-clinical .card, #section-clinical .alert-box, #section-protocol .card, #section-protocol .alert-box").forEach(function (el) {
            const explicit = el.getAttribute("data-modal") === "rules";
            if (!explicit && (!pats.length || !keepRe.test(el.textContent || ""))) return;
            const cloned = el.cloneNode(true);
            cloned.className = "card";
            const head = cloned.querySelector(".card-title, .alert-title, strong.title");
            if (head) {
                head.className = "card-title";
                const up = (head.textContent || "").toUpperCase();
                Object.keys(overrides).forEach(function (k) {
                    if (up.indexOf(k.toUpperCase()) !== -1) head.textContent = overrides[k];
                });
                if (stripList.some(function (k) { return up.indexOf(k.toUpperCase()) !== -1; })) {
                    const intro = cloned.querySelector("p");
                    if (intro) intro.remove();
                }
            }
            normalizeLists(cloned);
            frag.appendChild(cloned);
        });
        return frag;
    }

    function setup() {
        document.querySelectorAll(".coach-hidden-section").forEach(function (s) { s.style.display = "none"; });
        let idx = 1;
        document.querySelectorAll("h2").forEach(function (h2) {
            if (h2.closest(".coach-hidden-section") || h2.offsetParent === null) return;
            h2.textContent = idx + ". " + (h2.textContent || "").replace(/^\s*\d+\.\s*/, "").trim();
            idx++;
        });
        const btn = document.getElementById("open-rules-modal-btn");
        if (!btn || document.getElementById("rules-modal")) return;
        const cfg = (window.TRAINING_HUB_UI && window.TRAINING_HUB_UI.rules_modal) || {};
        const dlg = document.createElement("dialog");
        dlg.id = "rules-modal";
        dlg.className = "rules-modal";
        dlg.innerHTML =
            '<div class="rules-modal-head"><strong>' + (cfg.title || "Regole") + "</strong>" +
            '<button type="button" class="ui-btn" id="close-rules-modal-btn">Chiudi</button></div>' +
            '<div class="rules-modal-body" id="rules-modal-body"></div>';
        document.body.appendChild(dlg);
        dlg.querySelector("#close-rules-modal-btn").addEventListener("click", function () { dlg.close(); });
        async function buildSupplementsCard() {
            const supCfg = cfg.supplements_sections;
            if (!supCfg || !Array.isArray(supCfg.groups)) return null;
            const params = new URLSearchParams(window.location.search);
            let ath = params.get("athlete") || "";
            if (!ath) {
                const idxRes = await fetch("data/athletes/index.json", { cache: "no-store" });
                const idxData = idxRes.ok ? await idxRes.json() : null;
                ath = (idxData && (idxData.default_athlete_id || (idxData.athletes && idxData.athletes[0] && idxData.athletes[0].id))) || "";
            }
            if (!ath) return null;
            try {
                const res = await fetch("data/athletes/" + encodeURIComponent(ath) + "/profile.json", { cache: "no-store" });
                if (!res.ok) return null;
                const prof = await res.json();
                const sup = prof && prof.supplements;
                if (!sup) return null;
                const rows = [];
                supCfg.groups.forEach(function (g) {
                    const key_list = Array.isArray(g.keys) ? g.keys : [g.key];
                    const list = [];
                    key_list.forEach(function (k) {
                        if (Array.isArray(sup[k])) list.push.apply(list, sup[k]);
                    });
                    if (list.length) {
                        const cell_html = g.structured !== false
                            ? list.map(function (item) {
                                const m = String(item).match(/^([^(]+?)\s*\((.+)\)$/);
                                return m
                                    ? '<div class="rules-supp-item"><strong>' + m[1].trim() + "</strong><br>" + m[2].trim() + "</div>"
                                    : '<div class="rules-supp-item">' + item + "</div>";
                            }).join("")
                            : list.join(" &bull; ");
                        rows.push("<tr><td>" + g.label + "</td><td>" + cell_html + "</td></tr>");
                    }
                });
                if (!rows.length) return null;
                return rows.join("");
            } catch (err) {
                return null;
            }
        }
        btn.addEventListener("click", async function () {
            const body = dlg.querySelector("#rules-modal-body");
            body.innerHTML = "";
            body.appendChild(collectRulesNodes());
            const supRowsHtml = await buildSupplementsCard();
            if (supRowsHtml) {
                const supCfg = cfg.supplements_sections || {};
                const targetTitle = String(supCfg.target_card_title || "").toUpperCase();
                const targetCard = Array.from(body.querySelectorAll(".card")).find(function (c) {
                    const t = c.querySelector(".card-title");
                    return t && targetTitle && (t.textContent || "").toUpperCase().indexOf(targetTitle) !== -1;
                });
                const targetBody = targetCard ? targetCard.querySelector("tbody") : null;
                if (targetBody) {
                    targetBody.insertAdjacentHTML("beforeend", supRowsHtml);
                } else {
                    const card = document.createElement("div");
                    card.className = "card";
                    card.innerHTML = '<div class="card-title">' + (supCfg.title || "Integrazione") + "</div><table><tbody>" + supRowsHtml + "</tbody></table>";
                    body.appendChild(card);
                }
            }
            dlg.showModal();
        });
    }

    window.__th_setup_plan_ui = setup;
})();
