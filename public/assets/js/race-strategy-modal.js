async function RenderRaceNutritionStrategySection(raw_strategy_data, active_idx) {
    const btn = document.getElementById("open-race-strategy-modal-btn");
    if (!btn) {
        return;
    }
    if (!raw_strategy_data) {
        btn.classList.add("is-hidden");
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
    btn.classList.remove("is-hidden");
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
        const format_range = function (v) {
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
        const has_positive_qty = function (v) { return Array.isArray(v) ? v.some(function (n) { return Number(n) > 0; }) : Number(v) > 0; };
        const format_kit_parts = function (kit_obj) {
            if (!kit_obj) return new Array();
            const out = new Array();
            if (has_positive_qty(kit_obj.water_flasks)) out.push(kit_obj.water_flasks + " " + h2o_tok);
            if (has_positive_qty(kit_obj.carb_flasks)) out.push(kit_obj.carb_flasks + " " + carb_tok);
            if (has_positive_qty(kit_obj.dry_backup_flasks)) out.push(kit_obj.dry_backup_flasks + " " + bkp_tok);
            if (has_positive_qty(kit_obj.gels)) out.push(kit_obj.gels + " " + tok("GEL"));
            if (has_positive_qty(kit_obj.salt_caps)) out.push(format_range(kit_obj.salt_caps) + " " + tok("ELECTROLYTE_CAP"));
            if (has_positive_qty(kit_obj.caffeine_doses_100mg)) out.push(kit_obj.caffeine_doses_100mg + " " + tok("CAFFEINE_CAP"));
            if (has_positive_qty(kit_obj.food_portions)) out.push(kit_obj.food_portions + " " + tok("REAL_FOOD"));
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
            if (b && has_positive_qty(b.gels)) b_parts.push(b.gels + " " + tok("GEL"));
            if (b && has_positive_qty(b.drink_halves)) b_parts.push(b.drink_halves + "x " + tok("CARB_MIX_HALF"));
            if (b && has_positive_qty(b.salt_caps)) b_parts.push(format_range(b.salt_caps) + " " + tok("ELECTROLYTE_CAP"));
            if (b && b.alarm_refs && b.alarm_refs.length) b_parts.push(b.alarm_refs.join(", "));
            const b_txt = b_parts.length ? "<br><span>Durante la tratta" + seg_lbl + ": " + b_parts.join(" &bull; ") + "</span>" : "";
            const dk_parts = format_kit_parts(cp.dropbag_kit);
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
        const sk_parts = format_kit_parts(strategy_data.start_kit);
        if (sk_parts.length) {
            kit_lines.push('<p class="setup-kit-line">START: ' + sk_parts.join(" &bull; ") + "</p>");
        }
        cp_list.forEach(function (cp) {
            const bag_parts = format_kit_parts(cp.dropbag_kit);
            if (bag_parts.length) {
                kit_lines.push('<p class="setup-kit-line">DROPBAG (' + cp.code + "): " + bag_parts.join(" &bull; ") + "</p>");
            }
        });
        const off_note = kit_lines.join("") + (loop_obj.disable_generic_nutrition_alerts
            ? '<p class="setup-off-alert">Disattivare avvisi automatici Mangia / Bevi</p>'
            : "");
        const setup_alert_html = setup_rows.length
            ? '<div class="alert-box"><div class="alert-title">Setup Manuale Pre-Gara</div>' +
              '<table class="app-modal-table"><thead><tr><th>Tipo</th><th>Quando</th><th>Etichetta</th></tr></thead><tbody>' +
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
        const fmt_clock = function (off_m) {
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
                    const clk = fmt_clock(t_m);
                    sim_items.push({ t: t_m, prio: t_idx, opt: clk + " TIMER - " + tm.garmin_label, meta: "AVVISO | " + clk + " (+" + Math.round(t_m) + "')", label: tm.garmin_label, note: "" });
                }
            });
        } else if (period_min > 0 && loop_steps.length && total_min > 0) {
            for (let base_m = 0; base_m <= total_min; base_m += period_min) {
                loop_steps.forEach(function (st) {
                    const t_m = base_m + (Number(st.offset_min) || 0);
                    if (t_m > total_min) return;
                    const clk = fmt_clock(t_m);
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
            const clk = fmt_clock(t_m);
            const m_txt = clk + " | " + (pre_m ? ("TRA " + pre_m + " M | ") : "") + d_val + " " + String(unit_key).toUpperCase();
            sim_items.push({ t: t_m, prio: 2, opt: clk + " " + cp.code + " (" + d_val + " " + unit_key + ") - " + cp.garmin_label, meta: m_txt, label: cp.garmin_label, note: cp.garmin_note || "" });
        });
        sim_items.sort(function (a, b) { return a.t !== b.t ? (a.t - b.t) : (a.prio - b.prio); });
        const sim_sel = body_el.querySelector("#watch-preview-select");
        const sim_title = body_el.querySelector("#watch-preview-title");
        if (sim_title && dict_data.target_device) sim_title.textContent = "Anteprima " + String(dict_data.target_device).replace(/_/g, " ");
        const draw_sim = function (i) {
            const it = sim_items[i];
            if (!it) return;
            body_el.querySelector("#watch-preview-meta").textContent = it.meta;
            body_el.querySelector("#watch-preview-label").textContent = it.label;
            body_el.querySelector("#watch-preview-note").textContent = it.note;
        };
        sim_sel.innerHTML = sim_items.map(function (it, i) { return '<option value="' + i + '">' + it.opt + "</option>"; }).join("");
        sim_sel.addEventListener("change", function () { draw_sim(Number(this.value) || 0); });
        draw_sim(0);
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
