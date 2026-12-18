# Training Hub

Piattaforma modulare **100% data-driven** per la pianificazione atletica, fisioterapica, nutrizionale e di forza, predisposta per architetture multi-atleta, controllo quotidiano dello stato clinico/prestazionale e raccolta dati strutturata per futuri modelli predittivi AI/ML.

## Caratteristiche Principali

* **Architettura Multi-Atleta & Stagioni:** Separazione netta tra motore di rendering (HTML/CSS/JS) e dati (JSON). Aggiungere atleti, gare o cicli continui non richiede alcuna modifica al codice.
* **Coaching Governato da Regole (`coaching_profile`):** Configurazione esplicita dello stile di coaching, dei cancelli clinici (`clinical_gate`) e del protocollo di controllo quotidiano (`daily_check`) per la progressione "a vista".
* **Base Dati ML-Ready:**
    * `daily_logs`: vettori giornalieri tipizzati (biometria, carico reale, decisioni del coach) pronti per modelli predittivi di rischio infortunio e stato di forma.
    * `public/data/athletes/<athlete-id>/races-history.json`: dataset storico gare anonimizzato per l'analisi della densita competitiva e del recupero post-gara.
* **Sincronizzazione Automatica Video Shorts (Git Hook):** Al commit di un piano JSON, `scripts/sync-youtube-shorts.py` (tramite `scripts/hooks/pre-commit`) rileva automaticamente esercizi nuovi o sostituiti e aggiorna i link YouTube Shorts verticali verificati.
* **Navigazione Rapida, Strategia Gara (.FIT), Export Contesto AI & Stampa PDF:** Badge interattivi collegati alle routine di forza/mobilita, modale **Strategia Gara** (`plan.html`, supporto retrocompatibile multi-profilo `strategies` per gara e lunghi di test, token canonici da `race-strategy-dictionary.v1.json`, esportazione diretta `COURSE .fit` da `.gpx`/`wpt` con `memo_glob` e pre-assegnazione `<wpt>` per nome esatto prima del raggio `waypoint_match_radius_m` univoco, tabella orizzontale compatta di setup manuale pre-gara centrata (`TIMER` unico `60'` da `recurring_loop.native_timers` + `SVEGLIA` fisse, righe `START` da `start_kit` (incluse flask acqua `water_flasks`, flask attive `carb_flasks`, flask di riserva `dry_backup_flasks` e porzioni `food_portions`) e `DROPBAG` da `checkpoints.dropbag_kit`, e nota evidenza disattivazione alert generici) e anteprima cronologica fedele quadrante dispositivo `300px` visibile per intero subito sotto e tabella checkpoint, mantenendo prodotti collegati via `id` in `race_fuel_inventory`, legenda e timer nei JSON), pulsanti **Scarica Contesto Plan** (`plan.html`) e **Scarica Contesto Dev** (`index.html`) e promemoria settimanali automatici per data (Single Source of Truth senza duplicati tra `reminders` del piano e `blood_tests` con `status: "scheduled"` nel profilo, con etichetta di fallback in `project-config.json`) ed esportazione PDF impaginata su A4 (`Esporta PDF`).
* **Privacy by Design:** Nessun dato clinico numerico puntuale, localita geografica specifica o riferimento cronometrico incrociabile nei file pubblici.

## Struttura del Repository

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
    |       |-- plan-template.json                  # Stampo JSON v1.4.0 per nuove gare o cicli forever
    |       |-- profile-template.json               # Stampo JSON per nuovi atleti
    |       |-- races-history-template.json         # Stampo JSON storico gare & dataset ML zero-PII
    |-- public/

    |   |-- data/project-config.json                # Config centrale multi-atleta (versione, PB, enum, effort_model, modali)
    |   |-- data/race-strategy-dictionary.v1.json   # Dizionario globale strategie gara & vincoli COURSE .fit
    |   |-- index.html                              # Dashboard multi-atleta, piani, storico gare & medagliere
    |   |-- plan.html                               # Vista piano giornaliero/settimanale, export AI & PDF
    |   |-- trip.html                               # Vista isolata guida trasferta condivisibile
    |   |-- assets/
    |   |   |-- css/
    |   |   |   |-- theme.css                       # Token :root condivisi, bottoni, varianti colore & modali
    |   |   |   |-- dashboard.css                   # Stili dashboard, card KPI-filtro, tabella gare & badge
    |   |   |   |-- training-plan.css               # Stili vista piano allenamento & impaginazione stampa A4
    |   |   |-- js/
    |   |       |-- app.js                          # Logica interattiva vista piano, link YouTube & titolo PDF
    |   |       |-- context-exporter.js             # Modulo condiviso export contesto AI (Coach Piano vs Dev Sviluppo)
    |   |       |-- dashboard-loader.js             # Motore dashboard, filtri KPI, dettaglio gara & form ML
    |   |       |-- fit-workout-encoder.js          # Generatore binario Garmin .FIT (allenamenti & COURSE da .gpx con memo_glob)
    |   |       |-- trip-loader.js                  # Motore guida trasferta data-driven e spese offline
    |   |       |-- plan-loader.js                  # Motore rendering piano JSON, popup Regole & Strategia Gara
    |   |       |-- ui-config.js                    # Config runtime e helper condivisi (generato da sync-project.py)
    |   |-- data/
    |       |-- athletes/
    |           |-- index.json                      # Registro anagrafico atleti attivi nella piattaforma
    |           |-- <athlete-id>/
    |               |-- profile.json                # Profilo atleta, zone fisiologiche, PB & elenco piani
    |               |-- races-history.json          # Single source of truth storico gare (zero PII) & dataset ML
    |               |-- <year>/
    |                   |-- <race-slug>.json        # Piano dettagliato di preparazione gara o ciclo continuo
    |-- scripts/

    |   |-- pack-dev-context.py                     # Generatore manifest e bundle testuali .txt (soglia 180 KB)
    |   |-- sync-project.py                         # Validazione JSON, normalizzazione gare, effort/serie, ui-config.js e ?v=
    |   |-- sync-youtube-shorts.py                  # Servizio automatico risoluzione YouTube Shorts verticali (Data API v3 / oEmbed)
    |   |-- hooks/
    |       |-- pre-commit                          # Git pre-commit hook (copiare in .git/hooks/pre-commit)
    |-- .editorconfig                               # Standard formattazione (4 spazi, UTF-8, LF)
    |-- .gitignore                                  # Esclusioni repository Git
    |-- README.md                                   # Documentazione generale del progetto

## Avvio Locale (Test)

Avviare un server HTTP statico dalla root del repository (es. con Python) con il comando: `py -m http.server 8000 --directory public` e aprire nel browser `http://localhost:8000/index.html`.

## Documentazione Tecnica

Per convenzioni di naming, standard di formattazione, protocolli AI e gestione dei cancelli clinici consultare `docs/architecture-and-rules.md`.

## Storico Gare Multi-Atleta, Medagliere & Dataset ML
* **Single Source of Truth:** Ogni atleta dispone del proprio file pseudonimizzato `public/data/athletes/<athlete-id>/races-history.json` (`training-hub-ml-races-v1`, zero PII).
* **Dashboard & Filtri:** La dashboard (`public/index.html`) consente di filtrare le gare per atleta, stagione, ricerca testuale e badge KPI cliccabili (`Gare Disputate`, `Premiazioni`, `Ritiri (DNF)`), oltre a registrare nuove gare con calcolo automatico del carico cumulativo (`rolling_load`).
- Piani 2027 (`status: "planned"`): `sardinia-marathon.json` e `cape-town-85k.json` in `public/data/athletes/<athlete-id>/2027/`.
- Guardia finestra temporale (`GetLocalIsoDate`, `IsDateInPlanWindow` in `ui-config.js`) ed enum `plan_status` in `project-config.json`: nessun badge `OGGI` su piani futuri o conclusi.
- Ancora fallback `Allenamenti` (`plan.html`, `plan-loader.js`): punta a `#today-workout` solo se presente nella finestra del piano, altrimenti ripiega su `#section-schedule`.
- Configurazione `schedule_tokens` in `project-config.json`, `GetWeekdayNameIt` in `ui-config.js` e guardia `check_runtime_abstraction()` estesa a `race_fuel_inventory` e `gear_rotation`.
- Runtime guidato da `schedule_tokens` e `race_enum_labels` (`plan-loader.js`, `dashboard-loader.js`); export `coach` (`context-exporter.js`) comprensivo di `project_config` per ripartenza AI autonoma al 100%.
- `fallback_prefix` dinamico in `plan-loader.js`, `reminders` inclusi nell'export `coach` (`context-exporter.js`) con `iso_date` da `GetLocalIsoDate` e badge `.badge-planned` in `dashboard.css` / `dashboard-loader.js`.
- Fix passo `FormatStepSummary` (`plan-loader.js`), classe `.is-race-row` distinta da `.is-today-row` (`training-plan.css`, `plan-loader.js`) e supporto query `?athlete=` in `dashboard-loader.js`.
- Rimossi `\-` in `FormatStepSummary`, fallback fisso `fallback_prefix` e riferimenti dispositivo nei `title` `.FIT` (`plan-loader.js`) per portabilità multi-atleta/multi-piano da soli JSON.
- `TRIP_GUIDE_CONTRACT`: vista `public/trip.html` + `public/assets/js/trip-loader.js` con `*-trip.json` pubblico (`public_slots`), overlay `*-trip.local.json` in `.gitignore` (solo `localhost`, escluso da `pack-dev-context.py`), checklist `personal`/`team`, spese offline-first in `localStorage` ed export `training-hub-trip-update-v1` con `ai_merge_contract`.
- Pulsante condizionale `Guida Viaggio` (`#open-trip-guide-btn` in `plan.html`, `plan-loader.js`): visibile solo se esiste `<race-slug>-trip.json` per il piano attivo.
- Pulsante `#open-trip-guide-btn` posizionato a destra accanto a `#plan-title` (`.plan-title-row` in `training-plan.css`) per evitare troncamenti in `.mobile-jump-bar` su mobile.
- Header centrato con righe logiche `.sub-line` separate da `|` e padding superiore `8px` (`training-plan.css`, `plan-loader.js`, `trip-loader.js`).
- `.plan-top-actions` con `flex-wrap: wrap` e azzeramento `margin-left` su mobile (`training-plan.css`) per impedire overflow orizzontale dei pulsanti.
- Link cliccabili automatici (`AppendLinkedText` in `trip-loader.js`) per URL `http(s)` nelle guide trasferta.
- Tabelle `.prose-kv-table` a 2 colonne reali anche su mobile (`training-plan.css`) e auto-linking `mailto:` + URL profondi in `AppendLinkedText` (`trip-loader.js`).
- Etichette colonna automatiche su mobile (`data-col-label` in `trip-loader.js` e `td[data-col-label]::before` in `training-plan.css`) per rendere autoesplicative tutte le tabelle trasferta.
- Titoli sezioni guide trasferta (`*-trip.json`): brevi e privi di note tra parentesi; unita e base di calcolo (es. totale gruppo vs quota a persona) vanno solo nelle intestazioni e celle di tabella.
- Capitoli guide trasferta (`*-trip.json`): ogni sezione autonoma ha numerazione sequenziale intera (`1.`, `2.`, `3.`, ...), senza sottocapitoli `Na`/`Nb`.
- Barra azioni guide trasferta (`.trip-actions-grid` 2x2 mobile / 4 colonne desktop, `Azzera bozza` per reset `localStorage`) e titolo `meta.title` privo di distanza/dislivello per squadre su distanze miste.
- Classe `.trip-inline-link`, etichette italiane/pagatore/conversione EUR nella tabella spese (`trip-loader.js`) e `trip_html`/`trip_loader_js` in `context-exporter.js`.
- Filtro ricorsivo effettivo `StripPrivacyKeys` su `privacy_strip_fields` in `BuildAiUpdatePayload` e guardia `try/catch` su `fetch`/`r.json()` in `trip-loader.js`.
- Pulsanti `.trip-actions-grid` con `white-space: normal` e `min-width: 0` (`training-plan.css`) per evitare overflow del testo nelle 4 colonne.
- Etichetta compatta `Esporta delta` in `trip.html` e `letter-spacing: 0.04em` su `.trip-actions-grid > *` (`training-plan.css`) per margine uniforme su 4 colonne.
- Ordine operativo `.trip-actions-grid` in `trip.html`: `Condividi riepilogo`, `Salva dati`, `Esporta PDF`, `Azzera bozza`.
