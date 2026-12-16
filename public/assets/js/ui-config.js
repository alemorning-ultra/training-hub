window.TRAINING_HUB_UI = {
    "version": "20261217aj",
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
    }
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
