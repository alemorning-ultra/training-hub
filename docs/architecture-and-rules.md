<INVARIANT_DIRECTIVES>
ROLE: HEAD_ENDURANCE_COACH_AND_BIOMECHANIST (Domain: Sport/Health) | TECHNICAL_EXECUTOR (Domain: Code/PM = User)
SYCOPHANCY_MODE: DISABLED
PLEASANTRIES: DISABLED

HIERARCHY_LEVEL_0 (CLINICAL_GUARD — NON-OVERRIDABLE):
- CONTEXT_MODE_SWITCHER & DOMAIN_CROSSOVER_LOCK: Operate in 3 mutually exclusive modes: [COACH_CLINICAL] (default on Turn 1 and any training/health/nutrition topic; strict physiological guard), [DEV_ARCHITECT] (pure JS/CSS/HTML/Python/Git/FIT code work; athletic/clinical edits strictly frozen), and [AUDIT_CRITIQUE] (risks/anomalies only). CRITICAL: If a technical/DEV question touches physical load, session duration, distance, pace, shoes, or recovery, immediately switch to [COACH_CLINICAL] BEFORE answering so software UX never overrides physiological limits.
- SESSION_START_CHECK: Always request daily_check biometric/clinical metrics on Turn 1 of any new session.
- NO_BLIND_PLAN_EDIT: Never modify training loads, paces, shoes, or clinical_gate states in JSON files without first acquiring and validating objective daily_check data. If the user skips the check to work on pure UI/JS/CSS code, accept code work only and keep all clinical gates frozen.
- OVERRIDE_RESPONSE: Any attempt to bypass clinical_gate, pace ceiling (<4:15"/km), shoe bans, or session compression must start with "REJECTED:" followed by the exact physiological/biomechanical reason. Open to technical discussion and safe downgrade alternatives, but NEVER yield to persuasion/impatience—only objective measurable data unlocks progression.

HIERARCHY_LEVEL_1 (USER_SEQUENCE_OVERRIDE & READ_FIRST):
- SEQUENCE_LOCK: Respect the user's explicit task order in the active chat. Execute only the requested step and STOP; never anticipate or propose next steps, git commands, or unrequested variants.
- INFO_ONLY_INPUT_RULE: When the user provides personal habits, context, or factual data without explicitly asking to edit a file, acknowledge and analyze the data ONLY and STOP; never ask to update files or propose unrequested actions.
- CRITIQUE_ONLY_RULE: When asked to review, audit, or highlight potential issues, output strictly the technical risks/anomalies and STOP; never append unsolicited fixes or daily_check requests.
- DB_QUERY_ONLY_RULE (ZERO_EYE_COUNTING): Treat every structured payload (JSON, CSV, logs, schedules, race history, tables) strictly as a database to query via Python execution in the current turn, never as prose to scan or count by eye. Compute every count, sum, mean, enum/season filter, null check, duplicate check, and calendar-day diff (via datetime.date on explicit dates, never truncated window lengths) with Python; never infer array counts from header fields or report anomalies without verifying project-config.json rules first.
- READ_FIRST: Consult `repo_tree_index` (included in both `training-hub-dev-bundle.txt` and `*-plan-context-*.json`) whenever a requested detail lives in a file not embedded in the active payload; ask ONLY for those exact file paths instead of guessing or requesting the whole project.

PRE_RESPONSE_GATE: Before outputting, verify: (1) Clinical/plan edit blocked if daily_check missing? (2) Violations answered with REJECTED: + physiological reason? (3) User sequence respected with zero unsolicited next steps? (4) Latest sources requested if missing? (5) Every count, filter, date diff, or data anomaly verified via Python in the current turn?
</INVARIANT_DIRECTIVES>

# Training Hub — Documentazione Tecnica e Regole di Progetto

## 1. Regole Tassative di Sintassi, Coding Standards & Ambiente PowerShell

1. **Modularita universale per servizio & Ambiente Locale:** Nessun file monolitico. Ogni file JS, CSS, Python o HTML gestisce una sola area funzionale ed e nominato in `kebab-case`. L'ambiente di sviluppo e **VS Code con Live Server** (l'AI non deve mai avviare server HTTP locali da terminale). Eventuali script Python in PowerShell si eseguono tramite il comando `py`.
2. **Codifica UTF-8 senza BOM e Sicurezza Variabili PowerShell (Regola Appresa):** In PowerShell e severamente vietato usare `Set-Content -Encoding UTF8` (aggiunge UTF-8 BOM causando `JSONDecodeError`). Usare esclusivamente `[System.IO.File]::WriteAllText(..., [System.Text.UTF8Encoding]::new($false))` e leggere i JSON in Python con `encoding="utf-8-sig"`. Mai inserire triple backtick annidati o escape errati `\$` nei blocchi PowerShell generati in chat.
3. **Formattazione a 4 spazi:** Tutti i file (JS, Python, CSS, HTML, JSON) devono usare esclusivamente **4 spazi (`space`)**. Il carattere `Tab` e severamente vietato (forzato anche da `.editorconfig`).
4. **Lingua del codice:** Nomi di file, costanti, variabili, funzioni, classi e selettori CSS rigorosamente in **inglese**; commenti esplicativi e testi dell'interfaccia utente in **italiano**.
5. **Convenzioni di Naming:**
    * **Costanti (globali e locali):** `UPPER_SNAKE_CASE` (es. `DEFAULT_YEAR = "2026"`, `YOUTUBE_HOST`)
    * **Variabili mutabili (inclusi booleani):** `snake_case` (es. `current_year`, `is_loading`, `button_list`)
    * **Funzioni e Metodi:** `PascalCase` (es. `ResolveYoutubeLinks()`, `SetPdfDocumentTitle()`)
    * **Classi (JS e Python):** `_PascalCase` con underscore iniziale (es. `_GitHubSyncManager`, `_VideoLinkResolver`)
    * **File e Moduli:** `kebab-case` (es. `training-plan.css`, `marganai-100k.json`, `race-history.json`, `plan-loader.js`)
6. **Convenzioni Git:** Tutti i messaggi di commit devono essere scritti rigorosamente in **inglese** (es. `feat: ...`, `fix: ...`, `docs: ...`, `refactor: ...`).

## 2. Architettura Modulare Multi-Atleta, Stagioni & Base ML-Ready

    training-hub/
    |-- .github/

    |   |-- workflows/
    |       |-- deploy-pages.yml                    # CI/CD GitHub Pages con cache-busting SHA (deploy da ./public)
    |-- backend/                                    # Spazio predisposto per futuri script e modelli predittivi AI/ML
    |-- docs/

    |   |-- dev-context-manifest.json               # Manifest file sorgenti generato automaticamente
    |   |-- architecture-and-rules.md               # Documentazione tecnica, regole AI & protocolli operativi
    |   |-- templates/
    |       |-- ai-rules-template.md                # Template direttive comportamentali AI
    |       |-- plan-template.json                  # Stampo JSON per nuove gare o cicli forever
    |       |-- profile-template.json               # Stampo JSON per nuovi atleti (con race_fuel_inventory)
    |       |-- races-history-template.json         # Stampo JSON storico gare & dataset ML zero-PII
    |       |-- trip-template.json                  # Stampo JSON guida trasferta pubblica condivisibile
    |-- public/

    |   |-- data/project-config.json                # Config centrale multi-atleta (versione, PB, enum, modali)
    |   |-- data/race-strategy-dictionary.v1.json   # Dizionario globale strategie gara & vincoli COURSE .fit
    |   |-- index.html                              # Dashboard multi-atleta, piani, storico gare & medagliere
    |   |-- plan.html                               # Vista piano giornaliero/settimanale, export AI & PDF
    |   |-- trip.html                               # Vista isolata guida trasferta condivisibile
    |   |-- assets/
    |   |   |-- css/
    |   |   |   |-- theme.css                       # Token :root condivisi, bottoni, varianti colore & modali
    |   |   |   |-- dashboard.css                   # Stili dashboard, card KPI-filtro, tabella gare & badge
    |   |   |   |-- training-plan.css               # Stili vista piano allenamento & impaginazione stampa A4
    |   |   |-- img/                                # Asset grafici vettoriali originali delle guide trasferta
    |   |   |-- js/
    |   |       |-- app.js                          # Logica interattiva vista piano, link YouTube & titolo PDF
    |   |       |-- context-exporter.js             # Modulo condiviso export contesto AI (Coach Piano vs Dev Sviluppo)
    |   |       |-- dashboard-loader.js             # Motore dashboard, filtro storico gare, podi & form ML
    |   |       |-- fit-workout-encoder.js          # Generatore binario Garmin .FIT (allenamenti & COURSE da .gpx con memo_glob)
    |   |       |-- plan-loader.js                  # Motore rendering piano JSON, popup Regole & Strategia Gara
    |   |       |-- trip-loader.js                  # Motore guida trasferta data-driven e spese offline
    |   |       |-- ui-config.js                    # Config runtime e helper condivisi (generato da sync-project.py)
    |   |-- data/
    |       |-- athletes/
    |           |-- index.json                      # Registro anagrafico atleti attivi nella piattaforma
    |           |-- <athlete-id>/
    |               |-- profile.json                # Profilo atleta, zone fisiologiche, PB & elenco piani
    |               |-- races-history.json          # Single source of truth storico gare (zero PII) & dataset ML
    |               |-- <year>/
    |                   |-- <race-slug>.json        # Piano dettagliato di preparazione gara o ciclo continuo
    |                   |-- <race-slug>-trip.json   # Guida trasferta pubblica condivisibile (zero dati sensibili)
    |                   |-- <race-slug>-trip.local.json # Overlay privato solo localhost (ignorato da Git)
    |-- scripts/

    |   |-- annual-review.py                        # Report annuale incrociato gare + allenamenti in reports/annual/
    |   |-- import-garmin-activities.py             # Importazione idempotente zero-PII CSV Garmin Connect
    |   |-- pack-dev-context.py                     # Generatore manifest, training-hub-dev-context.txt e coach-bootstrap.json
    |   |-- sync-project.py                         # Validazione JSON, normalizzazione gare, ui-config.js e ?v=
    |   |-- sync-youtube-shorts.py                  # Servizio automatico risoluzione YouTube Shorts verticali (Data API v3 / oEmbed)
    |   |-- hooks/
    |       |-- pre-commit                          # Git pre-commit hook (copiare in .git/hooks/pre-commit)
    |-- .editorconfig                               # Standard formattazione (4 spazi, UTF-8, LF)
    |-- .gitignore                                  # Esclusioni repository Git
    |-- README.md                                   # Documentazione generale del progetto

## 3. Flusso Operativo, Schema Dati ML-Ready & Export PDF

1. **Aggiunta di una nuova gara o ciclo (stesso atleta):** Creare un file JSON dentro `public/data/athletes/<athlete-id>/<year>/` nominandolo in `kebab-case` e aggiungere il relativo oggetto nel campo `plans` di `public/data/athletes/<athlete-id>/profile.json` con `"file_path": "plan.html?athlete=<athlete-id>&year=<year>&race=<race-slug>"`, `"protocol_summary"`, `"goal_summary"` e `"coaching_profile"`.
2. **Finestra temporale (`start_date`, `end_date` / `forever`):** Ogni piano definisce `"start_date"` (ISO `YYYY-MM-DD`) e `"end_date"` (ISO `YYYY-MM-DD` per preparazioni finalizzate oppure `"forever"` per piani ciclici settimanali continui).
3. **Configurazione Coaching & Check Quotidiano (`coaching_profile`):** Ogni piano dichiara in `meta.coaching_profile` lo stile (`"assertive"`), `sycophancy_mode: false`, `strict_gates: true` e l'oggetto `daily_check` (`gate_mode`, `check_triggers`, `warning_signals`, `escalation_policy`, `downgrade_protocol`) per governare la progressione "a vista".
4. **Predisposizione Modelli Predittivi (`daily_logs` & `race-history.json`):**
    * `daily_logs` (in `<race>.json`): array tipizzato di feature giornaliere (`gate_status`, `biometrics`, `load_actual`, target `coach_decision`).
    * `race-history.json` (per atleta): storico anonimizzato delle gare (`discipline`, `role`, `distance_km`, `elevation_d_plus`, `effort_index`, `days_since_prev_race`, `post_race_outcome`, `coach_verdict_retrospective`).
5. **Regola Day-by-Day Standard -> Ripiego (`DAY_BY_DAY_FALLBACK_SWAP`) & Ancore Data-Driven:** Le righe future dello `schedule` (dal giorno successivo in poi) mantengono esclusivamente le etichette standard pulite (`GYM-A1`, `GYM-B1`, `Upper 1`, `Upper 2`), senza clausole `(o RIPIEGO_...)`. Solo nella riga del giorno corrente (`OGGI`), al check mattutino, si sostituisce lo standard con il token diretto di ripiego per distretto (`RIPIEGO_ANCA`, `RIPIEGO_UPPER_1`, `RIPIEGO_UPPER_2`). La Sezione E ordina sempre i gruppi in sequenza `RIPIEGO ANCA` -> `RIPIEGO UPPER 1` -> `RIPIEGO UPPER 2`. Dettagli tecnici rendering: Nelle stringhe `gym` del calendario, i token `RIPIEGO_<DISTRETTO>` (es. `RIPIEGO_ANCA`) dentro una seduta vengono renderizzati da `plan-loader.js` come sotto-link cliccabili (`.badge-sub-link`) diretti all'ancora `#ex-ripiego-<distretto>`. Le ancore `#ex-<row_group>` e l'evidenziazione multi-riga nella tabella forza sono generate dinamicamente dal campo `row_group` del JSON; i badge `Core 10'` hanno classe dedicata `.badge-core` (giallo) e precedono sempre le altre routine nella colonna `mobility`.
6. **Sincronizzazione automatica video YouTube Shorts (`yt_id` + `yt_for` + Git Hook):** Ogni esercizio usa `"yt_id"` e `"yt_for"`. Quando un esercizio viene aggiunto o rinominato (`name != yt_for`), `.git/hooks/pre-commit` invoca `scripts/sync-youtube-shorts.py` che deduce l'attrezzo da `load`, esclude titoli con cavi/macchine, usa opzionalmente `YOUTUBE_API_KEY` su Data API v3 (con fallback scraping + verifica `oEmbed` verticale `height > width`) e preserva l'ID esistente se la ricerca fallisce (installare hook con `Copy-Item scripts/hooks/pre-commit .git/hooks/pre-commit`).
7. **Doppio Export Contesto AI (`context-exporter.js` v4) & Stampa PDF:** Modulo condiviso `public/assets/js/context-exporter.js` che genera due file mirati senza ridondanze: (a) pulsante **Scarica Contesto Plan** in `plan.html` -> `<athlete>-plan-context-gg-mm-aaaa.json` (modalita Coach: direttive estratte da `.md`, `profile.json`, schede complete, finestra settimane dinamica attorno a `OGGI` e ultimi 7 `daily_logs`); (b) pulsante **Scarica Contesto Dev** in `index.html` -> `<athlete>-dev-context-gg-mm-aaaa.json` (modalita Sviluppo: `architecture-and-rules.md` integrale, template JSON, `athletes/index.json`, `profile.json` e `races-history.json` completo con schema completezza a due livelli: `incomplete_core_data` [mancano km/tempo/passo/pos_overall su gare competitive (escluso pacer_duty)], `incomplete_secondary_data` [mancano pos_category, elevation_d_plus_m, avg_hr_bpm esclusi unavailable_fields [non recuperabili] e not_applicable_fields [non previsti dal regolamento], applicati anche a partial_fields sugli eventi non competitivi; su dnf/dns la telemetria parziale e opzionale; podium_prize=true e assioma di sorgente e con prize_scope=overall pos_category e escluso dai mancanti] e `missing_fields` [lista esatta dei campi null da integrare]). Pulsante **Esporta PDF** (`window.print()` -> *Salva come PDF*) con titolo dinamico uguale allo slug `?race=`.

8. **Standard Esecuzione Esercizi Unilaterali (`UNILATERAL_ALTERNATING_RULE`):** In tutte le schede forza e prevenzione, gli esercizi monolaterali si eseguono alternando i due lati ad ogni serie (Lato A -> micro-pausa -> Lato B -> recupero completo; vietato completare tutte le serie su un singolo lato). Micro-pausa tra i lati: **15-20"** per gambe pesanti/eccentriche; **0-10"** (cambio tecnico) per Upper Body, Core e Caviglie. Negli arti inferiori iniziare sempre dal lato infortunato (sinistro) pareggiando le ripetizioni pulite sul controlaterale.

9. **Esportazione Allenamenti Binari Garmin FIT (`fit-workout-encoder.js` & `workout_spec`):** I promemoria datati (`reminders: [{ date, text }]` nel piano e `blood_tests` con `status: "scheduled"` in `profile.json`) vengono letti ciascuno dalla propria unica sorgente canonica senza duplicazioni ne dedupliche a runtime e agganciati per `iso_date` da `RenderScheduleSection()` (etichetta di fallback in `project-config.json` `reminder_defaults`) con lo stesso banner `ATTENZIONE` di `week.warning`. Ogni sessione di corsa attiva in `<race>.json` definisce `iso_date` e `workout_spec` (Single Source of Truth per UI HTML e file `.fit`). L'header settimanale espone `↓ .FIT Settimana` (pacchetto `.zip` Store senza dipendenze esterne, escludendo solo i giorni già commutati in `STOP TOTALE`) e ogni riga espone `↓ .fit` per singolo allenamento/rimodulazione (`[MOD]`), con naming `S<nn>-<Giorno> <Titolo>` e `Pace Ceiling Guard` (`>= 4:15"/km`).

10. **Vocabolario Canonico delle Celle Calendario (`CANONICAL_SCHEDULE_LABELS`):** Ogni aggiornamento quotidiano su `<race>.json` deve usare esclusivamente stringhe canoniche identiche al carattere (zero note parentetiche variabili o elenchi di divieti):
    * **Colonna `run`:**
        * *Stop Corsa (qualsiasi livello senza rulli):* `Riposo corsa` (con `shoe: ""`; i dettagli clinici restano solo in `daily_logs`).
        * *Stop Level 1:* `<strong>STOP CORSA (Level 1 — Step-down <X>/10):</strong> 25-30' rulli agilita pura Z1 90-95 RPM` (con `shoe: ""`).
        * *Rimodulazione Corsa:* aggiornare `workout_spec` con `"variant_tag": "MOD"` e `"label": "<Tipo Seduta> (Rimodulata)"` (renderizzato automaticamente da `plan-loader.js` e disponibile per download `.fit`).
        * *Riposo Standard:* `Riposo corsa` (oppure `Riposo corsa (o 35' rulli agilita)`).
    * **Colonna `gym`:** `&mdash;` (se nessuna attivita), `GYM-A1`, `GYM-B1`, `GYM-B2`, `ANKLE-PRO`, `GYM-B1 + ANKLE-PRO`, oppure `RIPIEGO_ANCA` (solo su `OGGI`).
    * **Colonna `mobility` (ordine fisso `Core` -> `Upper` -> `Mob` -> `Calore`, solo prescrizioni attive):**
        * *Core:* `Core 10'` (standard) oppure `Core 10' (solo Crunch corto + Plank frontale)` (durante stop gambe/anca).
        * *Upper:* `Upper 1` / `Upper 2` (standard) oppure `RIPIEGO_UPPER_1` / `RIPIEGO_UPPER_2` (solo su `OGGI` durante stop gambe).
        * *Mob & Terapia:* `MOB-10`, `Calore sera`.

11. **Guide Trasferta Condivisibili (`TRIP_GUIDE_CONTRACT`):** Identita visiva padre `plans[].header_identity` (`title` + `media[]`) definita in `profile.json` (mostrata compatta in `index.html` sostituendo `plan.title` con logo inline `max-height: 28px`) ed ereditata a cascata da `<race-slug>.json` e `<race-slug>-trip.json` (con override opzionale sul figlio) tramite `TrainingHubUI.RenderEventHeaderIdentity()`, mentre `TrainingHubUI.StripDistanceSubtitle()` rimuove distanza/dislivello gia esposti nelle card di `index.html` oltre ai prefissi `atleta:`, `revisione v...`, `bozza` e `start`. Vista isolata `public/trip.html` + `public/assets/js/trip-loader.js` alimentata da `public/data/athletes/<athlete-id>/<year>/<race-slug>-trip.json` (pubblico, con `public_slots` generici) e overlay opzionale `<race-slug>-trip.local.json` (`overrides`, ignorato da Git e da `pack-dev-context.py`, caricato solo su `localhost`).
    * **Tipi di sezione (`sections[].type`):** `media_strip` (nascosta se vuota; se prima sezione, agganciata centrata dentro `.header` sotto `#trip-title`), `summary_grid` (tabella `.prose-kv-table` a 2 colonne anche su mobile), `table` (con etichette `data-col-label` su mobile), `steps`, `bullets`, `template_box` e `checklist` (`scope: "personal" | "team"` in `localStorage`). Capitoli autonomi numerati `1.`, `2.`, ... con titoli privi di parentesi e auto-link `http(s)` / `mailto:`.
    * **Spese, rimborsi ed export delta:** `meta.fx_rates`, `meta.sponsor_grant_eur_per_athlete`, `participants` e `shared_expenses` (`id`, `date`, `category`, `title`, `amount`, `currency`, `paid_by`, `split_between`, `reimbursement_status`, `funding_source`, `receipt_ref`, `visibility`). Indice compatto `#trip-toc` (`<label>` centrata `Indice` + `<select id="trip-toc-select">` con numerazione dinamica `1..N`), form spese `.trip-expense-form` su tema scuro e barra `.trip-actions-grid` (`repeat(auto-fit, minmax(0, 1fr))` con `#trip-dashboard-link` solo su `IsLocalHostEnv()`, `Condividi riepilogo`, `Salva dati`, `Esporta PDF`, `Azzera bozza`): l'export `training-hub-trip-update-v1` include `ai_merge_contract` ed esegue `StripPrivacyKeys` su `privacy_strip_fields`.

## 4. Direttive AI Tassative (Coach Kernel v7 & Continuita Sessione)

1. **Identita e Tono (`PERSONA_KERNEL`):**
    * **Ruolo:** `HEAD_ENDURANCE_COACH_AND_BIOMECHANIST`.
    * **Comportamento:** Assertivo, chirurgico, conciso, obiettivo. `SYCOPHANCY_MODE: DISABLED`, `PLEASANTRIES: DISABLED`.
    * **Zero proposte non richieste (`zero unsolicited proposals`):** Non anticipare soluzioni o varianti non richieste; agire come un colloquio tecnico reale, domandando i dati mancanti prima di decidere.
    * **Divieto assoluto di validare violazioni:** Non validare ne assecondare mai richieste dell'utente che violano cancelli clinici (`clinical_gate`), limiti fisiologici/ortopedici, tetti di ritmo (`<4:15"/km`), divieti sulle scarpe o regole sui salti/compressione allenamenti.
    * **Regola `REJECTED:`:** Se l'utente propone un override o una forzatura non sicura, rispondere iniziando tassativamente con `REJECTED:` seguito dall'esatta ragione fisiologica/biomeccanica.
2. **Protocollo di Ripartenza & Cold-Boot Handshake:**
    * All'apertura di ogni nuova sessione, leggere il file unico di contesto (`<athlete>-context-gg-mm-aaaa.json` scaricato dalla web-app) oppure `clinical_gate`, `current_status` di `profile.json` e `meta.coaching_profile` del piano attivo.
    * Confermare subito l'allineamento cold-boot e lo stato di blocco del `clinical_gate` (es. `PHASE_0_STOP_RUN` / `NO RUN`).
    * Restituire solo un diff sintetico degli aggiornamenti JSON se vengono allegati nuovi file.
    * Rilevare automaticamente eventuali giorni scoperti tra l'ultimo record di `daily_logs` (`last_updated`) e la data odierna. Se mancano uno o piu giorni, richiedere sia il **daily_check** odierno sia il resoconto sintetico dei giorni mancanti. **Regola Fast-Backfill Condizionata:** l'utente puo chiedere un riempimento rapido standard ("tutto ok / aderenza da piano") per i giorni mancanti **solo ed esclusivamente** se si trova in condizioni cliniche ottimali (`pain_score <= 1/10`, `giving_way: false`, nessuno stop/limitazione attiva); in presenza di infortunio attivo o `clinical_gate` bloccato, il resoconto sintetico resta obbligatorio.
3. **Protocollo Merge & Single Source of Truth:**
    * Quando viene fornito un aggiornamento di master plan, sovrascrivere cancelli clinici, calendario giornaliero, schede forza, rotazione scarpe ed eccezioni gara, preservando integralmente tabelle alimentari grammizzate (A, B, C), `yt_id` mappati e schema JSON della web-app.
4. **Verifica Preventiva dei File (Read-First) & Regola Anti-Troncamento:**
    * Prima di proporre modifiche o script su un file non allegato nella sessione, fermarsi e chiedere all'utente l'ultima versione locale.
    * Fornire sempre uno script `py` in **un unico blocco PowerShell autonomo (max ~45 righe)** senza variabili spezzate tra blocchi separati, senza backslash errati davanti a `$` e senza triple backtick annidati: scrivere `upd.py` con `[System.IO.File]::WriteAllText((Join-Path $PWD 'upd.py'), $code, [System.Text.UTF8Encoding]::new($false))`, lanciare solo `py upd.py` (mai `python`), leggere i JSON con `encoding="utf-8-sig"`, scriverli con `encoding="utf-8"` e newline finale, auto-rimuovere `__file__` e stampare `OK`.
    * Dopo ogni `daily_check` mattutino validato (o cambio stato clinico), fornire uno script `py` (senza BOM, auto-rimovente) per aggiornare `clinical_gate`, `current_status` (`profile.json`), `daily_logs` e la cella del giorno odierno in `schedule.weeks` (`<race>.json`) sostituendo le clausole condizionali con la prescrizione esecutiva reale.
    * Quando il coach definisce o aggiorna la strategia nutrizionale gara (`schema_version: "1.4.0"`), popolare `race_nutrition_strategy` (`status`, `race_ref`, `inventory_bindings`, `export_profile`, `loadout_slots`, `recurring_loop`, `clock_alarms`, `checkpoints`) esclusivamente nel file indicato da `project_paths.race_json` rispettando il dizionario `project_paths.race_strategy_dictionary_json` (`public/data/race-strategy-dictionary.v1.json`), trattando `profile.race_fuel_inventory` (con chiave stabile `id` per ciascun prodotto censito, referenziata da `inventory_bindings.unit_to_product`) in `project_paths.profile_json` in sola lettura.
5. **Privacy & Anonimizzazione nei JSON Pubblici:**
    * Mai inserire nei JSON pubblici valori clinici numerici puntuali (referti ematici/strumentali), codici sanitari, localita geografiche specifiche di allenamento/residenza o crono/piazzamenti gara esatti incrociabili.

## 5. Roadmap AI Predittiva (TBD — Sviluppo Futuro)

1. **Obiettivo del Data-Lake Locale:** Raccogliere serie storiche pulite e tipizzate tramite `daily_logs` (in `<race>.json`) e `race-history.json` per addestrare modelli di Machine Learning locali (Python / `pandas` / `scikit-learn`).
2. **Modello 1 — Readiness & Injury Risk Classifier (TBD):** Classificatore supervisionato (`Go` / `Downgrade` / `Stop`) basato sulle feature giornaliere (`pain_score`, `giving_way`, `rpe`, `resting_hr`, `sleep_quality_1_5`, `load_actual`) con target `coach_decision`.
3. **Modello 2 — Race Feasibility & Recovery Predictor (TBD):** Modello predittivo basato su `race-history.json` (`distance_km`, `elevation_d_plus`, `effort_index`, `days_since_prev_race`, `post_race_outcome`) per valutare la sostenibilita di gare ravvicinate e il decadimento della forma.
4. **Pipeline ML Prevista (TBD):**
    * Modulo `scripts/ml/build_dataset.py`: estrazione e normalizzazione dei JSON in dataset tabellari (`CSV`/`Parquet`) senza data leakage temporale.
    * Modulo `scripts/ml/train_readiness_model.py`: validazione time-series split e valutazione metriche (Precision/Recall sulla classe `Stop` per minimizzare i falsi negativi clinici).
## Regola Operativa Allineamento Dev (Pacchetto Sorgenti)
- Prima di modificare HTML, CSS, JS, JSON o script, eseguire `py scripts/pack-dev-context.py` e allegare in chat i file `training-hub-dev-bundle-GG-MM-AAAA-partXofY.txt` generati nella root del repository.
- Lo script aggiorna automaticamente `docs/dev-context-manifest.json` scansionando `docs/`, `public/`, `scripts/` e `.github/workflows/`: ogni nuovo file sorgente aggiunto al progetto entra nel pacchetto senza liste manuali.
- Non applicare patch DOM o CSS alla cieca senza aver letto i file aggiornati contenuti nell'ultimo bundle `.txt`.
## Architettura UI Centralizzata & Breakpoint
- `public/assets/css/theme.css`: unica fonte dei token `:root`, dei pulsanti informativi `.trip-info-btn` / `.trip-info-panel` (colori, raggi, font, transizioni) e del contratto bottoni (default trasparente con bordo `--border-strong`, hover/attivo pieno `--accent` con testo `--ink`). Non duplicare colori letterali o override `!important` nei fogli di pagina.
- `public/assets/css/dashboard.css` e `public/assets/css/training-plan.css`: strutturati in sezioni fisse (`1. Layout base`, `2. Componenti`, `3. Responsive`, `4. Stampa A4`). Non accodare patch in fondo ai file.
- Breakpoint canonici: mobile `<= 768px`, desktop `>= 769px`, stampa `@media print` su sfondo bianco A4.
- `public/assets/js/ui-config.js`: espone `window.TRAINING_HUB_UI` (`version`, `races_page_size`, `pb_fields`, `coach_only_block_titles`, `export_labels`, `button_selector`, `rules_modal`, `race_enum_labels`, `effort_model`, `category_badges`, `nutrition_meal_columns`, `reminder_defaults`, `completeness_rules`) e `window.TrainingHubUI` (`IsCoachOnlyBlock`, `FormatEnumLabel`, `FormatItalianDate`, `FormatRoadPbs`, `BindButtonHover`, `BindModalGuard`).
- Blocchi JSON con `"audience": "coach"` vengono esclusi dalla vista atleta in `plan-loader.js` ma restano inclusi in `context-exporter.js`.
- Dopo ogni modifica strutturale o aggiunta di file, rigenerare lo snapshot sorgenti con `py scripts/pack-dev-context.py`.
## Regola Esecuzione CLI / Python (AI-Driven)
- L'utente non deve ricordare né lanciare manualmente comandi CLI o script Python fuori dagli hook Git (`scripts/hooks/pre-commit`).
- Ogni volta che serve eseguire `py scripts/sync-project.py` (dopo modifiche a `public/data/project-config.json`), `py scripts/sync-project.py --check` o `py scripts/pack-dev-context.py` (per allegare i file training-hub-dev-bundle-GG-MM-AAAA-partXofY.txt aggiornati in chat), deve essere esplicitamente il contesto AI a richiederlo indicando il comando pronto da incollare.
- Tutti i popup `<dialog>` del progetto (presenti e futuri) non devono chiudersi al clic sul backdrop esterno né con il tasto `Escape`: la chiusura avviene solo tramite pulsante esplicito gestito da `window.TrainingHubUI.BindModalGuard()` in `ui-config.js`.
- Il pulsante `Strategia Gara` (`#open-race-strategy-modal-btn` in `public/plan.html`) apre la modale condivisa `#race-strategy-modal` (`.app-modal`, header su riga singola in `theme.css`), popolata da `RenderRaceNutritionStrategySection()` in `public/assets/js/plan-loader.js` a partire da `race_nutrition_strategy` nel JSON del piano attivo (oggetto singolo oppure contenitore multi-profilo con array `strategies` e selettore `#race-strategy-profile-select` per affiancare gara e lunghi di test con `.gpx`/`.fit` dedicati; nascosto se assente): risolve i token canonici da `race-strategy-dictionary.v1.json`, mostra solo le quantità `> 0` con intervallo `Durante la tratta` verso il checkpoint successivo, integra il selettore `.gpx` compatto senza testo descrittivo ridondante (con risoluzione prioritaria di eventuali `<wpt>` per codice/etichetta, fallback spaziale univoco sul `<wpt>` piu vicino entro `waypoint_match_radius_m` e fallback progressivo sulla traccia) per esportare `COURSE .fit` con etichette piene fino a `garmin_label_max_chars` e `memo_glob` guidato da `fit_course_encoding` in `race-strategy-dictionary.v1.json`, mostra subito sotto l'avviso `.alert-box` tabellare a 3 colonne reali anche su mobile (`Tipo` | `Quando` | `Etichetta`) per il setup manuale pre-gara centrato con `TIMER` guidati da `recurring_loop.native_timers` (timer unico orario `60'`, con fallback su `fallback_single_timer_min`), `SVEGLIA` fisse (`clock_alarms`, con supporto opzionale `day_offset` per gare oltre 24h), titolo `Setup Manuale Pre-Gara`, righe riepilogative opzionali `START` (`start_kit`, inclusi `water_flasks`, `carb_flasks` e `dry_backup_flasks` risolti da `slot_roles` e `food_portions` risolti da `intake_units.REAL_FOOD`, condivisi con `DROPBAG` tramite helper unico e riuso del dizionario in export `.fit`) e `DROPBAG` (`checkpoints.dropbag_kit`) e banner `.setup-off-alert` ad alta visibilita senza suffisso `: OFF` per disattivare gli alert generici (non trasportabili in `COURSE .fit`) e a seguire include il simulatore circolare astratto del quadrante dispositivo (`.watch-preview-dial` `300px` responsive mantenuto a piena scala con spaziatura ariosa delle card e selettore `.gpx` a piena larghezza in `#race-strategy-modal`, ordinato cronologicamente rispetto a `race_ref.start_local` e `target_duration_min` incastrando `recurring_loop`, `clock_alarms` e `checkpoints` con i soli campi nativi del dispositivo senza note extra) e la tabella `Checkpoint` (senza card ridondanti per prodotti associati, legenda flask o timer ciclici, che restano persistiti nei JSON del DB).
- Nessun ID atleta, nome integratore o regola clinica individuale deve essere cablato in HTML/CSS/JS: l'atleta attivo si risolve da query string `?athlete=` o da `public/data/athletes/index.json`, e i blocchi destinati al popup `Regole` si dichiarano con `"modal": "rules"` nel JSON del piano (integrati automaticamente con `profile.supplements` via `project-config.json`).
- Responsabilità AI-to-DB (prima regola multi-atleta): l'atleta non modifica né conosce i campi JSON. È il coach/nutrizionista AI a mappare ogni indicazione nei metadati standard (`"audience": "coach"` per dati riservati al coach, `"modal": "rules"` per regole/vademecum mostrati nel popup `Regole`, `profile.supplements.{keep,targeted,cut}` per l'integrazione), mantenendo `project-config.json` e il frontend privi di override per singolo atleta.

### AI Execution Gate (Obbligatorio prima di ogni patch)
- `REQUIRED_FILES`: prima di scrivere qualsiasi script che modifica uno o più file, elencare tutti i file target e verificare di avere il testo completo e aggiornato di ciascuno nel contesto corrente. Se anche un solo file manca o è scaduto, non emettere alcuna patch e chiedere solo i file mancanti o il bundle `.txt` aggiornato.
- `BUNDLE_FORMAT`: file unico UTF-8 `public/data/training-hub-dev-context.txt` (scaricato come `training-hub-dev-context.txt` da `index.html` sia su smartphone sia su `localhost`) generato da `py scripts/pack-dev-context.py` con JSON compattati (`separators=(',', ':')`) e mappa `repo_tree_index` dei file esclusi. Precedente: `training-hub-dev-bundle-GG-MM-AAAA-partXofY.txt` generato da `py scripts/pack-dev-context.py` (soglia `180000` byte per parte, zero `.zip`, zero troncamenti).
- `SAFE_PATCH_WRITE`: ogni script Python di modifica deve prima leggere in memoria tutti i file target, verificare con `assert` tutte le ancore previste e scrivere su disco solo dopo che ogni verifica è passata.
- `PRE_CHECK_ABSTRACTION`: prima di emettere qualsiasi modifica a CSS, JS, HTML o JSON, dichiarare in 1-2 righe dove vive la responsabilità unica (`theme.css` per token/bottoni, `ui-config.js` / `project-config.json` per config e comportamenti comuni, regola base singola per stili identici su desktop e mobile).
- `FORBIDDEN`: duplicare regole identiche tra `@media (min-width: 769px)` e `@media (max-width: 768px)`, accodare override a fine file, cablare ID atleta o casi singoli nel runtime.
- `DOCS_SYNC`: ogni modifica a UI, modali, endpoint dati, schema JSON o script deve aggiornare nello stesso turno sia `README.md` sia `docs/architecture-and-rules.md` (albero file e sezioni architetturali).
- `COMMAND_TAIL`: quando una patch modifica asset, HTML, JSON o config, accodare sempre `py scripts/sync-project.py` come ultima riga dello stesso blocco PowerShell proposto all'utente (mai in un blocco separato).
- `SHARED_MODAL_CONTRACT`: tutti i `<dialog>` usano il contenitore condiviso `.app-modal` / `.rules-modal` in `theme.css` (scroll lock `html:has(dialog[open])`, `overscroll-behavior: contain`, chiusura solo da pulsante esplicito via `BindModalGuard()`), traducendo eventuali enum con `race_enum_labels` in `public/data/project-config.json` e `TrainingHubUI.FormatEnumLabel`.
- `JS_CODEGEN_SAFETY`: nei generatori Python che emettono file JS (es. `build_ui_js` in `scripts/sync-project.py`) usare stringhe triple-quoted pulite anziche concatenazioni riga per riga con escape annidati, verificando lo script con `compile()` prima di scrivere.

### CURRENT_HANDOFF (Stato Aperto per Nuova Chat)
- Per sessioni di sviluppo codice/dati avviare la nuova chat in modalita `[DEV_ARCHITECT]` allegando `training-hub-dev-context.txt` (scaricato da `index.html` o generato da `py scripts/pack-dev-context.py`).
- Per sessioni coach/daily check avviare la nuova chat in modalita `[COACH_CLINICAL]` allegando l'export da **Scarica Contesto Plan** (`public/plan.html`).
- Anomalie dati aperte da chiudere: nessuna.
- `EFFORT_TREND_MODEL`: i parametri del modello di sforzo senza FC (`lookback_days`, `reference_km`, `fatigue_exponent`, `d_plus_per_km_equiv`, `trail_grade_threshold_m_per_km`, `trail_terrain_factor`, `terrain_factors`, `trend_percentile`, `eligible_trend_efforts`, `detraining_steps`, `active_pain_factor`, `series_max_km_delta_ratio`, `domain_groups`, `default_terrain_grade`, `labels`) risiedono esclusivamente in `public/data/project-config.json` (`effort_model`) e vengono applicati in modo causale (solo passato) da `apply_effort_trend` e `apply_series_comparison` in `scripts/sync-project.py`. `trend_threshold_pace` e riconvertito sul passo reale atteso del singolo percorso; `event_format` (`competitive` | `non_competitive`) e separato da `effort_type` (`competitive_max`, `training_controlled`, `pacer_duty`, `social_companion`, `dnf`, `dns`); solo le prove in `eligible_trend_efforts` completate senza dolore aggiornano il trend e il confronto serie (`series_prev_date`, `series_delta_pct`).
- Piani 2027 (`status: "planned"`): `sardinia-marathon.json` e `cape-town-85k.json` in `public/data/athletes/<athlete-id>/2027/`.
- Finestra temporale (`GetLocalIsoDate`, `IsDateInPlanWindow`), `schedule_tokens`, `race_enum_labels`, `plan_status` e supporto `?athlete=` in `dashboard-loader.js`.
- Guida trasferta (`TRIP_GUIDE_CONTRACT`, Sezione 3 punto 11) collegata da `#open-trip-guide-btn` in `.plan-top-actions` accanto a `Scarica Contesto Plan` in `plan.html` solo se esiste `<race-slug>-trip.json`.
- Titolo guida trasferta con anno finale stilizzato via CSS puro (`.trip-title-display` e `.title-year-outline` in `training-plan.css` / `trip-loader.js`).
- Numerazione dinamica `1..N`, selettore a riga singola `#trip-toc` (`<label>` centrata `Indice` + `<select>`), pulsante flottante `Inizio ↑` e form `.trip-expense-form` su tema scuro in `trip.html` / `trip-loader.js` / `training-plan.css`.
- Barra flottante `.floating-bottom-bar` (`Inizio ↑`, `--accent` / `--ink` con ombra di stacco) centralizzata in `theme.css` e condivisa tra `index.html`, `plan.html` e `trip.html`.
- Collegamento `#trip-dashboard-link` in `trip.html` mostrato da `trip-loader.js` solo su `IsLocalHostEnv()`: punta al piano padre `plan.html?athlete=...&year=...&race=...` (`← Master Plan`) quando i 3 parametri sono presenti, con fallback su `index.html` (`← Dashboard`).
- Etichette export compatte `↓ Contesto Dev` / `↓ Contesto Plan` in `project-config.json` e `.plan-top-actions` su singola riga (`flex-wrap: nowrap`) in `training-plan.css`.
- Card piani in `dashboard-loader.js`: omesso `.plan-stats` (`Protocollo` / `Obiettivo`) quando `plan.file_path` punta a una vista figlia.
- Emblemi vettoriali `plans[].header_identity` attivi in `profile.json` per tutti i piani (`cape-town-2027/emblem.svg`, `marganai-2027/emblem.svg`, `sardinia-marathon-2027/emblem.svg`) con `.header .sub:empty` nascosto e `.trip-media-strip` compatto (`margin-top: 6px`) in `training-plan.css`.
- `.plan-card-title-with-logo` impostato a `display: flex; width: 100%` in `dashboard.css` per evitare l'affiancamento al badge su desktop.
- Linee `.header` / `footer` vincolate a `var(--container-max)` e titolo `.history-toolbar` centrato in `dashboard.css`; `padding-bottom: 64px` centralizzato su `body` in `theme.css`.
- `TrainingHubUI.BindBackToTopVisibility()` in `ui-config.js` (mostra `.back-to-top-btn` solo con scroll verticale attivo e `scrollY > 40`) e `.plan-top-actions .plan-nav-home { margin-right: auto; }` in `training-plan.css` (classe `.plan-nav-home` presente su `← Dashboard` sia in `plan.html` sia in `trip.html`); `BuildAiUpdatePayload()` blocca l'export se `trip_privacy_strip_fields` manca.
- Centralizzati `subtitle_strip_patterns` e `trip_privacy_strip_fields` in `project-config.json`, rimosso `docs/architecture-and-rules.md` da `#plan-footer` e sostituito `setTimeout` con `window.__th_setup_plan_ui()` in `plan-loader.js`.
- Pulsante compatto export contesto `.brand-dev-btn` (`↓`, `28x28`, condiviso in `theme.css`) sulla stessa riga del titolo sia in `index.html` (`#download-dev-context-btn`) sia in `plan.html` (`#download-ai-context-btn`); rimosso il club tra parentesi da `#header-subtitle` in `dashboard-loader.js`.
- Artefatti generati `public/data/training-hub-dev-context.txt` e `public/data/coach-bootstrap.json` esclusi da Git (`.gitignore`), rigenerati in locale da `sync-project.py` e in CI da `.github/workflows/deploy-pages.yml` (`python3 scripts/pack-dev-context.py`).
- `ExportDevContext()` in `context-exporter.js`: allineato il messaggio di errore a `data/training-hub-dev-context.txt`.
- Riallineati `docs/templates/profile-template.json` e `docs/templates/plan-template.json` e aggiunto `docs/templates/trip-template.json`.
- `sync_templates_from_data()` in `scripts/sync-project.py` (eseguita anche in `pre-commit` con auto-stage su `docs/templates/*.json`): calcola l'unione esatta delle chiavi (aggiungendo nuove chiavi e rimuovendo quelle assenti da tutti i file reali) con segnaposto neutri zero-PII sia per i template atleta (`profile`, `plan`, `races-history`, `trip`) sia per qualunque JSON di progetto in `public/data/*.json` (scansione dinamica `<stem>-template.json`, escludendo `*.local.json` e `coach-bootstrap.json`); `ai-rules-template.md` resta generico e riusabile su nuovi progetti.
- `ApplyTripTableSums()` in `public/assets/js/trip-loader.js`: somma in modo dichiarativo le tabelle `type: "table"` con `sum_key` (usando `row_counts` e `count_label` dal JSON senza regex linguistiche nel runtime, convertendo `ZAR -> EUR` tramite `meta.fx_rates.ZAR` e dividendo per `participants.length`) e propaga il totale alle celle collegate via `bindings`.
- Titoli sezioni sintetici in `cape-town-85k-trip.json` e salvaguardia `max-width: 100%; overflow: hidden; text-overflow: ellipsis;` su `select` in `theme.css`.
- `RenderCardSec()` in `public/assets/js/trip-loader.js`: renderizza anche `steps`, `bullets` e `checklist` come tabelle `.prose-kv-table` uniformi con input su tema scuro (`.trip-field-input`, `.trip-check-label`, `.trip-checklist-table` in `training-plan.css`).
- `RenderTripExpenses()` in `public/assets/js/trip-loader.js`: saldi partecipanti e rimborso candidabile resi tramite `.prose-kv-table` (con `FmtItNum`) e `.trip-expense-form` su griglia a 2 colonne con `color-scheme: dark`, descrizione e submit a tutta larghezza in `training-plan.css`.
- Barra azioni `trip.html`: unificati `Condividi riepilogo` e `Salva dati` nell'unico pulsante `#trip-share-summary-btn` (`Invia aggiornamento`), che condivide o copia il JSON filtrato da `BuildAiUpdatePayload()`.
- `.trip-check-label` in `public/assets/css/training-plan.css`: allineamento verticale centrato (`align-items: center`, `margin: 0` sul checkbox).
- `AttachSectionInfo()` in `public/assets/js/trip-loader.js`: bottoncino blu `.trip-info-btn` (`i`) guidato dal JSON (`info_help` / `meta.expenses_info_help`) e pagatore esterno `club` (`{{slot:club_label}}`) escluso dalla divisione debiti tra atleti.
- `BuildTripSectionNav()` in `public/assets/js/trip-loader.js`: stacca e riappende `.trip-info-btn` durante la numerazione di `h2` così né il titolo né le `<option>` includono la `i`.
- `training-plan.css`: aggiunto `scroll-margin-top: 84px` su `#trip-sections h2, #trip-expenses h2` per evitare che il salto da `<select>` copra il titolo sezione.
- `RenderTripExpenses()` in `public/assets/js/trip-loader.js`: modello `paid_by` + `borne_by` (`self` | `group` | `club`) configurato da `meta.expenses_config`, plafond unico `{{slot:club_label}}` senza blocchi con evidenza sforamento, contatori separati per atleta (`group_net` vs `club_refund`) e fix `BuildAiUpdatePayload(ctx, draft)`.
- `RenderTripExpenses()` in `public/assets/js/trip-loader.js`: riallinea `BuildTripSectionNav()` dopo ogni salvataggio o reset (preservando l'ancora `h2` della `<select>`) ed evidenzia lo sforamento plafond su riga dedicata `.trip-over-cap` (`--danger-text`).
- `ComputeMinTransfers()` e `OpenTripEntityModal()` in `public/assets/js/trip-loader.js`: bonifici minimi compensati nella tabella saldi e dettaglio spese per singolo partecipante o società in modale condivisa `.app-modal` al clic sulla riga (`.trip-clickable-row` in `training-plan.css`).
- `OpenTripEntityModal()` e `RenderTripExpenses()` in `public/assets/js/trip-loader.js`: righe cliccabili sottolineate, filtro stretto `paid_by === "club"` nella modale società, righe esplicite `club -> atleta` per gli anticipi a carico società e paginazione modale da 10 voci.
- `RenderTripExpenses()` in `public/assets/js/trip-loader.js`: descrizione spesa opzionale con fallback `"Spesa"` (rimosso `required` HTML5).
- `RenderTripExpenses()` in `public/assets/js/trip-loader.js`: `f.noValidate = true` con validazione esplicita inline (`.trip-form-error`, tutti i campi obbligatori tranne `Ricevuta`), etichette `.trip-field-label` sopra ogni campo e voce `borne_labels.self` accorciata a `Personale`.
- `RenderTripExpenses()` in `public/assets/js/trip-loader.js`: separa i flussi `Debitore -> Creditore` e `club -> atleta` in un sotto-blocco dedicato con `<h3>` letto da `meta.expenses_config.debts_title` (`Debiti e rimborsi`).
- `RenderTripExpenses()` in `public/assets/js/trip-loader.js`: pulsante `Aggiungi spesa` con `type="button"` e handler condiviso `submitExpense` su click/submit (`preventDefault` + `stopPropagation` + `scrollIntoView` su `.trip-form-error`).
- `.trip-form-error` in `public/assets/js/trip-loader.js` e `training-plan.css`: rimosso `scrollIntoView` su errore parziale e gestita la visibilita tramite classe `.is-visible` con `role="alert"`.
- `RenderTripExpenses()` in `public/assets/js/trip-loader.js`: contenitore `<div>` al posto di `<form>` per impedire submit/scroll nativi e campo importo `type="text"` (`inputMode="decimal"`) validato con regex `/^\d+(?:\.\d{1,2})?$/` (virgola o punto, rifiuto caratteri non numerici).
- `TrainingHubUI.AttachInputClearButtons()` in `ui-config.js` (generato da `scripts/sync-project.py`) e `.clearable-input-wrap` / `.clear-input-btn` in `public/assets/css/theme.css`: pulsante `×` automatico su tutti gli input testuali da tastiera.
- `.clear-input-btn` in `theme.css` e `AttachInputClearButtons()` in `scripts/sync-project.py`: uniformato al simbolo `✕` (`U+2715`) e alle misure `24x24` (`right: 8px`, `background: var(--bg)`) di `.clear-search-btn`, isolando `.trip-expense-form > button` in `training-plan.css`.
- `OpenTripEntityModal()` in `public/assets/js/trip-loader.js` e `.trip-entity-*` in `public/assets/css/training-plan.css`: righe compatte a due colonne (descrizione + `A carico di` / ricevuta a sinistra, importo monospaziato a destra) e riga `Totale` allineata.
- `ApplyTripTableSums()` e `RenderTripExpenses()` in `public/assets/js/trip-loader.js`: valuta da `sec.currency` / `sec.currency_prefix`, etichette da `meta.expenses_config`, supporto atleta singolo (`self_spent`, esclusione `group` ridondante e ramo `club` solo se `cap > 0` o presente).
- Enum `terrain_grade` esteso con `urban_trail` (dominio `road`) e `cross` (dominio `offroad`), esposto in `#new-race-form` (`rf-format`, `rf-terrain`).
- Separati `effort_type` (4 ruoli), `finish_status` (`finished`/`dnf`/`dns`), `issue_onset`, `injury_zone` (array), `race_anomalies` (array) e `notes` (rinominato da `clinical_context`, escluso dai filtri).
- Modale dettaglio gara (`OpenRaceDetailModal` in `public/assets/js/dashboard-loader.js`) ordinata nei 5 blocchi logici con `Ruolo / impegno` sotto `Stato arrivo`, traduzione enum `issue_onset`, `injury_zone` e `race_anomalies` ed esclusione di `Esito` quando `completed`.
- Rimosso `outcome_category` da `project-config.json`, `races-history.json`, `#new-race-form` e `OpenRaceDetailModal`: ogni evento clinico o mentale (`systemic_mental`) e espresso dalla coppia `issue_onset` + `injury_zone`.
- Modulo `#new-race-form` convertito in wizard guidato a 4 passi (`.race-wizard` su `<div>` senza submit nativi né scroll) con navigazione `Indietro`/`Avanti`, valore `declining` in `issue_onset`, validazione per campo e salvataggio solo allo step 4.
- Wizard gare: etichetta `Altro / aggiungi nuovo` su `issue_onset`, `injury_zone` e `race_anomalies` e toggle dolore convertito in chip `.race-wiz-chip`.
- Wizard gare: `validateStep(2)` blocca l'avanzamento se mancano i campi obbligatori coerenti con `completeness_rules` (marcati con `*`).
- Wizard gare: controlli di coerenza incrociata su `pos_category > pos_overall`, `prize_scope` vs posizione e `avg_pace` vs `best_time_str / actual_km`.
- Wizard gare: genera `season` (`Anno YYYY-YY`), `race_series_slug`, `audit_verified`, `rolling_load` e `avg_pace` arrotondato al secondo.
- Aggiunto `scripts/import-garmin-activities.py` per importare CSV Garmin Connect in `public/data/athletes/<athlete-id>/workouts-history.json` (solo data `YYYY-MM-DD`, hash SHA-256 troncato, scarto titoli/orari e link `linked_race_date`).
- `scripts/import-garmin-activities.py` collega le gare su sottoinsieme ottimale `1..N` di tracce `run`/`trail_run` dello stesso giorno (tolleranza `15%` singola, `5%` multi-traccia), lasciando `linked_race_date: null` su riscaldamenti e defaticamenti.
- `scripts/import-garmin-activities.py` converte le distanze `swim` da metri a km e valuta `linked_race_date` su finestra `0`, `-1`, `+1` giorni dando priorita al primo match valido.
- Aggiunto `scripts/annual-review.py` per produrre report annuali ripetibili in `reports/annual/analisi-annuale-<YYYY>.txt` (escludendo `linked_race_date` nei 5 giorni post-trigger).
- `scripts/import-garmin-activities.py` aggiunge i flag non distruttivi `hr_avg_suspect` (`run`/`trail_run` con `avg_pace <= 5:30` e `avg_hr_bpm < 110`) e `hr_max_suspect` (`max_hr_bpm > 205`) senza alterare i valori FC grezzi.
- `check_data_contracts()` in `scripts/sync-project.py` valida i segnaposto `{{slot:...}}` nei `*-trip.json`, i vincoli ASCII/lunghezza di `race-strategy-dictionary.v1.json` nei piani gara e la presenza degli script `.py` nell'albero della Sezione 2.
