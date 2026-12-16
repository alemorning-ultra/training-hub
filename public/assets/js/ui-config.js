window.TRAINING_HUB_UI = {
    "version": "20261217bi",
    "races_page_size": 20,
    "pb_fields": [
        {
            "key": "5k_road",
            "alt": "5k",
            "label": "5K"
        },
        {
            "key": "10k_road",
            "alt": "10k",
            "label": "10K"
        },
        {
            "key": "half_marathon",
            "alt": "",
            "label": "HM"
        },
        {
            "key": "marathon",
            "alt": "",
            "label": "M"
        }
    ],
    "coach_only_block_titles": [
        "STATO CLINICO & DIAGNOSTICO"
    ],
    "export_labels": {
        "dev": "Scarica Contesto Dev",
        "plan": "Scarica Contesto Plan"
    },
    "button_selector": "button, a.btn, a.plan-nav-btn, a.jump-pill, a.back-to-schedule-btn, a.back-to-top-btn, a.yt-btn",
    "rules_modal": {
        "title": "Regole & Integrazione",
        "include_patterns": [
            "REGOLA\\s*\\d+",
            "INTEGRAZION",
            "INTEGRATOR",
            "SEMAFORO",
            "PRELIEVO",
            "ESAMI",
            "REGOLE SALTI"
        ],
        "strip_intro_patterns": [],
        "title_overrides": {},
        "supplements_sections": {
            "title": "Integrazione Attuale & Sospesa",
            "groups": [
                {
                    "key": "keep",
                    "label": "Mantenuti"
                },
                {
                    "key": "targeted",
                    "label": "Mirati"
                },
                {
                    "key": "cut",
                    "label": "Sospesi / Non necessari"
                }
            ],
            "target_card_title": "Regole Cliniche & Nutrizionali"
        }
    },
    "race_enum_labels": {
        "effort_type": {
            "competitive_max": "Gara tirata (massimale)",
            "pacer_duty": "Servizio pacer / scopa",
            "non_competitive": "Non competitiva",
            "social_companion": "Accompagnamento / non competitiva",
            "dnf": "Ritiro (DNF)",
            "dns": "Non partito (DNS)"
        },
        "outcome_category": {
            "completed": "Completata (Finisher)",
            "muscular_tendon_injury": "Infortunio muscolo / tendine",
            "ankle_sprain": "Distorsione caviglia",
            "hip_iliopsoas_flareup": "Infiammazione anca / ileopsoas",
            "iron_depletion": "Deplezione ferro / emoglobina",
            "viral_gi_distress": "Disturbo gastrointestinale / virale",
            "mental_saturation": "Stop volontario / saturazione"
        },
        "prize_scope": {
            "overall": "Assoluta",
            "category": "Categoria"
        }
    },
    "effort_model": {
        "lookback_days": 90,
        "d_plus_per_km_equiv": 100.0,
        "eligible_trend_efforts": [
            "competitive_max"
        ],
        "detraining_steps": [
            {
                "min_gap_days": 14,
                "factor": 1.05
            },
            {
                "min_gap_days": 21,
                "factor": 1.08
            },
            {
                "min_gap_days": 28,
                "factor": 1.12
            }
        ],
        "active_pain_factor": 1.05,
        "labels": [
            {
                "min": 1.03,
                "label": "Oltre soglia del periodo"
            },
            {
                "min": 0.95,
                "label": "Vicino alla soglia del periodo"
            },
            {
                "min": 0.85,
                "label": "Sforzo medio-alto controllato"
            },
            {
                "min": 0.0,
                "label": "Sforzo aerobico / gestito"
            }
        ]
    }
};

window.TrainingHubUI = {
    IsCoachOnlyBlock: function (block) {
        if (!block) return false;
        if (block.audience === "coach") return true;
        if (block.audience === "athlete") return false;
        const up = String(block.title || "").toUpperCase();
        return window.TRAINING_HUB_UI.coach_only_block_titles.some(function (t) {
            return up.indexOf(t) !== -1;
        });
    },
    FormatEnumLabel: function (group, val) {
        if (val === null || val === undefined || val === "") return "";
        const raw = String(val);
        const all = (window.TRAINING_HUB_UI && window.TRAINING_HUB_UI.race_enum_labels) || {};
        const dict = all[group] || {};
        if (dict[raw]) return dict[raw];
        const clean = raw.replace(/_/g, " ");
        return clean.charAt(0).toUpperCase() + clean.slice(1);
    },
    FormatRelativeEffort: function (val, thr_pace) {
        if (val === null || val === undefined || isNaN(Number(val))) return "";
        const num = Number(val);
        const model = (window.TRAINING_HUB_UI && window.TRAINING_HUB_UI.effort_model) || {};
        const bands = Array.isArray(model.labels) ? model.labels.slice().sort(function (a, b) { return Number(b.min) - Number(a.min); }) : [];
        let desc = "Sforzo relativo";
        for (let i = 0; i < bands.length; i++) {
            if (num >= Number(bands[i].min)) {
                desc = bands[i].label;
                break;
            }
        }
        const thr_txt = thr_pace ? " (soglia stimata pre-gara: " + thr_pace + "/km)" : "";
        return desc + " — indice " + num.toFixed(2) + thr_txt;
    },
    FormatRoadPbs: function (pbs) {
        if (!pbs) return "";
        const items = [];
        window.TRAINING_HUB_UI.pb_fields.forEach(function (f) {
            const raw = pbs[f.key] || (f.alt ? pbs[f.alt] : "");
            if (raw) items.push(f.label + ": " + String(raw).split(" ")[0]);
        });
        return items.join(" &bull; ");
    },
    BindButtonHover: function () {
        if (window.__th_hover_bound) return;
        window.__th_hover_bound = true;
        const sel = window.TRAINING_HUB_UI.button_selector;
        let activeEl = null;
        document.addEventListener("pointermove", function (e) {
            if (e.pointerType !== "mouse") return;
            const hit = e.target.closest(sel);
            if (hit === activeEl) return;
            if (activeEl) activeEl.classList.remove("btn-hover-on");
            activeEl = (hit && !hit.disabled) ? hit : null;
            if (activeEl) activeEl.classList.add("btn-hover-on");
        }, true);
        document.addEventListener("mouseleave", function () {
            if (activeEl) { activeEl.classList.remove("btn-hover-on"); activeEl = null; }
        });
    },
    BindModalGuard: function () {
        if (window.__th_modal_guard_bound) return;
        window.__th_modal_guard_bound = true;
        document.addEventListener("cancel", function (e) {
            if (e.target && e.target.tagName === "DIALOG") e.preventDefault();
        }, true);
    }
};
window.TrainingHubUI.BindButtonHover();
window.TrainingHubUI.BindModalGuard();
