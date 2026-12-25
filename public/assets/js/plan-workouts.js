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
