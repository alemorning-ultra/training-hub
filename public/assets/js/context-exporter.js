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
    const sec3_match = rules_md.match(/8\. \*\*Standard Esecuzione Esercizi Unilaterali[\s\S]*?(?=\n## 4\.)/);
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
    const rules_md = await FetchOptionalText("../docs/architecture-and-rules.md");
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
            architecture_md: "docs/architecture-and-rules.md"
        },
        directives_and_rules: ExtractCoachRulesFromMarkdown(rules_md),
        profile: profile_data,
        plan_meta: plan_data.meta || null,
        clinical_protocol: plan_data.clinical || null,
        operational_protocol: plan_data.protocol || null,
        nutrition_tables: (plan_data.nutrition && plan_data.nutrition.tables) ? plan_data.nutrition.tables : [],
        project_config: await FetchOptionalJson("data/project-config.json"),
        race_strategy_dictionary: await FetchOptionalJson("data/race-strategy-dictionary.v1.json"),
        race_nutrition_strategy: plan_data.race_nutrition_strategy || null,
        strength_routines: (plan_data.strength && plan_data.strength.routines) ? plan_data.strength.routines : [],
        active_schedule_weeks: SelectActiveScheduleWindow(all_weeks, now_parts.iso_date),
        today_schedule_row: today_summary,
        reminders: Array.isArray(plan_data.reminders) ? plan_data.reminders : [],
        recent_daily_logs: (plan_data.daily_logs || []).slice(-7)
    };

    const slug_prefix = athlete_id;
    TriggerJsonFileDownload(payload, slug_prefix + "-plan-context-" + now_parts.file_date + ".json");
}

async function ExportDevContext(athlete_id) {
    const now_parts = FormatExportDateParts(new Date());
    const [rules_md, athletes_idx, profile_data, races_data, tpl_plan, tpl_prof, tpl_races] = await Promise.all([
        FetchOptionalText("../docs/architecture-and-rules.md"),
        FetchOptionalJson("data/athletes/index.json"),
        FetchOptionalJson("data/athletes/" + athlete_id + "/profile.json"),
        FetchOptionalJson("data/athletes/" + athlete_id + "/races-history.json"),
        FetchOptionalJson("../docs/templates/plan-template.json"),
        FetchOptionalJson("../docs/templates/profile-template.json"),
        FetchOptionalJson("../docs/templates/races-history-template.json")
    ]);

    const payload = {
        context_version: "training-hub-dev-context-v4",
        context_type: "dev",
        exported_date: now_parts.iso_date,
        exported_at: now_parts.iso_timestamp,
        athlete_id: athlete_id,
        project_paths: {
            root_dir: "training-hub",
            index_html: "public/index.html",
            plan_html: "public/plan.html",
            trip_html: "public/trip.html",
            trip_loader_js: "public/assets/js/trip-loader.js",
            theme_css: "public/assets/css/theme.css",
            dashboard_css: "public/assets/css/dashboard.css",
            training_plan_css: "public/assets/css/training-plan.css",
            dashboard_loader_js: "public/assets/js/dashboard-loader.js",
            sync_project_py: "scripts/sync-project.py",
            plan_loader_js: "public/assets/js/plan-loader.js",
            fit_workout_encoder_js: "public/assets/js/fit-workout-encoder.js",
            project_config_json: "public/data/project-config.json",
            race_strategy_dictionary_json: "public/data/race-strategy-dictionary.v1.json",
            context_exporter_js: "public/assets/js/context-exporter.js",
            profile_json: "public/data/athletes/" + athlete_id + "/profile.json",
            races_history_json: "public/data/athletes/" + athlete_id + "/races-history.json",
            architecture_md: "docs/architecture-and-rules.md"
        },
        architecture_and_rules_md: rules_md,
        templates: {
            plan_template: tpl_plan,
            profile_template: tpl_prof,
            races_history_template: tpl_races
        },
        athletes_index: athletes_idx,
        profile: profile_data,
        races_history: races_data
    };

    const slug_prefix = athlete_id;
    TriggerJsonFileDownload(payload, slug_prefix + "-dev-context-" + now_parts.file_date + ".json");
}
