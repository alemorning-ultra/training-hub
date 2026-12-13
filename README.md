# Training Hub

Piattaforma modulare **100% data-driven** per la pianificazione atletica, fisioterapica, nutrizionale e di forza, predisposta per architetture multi-atleta, controllo quotidiano dello stato clinico/prestazionale e raccolta dati strutturata per futuri modelli predittivi AI/ML.

## Caratteristiche Principali

* **Architettura Multi-Atleta & Stagioni:** Separazione netta tra motore di rendering (HTML/CSS/JS) e dati (JSON). Aggiungere atleti, gare o cicli continui non richiede alcuna modifica al codice.
* **Coaching Governato da Regole (`coaching_profile`):** Configurazione esplicita dello stile di coaching, dei cancelli clinici (`clinical_gate`) e del protocollo di controllo quotidiano (`daily_check`) per la progressione "a vista".
* **Base Dati ML-Ready:**
    * `daily_logs`: vettori giornalieri tipizzati (biometria, carico reale, decisioni del coach) pronti per modelli predittivi di rischio infortunio e stato di forma.
    * `race-history.json`: storico gare anonimizzato per l'analisi della densita competitiva e del recupero post-gara.
* **Sincronizzazione Automatica Video Shorts (Git Hook):** Al commit di un piano JSON, `scripts/sync-youtube-shorts.py` (tramite `scripts/hooks/pre-commit`) rileva automaticamente esercizi nuovi o sostituiti e aggiorna i link YouTube Shorts verticali verificati.
* **Navigazione Rapida & Stampa PDF:** Badge interattivi collegati alle routine di forza/mobilita, risoluzione dinamica dei video dimostrativi ed esportazione PDF impaginata su A4 (`Esporta PDF`).
* **Privacy by Design:** Nessun dato clinico numerico puntuale, localita geografica specifica o riferimento cronometrico incrociabile nei file pubblici.

## Struttura del Repository

    training-hub/
    |-- public/
    |   |-- index.html                          # Dashboard principale e selettore atleta/stagione
    |   |-- plan.html                           # Template universale per i piani di preparazione
    |-- README.md                           # Documentazione generale del progetto
    |-- .editorconfig                       # Standard formattazione (4 spazi, UTF-8 senza BOM, LF)
    |   |-- assets/
    |   |

    |   |-- css/
    |   |   |-- dashboard.css               # Stili dedicati alla Dashboard
    |   |   |-- training-plan.css           # Stili per i piani gara e layout di stampa A4
    |   |-- js/
    |       |-- app.js                      # Risoluzione link video e titolo dinamico PDF
    |       |-- dashboard-loader.js         # Motore dinamico Dashboard
    |       |-- plan-loader.js              # Motore dinamico Piano Gara e ancoraggi interni
    |   |-- data/
    |   |

    |   |-- athletes/
    |       |-- index.json                  # Registro atleti
    |       |-- <athlete-id>/
    |           |-- profile.json            # Profilo, clinical_gate, regole, rotazione scarpe, piani
    |           |-- race-history.json       # Storico gare anonimizzato ML-ready
    |           |-- <year>/
    |               |-- <race-slug>.json    # Dati completi del piano, tabelle alimentari, forza, daily_logs
    |-- docs/
        |-- architecture-and-rules.md       # Standard tecnici, regole AI e protocolli operativi
        |-- templates/
            |-- profile-template.json       # Template JSON profilo atleta
            |-- plan-template.json          # Template JSON piano gara/ciclo

## Avvio Locale (Test)

Avviare un server HTTP statico dalla root del repository (es. con Python) con il comando: `py -m http.server 8000 --directory public` e aprire nel browser `http://localhost:8000/index.html`.

## Documentazione Tecnica

Per convenzioni di naming, standard di formattazione, protocolli AI e gestione dei cancelli clinici consultare `docs/architecture-and-rules.md`.
