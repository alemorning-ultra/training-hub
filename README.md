# Training Hub

Piattaforma modulare **100% data-driven** per la pianificazione atletica, fisioterapica, nutrizionale e di forza, predisposta per architetture multi-atleta, controllo quotidiano dello stato clinico/prestazionale e raccolta dati strutturata per futuri modelli predittivi AI/ML.

## Caratteristiche Principali

* **Architettura Multi-Atleta & Stagioni:** Separazione netta tra motore di rendering (HTML/CSS/JS) e dati (JSON). Aggiungere atleti, gare o cicli continui non richiede alcuna modifica al codice.
* **Coaching Governato da Regole (`coaching_profile`):** Configurazione esplicita dello stile di coaching, dei cancelli clinici (`clinical_gate`) e del protocollo di controllo quotidiano (`daily_check`) per la progressione "a vista".
* **Base Dati ML-Ready:**
    * `daily_logs`: vettori giornalieri tipizzati (biometria, carico reale, decisioni del coach) pronti per modelli predittivi di rischio infortunio e stato di forma.
    * `backend/ml-datasets/`: dataset storico gare anonimizzato per l'analisi della densita competitiva e del recupero post-gara.
* **Sincronizzazione Automatica Video Shorts (Git Hook):** Al commit di un piano JSON, `scripts/sync-youtube-shorts.py` (tramite `scripts/hooks/pre-commit`) rileva automaticamente esercizi nuovi o sostituiti e aggiorna i link YouTube Shorts verticali verificati.
* **Navigazione Rapida, Export Contesto AI & Stampa PDF:** Badge interattivi collegati alle routine di forza/mobilita, pulsante giallo **Scarica Contesto AI** (export singolo JSON mobile-first per il daily check) ed esportazione PDF impaginata su A4 (`Esporta PDF`).
* **Privacy by Design:** Nessun dato clinico numerico puntuale, localita geografica specifica o riferimento cronometrico incrociabile nei file pubblici.

## Struttura del Repository

    training-hub/
    |-- .github/

    |   |-- workflows/
    |       |-- deploy-pages.yml            # CI/CD GitHub Pages con cache-busting SHA (deploy da ./public)
    |-- .vscode/

    |   |-- settings.json                   # Configurazione locale VS Code / Live Server
    |-- backend/

    |   |-- ml-datasets/
    |       |-- alemorning-2026-races-training.json # Dataset storico gare ML (non esposto al frontend)
    |-- docs/

    |   |-- architecture-and-rules.md       # Standard tecnici, regole AI e protocolli operativi
    |   |-- templates/
    |       |-- ai-rules-template.md        # Template direttive AI
    |       |-- plan-template.json          # Template JSON piano gara/ciclo
    |       |-- profile-template.json       # Template JSON profilo atleta
    |-- public/

    |   |-- index.html                      # Dashboard principale e selettore atleta/stagione
    |   |-- plan.html                       # Template universale piani di preparazione + Scarica Contesto AI
    |   |-- assets/
    |   |   |-- css/
    |   |   |   |-- dashboard.css           # Stili dedicati alla Dashboard
    |   |   |   |-- training-plan.css       # Stili per i piani gara, UI mobile e stampa A4
    |   |   |-- js/
    |   |       |-- app.js                  # Risoluzione link video YouTube Shorts e titolo dinamico PDF
    |   |       |-- dashboard-loader.js     # Motore dinamico Dashboard
    |   |       |-- fit-workout-encoder.js  # Compilatore binario Garmin FIT (Fenix 8) + ZIP client-side
    |   |       |-- plan-loader.js          # Motore dinamico Piano Gara, ancore ed export contesto AI
    |   |-- data/
    |       |-- athletes/
    |           |-- index.json              # Registro globale degli atleti
    |           |-- <athlete-id>/
    |               |-- profile.json        # Profilo, clinical_gate, regole, rotazione scarpe, piani
    |               |-- <year>/
    |                   |-- <race-slug>.json # Dati completi del piano, tabelle alimentari, forza, daily_logs
    |-- scripts/

    |   |-- sync-youtube-shorts.py          # Servizio automatico risoluzione YouTube Shorts verticali (oEmbed)
    |   |-- hooks/
    |       |-- pre-commit                  # Git pre-commit hook (copiare in .git/hooks/pre-commit)
    |-- .editorconfig                       # Standard formattazione (4 spazi, UTF-8 senza BOM, LF)
    |-- .gitignore                          # Esclusioni repository Git
    |-- README.md                           # Documentazione generale del progetto

## Avvio Locale (Test)

Avviare un server HTTP statico dalla root del repository (es. con Python) con il comando: `py -m http.server 8000 --directory public` e aprire nel browser `http://localhost:8000/index.html`.

## Documentazione Tecnica

Per convenzioni di naming, standard di formattazione, protocolli AI e gestione dei cancelli clinici consultare `docs/architecture-and-rules.md`.

## Storico Gare Multi-Atleta, Medagliere & Dataset ML
* **Single Source of Truth:** Ogni atleta dispone del proprio file pseudonimizzato `public/data/athletes/<athlete-id>/races-history.json` (`training-hub-ml-races-v1`, zero PII).
* **Dashboard & Filtri:** La dashboard (`public/index.html`) consente di filtrare le gare per atleta, stagione, ricerca testuale e premiazioni (`Oro 🥇`, `Argento 🥈`, `Bronzo 🥉`), oltre a registrare nuove gare con calcolo automatico del carico cumulativo (`rolling_load`).
