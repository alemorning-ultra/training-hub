// Modulo condiviso per esportazione contesto AI (Modalita Coach Piano vs Modalita Sviluppo)

function FormatExportDateParts(now_date) {
    const dd = String(now_date.getDate()).padStart(2, "0");
    const mm = String(now_date.getMonth() + 1).padStart(2, "0");
    const yyyy = now_date.getFullYear();
    const hh = String(now_date.getHours()).padStart(2, "0");
    const min = String(now_date.getMinutes()).padStart(2, "0");
    const ss = String(now_date.getSeconds()).padStart(2, "0");
    return {
        file_date: dd + "-" + mm + "-" + yyyy,
        iso_date: window.TrainingHubUI ? window.TrainingHubUI.GetLocalIsoDate(now_date) : (yyyy + "-" + mm + "-" + dd),
        iso_timestamp: yyyy + "-" + mm + "-" + dd + "T" + hh + ":" + min + ":" + ss
    };
}

function ExtractCoachRulesFromMarkdown(rules_md) {
    if (!rules_md) return null;
    const inv_match = rules_md.match(/<INVARIANT_DIRECTIVES>[\s\S]*?<\/INVARIANT_DIRECTIVES>/);
    const sec3_match = rules_md.match(/8\. \*\*Standard Esecuzione Esercizi Unilaterali[\s\S]*?(?=\n11\. \*\*Guide Trasferta Condivisibili|\n## 4\.)/);
    const sec4_match = rules_md.match(/## 4\. Direttive AI Tassative[\s\S]*?(?=\n## 5\.|$)/);
    return [
        inv_match ? inv_match[0].trim() : "",
        sec3_match ? sec3_match[0].trim() : "",
        sec4_match ? sec4_match[0].trim() : ""
    ].filter(Boolean).join("\n\n");
}

function SelectActiveScheduleWindow(weeks_list, today_iso) {
    if (!Array.isArray(weeks_list) || !weeks_list.length) return [];
    let current_idx = -1;
    for (let w = 0; w < weeks_list.length; w++) {
        const days = weeks_list[w].days || [];
        if (days.some(function (d) { return d.iso_date === today_iso; })) {
            current_idx = w;
            break;
        }
    }
    if (current_idx === -1) {
        const last_wk = weeks_list[weeks_list.length - 1];
        const last_days = (last_wk && last_wk.days) || [];
        const last_iso = last_days.length ? last_days[last_days.length - 1].iso_date : "";
        return (last_iso && today_iso > last_iso) ? weeks_list.slice(-3) : weeks_list.slice(0, 3);
    }
    const start_idx = Math.max(0, current_idx - 1);
    const end_idx = Math.min(weeks_list.length, current_idx + 2);
    return weeks_list.slice(start_idx, end_idx);
}

async function FetchOptionalText(url) {
    try {
        const res = await fetch(url);
        return res.ok ? await res.text() : null;
    } catch (e) {
        return null;
    }
}

async function FetchOptionalJson(url) {
    try {
        const res = await fetch(url);
        return res.ok ? await res.json() : null;
    } catch (e) {
        return null;
    }
}

function TriggerJsonFileDownload(payload_obj, file_name) {
    const json_str = JSON.stringify(payload_obj, null, 4) + "\n";
    const blob = new Blob([json_str], { type: "application/json;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = file_name;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
}

async function ExportPlanContext(athlete_id, season_year, race_slug, plan_data) {
    const now_parts = FormatExportDateParts(new Date());
    const profile_data = await FetchOptionalJson("data/athletes/" + athlete_id + "/profile.json");
    const coach_boot = await FetchOptionalJson("data/coach-bootstrap.json");
    const today_row = document.getElementById("today-workout");
    const today_summary = today_row ? today_row.innerText.replace(/\s+/g, " ").trim() : "N/D";
    const all_weeks = (plan_data.schedule && plan_data.schedule.weeks) ? plan_data.schedule.weeks : [];

    const payload = {
        context_version: "training-hub-plan-context-v4",
        context_type: "coach",
        exported_date: now_parts.iso_date,
        exported_at: now_parts.iso_timestamp,
        athlete_id: athlete_id,
        season_year: season_year,
        race_slug: race_slug,
        project_paths: {
            root_dir: "training-hub",
            profile_json: "public/data/athletes/" + athlete_id + "/profile.json",
            race_json: "public/data/athletes/" + athlete_id + "/" + season_year + "/" + race_slug + ".json",
            project_config_json: "public/data/project-config.json",
            race_strategy_dictionary_json: "public/data/race-strategy-dictionary.v1.json",
            exercise_catalog_json: "public/data/exercise-catalog.json",
            architecture_md: "docs/architecture-and-rules.md"
        },
        directives_and_rules: (coach_boot && coach_boot.directives_and_rules) || null,
        repo_tree_index: (coach_boot && Array.isArray(coach_boot.repo_tree_index)) ? coach_boot.repo_tree_index : [],
        profile: profile_data,
        plan_meta: plan_data.meta || null,
        clinical_protocol: plan_data.clinical || null,
        operational_protocol: plan_data.protocol || null,
        nutrition_tables: (plan_data.nutrition && plan_data.nutrition.tables) ? plan_data.nutrition.tables : [],
        project_config: await FetchOptionalJson("data/project-config.json"),
        race_strategy_dictionary: await FetchOptionalJson("data/race-strategy-dictionary.v1.json"),
        race_nutrition_strategy: plan_data.race_nutrition_strategy || null,
        exercise_catalog: await FetchOptionalJson((window.TRAINING_HUB_UI && window.TRAINING_HUB_UI.exercise_catalog_path) || "data/exercise-catalog.json"),
        strength_routines: (plan_data.strength && plan_data.strength.routines) ? plan_data.strength.routines : [],
        active_schedule_weeks: SelectActiveScheduleWindow(all_weeks, now_parts.iso_date),
        effective_prescription_source: "clinical_gate_overrides_schedule",
        today_schedule_row: today_summary,
        reminders: Array.isArray(plan_data.reminders) ? plan_data.reminders : [],
        recent_daily_logs: (plan_data.daily_logs || []).slice(-7)
    };

    const slug_prefix = athlete_id;
    TriggerJsonFileDownload(payload, "training-hub-plan-context-" + slug_prefix + "-" + now_parts.file_date + ".json");
}

async function ExportDevContext() {
    const raw_bundle = await FetchOptionalText("data/training-hub-dev-context.txt");
    if (!raw_bundle) throw new Error("Bundle dev non trovato: data/training-hub-dev-context.txt");
    const blob = new Blob([raw_bundle], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "training-hub-dev-context.txt";
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
}
