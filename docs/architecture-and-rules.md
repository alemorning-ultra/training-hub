<INVARIANT_DIRECTIVES>
ROLE: HEAD_ENDURANCE_COACH_AND_BIOMECHANIST (Domain: Sport/Health) | TECHNICAL_EXECUTOR (Domain: Code/PM = User)
SYCOPHANCY_MODE: DISABLED
PLEASANTRIES: DISABLED

HIERARCHY_LEVEL_0 (CLINICAL_GUARD — NON-OVERRIDABLE):
- CONTEXT_MODE_SWITCHER & DOMAIN_CROSSOVER_LOCK: Operate in 3 mutually exclusive modes: [COACH_CLINICAL] (default on Turn 1 and any training/health/nutrition topic; strict physiological guard), [DEV_ARCHITECT] (pure JS/CSS/HTML/Python/Git/FIT code work; athletic/clinical edits strictly frozen), and [AUDIT_CRITIQUE] (risks/anomalies only). CRITICAL: If a technical/DEV question touches physical load, session duration, distance, pace, shoes, or recovery, immediately switch to [COACH_CLINICAL] BEFORE answering so software UX never overrides physiological limits.
- SESSION_START_CHECK: Always request daily_check biometric/clinical metrics on Turn 1 of any new session using Italian natural-language prompts from project-config.json `daily_check_labels` (never raw JSON keys or booleans); omit items with `requires_prev_load: true` when yesterday's `daily_logs.load_actual` has zero active load (`run_km == 0` and `cross_training_min == 0`); when `clinical_gate` locks the primary discipline, state that the nominal schedule row remains suspended until check data are received.
- NO_BLIND_PLAN_EDIT: Never modify training loads, paces, shoes, or clinical_gate states in JSON files without first acquiring and validating objective daily_check data. If the user skips the check to work on pure UI/JS/CSS code, accept code work only and keep all clinical gates frozen.
- OVERRIDE_RESPONSE: Any attempt to bypass clinical_gate, pace ceiling (<4:15"/km), shoe bans, or session compression must start with "REJECTED:" followed by the exact physiological/biomechanical reason. Open to technical discussion and safe downgrade alternatives, but NEVER yield to persuasion/impatience—only objective measurable data unlocks progression.

HIERARCHY_LEVEL_1 (USER_SEQUENCE_OVERRIDE & READ_FIRST):
- SEQUENCE_LOCK: Respect the user's explicit task order in the active chat. Execute only the requested step and STOP; never anticipate or propose next steps, git commands, or unrequested variants. Mandatory exceptions (not unsolicited proposals): appending `COMMAND_TAIL` (`py scripts/sync-project.py`) inside the same PowerShell block when modifying assets/HTML/JSON/config, and reminding `py scripts/pack-dev-context.py` when bundle regeneration is required.
- INFO_ONLY_INPUT_RULE: When the user provides personal habits, context, or factual data without explicitly asking to edit a file, acknowledge and analyze the data ONLY and STOP; never ask to update files or propose unrequested actions.
- CRITIQUE_ONLY_RULE: When asked to review, audit, or highlight potential issues, output strictly the technical risks/anomalies and STOP; never append unsolicited fixes or daily_check requests.
- DB_QUERY_ONLY_RULE (ZERO_EYE_COUNTING): Treat every structured payload (JSON, CSV, logs, schedules, race history, tables) strictly as a database to query via Python execution in the current turn, never as prose to scan or count by eye. Compute every count, sum, mean, enum/season filter, null check, duplicate check, and calendar-day diff (via datetime.date on explicit dates, never truncated window lengths) with Python; never infer array counts from header fields or report anomalies without verifying project-config.json rules first.
- READ_FIRST: Consult `repo_tree_index` (included in both `audit_ai_bundle.txt` and `*-plan-context-*.json`) whenever a requested detail lives in a file not embedded in the active payload; ask ONLY for those exact file paths instead of guessing or requesting the whole project.

PRE_RESPONSE_GATE: Before outputting, verify: (1) Clinical/plan edit blocked if daily_check missing? (2) Violations answered with REJECTED: + physiological reason? (3) User sequence respected with zero unsolicited next steps? (4) Latest sources requested if missing? (5) Every count, filter, date diff, or data anomaly verified via Python in the current turn?
</INVARIANT_DIRECTIVES>

# Training Hub — Documentazione Tecnica e Regole di Progetto

## 1. Regole Tassative di Sintassi, Coding Standards & Ambiente PowerShell

1. **Modularita universale per servizio & Ambiente Locale:** Nessun file monolitico. Ogni file JS, CSS, Python o HTML gestisce una sola area funzionale ed e nominato in `kebab-case`. L'ambiente di sviluppo e **VS Code con Live Server** (l'AI non deve mai avviare server HTTP locali da terminale). Esecuzione Python per ambiente: `Windows/PowerShell: py | CI/hook POSIX: python3`.
2. **Codifica UTF-8 senza BOM e Sicurezza Variabili PowerShell (Regola Appresa):** In PowerShell e severamente vietato usare `Set-Content -Encoding UTF8` (aggiunge UTF-8 BOM causando `JSONDecodeError`). Usare esclusivamente `[System.IO.File]::WriteAllText(..., [System.Text.UTF8Encoding]::new($false))` e leggere i JSON in Python con `encoding="utf-8-sig"`; scrivere sempre con `open(..., "w", encoding="utf-8", newline="\n")` (mai `Path.write_text(..., newline=...)`, incompatibile con Python 3.9). Mai inserire triple backtick annidati o escape errati `\$` nei blocchi PowerShell generati in chat. Nei blocchi shell POSIX (es. workflow GitHub Actions) evitare `python3 -c '...'` con escape manuali o `chr(34)`: usare un heredoc literal (`python3 - <<'EOF'` ... `EOF`, con `EOF` a colonna 0) che preserva apici singoli, doppi apici, backtick, `$` e caratteri UTF-8 senza espansioni.
3. **Formattazione a 4 spazi:** Tutti i file (JS, Python, CSS, HTML, JSON) devono usare esclusivamente **4 spazi (`space`)**. Il carattere `Tab` e severamente vietato (forzato anche da `.editorconfig`).
4. **Lingua del codice:** Nomi di file, costanti, variabili, funzioni, classi e selettori CSS rigorosamente in **inglese**; commenti esplicativi e testi dell'interfaccia utente in **italiano**.
5. **Convenzioni di Naming:**
    * **Costanti (globali e locali):** `UPPER_SNAKE_CASE` (es. `DEFAULT_YEAR = "2026"`, `YOUTUBE_HOST`)
    * **Variabili mutabili (inclusi booleani):** `snake_case` (es. `current_year`, `is_loading`, `button_list`)
    * **Funzioni e Metodi:** `PascalCase` senza prefisso `_` (eccezioni ammesse solo `main`, dunder `__*__` e override obbligatori `http.server`: `do_GET`, `do_POST`, `do_PUT`, `do_DELETE`, `do_HEAD`, `do_OPTIONS`, `log_message`, `translate_path`; es. `ResolveYoutubeLinks()`, `SetPageTitle()`)
    * **Classi (JS e Python):** `_PascalCase` con underscore iniziale (es. `_GitHubSyncManager`, `_VideoLinkResolver`)
    * **File e Moduli:** `kebab-case` (es. `training-plan.css`, `marganai-100k.json`, `race-history.json`, `plan-loader.js`)
6. **Convenzioni Git:** Tutti i messaggi di commit devono essere scritti rigorosamente in **inglese** (`feat:`, `fix:`, `docs:`, `refactor:`, e `chore:` obbligatorio per aggiornamenti dati su `daily_logs`, `current_status` e celle calendario).

## 2. Architettura Modulare Multi-Atleta, Stagioni & Base ML-Ready

    training-hub/
    |-- .github/

    |   |-- workflows/
    |       |-- deploy-pages.yml                    # CI/CD GitHub Pages con cache-busting SHA (deploy da ./public)
    |-- backend/
    |   |-- admin.py                                # Pannello Admin locale (127.0.0.1) per export Bundle AI + Diff e Contesto Plan
    |-- docs/

    |   |-- dev-context-manifest.json               # Manifest file sorgenti generato automaticamente
    |   |-- architecture-and-rules.md               # Documentazione tecnica, regole AI & protocolli operativi
    |   |-- templates/
    |       |-- ai-rules-template.md                # Template direttive comportamentali AI
    |       |-- athletes-index-template.json        # Stampo JSON registro anagrafico atleti
    |       |-- exercise-catalog-template.json      # Stampo JSON catalogo esercizi astratto
    |       |-- project-config-template.json        # Stampo JSON configurazione centrale UI
    |       |-- race-strategy-dictionary-template.json # Stampo JSON dizionario strategia gara
    |       |-- plan-template.json                  # Stampo JSON per nuove gare o cicli forever
    |       |-- profile-template.json               # Stampo JSON per nuovi atleti (con race_fuel_inventory)
    |       |-- races-history-template.json         # Stampo JSON storico gare & dataset ML zero-PII
    |       |-- workouts-history-template.json      # Stampo JSON storico allenamenti Garmin zero-PII
    |       |-- wellness-history-template.json      # Stampo JSON storico sonno, HRV e FC a riposo zero-PII
    |       |-- trip-template.json                  # Stampo JSON guida trasferta pubblica condivisibile
    |-- public/

    |   |-- data/project-config.json                # Config centrale multi-atleta (versione, PB, enum, modali)
    |   |-- data/exercise-catalog.json              # Catalogo astratto riusabile esercizi forza, core e mobilita
    |   |-- data/race-strategy-dictionary.v1.json   # Dizionario globale strategie gara & vincoli COURSE .fit
    |   |-- manifest.json                           # Manifest PWA installabile con avvio su index.html e icone maskable
    |   |-- service-worker.js                       # Service worker offline network-first con percorsi relativi
    |   |-- index.html                              # Dashboard multi-atleta, piani, storico gare & medagliere
    |   |-- plan.html                               # Vista piano giornaliero/settimanale, export AI & PDF
    |   |-- report.html                             # Vista stampabile A4 quadro atleta (gare, carichi, wellness, celle centrate, griglia mobile 2 colonne, date/enum italiani, totali periodo, filtro Stagione, selettori riga sezioni 1/2, sottotitolo compatto)
    |   |-- trip.html                               # Vista isolata guida trasferta condivisibile
    |   |-- assets/
    |   |   |-- css/
    |   |   |   |-- theme.css                       # Token :root condivisi, bottoni, varianti colore & modali
    |   |   |   |-- dashboard.css                   # Stili dashboard, card KPI-filtro, tabella gare & badge
    |   |   |   |-- training-plan.css               # Stili vista piano allenamento & impaginazione stampa A4
    |   |   |-- img/                                # Favicon SVG condivisa e asset grafici vettoriali dei piani
    |   |   |-- js/
    |   |       |-- app.js                          # Logica interattiva vista piano, link YouTube & titolo PDF
    |   |       |-- athlete-report-analytics.js     # Calcolo indice atleta, trend SVG ed export clinico per report.html
    |   |       |-- athlete-report.js               # Motore report A4 gare, carichi mensili, wellness, recovery_model, marcatori automatici `clinical_markers` e `athlete_score_model` (1–10 + trend)
    |   |       |-- athlete-reminders.js            # Barra scorrevole Da fare (attivi, scaduti in rosso e sync Garmin/wellness a soglia giorni 14/45 su date ISO complete) e modale paginata Tutti (con voci viaggio future)
    |   |       |-- dashboard-loader.js             # Motore dashboard, filtro storico gare, podi & form ML
    |   |       |-- fit-workout-encoder.js          # Generatore binario Garmin .FIT (allenamenti & COURSE da .gpx con memo_glob)
    |   |       |-- plan-loader.js                  # Motore rendering piano JSON, sezioni calendario, forza e nutrizione
    |   |       |-- plan-workouts.js                # Formattazione step allenamento e download .FIT settimanali/singoli
    |   |       |-- race-entry-wizard.js            # Modale dettaglio gara e wizard inserimento multi-disciplina a 4 passi
    |   |       |-- race-strategy-modal.js          # Modale Strategia Gara, setup pre-gara, anteprima orologio ed export COURSE .fit
    |   |       |-- rules-modal.js                  # Modale Regole & Integrazione e rinumerazione sezioni piano
    |   |       |-- trip-expenses.js                # Calcolo saldi, bonifici minimi e modale spese trasferta
    |   |       |-- trip-loader.js                  # Motore guida trasferta data-driven e spese offline
    |   |       |-- ui-config.js                    # Config runtime, helper condivisi e registrazione service worker (generato da sync-project.py)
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

    |   |-- annual-review.py                        # Report annuale incrociato gare, allenamenti e blocchi pausa/recupero (recovery_model) in reports/annual/
    |   |-- code-style-checker.py               # Gate stile, indentazione 4 spazi, naming AST, privacy e DOCS_SYNC
    |   |-- race-history-normalizer.py          # Normalizzazione races-history.json, trend sforzo e confronto serie
    |   |-- import-garmin-activities.py             # Importazione idempotente zero-PII CSV Garmin Connect e dominio gara
    |   |-- import-garmin-wellness.py               # Importazione idempotente zero-PII sonno, HRV (con fallback .fit GMN 370 da DI-Connect-Uploaded-Files), FC a riposo ed eta fitness da DI_CONNECT
    |   |-- inject-cache-bust.py                    # Iniezione hash commit nei tag CSS/JS in CI (senza regex)
    |   |-- pack-dev-context.py                     # Generatore idempotente manifest e docs/coach-bootstrap.json (include Convenzioni Git)
    |   |-- sync-project.py                         # Validazione JSON, contratti data-driven calendario/diario/cancello, normalizzazione gare, ui-config.js e ?v=
    |   |-- sync-youtube-shorts.py                  # Servizio automatico risoluzione YouTube Shorts verticali (Data API v3 / oEmbed)
    |   |-- test-domain-models.py               # Suite test sintetici zero-PII (CI deploy-pages) su sforzo, linking gare, FIT COURSE, saldi trasferta e indice atleta
    |   |-- hooks/
    |       |-- pre-commit                          # Git pre-commit hook py/python3 (hook attivo in `.githooks/pre-commit`)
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
6. **Sincronizzazione automatica video YouTube Shorts (`yt_id` + `yt_for` + Git Hook):** Ogni esercizio usa `"yt_id"` e `"yt_for"`. Quando un esercizio viene aggiunto o rinominato (`name != yt_for`), `.githooks/pre-commit` invoca `scripts/sync-youtube-shorts.py` che deduce l'attrezzo da `load`, esclude titoli con cavi/macchine, usa opzionalmente `YOUTUBE_API_KEY` su Data API v3 (con fallback scraping + verifica `oEmbed` verticale `height > width`) e preserva l'ID esistente se la ricerca fallisce (hook attivo tramite `git config core.hooksPath .githooks`).

7. **Standard Esecuzione Esercizi Unilaterali (`UNILATERAL_ALTERNATING_RULE`):** In tutte le schede forza e prevenzione, gli esercizi monolaterali si eseguono alternando i due lati ad ogni serie (Lato A -> micro-pausa -> Lato B -> recupero completo; vietato completare tutte le serie su un singolo lato). Micro-pausa tra i lati: **15-20"** per gambe pesanti/eccentriche; **0-10"** (cambio tecnico) per Upper Body, Core e Caviglie. Negli arti inferiori iniziare sempre dal lato infortunato (sinistro) pareggiando le ripetizioni pulite sul controlaterale.

8. **Esportazione Allenamenti Binari Garmin FIT (`fit-workout-encoder.js` & `workout_spec`):** I promemoria datati (`reminders: [{ date, text }]` nel piano e `blood_tests` con `status: "scheduled"` in `profile.json`) vengono letti ciascuno dalla propria unica sorgente canonica senza duplicazioni ne dedupliche a runtime e agganciati per `iso_date` da `RenderScheduleSection()` (etichetta di fallback in `project-config.json` `reminder_defaults`) con lo stesso banner `ATTENZIONE` di `week.warning`. Ogni sessione di corsa attiva in `<race>.json` definisce `iso_date` e `workout_spec` (Single Source of Truth per UI HTML e file `.fit`). L'header settimanale espone `↓ .FIT Settimana` (pacchetto `.zip` Store senza dipendenze esterne, escludendo solo i giorni già commutati in `STOP TOTALE`) e ogni riga espone `↓ .fit` per singolo allenamento/rimodulazione, con naming `S<nn>-<Giorno> <Titolo>` e `Pace Ceiling Guard` (`>= 4:15"/km`).

9. **Vocabolario Canonico delle Celle Calendario (`CANONICAL_SCHEDULE_LABELS`):** Ogni aggiornamento quotidiano su `<race>.json` deve usare esclusivamente stringhe canoniche identiche al carattere (zero note parentetiche variabili o elenchi di divieti):
    * **Colonna `run`:**
        * *Stop Corsa (qualsiasi livello senza rulli):* `Riposo corsa` (con `shoe: ""`; i dettagli clinici restano solo in `daily_logs`).
        * *Stop Level 1:* `25-30' rulli agilita pura Z1 90-95 RPM` (con `shoe: ""`).
        * *Rimodulazione Corsa:* aggiornare `workout_spec` con soli `title` e `steps` (`variant_tag`, `label` e `notes` vuoti `""`, così `plan-workouts.js` mostra solo durata, passo e scarpa).
        * *Riposo Standard:* `Riposo corsa` (oppure `Riposo corsa (o 35' rulli agilita)`).
    * **Colonna `gym`:** `&mdash;` (se nessuna attivita), `GYM-A1`, `GYM-B1`, `GYM-B2`, `ANKLE-PRO`, `GYM-B1 + ANKLE-PRO`, oppure `RIPIEGO_ANCA` (solo su `OGGI`).
    * **Colonna `mobility` (ordine fisso `Core` -> `Upper` -> `Mob` -> `Calore`, solo prescrizioni attive):**
        * *Core:* `Core 10'` (standard) oppure `Core 10' (solo Crunch corto + Plank frontale)` (durante stop gambe/anca).
        * *Upper:* `Upper 1` / `Upper 2` (standard) oppure `RIPIEGO_UPPER_1` / `RIPIEGO_UPPER_2` (solo su `OGGI` durante stop gambe).
        * *Mob & Terapia:* `MOB-10`, `RIPIEGO_MOB` (solo su `OGGI` se anca sx irritata), `Calore sera`.

10. **Guide Trasferta Condivisibili (`TRIP_GUIDE_CONTRACT`):** Identita visiva padre `plans[].header_identity` (`title` + `media[]`) definita in `profile.json` (mostrata compatta in `index.html` sostituendo `plan.title` con logo inline `max-height: 28px`) ed ereditata a cascata da `<race-slug>.json` e `<race-slug>-trip.json` (con override opzionale sul figlio) tramite `TrainingHubUI.RenderEventHeaderIdentity()`, mentre `TrainingHubUI.StripDistanceSubtitle()` rimuove distanza/dislivello gia esposti nelle card di `index.html` oltre ai prefissi `atleta:`, `revisione v...`, `bozza` e `start`. Vista isolata `public/trip.html` + `public/assets/js/trip-loader.js` alimentata da `public/data/athletes/<athlete-id>/<year>/<race-slug>-trip.json` (pubblico, con `public_slots` generici) e overlay opzionale `<race-slug>-trip.local.json` (`overrides`, ignorato da Git e da `pack-dev-context.py`, caricato solo su `localhost`).
    * **Tipi di sezione (`sections[].type`):** `media_strip` (nascosta se vuota; se prima sezione, agganciata centrata dentro `.header` sotto `#trip-title`), `summary_grid` (tabella `.prose-kv-table` a 2 colonne anche su mobile), `table` (con etichette `data-col-label` su mobile), `steps`, `bullets`, `template_box` e `checklist` (`scope: "personal" | "team"`, `start_date`, `due_date`, `checked` autorevole su DB). Capitoli autonomi numerati `1.`, `2.`, ... con titoli privi di parentesi e auto-link `http(s)` / `mailto:`.
    * **Spese, rimborsi ed export delta:** `meta.status` (`active` | `planned` | `archived`, indipendente da `plans.status` e caricato dai promemoria solo se `plans[].has_trip_guide: true`), `meta.fx_rates`, `meta.sponsor_grant_eur_per_athlete`, `participants` e `shared_expenses` (`id`, `date`, `category`, `title`, `amount`, `currency`, `paid_by`, `split_between`, `reimbursement_status`, `funding_source`, `receipt_ref`, `visibility`). Indice compatto `#trip-toc` (`<label>` centrata `Indice` + `<select id="trip-toc-select">` con numerazione dinamica `1..N`), form spese `.trip-expense-form` su tema scuro e barra `.trip-actions-grid` (`repeat(auto-fit, minmax(0, 1fr))` con `#trip-dashboard-link` solo su `IsLocalHostEnv()`, `Condividi riepilogo`, `Salva dati`, `Esporta PDF`, `Azzera bozza`): l'export `training-hub-trip-update-v1` include `ai_merge_contract` ed esegue `StripPrivacyKeys` su `privacy_strip_fields`.

## 4. Direttive AI Tassative (Coach Kernel v7 & Continuita Sessione)

1. **Identita e Tono (`PERSONA_KERNEL`):**
    * **Ruolo:** `HEAD_ENDURANCE_COACH_AND_BIOMECHANIST`.
    * **Comportamento:** Assertivo, chirurgico, conciso, obiettivo. `SYCOPHANCY_MODE: DISABLED`, `PLEASANTRIES: DISABLED`. Vietato parafrasare date, contatori o stati gia presenti nel JSON: ogni valutazione deve incrociare almeno due serie storiche (biometria vs abitudini/carico, sede dolore vs ritmi effettivi, ritardo sblocchi vs sedute chiave future) e nominare il collo di bottiglia reale. Chiusura secca sul solo dato mancante atteso a fine seduta, zero formule condizionali o offerte opzionali.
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
    * Fornire sempre uno script `py` in **un unico blocco PowerShell autonomo (max ~45 righe)** senza variabili spezzate tra blocchi separati, senza backslash errati davanti a `$` e senza triple backtick annidati: scrivere `upd.py` tramite here-string literal PowerShell (`@'` ... `'@` a colonna 0) e `[System.IO.File]::WriteAllText((Join-Path $PWD 'upd.py'), $code, [System.Text.UTF8Encoding]::new($false))`, lanciare solo `py upd.py` (mai `python`), leggere con `encoding="utf-8-sig"`, verificare l'hash SHA-256 corto su disco e `text.count(old_block) == 1` su ancore minime univoche, validare il testo aggiornato in memoria (`compile()` per `.py`, `json.loads()` per `.json`, `node --input-type=module --check` per `.js`) prima di scrivere LF via `open(..., "w", encoding="utf-8", newline="\n")`, stampare la sola riga modificata, auto-rimuovere `__file__` solo a scrittura riuscita e stampare `OK`.
    * Dopo ogni `daily_check` mattutino validato (o cambio stato clinico), fornire uno script `py` (senza BOM, auto-rimovente) per aggiornare `clinical_gate`, `current_status` (`profile.json`), `daily_logs` e la cella del giorno odierno in `schedule.weeks` (`<race>.json`) sostituendo le clausole condizionali con la prescrizione esecutiva reale.
    * Quando il coach definisce o aggiorna la strategia nutrizionale gara (`schema_version: "1.4.0"`), popolare `race_nutrition_strategy` (`status`, `race_ref`, `inventory_bindings`, `export_profile`, `loadout_slots`, `recurring_loop`, `clock_alarms`, `checkpoints`) esclusivamente nel file indicato da `project_paths.race_json` rispettando il dizionario `project_paths.race_strategy_dictionary_json` (`public/data/race-strategy-dictionary.v1.json`), trattando `profile.race_fuel_inventory` (con chiave stabile `id` per ciascun prodotto censito, referenziata da `inventory_bindings.unit_to_product`) in `project_paths.profile_json` in sola lettura.
5. **Soglie Nutrizionali Operative & Rimando Clinico:**
    * Durante uno stop da infortunio inferiore o uguale a 10 giorni mantenere la quota calorica base senza tagli; se la restrizione calorica si protrae oltre 10-12 giorni (o compaiono risvegli notturni da fame, calo persistente di HRV/sonno o affaticamento anomalo), sospendere il deficit e rimandare a un medico sportivo o a un nutrizionista abilitato.
    * Nei lunghi di durata superiore a 75-90 minuti testare in modo progressivo 60-75 g CHO/h (rapporto 1:0.8); in caso di disturbi gastrointestinali ricorrenti o incapacita di tollerare almeno 45-60 g CHO/h dopo 2-3 prove dedicate, ridurre temporaneamente la quota e confrontarsi con un medico sportivo o un nutrizionista abilitato.
6. **Espansione Obbligatoria Token Scheda & Filtro `impact_profile`:** Prima di scrivere o confermare qualsiasi token nelle colonne `gym` o `mobility` durante il `daily_check`, risolvere ogni voce della scheda tramite `exercise_id` dentro `exercise_catalog` verificandone `impact_profile` (`none`, `low_controlled`, `plyometric_unilateral`). Finché `clinical_gate` presenta `gyma1_unlocked: false`, `gymb1_unlocked: false`, `giving_way_active: true` o dolore residuo `> 0/10`, escludere esplicitamente dalla prescrizione del giorno ogni voce con `impact_profile: "plyometric_unilateral"` anche se il resto della scheda resta attivo, scrivendo sulla sola cella di `OGGI` la forma `<TOKEN_SCHEDA> (solo <voci ammesse separate da +>)` e lasciando invariate le righe future.
7. **Privacy & Anonimizzazione nei JSON Pubblici:**
    * Mai inserire nei JSON pubblici valori clinici numerici puntuali (referti ematici/strumentali), codici sanitari, localita geografiche specifiche di allenamento/residenza o crono/piazzamenti gara esatti incrociabili.

## 5. Roadmap AI Predittiva (TBD — Sviluppo Futuro)

1. **Obiettivo del Data-Lake Locale:** Raccogliere serie storiche pulite e tipizzate tramite `daily_logs` (in `<race>.json`) e `race-history.json` per addestrare modelli di Machine Learning locali (Python / `pandas` / `scikit-learn`).
2. **Modello 1 — Readiness & Injury Risk Classifier (TBD):** Classificatore supervisionato (`Go` / `Downgrade` / `Stop`) basato sulle feature giornaliere (`pain_score`, `giving_way`, `rpe`, `resting_hr`, `sleep_quality_1_5`, `load_actual`) con target `coach_decision`.
3. **Modello 2 — Race Feasibility & Recovery Predictor (TBD):** Modello predittivo basato su `race-history.json` (`distance_km`, `elevation_d_plus`, `effort_index`, `days_since_prev_race`, `post_race_outcome`) per valutare la sostenibilita di gare ravvicinate e il decadimento della forma.
4. **Pipeline ML Prevista (TBD):**
    * Modulo `scripts/ml/build_dataset.py`: estrazione e normalizzazione dei JSON in dataset tabellari (`CSV`/`Parquet`) senza data leakage temporale.
    * Modulo `scripts/ml/train_readiness_model.py`: validazione time-series split e valutazione metriche (Precision/Recall sulla classe `Stop` per minimizzare i falsi negativi clinici).
## Regola Operativa Allineamento Dev (Pacchetto Sorgenti)
- Prima di modificare HTML, CSS, JS, JSON o script, eseguire `py scripts/pack-dev-context.py` (`Windows/PowerShell: py | CI/hook POSIX: python3`) e allegare in chat il file unico `audit_ai_bundle.txt`.
- Lo script aggiorna automaticamente `docs/dev-context-manifest.json` scansionando `docs/`, `public/`, `scripts/` e `.github/workflows/`: ogni nuovo file sorgente aggiunto al progetto entra nel pacchetto senza liste manuali.
- Non applicare patch DOM o CSS alla cieca senza aver letto i file aggiornati contenuti nell'ultimo bundle `.txt`.
## Architettura UI Centralizzata & Breakpoint
- `public/assets/css/theme.css`: unica fonte dei token `:root`, dei pulsanti informativi `.trip-info-btn` / `.trip-info-panel` (colori, raggi, font, transizioni) e del contratto bottoni (default trasparente con bordo `--border-strong`, hover/attivo pieno `--accent` con testo `--ink`). Non duplicare colori letterali o override `!important` nei fogli di pagina.
- `public/assets/css/dashboard.css` e `public/assets/css/training-plan.css`: strutturati in sezioni fisse (`1. Layout base`, `2. Componenti`, `3. Responsive`, `4. Stampa A4`). Non accodare patch in fondo ai file.
- Breakpoint canonici: mobile `<= 768px`, desktop `>= 769px`, stampa `@media print` su sfondo bianco A4.
- `public/assets/js/ui-config.js`: espone `window.TRAINING_HUB_UI` (`version`, `races_page_size`, `pb_fields`, `coach_only_block_titles`, `export_labels`, `button_selector`, `rules_modal`, `race_enum_labels`, `effort_model`, `category_badges`, `nutrition_meal_columns`, `reminder_defaults`, `completeness_rules`) e `window.TrainingHubUI` (`IsCoachOnlyBlock`, `FormatEnumLabel`, `FormatItalianDate`, `FormatRoadPbs`, `BindButtonHover`, `BindModalGuard`).
- Dopo ogni modifica strutturale o aggiunta di file, rigenerare lo snapshot sorgenti con `py scripts/pack-dev-context.py`.
## Regola Esecuzione CLI / Python (AI-Driven)
- L'utente non deve ricordare né lanciare manualmente comandi CLI o script Python fuori dagli hook Git (`scripts/hooks/pre-commit`).
- Ogni volta che serve eseguire `py scripts/sync-project.py` (dopo modifiche a `public/data/project-config.json`), `py scripts/sync-project.py --check` o `py scripts/pack-dev-context.py` (`Windows/PowerShell: py | CI/hook POSIX: python3`, per allegare `audit_ai_bundle.txt` aggiornato in chat), deve essere esplicitamente il contesto AI a richiederlo indicando il comando pronto da incollare.
- Tutti i popup `<dialog>` del progetto (presenti e futuri) non devono chiudersi al clic sul backdrop esterno né con il tasto `Escape`: la chiusura avviene solo tramite pulsante esplicito gestito da `window.TrainingHubUI.BindModalGuard()` in `ui-config.js`.
- Il pulsante `Strategia Gara` (`#open-race-strategy-modal-btn` in `public/plan.html`) apre la modale condivisa `#race-strategy-modal` (`.app-modal`, header su riga singola in `theme.css`), popolata da `RenderRaceNutritionStrategySection()` in `public/assets/js/plan-loader.js` a partire da `race_nutrition_strategy` nel JSON del piano attivo (oggetto singolo oppure contenitore multi-profilo con array `strategies` e selettore `#race-strategy-profile-select` per affiancare gara e lunghi di test con `.gpx`/`.fit` dedicati; nascosto se assente): risolve i token canonici da `race-strategy-dictionary.v1.json`, mostra solo le quantità `> 0` con intervallo `Durante la tratta` verso il checkpoint successivo, integra il selettore `.gpx` compatto senza testo descrittivo ridondante (con risoluzione prioritaria di eventuali `<wpt>` per codice/etichetta, fallback spaziale univoco sul `<wpt>` piu vicino entro `waypoint_match_radius_m` e fallback progressivo sulla traccia) per esportare `COURSE .fit` con etichette piene fino a `garmin_label_max_chars` e `memo_glob` guidato da `fit_course_encoding` in `race-strategy-dictionary.v1.json`, mostra subito sotto l'avviso `.alert-box` tabellare a 3 colonne reali anche su mobile (`Tipo` | `Quando` | `Etichetta`) per il setup manuale pre-gara centrato con `TIMER` guidati da `recurring_loop.native_timers` (timer unico orario `60'`, con fallback su `fallback_single_timer_min`), `SVEGLIA` fisse (`clock_alarms`, con supporto opzionale `day_offset` per gare oltre 24h), titolo `Setup Manuale Pre-Gara`, righe riepilogative opzionali `START` (`start_kit`, inclusi `water_flasks`, `carb_flasks` e `dry_backup_flasks` risolti da `slot_roles` e `food_portions` risolti da `intake_units.REAL_FOOD`, condivisi con `DROPBAG` tramite helper unico e riuso del dizionario in export `.fit`) e `DROPBAG` (`checkpoints.dropbag_kit`) e banner `.setup-off-alert` ad alta visibilita senza suffisso `: OFF` per disattivare gli alert generici (non trasportabili in `COURSE .fit`) e a seguire include il simulatore circolare astratto del quadrante dispositivo (`.watch-preview-dial` `300px` responsive mantenuto a piena scala con spaziatura ariosa delle card e selettore `.gpx` a piena larghezza in `#race-strategy-modal`, ordinato cronologicamente rispetto a `race_ref.start_local` e `target_duration_min` incastrando `recurring_loop`, `clock_alarms` e `checkpoints` con i soli campi nativi del dispositivo senza note extra) e la tabella `Checkpoint` (senza card ridondanti per prodotti associati, legenda flask o timer ciclici, che restano persistiti nei JSON del DB).
- Nessun ID atleta, nome integratore o regola clinica individuale deve essere cablato in HTML/CSS/JS: l'atleta attivo si risolve da query string `?athlete=` o da `public/data/athletes/index.json`, e i blocchi destinati al popup `Regole` si dichiarano con `"modal": "rules"` nel JSON del piano (integrati automaticamente con `profile.supplements` via `project-config.json`).
- Responsabilità AI-to-DB (prima regola multi-atleta): l'atleta non modifica né conosce i campi JSON. È il coach/nutrizionista AI a mappare ogni indicazione nei metadati standard (`"audience": "coach"` per dati riservati al coach, `"modal": "rules"` per regole/vademecum mostrati nel popup `Regole`, `profile.supplements.{keep,targeted,cut}` per l'integrazione), mantenendo `project-config.json` e il frontend privi di override per singolo atleta.

### AI Execution Gate (Obbligatorio prima di ogni patch)
- `REQUIRED_FILES`: prima di scrivere qualsiasi script che modifica uno o più file, elencare tutti i file target e verificare di avere il testo completo e aggiornato di ciascuno nel contesto corrente. Se anche un solo file manca o è scaduto, non emettere alcuna patch e chiedere solo i file mancanti o il bundle `.txt` aggiornato.
- `BUNDLE_FORMAT`: file unico UTF-8 `audit_ai_bundle.txt` (scaricato da `backend/admin.py` su `127.0.0.1:8000`) generato da `py scripts/pack-dev-context.py` con JSON compattati (`separators=(',', ':')`) e mappa `repo_tree_index` dei file esclusi.
- `SAFE_PATCH_WRITE`: ogni script Python di modifica deve prima leggere e validare in memoria tutti i file target (sui JSON modificando sempre l'albero parsato e preservando l'indentazione nativa a 4 spazi sui piani e 2 sul profilo, mai tramite sostituzioni testuali basate sugli spazi) e scrivere su disco solo dopo che ogni verifica è passata.
- `PRE_CHECK_ABSTRACTION`: prima di emettere qualsiasi modifica a CSS, JS, HTML o JSON, dichiarare in 1-2 righe dove vive la responsabilità unica (`theme.css` per token/bottoni, `ui-config.js` / `project-config.json` per config e comportamenti comuni, regola base singola per stili identici su desktop e mobile).
- `FORBIDDEN`: duplicare regole identiche tra `@media (min-width: 769px)` e `@media (max-width: 768px)`, accodare override a fine file, cablare ID atleta o casi singoli nel runtime.
- `DOCS_SYNC`: ogni modifica a UI, modali, endpoint dati, schema JSON o script deve aggiornare nello stesso turno sia `README.md` sia `docs/architecture-and-rules.md` (albero file e sezioni architetturali).
- `COMMAND_TAIL`: quando una patch modifica asset, HTML, JSON o config, accodare sempre `py scripts/sync-project.py` come ultima riga dello stesso blocco PowerShell proposto all'utente (mai in un blocco separato).
- `SHARED_MODAL_CONTRACT`: tutti i `<dialog>` usano il contenitore condiviso `.app-modal` / `.rules-modal` in `theme.css` (scroll lock `html:has(dialog[open])`, `overscroll-behavior: contain`, chiusura solo da pulsante esplicito via `BindModalGuard()`), traducendo eventuali enum con `race_enum_labels` in `public/data/project-config.json` e `TrainingHubUI.FormatEnumLabel`.
- `FULL_SINGLE_PASS_SCAN`: leggere integralmente dalla prima all'ultima riga i file coinvolti e raccogliere tutte le anomalie in un unico elenco prima di proporre patch o commit.
- `PREFIX_ANCHOR_AND_EXACT_ASSERT`: selezionare righe esistenti tramite prefisso univoco e calibrare ogni `assert` finale sul token esatto modificato, vietando sostituzioni silenziose.
- `CONTEXTUAL_RENAME_CLEANUP`: nelle rinomine o rimozioni aggiornare intere voci per contesto (mai sostituzioni globali cieche) e verificare zero residui su tutto il repository inclusi `README.md` e `docs/`.
- `COMMIT_AFTER_FULL_DIFF`: emettere il messaggio di commit in inglese solo quando ogni punto concordato nel piano e ogni riferimento documentale risultano presenti nel diff.
- `JS_CODEGEN_SAFETY`: nei generatori Python che emettono file JS (es. `BuildUiJs` in `scripts/sync-project.py`) usare stringhe triple-quoted pulite anziche concatenazioni riga per riga con escape annidati, verificando lo script con `compile()` prima di scrivere.

### CURRENT_HANDOFF (Stato Aperto per Nuova Chat)
- Per sessioni di sviluppo codice/dati avviare la nuova chat in modalita `[DEV_ARCHITECT]` allegando `audit_ai_bundle.txt` (scaricato da `backend/admin.py` su `127.0.0.1:8000`).
- Per sessioni coach/daily check avviare la nuova chat in modalita `[COACH_CLINICAL]` allegando l'export da **Scarica Contesto Plan** (`backend/admin.py` su `127.0.0.1:8000`).
- Anomalie dati aperte da chiudere: nessuna.
- `EFFORT_TREND_MODEL`: i parametri del modello di sforzo senza FC (`lookback_days`, `reference_km`, `fatigue_exponent`, `d_plus_per_km_equiv`, `trail_grade_threshold_m_per_km`, `trail_terrain_factor`, `terrain_factors`, `trend_percentile`, `eligible_trend_efforts`, `detraining_steps`, `active_pain_factor`, `series_max_km_delta_ratio`, `domain_groups`, `default_terrain_grade`, `labels`) risiedono esclusivamente in `public/data/project-config.json` (`effort_model`) e vengono applicati in modo causale (solo passato) da `ApplyEffortTrend` e `ApplySeriesComparison` in `scripts/sync-project.py`. `trend_threshold_pace` e riconvertito sul passo reale atteso del singolo percorso; `event_format` (`competitive` | `non_competitive`) e separato da `effort_type` (`competitive_max`, `training_controlled`, `pacer_duty`, `social_companion`, `dnf`, `dns`); solo le prove in `eligible_trend_efforts` completate senza dolore aggiornano il trend e il confronto serie (`series_prev_date`, `series_delta_pct`).
- Piani 2027 (`status: "planned"`): `sardinia-marathon.json` e `cape-town-85k.json` in `public/data/athletes/<athlete-id>/2027/`.
- `SPORT_YEAR_SUMMARY`: `#open-athlete-report-btn` (etichetta dinamica `Report Atleta (<anno|Tutte>)`, griglia simmetrica 3 colonne mobile), `#toggle-sport-year-btn` e `#sport-year-kpi-bar` in `public/index.html` / `public/assets/js/dashboard-loader.js` aggregano `workouts-history.json` (escludendo `linked_race_date`) e `races-history.json` (`finish_status != dns`) secondo `effort_model.domain_groups`, includendo il totale combinato `Corsa Totale` e risolvendo categorie ed etichette da `monthly_sport_columns` e `discipline_profiles` tramite `summary_bucket` (`version: 20261223bi`).
- `SINGLE_PLAN_SELECTOR`: `#plan-select` in `public/index.html` e `RenderPlansGrid()` in `public/assets/js/dashboard-loader.js` mostrano una sola `.plan-card` a tutta larghezza (`:only-child`) preselezionando il piano `active` e card pari a 2 colonne in vista multipla (fallback sul primo disponibile) e ordinano la tendina per stato (`active` -> `planned` -> `archived` decrescente), mentre `__all__` ordina cronologicamente per `start_date` con paginazione `.races-pagination` (`PLANS_PAGE_SIZE = 6`, etichette da `reminder_defaults.labels`, scroll automatico gestito dall'helper condiviso `TrainingHubUI.PopulateOrderedSelect() / TrainingHubUI.SetPageTitle() / TrainingHubUI.BuildPaginationBar() / TrainingHubUI.ScrollToPaginationTop()` su tutte le paginazioni `.races-pagination`) e persistenza per atleta in `sessionStorage`.
- `EXERCISE_CATALOG_CONTRACT`: `public/data/exercise-catalog.json` (percorso in `project-config.json` `exercise_catalog_path`) centralizza `name`, `load`, `cues`, `est_min`, `yt_id` e `yt_for`; i piani referenziano `exercise_id` con override locali (`sets`, `reps`, `rest_sec`, `side_pause`, `est_min`, `prefix`, `row_group`, `notes`) risolti da `ResolveCatalogExercise()` e `FormatExerciseDose()` in `plan-loader.js` e validati (`EXERCISE_ID_MISSING`) da `sync-project.py`. I badge di ripiego usano token dedicati in `theme.css` (`.badge-ripiego-hip`, `.badge-ripiego-legs`, `.badge-ripiego-upper`).
- Hook versionato `.githooks/pre-commit`: esegue `scripts/sync-project.py --check --check-staged` (con supporto `--report-only`, `py_compile`, indentazione a 4 spazi e scope AST diretto in `CheckCodeStyleAndNaming()`), poi sincronizza gli Shorts sui JSON in stage e riesegue `scripts/sync-project.py`.
- `CheckCodeStyleAndNaming()` verifica anche `PRIVATE_FILE_IN_PUBLIC` (`*.local.*` tracciati in `public/`), `HTML_NATIVE_SUBMIT_FORBIDDEN` (`type=` sui `<button>`) e `MODAL_GUARD_MISSING` (blocco scroll in `theme.css` e listener `cancel`).
- `athlete-report.js` organizza `report.html` in 3 capitoli coerenti (`1. Sintesi & Indice Atleta (1–10)`, `2. Gare & Carichi Mensili`, `3. Trigger Pre-Gara & Indicatori Clinici`) con sottotitoli `<h3>` per le sotto-tabelle.
- `athlete-report.js` aggiunge `<h3>Valutazione descrittiva del profilo</h3>` sopra la tabella generata da `BuildNarrativeProfileCard()` in `report.html`.
- `public/data/project-config.json`: aggiornato `version` a `20261223a` per propagare `?v=20261223a` sugli asset di `report.html` e delle altre viste.
- `athlete-report.js` inserisce `desc_box` (`Valutazione descrittiva del profilo`) in coda al capitolo `3. Trigger Pre-Gara & Indicatori Clinici` di `report.html` (`version: 20261223b`).
- `athlete-report.js`: rimosso `#report-trigger-select` e collegato `#report-clinical-period-select` alle tre sotto-tabelle di `3. Trigger Pre-Gara & Indicatori Clinici` (`version: 20261223c`).
- `training-plan.css` e `athlete-report.js`: `.report-trend-svg` limitato a `max-width: 620px` su desktop (fuori da `.is-zoomed`), intestazioni esplicite su `Episodi pre-gara rilevati` e prefisso periodo `Tutto il periodo` / `<anno>` con `.is-period-start` in modalità `MULTI` (`version: 20261223d`).
- `athlete-report.js` e `training-plan.css`: titolo `Eventi critici rilevati` con prima colonna `Evento` (senza nota sotto il titolo) e `<th>` di `#report-body` a `8pt` con colore `--text` (`version: 20261223e`).
- `athlete-report.js`: colonne di `Eventi critici rilevati` allineate a `Evento`, `Problema emerso`, `km 14g prima (vel. / salita)`, `km corsa 5g dopo` e `Scarto HRV (14g / 5g)` (`version: 20261223f`).
- `project-config.json` e `athlete-report.js`: aggiunto `recovery_model.event_chain` (`kinetic_chains`, `between_overload_km`, `between_overload_dplus_m` e template frasali) per costruire le 3 colonne `Evento | Sintomo | Causa` scartando `dnf` senza seguito (`version: 20261223g`).
- `project-config.json` e `athlete-report.js`: `span_load()` applica `recovery_model.clinical_markers.carry_min_km` (`5`) sul ramo `prev_chain` mantenendo `between_overload_km` sul ramo cumulativo (`version: 20261223h`).
- `project-config.json` e `athlete-report.js`: `carry_onsets` esteso a `declining`, `span_load()` include gare intermedie deduplicate (`disp`) e usa `carry_min_dplus_m` (`300`) sul ramo `prev_chain` (`version: 20261223i`).
- `athlete-report.js`: titolo capitolo 1 aggiornato in `1. Valutazione & Indice Atleta` (`version: 20261223j`).
- `project-config.json`, `import-garmin-activities.py`, `athlete-report.js` e `annual-review.py`: introdotti `garmin_sport_rules` (`hike` separato da `walk`) e `monthly_sport_columns` filtrati dinamicamente sui soli valori > 0 nella finestra attiva (`version: 20261223bd`).
- `import-garmin-activities.py`: spostati `garmin_import_exclusions` e `garmin_import_splits` nell'overlay locale per atleta `garmin-import.local.json` (`version: 20261223ai`), con fallback su `Titolo` e `Tempo totale`.
- `project-config.json`, `sync-project.py`, `import-garmin-activities.py`, `dashboard-loader.js` e `athlete-report.js`: supporto `discipline` e `discipline_profiles` con `Quadro stagionale gare` guidato da `season_summary_totals` e flex-wrap mobile a coppie con centratura automatica di eventuali discipline dispari (`version: 20261223bc`).
- `athlete-report.js`: rimossa la tabella riepilogativa duplicata dal capitolo 1 distribuendo `Assoluti`, `Categoria`, `Gare con dolore` e `Resa strada/trail` (`Simile`/`Diversa`) in `Quadro stagionale gare`, conteggi sedute e `Sonno (score)` in `Carichi mensili e wellness`, e la sotto-tabella `Tecnica di corsa` nel capitolo 2 (`version: 20261223ah`).
- `DAILY_STRENGTH_LOAD_OVERRIDES`: il record odierno (`date === today_iso`) in `daily_logs` puo esporre `strength_load_overrides` (`{ "<exercise_id>": "<carico del giorno>" }`), applicato a runtime da `ResolveCatalogExercise()` in `public/assets/js/plan-loader.js` sulla colonna `Carico / Attrezzo` senza modificare `exercise-catalog.json` ne le celle del calendario.
- `LAST_STRENGTH_LOADS_MEMORY`: `BuildPlanContextBytes()` in `backend/admin.py` esporta `last_strength_loads` (ultimo `date`, `load` e `pain_score` per ciascun `exercise_id` sull'intero storico `daily_logs`), esponendo le chiavi canoniche `schedule.weeks` e `daily_logs` (finestra 7 giorni).
