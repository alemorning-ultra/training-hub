window.TRAINING_HUB_UI = {
    "version": "20261223bj",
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
        "dev": "↓ Contesto Dev",
        "plan": "↓ Contesto Plan"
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
        "strip_intro_patterns": [
            "Regole Cliniche & Nutrizionali"
        ],
        "title_overrides": {},
        "supplements_sections": {
            "title": "Integrazione Attuale & Sospesa",
            "groups": [
                {
                    "keys": [
                        "keep",
                        "targeted"
                    ],
                    "label": "Attivi & Dosaggio die"
                },
                {
                    "key": "optional",
                    "label": "Opzionali"
                },
                {
                    "key": "cut",
                    "label": "Sospesi / Non necessari",
                    "structured": false
                }
            ],
            "target_card_title": "Regole Cliniche & Nutrizionali"
        }
    },
    "race_enum_labels": {
        "effort_type": {
            "competitive_max": "Gara (ritmo massimale)",
            "training_controlled": "Allenamento (ritmo gestito)",
            "pacer_duty": "Pacer / scopa",
            "social_companion": "Accompagnatore"
        },
        "prize_scope": {
            "overall": "Assoluta",
            "category": "Categoria"
        },
        "terrain_grade": {
            "road": "Strada / asfalto",
            "urban_trail": "Urban trail (asfalto / scale)",
            "cross": "Cross / campestre",
            "flow_trail": "Trail scorrevole",
            "mixed_trail": "Trail misto",
            "technical_trail": "Trail tecnico",
            "extreme_sky": "Sky / alta tecnicità"
        },
        "event_format": {
            "competitive": "Gara competitiva",
            "non_competitive": "Manifestazione non competitiva"
        },
        "plan_status": {
            "active": "In Corso",
            "planned": "Programmato",
            "archived": "Archivio"
        },
        "finish_status": {
            "finished": "Completata (Finisher)",
            "dnf": "Ritiro (DNF)",
            "dns": "Non partito (DNS)"
        },
        "issue_onset": {
            "pre_race": "Problema attivo alla partenza",
            "in_race": "Spuntato durante la gara",
            "declining": "In calo / peggioramento",
            "post_recovery": "In recupero / valori in risalita",
            "other": "Altro / aggiungi nuovo"
        },
        "injury_zone": {
            "hip_iliopsoas": "Anca / ileopsoas",
            "calf_achilles": "Polpaccio / soleo / Achille",
            "knee_itb": "Ginocchio / bandelletta ITB",
            "ankle_foot": "Caviglia / piede",
            "hamstring_quad": "Coscia (femorale / quadricipite)",
            "low_back_pelvis": "Zona lombare / bacino",
            "systemic_iron": "Ferro / emoglobina",
            "systemic_gi": "Stomaco / intestino / virale",
            "systemic_mental": "Testa / saturazione mentale",
            "other": "Altro / aggiungi nuovo"
        },
        "race_anomalies": {
            "course_issue": "Errore di percorso / km extra",
            "rescue_stop": "Fermata per soccorso",
            "pacing_experience": "Prima esperienza / gestione ritmo",
            "other": "Altro / aggiungi nuovo"
        },
        "discipline": {
            "run": "Corsa",
            "trail_run": "Trail",
            "swim": "Nuoto",
            "bike": "Bici",
            "duathlon": "Duathlon",
            "triathlon": "Triathlon"
        },
        "leg_sport": {
            "run": "Corsa (strada)",
            "trail_run": "Trail",
            "swim": "Nuoto",
            "ride": "Bici"
        }
    },
    "effort_model": {
        "lookback_days": 90,
        "reference_km": 10.0,
        "fatigue_exponent": 1.06,
        "d_plus_per_km_equiv": 130.0,
        "trail_grade_threshold_m_per_km": 25.0,
        "trail_terrain_factor": 1.0,
        "trend_percentile": 0.5,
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
        ],
        "terrain_factors": {
            "road": 1.0,
            "urban_trail": 1.01,
            "cross": 1.05,
            "flow_trail": 1.03,
            "mixed_trail": 1.06,
            "technical_trail": 1.12,
            "extreme_sky": 1.18
        },
        "series_max_km_delta_ratio": 0.15,
        "domain_groups": {
            "road": [
                "road",
                "urban_trail"
            ],
            "offroad": [
                "cross",
                "flow_trail",
                "mixed_trail",
                "technical_trail",
                "extreme_sky"
            ]
        },
        "default_terrain_grade": "road",
        "default_discipline": "run",
        "discipline_sports": {
            "run": [
                "run",
                "trail_run"
            ],
            "trail_run": [
                "trail_run",
                "run"
            ],
            "swim": [
                "swim"
            ],
            "bike": [
                "ride",
                "virtual_ride"
            ],
            "duathlon": [
                "swim",
                "run",
                "trail_run",
                "ride",
                "virtual_ride"
            ],
            "triathlon": [
                "swim",
                "run",
                "trail_run",
                "ride",
                "virtual_ride"
            ]
        }
    },
    "category_badges": {
        "default_class": "badge-default",
        "default_href": "#section-strength",
        "rules": [
            {
                "match": "GYM-A1",
                "badge_class": "badge-gym",
                "href": "#routine-0"
            },
            {
                "match": "GYM-B1",
                "badge_class": "badge-gym",
                "href": "#routine-1"
            },
            {
                "match": "GYM-B2",
                "badge_class": "badge-gym",
                "href": "#routine-2"
            },
            {
                "match": "RIPIEGO ANCA",
                "badge_class": "badge-ripiego-hip",
                "href": "#ex-ripiego-anca"
            },
            {
                "match": "RIPIEGO GAMBE",
                "badge_class": "badge-ripiego-legs",
                "href": "#ex-ripiego-gambe"
            },
            {
                "match": "RIPIEGO UPPER 1",
                "badge_class": "badge-ripiego-upper",
                "href": "#ex-ripiego-upper-1"
            },
            {
                "match": "RIPIEGO UPPER 2",
                "badge_class": "badge-ripiego-upper",
                "href": "#ex-ripiego-upper-2"
            },
            {
                "match": "RIPIEGO UPPER",
                "badge_class": "badge-ripiego-upper",
                "href": "#ex-ripiego-upper-1"
            },
            {
                "match": "RIPIEGO MOB",
                "badge_class": "badge-mob",
                "href": "#ex-ripiego-mob"
            },
            {
                "match": "RIPIEGO",
                "badge_class": "badge-ripiego-hip",
                "href": "#section-strength"
            },
            {
                "match": "ANKLE",
                "badge_class": "badge-ankle",
                "href": "#ex-ankle-pro"
            },
            {
                "match": "CORE",
                "badge_class": "badge-core",
                "href": "#ex-core-10"
            },
            {
                "match": "MOB",
                "badge_class": "badge-mob",
                "href": "#ex-mob-10"
            },
            {
                "match": "UPPER 2",
                "badge_class": "badge-upper",
                "href": "#ex-upper-2"
            },
            {
                "match": "UPPER",
                "badge_class": "badge-upper",
                "href": "#ex-upper-1"
            },
            {
                "match": "GYM",
                "badge_class": "badge-gym",
                "href": "#section-strength"
            }
        ],
        "today_anchor_order": [
            "GYM-A1",
            "GYM-B1",
            "GYM-B2",
            "ANKLE",
            "UPPER 2",
            "UPPER",
            "MOB",
            "CORE"
        ]
    },
    "nutrition_meal_columns": [
        {
            "label": "Colazione",
            "width": "18%"
        },
        {
            "label": "Metà Mattina",
            "width": "16%"
        },
        {
            "label": "Pranzo",
            "width": "20%"
        },
        {
            "label": "Merenda",
            "width": "14%"
        },
        {
            "label": "Cena",
            "width": "22%"
        }
    ],
    "reminder_defaults": {
        "blood_test_label": "controllo ematico programmato",
        "page_size": 10,
        "ticker_heading": "Da fare",
        "open_all_label": "Tutti",
        "modal_title": "Promemoria",
        "categories": {
            "health": "Salute",
            "nutrition": "Nutrizione Gara",
            "trip_personal": "Viaggio (Personale)",
            "trip_team": "Viaggio (Squadra)",
            "garmin": "Garmin CSV",
            "races": "Archivio Gare",
            "wellness": "Wellness Garmin"
        },
        "labels": {
            "test_by_prefix": "Test entro ",
            "to_buy": "Da acquistare",
            "race_prefix": "Gara ",
            "garmin_sync_title": "Esportare CSV attivita da Garmin Connect",
            "garmin_until_prefix": "Attivita fino al ",
            "garmin_last_prefix": "Ultimo import: ",
            "missing_core_prefix": "Dati principali mancanti: ",
            "close": "Chiudi",
            "prev": "← Prec",
            "next": "Succ →",
            "page_prefix": "Pag. ",
            "from_prefix": "Dal ",
            "due_prefix": " • Entro ",
            "local_checked_pending_db": "Spuntato in locale • Da confermare nel DB",
            "wellness_sync_title": "Richiedere export DI_CONNECT Garmin per sonno, HRV e RHR",
            "wellness_until_prefix": "Attivita fino al ",
            "wellness_last_prefix": "Ultimo import: ",
            "garmin_howto_prefix": " • Apri https://connect.garmin.com/modern/activities -> scorri fino a prima del ",
            "garmin_howto_suffix": " -> Esporta CSV -> lancia: py scripts/import-garmin-activities.py <file.csv> <athlete_id>",
            "wellness_howto_prefix": " • Apri https://www.garmin.com/account/datamanagement/exportdata/ -> Export Your Data -> Request Data Export -> tieni solo DI_CONNECT/DI-Connect-Wellness e DI_CONNECT/DI-Connect-Aggregator (da ",
            "wellness_howto_suffix": ") -> lancia: py scripts/import-garmin-wellness.py <percorso_DI_CONNECT> <athlete_id>"
        },
        "workouts_sync_max_age_days": 14,
        "wellness_sync_max_age_days": 45,
        "page_size_mobile": 10,
        "page_size_desktop": 20
    },
    "completeness_rules": {
        "exempt_efforts": [
            "pacer_duty"
        ],
        "core_fields": [
            "actual_km",
            "best_time_str",
            "avg_pace",
            "pos_overall"
        ],
        "secondary_fields": [
            "pos_category",
            "elevation_d_plus_m",
            "avg_hr_bpm"
        ],
        "partial_fields": [
            "actual_km",
            "best_time_str",
            "elevation_d_plus_m",
            "avg_hr_bpm"
        ],
        "prize_is_axiom": true,
        "optional_telemetry_efforts": [
            "dnf",
            "dns"
        ],
        "skip_secondary_by_prize_scope": {
            "overall": [
                "pos_category"
            ]
        },
        "exempt_finish_statuses": [
            "dnf",
            "dns"
        ]
    },
    "schedule_tokens": {
        "stop_markers": [
            "STOP TOTALE"
        ],
        "fallback_prefix": "RIPIEGO_",
        "diet_default_table": "Tabella A",
        "diet_secondary_table": "Tabella B",
        "diet_carboload_table": "Tabella C",
        "diet_carboload_weekdays": [
            "gioved",
            "venerd"
        ],
        "rest_prefixes": [
            "Riposo"
        ],
        "non_run_markers": [
            "rulli agilita pura"
        ],
        "optional_alt_marker": "(o ",
        "optional_non_run_terms": [
            "rulli"
        ]
    },
    "subtitle_strip_patterns": [
        "\\b\\d+(?:[.,]\\d+)?\\s*(?:km|m\\s*d\\+)\\b",
        "^(?:atleta:|revisione\\s+v\\d+|bozza\\b|start\\b)"
    ],
    "trip_privacy_strip_fields": [
        "pnr",
        "booking_code",
        "exact_address",
        "passport_no",
        "phone_private"
    ],
    "repo_tree_roles": [
        {
            "pattern": "public/data/athletes/*/profile.json",
            "role": "Profilo atleta, PB, zone, scarpe, integratori, clinical_gate e piani"
        },
        {
            "pattern": "public/data/athletes/*/races-history.json",
            "role": "Storico gare completo, metriche sforzo e dataset ML"
        },
        {
            "pattern": "public/data/athletes/*/*/*-trip.json",
            "role": "Guida trasferta pubblica condivisibile e spese"
        },
        {
            "pattern": "public/data/athletes/*/*/*.json",
            "role": "Piano di preparazione completo (schede, diete, calendario, daily_logs, strategia gara)"
        },
        {
            "pattern": "public/data/project-config.json",
            "role": "Configurazione centrale UI, enum, badge, privacy e ruoli file"
        },
        {
            "pattern": "public/data/race-strategy-dictionary.v1.json",
            "role": "Dizionario globale strategia nutrizionale gara e vincoli COURSE .fit"
        },
        {
            "pattern": "public/assets/css/*.css",
            "role": "Fogli di stile tema condiviso, dashboard e vista piano/trasferta"
        },
        {
            "pattern": "public/assets/js/*.js",
            "role": "Moduli runtime JavaScript frontend"
        },
        {
            "pattern": "public/assets/img/*",
            "role": "Emblemi vettoriali SVG originali dei piani"
        },
        {
            "pattern": "public/*.html",
            "role": "Pagine web statiche (dashboard, piano, report, trasferta)"
        },
        {
            "pattern": "docs/templates/*",
            "role": "Template canonici JSON e direttive AI"
        },
        {
            "pattern": "docs/architecture-and-rules.md",
            "role": "Architettura tecnica, regole AI e direttive cliniche"
        },
        {
            "pattern": "scripts/*",
            "role": "Script Python di validazione, sincronizzazione e packaging"
        },
        {
            "pattern": "public/data/exercise-catalog.json",
            "role": "Catalogo astratto riusabile esercizi forza, core e mobilita"
        },
        {
            "pattern": "public/data/athletes/*/wellness-history.json",
            "role": "Storico giornaliero sonno, HRV, SpO2, FC a riposo ed eta fitness zero-PII"
        }
    ],
    "race_form_info_help": "1. Scegli la disciplina: il modulo mostra solo i campi utili a quello sport. 2. Su Corsa e Trail scegli il fondo fisico reale: Strada anche con salite asfaltate; Cross / campestre per prati, fettucciati e sterrati parchi o lagunari anche pianeggianti; Trail o Sky per sentieri sterrati, singletrack e roccia. 3. Su Duathlon (almeno 2 discipline distinte) e Triathlon (almeno 3 discipline distinte) compila le frazioni in qualsiasi ordine con km e tempo obbligatori.",
    "exercise_catalog_path": "data/exercise-catalog.json",
    "recovery_model": {
        "baseline_days": 30,
        "min_baseline_obs": 10,
        "min_stop_days": 4,
        "pre_window_days": 5,
        "bridge_gap_days": 1,
        "rhr_alert_delta_bpm": 1.5,
        "fast_pace_max_sec": 260,
        "steep_grade_min_m_per_km": 35,
        "clinical_markers": {
            "steep_trigger_km_14d": 50,
            "fast_trigger_km_14d": 20,
            "post_overload_km_5d": 30,
            "hrv_drop_alert_ms": -1.5,
            "sleep_min_hours": 7.0,
            "hrv_out_of_band_max_ratio": 0.35,
            "between_overload_km": 40,
            "between_overload_dplus_m": 600,
            "carry_min_km": 5,
            "carry_min_dplus_m": 300,
            "dense_races_30d": 4
        },
        "clinical_texts": {
            "steep": "Salite ripide prima della gara|{n} {lbl} su {tot} esordi pre-gara con almeno {thr} km in 14 giorni|Riduci il dislivello ripido nelle ultime 2 settimane.",
            "fast": "Corsa veloce prima della gara|{n} {lbl} su {tot} esordi pre-gara con almeno {thr} km in 14 giorni|Limita i tratti svelti vicino alla gara.",
            "post": "Troppa corsa subito dopo|{n} {lbl} su {tot} esordi pre-gara con almeno {thr} km in 5 giorni|Inserisci 4-5 giorni leggeri dopo lo sforzo duro.",
            "autonomic": "Recupero lento nei 5 giorni dopo|{n} {lbl} su {tot} esordi pre-gara con HRV sotto {h} ms o battiti +{r}|Aspetta che HRV e battiti rientrino prima di spingere.",
            "sleep": "Sonno medio corto|{v} ore a notte (obiettivo {thr} ore)|Anticipa di 20-30 minuti l'orario in cui vai a letto.",
            "oob": "HRV spesso fuori fascia|{pct}% delle notti (limite {max_pct}%)|Alterna settimane di carico a scarichi veri.",
            "systemic": "Fattori non muscolari|{items}|Considerali insieme al carico prima di spingere.",
            "clear": "Tutti gli indicatori rientrano nei valori attesi per il periodo selezionato.",
            "support": "Forza e mobilità sotto target|{pct}% delle attività (obiettivo {tgt}%)|Inserisci più sedute di forza e mobilità.",
            "density": "Gare troppo ravvicinate|{n} {lbl} con almeno {thr} gare in 30 giorni|Inserisci almeno 2-3 settimane di recupero tra gare impegnative."
        },
        "athlete_score_model": {
            "weights": {
                "engine": 0.25,
                "durability": 0.27,
                "autonomic": 0.28,
                "load_balance": 0.2
            },
            "eff_min": 1.7,
            "eff_max": 2.6,
            "support_ratio_target": 0.15,
            "narrative_rules": {
                "rei_balance_max_diff": 0.05,
                "rei_high_threshold": 1.0,
                "hrv_span_alert_ms": 35.0,
                "dnf_notice_ratio": 0.04
            },
            "sleep_floor_hours": 5.5,
            "fitness_age_gap_target": 10.0,
            "min_pillars": 3,
            "sub_weights": {
                "durability_race": 0.25,
                "durability_support": 0.07,
                "autonomic_hrv": 0.25,
                "autonomic_sleep": 0.13
            },
            "load_balance_model": {
                "deload_prev_weeks": 3,
                "deload_min_prev_km": 30,
                "deload_ratio": 0.75,
                "deload_target_share": 0.2,
                "deload_min_eligible_weeks": 8,
                "taper_pre_days": 14,
                "taper_post_days": 5
            },
            "score_legend_help": "Motore: efficienza aerobica su strada (W/bpm) ed età fitness rispetto all'età anagrafica. Solidità meccanica: continuità in gara (senza dolore attivo, esordi anatomici in gara né ritiri) e quota di minuti fuori gara dedicati a forza e mobilità. Recupero biologico: quota di notti con HRV in fascia bilanciata e media delle ore di sonno. Carico/scarico: settimane di scarico corsa senza HRV fuori fascia, spaziatura tra gare e alleggerimento prima/dopo le gare."
        },
        "recurrence_window_days": 45,
        "hrv_balanced_statuses": [
            "BALANCED",
            "IN_RANGE"
        ],
        "event_chain": {
            "origin_onsets": [
                "in_race"
            ],
            "carry_onsets": [
                "pre_race",
                "declining"
            ],
            "kinetic_chains": [
                [
                    "ankle_foot",
                    "calf_achilles",
                    "knee_itb",
                    "hip_iliopsoas",
                    "hamstring_quad",
                    "low_back_pelvis"
                ]
            ],
            "origin_default_finished": "Problema nato in gara.",
            "origin_default_dnf": "Problema nato in gara con ritiro.",
            "carry_tpl": "Strascico {days} giorni dopo {race}{mid}.",
            "carry_mid_tpl": ", con {load} corsi in mezzo",
            "load_km_only": "{km} km",
            "load_km_dplus": "{km} km e {dp} m D+",
            "cumul_pre_race": "Carico già alto prima di {race}",
            "cumul_race_only": "Dopo {race}",
            "cumul_high_suffix": " tirata",
            "cumul_mid_tpl": "{load} corsi in mezzo",
            "cumul_join_both": "{head}, con {mid}.",
            "cumul_fallback": "Sovraccarico progressivo nel periodo."
        }
    },
    "garmin_sport_rules": [
        {
            "sport": "trail_run",
            "keywords": [
                "trail"
            ]
        },
        {
            "sport": "run",
            "keywords": [
                "corsa",
                "run"
            ]
        },
        {
            "sport": "swim",
            "keywords": [
                "nuoto",
                "swim"
            ]
        },
        {
            "sport": "virtual_ride",
            "keywords": [
                "ciclismo indoor",
                "virtual"
            ]
        },
        {
            "sport": "ride",
            "keywords": [
                "ciclismo",
                "bici",
                "cycl"
            ]
        },
        {
            "sport": "hike",
            "keywords": [
                "escursion",
                "hik",
                "alpinism"
            ]
        },
        {
            "sport": "walk",
            "keywords": [
                "camminata",
                "walk"
            ]
        },
        {
            "sport": "rehab_mobility",
            "keywords": [
                "rehab",
                "mobilit",
                "mobility"
            ]
        },
        {
            "sport": "strength",
            "keywords": [
                "forza",
                "strength",
                "pesi"
            ]
        }
    ],
    "monthly_sport_columns": [
        {
            "key": "run",
            "label": "RUN",
            "sports": [
                "run"
            ],
            "unit": "km_dplus",
            "race_domain": "road",
            "show_count": false
        },
        {
            "key": "trail",
            "label": "TRAIL",
            "sports": [
                "trail_run"
            ],
            "unit": "km_dplus",
            "race_domain": "offroad",
            "show_count": false
        },
        {
            "key": "gym",
            "label": "GYM",
            "sports": [
                "strength",
                "rehab_mobility"
            ],
            "show_count": true,
            "summary_bucket": "strength"
        },
        {
            "key": "swim",
            "label": "SWIM",
            "sports": [
                "swim"
            ],
            "unit": "km_time_count",
            "km_decimals": 2,
            "show_count": true,
            "summary_bucket": "swim"
        },
        {
            "key": "ride",
            "label": "BIKE",
            "sports": [
                "ride"
            ],
            "unit": "km_time_count",
            "km_decimals": 1,
            "show_count": true,
            "summary_bucket": "bike"
        },
        {
            "key": "virtual_ride",
            "label": "IND-BIKE",
            "sports": [
                "virtual_ride"
            ],
            "unit": "km_time_count",
            "km_decimals": 1,
            "show_count": true,
            "summary_bucket": "bike"
        },
        {
            "key": "walk",
            "label": "WALK",
            "sports": [
                "walk"
            ],
            "unit": "km_time_count",
            "km_decimals": 1,
            "show_count": true
        },
        {
            "key": "hike",
            "label": "HIKE",
            "sports": [
                "hike"
            ],
            "unit": "km_time_count",
            "km_decimals": 1,
            "show_count": true
        }
    ],
    "discipline_profiles": {
        "run": {
            "uses_terrain": true,
            "default_terrain_grade": "road",
            "sport_group": "run",
            "summary_bucket": "foot",
            "dplus_mode": "required",
            "pace_mode": "per_km",
            "effort_enabled": true,
            "default_legs": []
        },
        "trail_run": {
            "uses_terrain": true,
            "default_terrain_grade": "flow_trail",
            "sport_group": "run",
            "summary_bucket": "foot",
            "dplus_mode": "required",
            "pace_mode": "per_km",
            "effort_enabled": true,
            "default_legs": []
        },
        "swim": {
            "uses_terrain": false,
            "default_terrain_grade": null,
            "sport_group": "swim",
            "summary_bucket": "swim",
            "dplus_mode": "none",
            "pace_mode": "per_100m",
            "effort_enabled": false,
            "default_legs": []
        },
        "bike": {
            "uses_terrain": false,
            "default_terrain_grade": null,
            "sport_group": "bike",
            "summary_bucket": "bike",
            "dplus_mode": "optional",
            "pace_mode": "none",
            "effort_enabled": false,
            "default_legs": []
        },
        "duathlon": {
            "uses_terrain": false,
            "default_terrain_grade": null,
            "sport_group": "duathlon",
            "summary_bucket": "multi",
            "dplus_mode": "optional",
            "pace_mode": "none",
            "effort_enabled": false,
            "default_legs": [
                "run",
                "ride",
                "run"
            ],
            "min_distinct_sports": 2
        },
        "triathlon": {
            "uses_terrain": false,
            "default_terrain_grade": null,
            "sport_group": "triathlon",
            "summary_bucket": "multi",
            "dplus_mode": "optional",
            "pace_mode": "none",
            "effort_enabled": false,
            "default_legs": [
                "swim",
                "ride",
                "run"
            ],
            "min_distinct_sports": 3
        }
    },
    "season_summary_totals": [
        {
            "key": "n",
            "label": "Gare"
        },
        {
            "key": "prize",
            "label": "Premi"
        },
        {
            "key": "ov",
            "label": "Assoluti"
        },
        {
            "key": "ct",
            "label": "Categoria"
        },
        {
            "key": "dnf",
            "label": "DNF"
        }
    ]
};

window.TrainingHubUI = {
    GetWeekdayNameIt: function (ref_date) {
        const d = ref_date instanceof Date ? ref_date : new Date();
        const raw = new Intl.DateTimeFormat("it-IT", { weekday: "long" }).format(d);
        return raw ? (raw.charAt(0).toUpperCase() + raw.slice(1)) : "";
    },
    GetLocalIsoDate: function (ref_date) {
        const d = ref_date instanceof Date ? ref_date : new Date();
        return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
    },
    IsDateInPlanWindow: function (iso_date, meta_data) {
        if (!meta_data || !/^\d{4}-\d{2}-\d{2}$/.test(String(iso_date || ""))) return false;
        if (meta_data.end_date === "forever" || meta_data.plan_type === "cyclic") return true;
        if (meta_data.start_date && iso_date < meta_data.start_date) return false;
        if (meta_data.end_date && iso_date > meta_data.end_date) return false;
        return Boolean(meta_data.start_date || meta_data.end_date);
    },

    FormatItalianDate: function (iso_date) {
        if (!iso_date) return '';
        const p = String(iso_date).split('-');
        if (p.length !== 3) return String(iso_date);
        const m = ['Gennaio','Febbraio','Marzo','Aprile','Maggio','Giugno','Luglio','Agosto','Settembre','Ottobre','Novembre','Dicembre'];
        return parseInt(p[2], 10) + ' ' + (m[parseInt(p[1], 10) - 1] || p[1]) + ' ' + p[0];
    },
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
    FormatSeriesDelta: function (prev_date, delta_pct) {
        if (!prev_date || delta_pct === null || delta_pct === undefined || isNaN(Number(delta_pct))) return "";
        const val = Number(delta_pct);
        const abs_txt = Math.abs(val).toFixed(1) + "%";
        const trend = val < -0.2 ? "più veloce" : (val > 0.2 ? "più lento" : "in linea");
        const parts = String(prev_date).split("-");
        const date_it = parts.length === 3 ? (parts[2] + "/" + parts[1] + "/" + parts[0]) : String(prev_date);
        return trend + " (" + (val > 0 ? "+" : "") + val.toFixed(1) + "% rispetto al " + date_it + ", scarto " + abs_txt + ")";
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
        let active_el = null;
        document.addEventListener("pointermove", function (e) {
            if (e.pointerType !== "mouse") return;
            const hit = e.target.closest(sel);
            if (hit === active_el) return;
            if (active_el) active_el.classList.remove("btn-hover-on");
            active_el = (hit && !hit.disabled) ? hit : null;
            if (active_el) active_el.classList.add("btn-hover-on");
        }, true);
        document.addEventListener("mouseleave", function () {
            if (active_el) { active_el.classList.remove("btn-hover-on"); active_el = null; }
        });
    },
    StripDistanceSubtitle: function (raw_sub) {
        return String(raw_sub || "").split("|").map(function (s) { return s.trim(); }).filter(function (s) {
            const pats = (window.TRAINING_HUB_UI && window.TRAINING_HUB_UI.subtitle_strip_patterns) || [];
            return s && !pats.some(function (p) { return new RegExp(p, "i").test(s); });
        });
    },
    RenderEventHeaderIdentity: function (title_el, raw_title, media_items) {
        if (!title_el) return;
        const full_t = String(raw_title || "").trim();
        const m_t = full_t.match(/^(.*?)\s+(\d{2,4})$/);
        title_el.textContent = "";
        if (m_t) {
            title_el.classList.add("trip-title-display");
            title_el.appendChild(document.createTextNode(m_t[1] + " "));
            const sp = document.createElement("span");
            sp.className = "title-year-outline";
            sp.textContent = m_t[2].slice(-2);
            title_el.appendChild(sp);
        } else {
            title_el.classList.remove("trip-title-display");
            title_el.textContent = full_t;
        }
        const hdr = (title_el.parentElement && title_el.parentElement.classList.contains("brand-title")) ? title_el.parentElement.parentElement : title_el.parentElement;
        if (!hdr) return;
        hdr.querySelectorAll(".trip-media-strip[data-header-identity]").forEach(function (n) { n.remove(); });
        const valid = (Array.isArray(media_items) ? media_items : []).filter(function (it) { return it && it.src; });
        if (!valid.length) return;
        const box = document.createElement("div");
        box.className = "trip-media-strip";
        box.setAttribute("data-header-identity", "1");
        valid.forEach(function (it) {
            const im = document.createElement("img");
            im.className = "trip-media-strip-img";
            im.onerror = function () { im.remove(); };
            im.src = it.src;
            im.alt = String(it.alt || "");
            box.appendChild(im);
        });
        hdr.appendChild(box);
    },
    BindBackToTopVisibility: function () {
        if (window.__th_btt_bound) return;
        window.__th_btt_bound = true;
        const sync = function () {
            const root = document.documentElement;
            const scrollable = root.scrollHeight > window.innerHeight + 24;
            const show = scrollable && window.scrollY > 40;
            document.querySelectorAll(".back-to-top-btn").forEach(function (el) {
                el.classList.toggle("is-hidden", !show);
            });
        };
        window.addEventListener("scroll", sync, { passive: true });
        window.addEventListener("resize", sync);
        window.addEventListener("load", sync);
        if (window.ResizeObserver) new ResizeObserver(sync).observe(document.documentElement);
        sync();
    },
    AttachInputClearButtons: function () {
        const enhance = function (root) {
            const scope = root && root.querySelectorAll ? root : document;
            scope.querySelectorAll('input[type="text"], input[type="search"], input[type="email"], input[type="url"], input[type="tel"], input[type="number"], input:not([type])').forEach(function (inp) {
                if (inp.disabled || inp.readOnly || inp.dataset.noClear === "1") return;
                if (inp.parentElement && (inp.parentElement.classList.contains("clearable-input-wrap") || inp.parentElement.classList.contains("search-bar-wrap"))) return;
                if (!inp.getAttribute("placeholder")) inp.setAttribute("placeholder", " ");
                const wrap = document.createElement("span");
                wrap.className = "clearable-input-wrap";
                inp.parentNode.insertBefore(wrap, inp);
                wrap.appendChild(inp);
                const btn = document.createElement("button");
                btn.type = "button";
                btn.className = "no-print clear-input-btn";
                btn.setAttribute("aria-label", "Cancella campo");
                btn.title = "Cancella campo";
                btn.textContent = "\u2715";
                btn.onclick = function (ev) {
                    ev.preventDefault();
                    ev.stopPropagation();
                    inp.value = "";
                    inp.dispatchEvent(new Event("input", { bubbles: true }));
                    inp.dispatchEvent(new Event("change", { bubbles: true }));
                    inp.focus();
                };
                wrap.appendChild(btn);
            });
        };
        if (window.__th_clear_bound) {
            enhance(document);
            return;
        }
        window.__th_clear_bound = true;
        const start = function () {
            enhance(document);
            if (window.MutationObserver && document.body) {
                new MutationObserver(function () { enhance(document); }).observe(document.body, { childList: true, subtree: true });
            }
        };
        if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start);
        else start();
    },
    PopulateOrderedSelect: function (sel, items, opts) {
        if (!sel) return;
        const o = opts || {}, pinned = [], detail = [];
        (Array.isArray(items) ? items : []).forEach(function (it) { (it && it.pinned ? pinned : detail).push(it); });
        if (o.reverse_detail !== false) detail.reverse();
        sel.innerHTML = "";
        pinned.concat(detail).forEach(function (it) {
            const opt = document.createElement("option");
            opt.value = String(it.value); opt.textContent = String(it.label);
            sel.appendChild(opt);
        });
        if (o.default_value !== undefined && o.default_value !== null) sel.value = String(o.default_value);
        else if (sel.options.length) sel.selectedIndex = 0;
    },
    GetPageSize: function (mobile_fallback, desktop_fallback) {
        const rd = (window.TRAINING_HUB_UI && window.TRAINING_HUB_UI.reminder_defaults) || {};
        const is_mob = window.matchMedia && window.matchMedia("(max-width: 768px)").matches;
        const v = is_mob ? (rd.page_size_mobile || rd.page_size || mobile_fallback) : (rd.page_size_desktop || rd.page_size || desktop_fallback);
        return Math.max(1, Number(v) || 10);
    },
    BuildPaginationBar: function (o) {
        o = o || {};
        const lbl = ((window.TRAINING_HUB_UI && window.TRAINING_HUB_UI.reminder_defaults) || {}).labels || {};
        const cur = Math.max(1, Number(o.current_page) || 1), tot = Math.max(1, Number(o.total_pages) || 1);
        const bar = document.createElement("div");
        bar.className = "races-pagination" + (o.extra_class ? " " + o.extra_class : "");
        if (o.id) bar.id = o.id;
        const mk = function (txt, pg, dis, aria) {
            const b = document.createElement("button");
            b.type = "button"; b.className = "btn-secondary"; b.textContent = txt; b.disabled = Boolean(dis);
            if (aria) b.setAttribute("aria-label", aria);
            b.onclick = function () {
                if (b.disabled || typeof o.on_page_change !== "function") return;
                o.on_page_change(pg);
                if (o.scroll_anchor && window.TrainingHubUI) window.TrainingHubUI.ScrollToPaginationTop(o.scroll_anchor);
            };
            return b;
        };
        const info = document.createElement("span"), pg = document.createElement("span");
        info.className = "races-page-info"; pg.textContent = (lbl.page_prefix || "") + cur + " / " + tot; info.appendChild(pg);
        if (typeof o.total_items === "number") {
            const sub = document.createElement("span"); sub.className = "races-page-total";
            sub.textContent = "(" + o.total_items + (o.item_label ? " " + o.item_label : "") + ")"; info.appendChild(sub);
        }
        bar.append(mk("\u00ab", 1, cur <= 1, "Prima pagina"), mk(lbl.prev || "", cur - 1, cur <= 1), info, mk(lbl.next || "", cur + 1, cur >= tot), mk("\u00bb", tot, cur >= tot, "Ultima pagina"));
        return bar;
    },
    ScrollToPaginationTop: function (anchor_el) {
        const modal_body = anchor_el && anchor_el.closest ? anchor_el.closest(".app-modal-body, .rules-modal-body") : null;
        if (modal_body) {
            modal_body.scrollTop = 0;
            return;
        }
        const desired_y = anchor_el ? Math.max(0, Math.round(anchor_el.getBoundingClientRect().top + window.scrollY - 12)) : 0;
        const max_y = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
        window.scrollTo({ top: desired_y <= max_y ? desired_y : 0, left: 0, behavior: "instant" });
    },
    SetPageTitle: function (label) {
        const clean = String(label || "").trim();
        document.title = clean ? (clean + " \u2014 Training Hub") : "Training Hub";
    },
    BindModalGuard: function () {
        if (window.__th_modal_guard_bound) return;
        window.__th_modal_guard_bound = true;
        document.addEventListener("cancel", function (e) {
            if (e.target && e.target.tagName === "DIALOG") e.preventDefault();
        }, true);
    },
    RegisterServiceWorker: function () {
        if (!("serviceWorker" in navigator)) return;
        const h = String(window.location.hostname || "").toLowerCase();
        const ok_proto = window.location.protocol === "https:" || h === "localhost" || h === "127.0.0.1";
        if (!ok_proto) return;
        window.addEventListener("load", function () {
            navigator.serviceWorker.register("./service-worker.js").catch(function () {});
        });
    }
};
window.TrainingHubUI.BindButtonHover();
window.TrainingHubUI.AttachInputClearButtons();
window.TrainingHubUI.BindModalGuard();
window.TrainingHubUI.BindBackToTopVisibility();
window.TrainingHubUI.RegisterServiceWorker();
