# Training Hub — Documentazione Tecnica e Regole di Progetto

## 1. Regole Tassative di Sintassi, Coding Standards & Regole AI

1. **Modularità universale per servizio:** Nessun file monolitico. Ogni file JS, CSS, Python o HTML gestisce una sola area funzionale ed è nominato in `kebab-case`. Eventuali script Python in PowerShell si eseguono tramite il comando `py` utilizzando escape Unicode ASCII per i caratteri speciali.
2. **Formattazione a 4 spazi:** Tutti i file (JS, Python, CSS, HTML, JSON) devono usare esclusivamente **4 spazi (`space`)**. Il carattere `Tab` è severamente vietato (forzato anche da `.editorconfig`).
3. **Lingua del codice:** Nomi di file, costanti, variabili, funzioni, classi e selettori CSS rigorosamente in **inglese**; commenti esplicativi e testi dell'interfaccia utente in **italiano**.
4. **Convenzioni di Naming:**
    * **Costanti (globali e locali):** `UPPER_SNAKE_CASE` (es. `DEFAULT_YEAR = "2026"`, `YOUTUBE_HOST`)
    * **Variabili mutabili (inclusi booleani):** `snake_case` (es. `current_year`, `is_loading`, `button_list`)
    * **Funzioni e Metodi:** `PascalCase` (es. `ResolveYoutubeLinks()`, `SetPdfDocumentTitle()`)
    * **Classi (JS e Python):** `_PascalCase` con underscore iniziale (es. `_GitHubSyncManager`, `_VideoLinkResolver`)
    * **File e Moduli:** `kebab-case` (es. `training-plan.css`, `marganai-100k.json`, `plan-loader.js`)
5. **Convenzioni Git:** Tutti i messaggi di commit devono essere scritti rigorosamente in **inglese** (es. `feat: ...`, `fix: ...`, `docs: ...`, `refactor: ...`).

## 2. Architettura Modulare Multi-Atleta & Stagioni (100% Data-Driven)

```text
training-hub/
??? index.html                                  # Dashboard principale e selettore atleta/piani
??? plan.html                                   # Template HTML unico universale per tutti i piani gara
??? README.md                                   # Descrizione sintetica del repository
??? .editorconfig                               # Configurazione formattazione (4 spazi, UTF-8, LF)
??? assets/
?   ??? css/
?   ?   ??? dashboard.css                       # Stili dedicati esclusivamente alla Dashboard
?   ?   ??? training-plan.css                   # Stili condivisi per i piani gara e stampa PDF
?   ??? js/
?       ??? app.js                              # Logica centrale (risoluzione YouTube Shorts, titolo PDF)
?       ??? dashboard-loader.js                 # Caricamento dinamico Dashboard da index.json e profile.json
?       ??? plan-loader.js                      # Motore dinamico che popola plan.html dal JSON gara
??? data/
?   ??? athletes/
?       ??? index.json                          # Registro globale degli atleti (zero hardcoding nel JS)
?       ??? alemorning/
?           ??? profile.json                    # Profilo, PB, storico esami, condizioni, scarpe, indice piani
?           ??? 2027/
?               ??? marganai-100k.json          # Dati strutturati della singola gara (clinica, dieta, forza, settimane)
??? docs/
    ??? architecture-and-rules.md               # Documentazione tecnica e standard di sviluppo
    ??? templates/
        ??? profile-template.json               # Stampo JSON per nuovi atleti
        ??? plan-template.json                  # Stampo JSON per nuove gare o cicli forever
```

## 3. Flusso Operativo per Nuovi Atleti, Nuove Gare, Cicli & Export PDF

1. **Aggiunta di una nuova gara o ciclo (stesso atleta):** Creare un file JSON dentro `data/athletes/<athlete-id>/<year>/` nominandolo in `kebab-case` (es. `data/athletes/alemorning/2027/oliena-sky-trail.json`) e aggiungere il relativo oggetto nel campo `plans` di `profile.json` con `"file_path": "plan.html?athlete=<athlete-id>&year=<year>&race=<race-slug>"`, `"protocol_summary"` e `"goal_summary"`. Non serve modificare nessun file HTML o JS.
2. **Finestra temporale (`start_date`, `end_date` / `forever`):** Ogni piano definisce `"start_date"` (ISO `YYYY-MM-DD`) e `"end_date"` (ISO `YYYY-MM-DD` per preparazioni finalizzate oppure `"forever"` per piani ciclici settimanali continui di mantenimento).
3. **Aggiunta di un nuovo atleta:** Creare la cartella `data/athletes/<new-athlete-id>/` (rigorosamente in `kebab-case`) con il proprio `profile.json`, aggiungere l'atleta in `data/athletes/index.json` e creare le sottocartelle annuali per i JSON gara. Nessuna modifica richiesta a HTML o JS.
4. **Gestione video e raggruppamento esercizi:** Ogni esercizio nel JSON usa `"yt_id": "CODICE_11_CARATTERI"` e può includere `"row_group": "day-1".."day-6"` per assegnare colori pastello dedicati per giorno nelle schede forza. Il modulo `plan-loader.js` genera i pulsanti `a.yt-btn` e invoca `ResolveYoutubeLinks()` (`assets/js/app.js`) per risolvere i collegamenti agli YouTube Shorts.
5. **Esportazione PDF:** Utilizzare il pulsante **Esporta PDF** in alto a destra (`window.print()` -> *Salva come PDF*), che legge il parametro URL `?race=` per impostare automaticamente il nome del file PDF uguale allo slug della gara.

## 4. Continuità AI & Aggiornamento Piani

1. **Contesto rapido per nuove sessioni AI:** Allegare sempre `docs/architecture-and-rules.md`, `data/athletes/index.json`, `data/athletes/<athlete-id>/profile.json` e il file JSON del piano attivo (es. `data/athletes/alemorning/2027/marganai-100k.json`).
2. **Sincronizzazione costante della documentazione:** Ogni modifica strutturale, aggiunta di file o cambio di flusso operativo deve includere l'aggiornamento immediato di `docs/architecture-and-rules.md` nella stessa risposta.
3. **Gestione finestra di contesto (Memoria AI):** Nelle sessioni lunghe, se l'assistente AI rileva che `docs/architecture-and-rules.md` è uscito dalla finestra di contesto attiva, deve fermarsi e chiedere esplicitamente all'utente di allegare nuovamente il file `.md` aggiornato.
4. **Verifica Preventiva dei File (Read-First):**
    * Prima di proporre o generare qualsiasi modifica o script su un file non ancora allegato nella sessione (o potenzialmente modificato in locale), l'AI deve **sempre** fermarsi e chiedere esplicitamente all'utente di allegare l'ultima versione aggiornata del file.
5. **Formato modifiche sul codice & Suddivisione in Chunk:**
    * Applicare sempre le regole della **Sezione 1** (4 spazi, naming inglese, commenti/UI in italiano, commit in inglese).
    * **Priorità Script `py`:** Prima di proporre modifiche manuali tramite `TROVA -> SOSTITUISCI`, proporre sempre all'utente (chiedendo conferma prima dell'esecuzione) uno script `py` autonomo in PowerShell (con escape Unicode ASCII e auto-rimozione) per applicare e verificare gli aggiornamenti.
    * **Regola Anti-Troncamento:** Suddividere sempre gli output corposi in **chunk chiari, corti e auto-consistenti** tra più messaggi consecutivi, senza mai troncare un blocco di codice a metà.
6. **Privacy & Anonimizzazione dei Dati nei JSON:**
    * Nei file JSON pubblici non inserire mai valori clinici numerici puntuali (referti ematici o strumentali), codici prestazione sanitaria, località geografiche specifiche di residenza/allenamento né crono/piazzamenti gara esatti incrociabili.
    * Riportare esclusivamente esiti operativi sintetici (es. controllo superato/nessuna controindicazione), diciture geografiche generiche e fasce di cilindrata atletica.
7. **Protocollo di Ripartenza & Handover Sessione AI:**
    * Ogni volta che l'utente apre una nuova sessione (es. *"ripartiamo"*), l'AI deve leggere subito la sezione `current_status` di `profile.json` e la data odierna, riepilogare in 3 righe lo stato attuale e porre **immediatamente** queste domande mirate:
        1. **Stato fisico/clinico oggi:** Quanto vale il fastidio al lato sinistro (`0-10`) e come ha risposto l'ultima seduta?
        2. **Aderenza piano & integrazione:** Hai completato gli allenamenti previsti e avviato/seguito l'integrazione mirata?
        3. **Focus di oggi:** Vuoi aggiornare lo stato nel JSON, adattare i carichi della settimana o intervenire sul codice?
    * Prima di chiudere ogni sessione in cui cambiano stato clinico, esami o settimana di carico, l'AI deve proporre uno script `py` per aggiornare `current_status` in `profile.json`.
