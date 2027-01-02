# Training Hub

Piattaforma web statica e data-driven per organizzare piani di preparazione endurance, forza, nutrizione, storico gare e guide logistiche di trasferta per piu atleti e stagioni.

## Funzionalita Principali

* **Piani Multi-Atleta & Stagioni:** Vista giornaliera e settimanale separata dai dati, estendibile a nuove gare o cicli continui senza interventi sul motore.
* **Storico Gare & Analisi:** Consultazione per stagione, ricerca rapida, filtri su podi e ritiri e registrazione di nuove prove.
* **Promemoria Atleta Scorrevoli:** Barra compatta in dashboard guidata da `reminder_defaults` e `reminder_defaults.labels` (piano `active` e viaggi con `has_trip_guide: true` e `meta.status: "active"`, finestre `start_date`/`due_date`, scaduti in rosso e voci future nella sola modale `Tutti`).
* **Esportazione Allenamenti & Percorsi:** Generazione lato client di file compatibili con dispositivi GPS da polso e stampa impaginata in PDF.
* **Guide Trasferta Condivisibili:** Pagina dedicata e isolata per i compagni di squadra con checklist, riepilogo spese e separazione tra dati pubblici e riferimenti privati locali.
* **Check Mattutino in Linguaggio Naturale:** Dizionario `daily_check_labels` in `public/data/project-config.json` (propagato in `docs/coach-bootstrap.json` con filtro `requires_prev_load` sul carico del giorno precedente).
* **PWA Installabile (Home Dashboard):** `public/manifest.json` (`start_url: "./index.html"`), icone `icon-192.png` / `icon-512.png` (centrate nella safe zone maskable) e `public/service-worker.js` *network-first* con fallback offline.
* **Privacy by Design:** Nessun dato clinico sensibile o recapito privato nei file pubblici.

* **Totali Dichiarativi Trasferta:** Conteggi e conversioni valutarie calcolati direttamente dai metadati JSON della sezione.

* **Contabilita Trasferta a Due Assi:** Distinzione tra chi paga e chi sostiene la spesa (singolo, gruppo o plafond societario unico con evidenza di sforamento e rimborsi separati).

* **Bonifici Minimi & Dettaglio per Ente:** Compensazione automatica tra partecipanti e apertura del dettaglio spese al clic su ciascuna riga.

* **Modali Spese Paginate:** Elenco per singolo pagatore con paginazione a 10 voci e flussi di rimborso societario separati.

* **Inserimento Rapido Spese:** Descrizione opzionale con etichetta automatica se lasciata vuota.

* **Validazione Inline Modulo Spese:** Etichette esplicite su ogni campo e avviso inline sui campi obbligatori (ricevuta opzionale).

* **Sezione Debiti e Rimborsi:** Tabella separata sotto i saldi con i trasferimenti dovuti tra partecipanti e dalla societa.

* **Invio Spese Senza Salti di Pagina:** Validazione inline sul posto senza ricaricamenti o scorrimenti involontari.

* **Messaggi Errore Spese Stabili:** Visibilita inline via classe CSS senza scorrimento automatico su campi parziali.

* **Controllo Numerico Importi:** Accetta solo numeri positivi con virgola o punto (fino a 2 decimali) rifiutando caratteri non numerici.

* **Cancellazione Rapida Input:** Pulsante `✕` condiviso su tutti i campi da tastiera.

* **Modali Spese Compatte:** Righe a due colonne con descrizione, carico e importo allineato a destra.

* **Supporto Atleta Singolo e Squadra:** Rendicontazione spese personali, collettive e con contributo societario opzionale configurata via JSON.

## Avvio Locale

Avviare un server HTTP statico dalla root del repository con `py -m http.server 8000 --directory public` e aprire `http://localhost:8000/index.html`.

* **Completezza Eventi Non Competitivi:** Esclusione di `unavailable_fields` e `not_applicable_fields` anche sui campi parziali (`partial_fields`).
* **Modello Sforzo per Dominio:** Separazione causale `road` / `offroad` con mediana mobile e peso singolo sul dislivello.
* **Legenda Inserimento Gara:** Pulsante informativo `i` condiviso (`.trip-info-btn`) alimentato da `race_form_info_help` in `project-config.json`.
* **Superfici Gara Estese:** Distinzione tra `road`, `urban_trail`, `cross` e livelli trail/sky anche nel modulo di inserimento.
* **Schema Gare Ortogonale:** Separazione tra `effort_type` (ruolo), `finish_status` (`finished`/`dnf`/`dns`), `issue_onset`, `injury_zone`, `race_anomalies` e `notes` descrittivo.
* **Dettaglio Gara Ordinato:** Campi raggruppati per contesto, percorso, prestazione, carico e stato fisico con traduzione automatica degli enumerativi.
* **Stato Fisico & Sistemico Unificato:** Rimozione del campo ridondante `outcome_category` a favore della coppia ortogonale `issue_onset` + `injury_zone` (incluso `systemic_mental`).
* **Suite Test Sintetici di Dominio:** Script zero-PII `scripts/test-domain-models.py` eseguito anche in CI (`.github/workflows/deploy-pages.yml`) per verificare modello sforzo, delta serie, mappatura sport Garmin, `LinkWorkoutsToRaces()`, `BuildFitCourseBytes()`, `ComputeMinTransfers()` e `ComputeAthleteScore()`.
* **Modularita Script Sync:** Controlli stile/naming estratti in `scripts/code-style-checker.py` e normalizzazione gare/modello sforzo in `scripts/race-history-normalizer.py`.
* **Modularita Modali Piano:** Modale `Strategia Gara` separata in `public/assets/js/race-strategy-modal.js` e modale `Regole & Integrazione` in `public/assets/js/rules-modal.js`.
* **Modularita Dashboard Gare:** Modale dettaglio (`OpenRaceDetailModal`) e wizard a 4 passi (`InitRaceEntryWizard`) separati in `public/assets/js/race-entry-wizard.js`.
* **Wizard Inserimento Gara:** Procedura guidata a 4 passi con navigazione Avanti/Indietro, chip multi-selezione (incluso toggle dolore e voce `Altro / aggiungi nuovo`), stato `declining`, validazione inline e blocco avanzamento sui campi obbligatori e controlli incrociati per passo e salvataggio allo step finale con calcolo automatico di stagione, slug serie e passo arrotondato.
* **Importazione Allenamenti Garmin CSV:** Script idempotente zero-PII `scripts/import-garmin-activities.py` verso `workouts-history.json` (con stampo dedicato `docs/templates/workouts-history-template.json`) e collegamento automatico alle gare con dominio derivato da `effort_model.domain_groups`. Supporta overlay locale per atleta `garmin-import.local.json` (`garmin_import_exclusions`, `garmin_import_splits`) e fallback su `Titolo` e `Tempo totale`.
* **Report Annuale Incrociato:** Script `scripts/annual-review.py <YYYY>` per generare a fine anno carichi mensili deduplicati e trigger `pre_race` in `reports/annual/`.
* **Validazione Contratti Dati:** `scripts/sync-project.py` verifica segnaposto `{{slot:...}}` nelle guide trasferta, vincoli `race-strategy-dictionary.v1.json`, allineamento dell'albero script e coerenza tra calendario, `daily_logs` e `clinical_gate` (token letti da `schedule_tokens` in `project-config.json`, blocco su schede/scarpe residue, diari mancanti e coerenza con lo sblocco corsa).
* **Risalita Gerarchica Guida Trasferta:** Su `localhost` il pulsante di ritorno in `trip.html` riporta al piano padre (`← Master Plan`) mantenendo `index.html` solo come fallback.
* **Riepilogo Anno di Sport:** Pannello espandibile in dashboard filtrato per atleta e anno con totalizzatori deduplicati su `linked_race_date` (corsa strada, trail e totale con D+, forza, bici e nuoto letti da `monthly_sport_columns[].summary_bucket` e `discipline_profiles`).
* **Selettore Piano Singolo:** Menu `#plan-select` in dashboard con selezione predefinita sul piano `active` e visualizzazione di una sola card per volta (più opzione `Tutti i piani` cronologica con paginazione a 6 card e memoria della scelta in sessione).
* **Paginazione Condivisa con Ritorno in Cima:** Helper unico `TrainingHubUI.PopulateOrderedSelect() / TrainingHubUI.SetPageTitle() / TrainingHubUI.BuildPaginationBar() / TrainingHubUI.ScrollToPaginationTop()` applicato a tutte le viste paginate (piani, storico gare, modale promemoria e modale spese trasferta).
* **Catalogo Esercizi Astratto:** `public/data/exercise-catalog.json` con `impact_profile` (`none`, `low_controlled`, `plyometric_unilateral`) per filtrare i singoli esercizi al `daily_check` con forma `<TOKEN_SCHEDA> (solo <voci ammesse>)` sulla sola cella di `OGGI` e override per piano di serie, ripetizioni, recuperi, carichi e stima minuti.
* **Integrita Catalogo & Badge Ripiego:** `scripts/sync-project.py` verifica ogni `exercise_id` contro `public/data/exercise-catalog.json` (`EXERCISE_ID_MISSING`) e `theme.css` separa i colori dei badge di ripiego per distretto (`.badge-ripiego-hip`, `.badge-ripiego-legs`, `.badge-ripiego-upper`).
* **Manifest Idempotente:** `scripts/pack-dev-context.py` mantiene invariato `updated_at` quando `repo_tree_index` non cambia.
* **Importazione Storico Biometrico Garmin (`DI_CONNECT`):** Script idempotente zero-PII `scripts/import-garmin-wellness.py` verso `wellness-history.json` (sonno, fasi, HRV anche da `.fit` in `DI-Connect-Uploaded-Files`, FC a riposo ed `fitness_age`), con promemoria a tempo indipendenti dal cambio anno nel ticker `Da fare` (`workouts_sync_max_age_days: 14`, `wellness_sync_max_age_days: 45`) e istruzioni operative dalla data `Ultimo import`.
* **Modello Pause & Recupero Autonomico:** Parametri `recovery_model` in `project-config.json` per classificare in `scripts/annual-review.py` le pause `>= 4` giorni su `sync_end` comune (`planned_deload_4plus` vs `suppressed_stop_4plus` con sottotipo `pre_loaded` / `acute_onset` e ponte `bridge_gap_days: 1`).
* **Accesso Report Atleta da Dashboard:** Link `#open-athlete-report-btn` simmetrico a sinistra di `Anno di Sport` verso `report.html?athlete=<id>&year=<YYYY>` con finestra tra parentesi (`Tutte` o anno), con griglia mobile simmetrica a 3 colonne.
* **Stage Automatico Hook `pre-commit`:** Inclusione di `public/report.html` nel riallineamento cache-busting `?v=`.
* **Risoluzione Ricorsiva Segnaposto Trasferta:** `ResolveTripSlotsDeep()` risolve `{{slot:...}}` sull'intero payload `*-trip.json` e `CheckDataContracts()` valida l'intero documento.
* **Allineamento Naming Script e UI Config:** Uniformati `active_el` in BuildUiJs e COMMIT_SHA in scripts/inject-cache-bust.py, con rimozione di scripts/__pycache__ dall'indice Git.
* **Gate Automatico Stile e Naming:** `CheckCodeStyleAndNaming()` in `scripts/sync-project.py` blocca file non `kebab-case`, BOM UTF-8, `Tab`, `!important`, stili inline HTML/JS e convenzioni di case fuori regola.
* **Gate Pre-Commit Versionato:** Hook `.githooks/pre-commit` con validazione preventiva `--check --check-staged`, supporto `--report-only` e verifica indentazione a 4 spazi, `py_compile` e scope AST diretto in `CheckCodeStyleAndNaming()`.
* **Sicurezza Modali, Form e File Locali:** `CheckCodeStyleAndNaming()` blocca file `*.local.*` tracciati in `public/`, pulsanti senza `type=` o con `type="submit"` e la rimozione del blocco scroll/tasto `Escape` delle modali.
* **Impaginazione Report a 3 Capitoli:** `report.html` riorganizzato in `1. Sintesi & Indice Atleta (1–10)`, `2. Gare & Carichi Mensili` e `3. Trigger Pre-Gara & Indicatori Clinici` preservando selettori, desktop e mobile.
* **Sottotitolo Valutazione Descrittiva Report:** Etichetta `<h3>Valutazione descrittiva del profilo</h3>` sopra la tabella narrativa in `1. Sintesi & Indice Atleta (1–10)`.
* **Cache-Busting Asset Report:** Bump `version` a `20261223a` in `public/data/project-config.json` per invalidare la cache browser su `report.html`.
* **Sport Garmin & Colonne Mensili Data-Driven:** Centralizzati `garmin_sport_rules` (con `hike` distinto da `walk`) e `monthly_sport_columns` (`RUN`, `TRAIL` con D+ tra parentesi, `GYM`, e `SWIM`, `BIKE`, `IND-BIKE`, `WALK`, `HIKE` con km, durata e sedute) in `public/data/project-config.json`, nascondendo automaticamente le colonne a valore zero nella finestra attiva.
* **Gare Multi-Disciplina Opzionali:** Supportato `discipline` (`run`, `trail_run`, `swim`, `bike`, `duathlon`, `triathlon` con frazioni libere `legs`) in `project-config.json`, `races-history.json`, `import-garmin-activities.py`, `dashboard-loader.js` e `athlete-report.js`, raggruppando in `Quadro stagionale gare` prima i totalizzatori unici da `season_summary_totals` su una riga allineata e poi le discipline attive senza scorrimento orizzontale (flex-wrap adattivo a coppie con ultima cella dispari centrata su mobile e riga unica adattiva su desktop).
* **Modularita Report Atleta:** Logica analitica (`MedNums`, `ComputeAthleteScore`, `RenderScoreTrendSvg`, `BuildClinicalExport`) separata in `public/assets/js/athlete-report-analytics.js`.
* **Report Atleta (`report.html`):** Struttura a 3 capitoli (`1. Valutazione & Indice Atleta`, `2. Gare & Carichi Mensili`, `3. Eventi critici e valutazione clinica`), indice a 4 pilastri (`Motore`, `Solidità meccanica`, `Recupero biologico`, `Carico/scarico`) con legenda `i` con pesi, sotto-pesi, `load_balance_model` e `min_pillars` in `public/data/project-config.json`, catena causale `recovery_model.event_chain`, `Segnali d'allarme` (inclusa `dense_races_30d`) e lessico `Storico` / `Globale dello storico` / `Espandi tutti`.

* **Admin Locale Export:** `py backend/admin.py` espone su `127.0.0.1:8000` i download `Bundle AI + Diff` e `Contesto Plan`.

* **Vista Corsa Essenziale:** `FormatWorkoutSpecHtml()` in `public/assets/js/plan-workouts.js` mostra solo gli step operativi (durata, passo e scarpa) senza etichette o note da coach.

* **Convenzioni Git nel Bootstrap Coach:** `scripts/pack-dev-context.py` include il punto `6. Convenzioni Git` di `docs/architecture-and-rules.md` in `docs/coach-bootstrap.json`.

* **Token Ripiego Mobilita (`RIPIEGO_MOB`):** Gruppo `ripiego-mob` nella Sezione E (riuso `knee_to_wall_ankle` senza carico su anca) e regola badge dedicata in `public/data/project-config.json`.

* **Carico Forza del Giorno (`strength_load_overrides`):** Il record odierno di `daily_logs` puo indicare il peso puntuale deciso al check mattutino, mostrato automaticamente nella colonna `Carico / Attrezzo` di `plan.html` senza alterare il catalogo.

* **Memoria Ultimo Carico Forza (`last_strength_loads`):** L'export `Contesto Plan` in `backend/admin.py` espone le chiavi canoniche `schedule.weeks` e `daily_logs` (finestra 7 giorni) e conserva l'ultimo carico valido per ciascun esercizio.

* **Controllo Fence Markdown & Patch SHA-256:** `scripts/code-style-checker.py` verifica la parita dei fence nei `.md` (`MD_UNBALANCED_FENCES`) escludendo `if __name__ == "__main__":` dalle costanti top-level, mentre `backend/admin.py` espone `SHA256` corto per file e `ApplyVerifiedPatch()`.
