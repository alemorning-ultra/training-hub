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
