# Training Hub

Piattaforma web statica e data-driven per organizzare piani di preparazione endurance, forza, nutrizione, storico gare e guide logistiche di trasferta per piu atleti e stagioni.

## Funzionalita Principali

* **Piani Multi-Atleta & Stagioni:** Vista giornaliera e settimanale separata dai dati, estendibile a nuove gare o cicli continui senza interventi sul motore.
* **Storico Gare & Analisi:** Consultazione per stagione, ricerca rapida, filtri su podi e ritiri e registrazione di nuove prove.
* **Esportazione Allenamenti & Percorsi:** Generazione lato client di file compatibili con dispositivi GPS da polso e stampa impaginata in PDF.
* **Guide Trasferta Condivisibili:** Pagina dedicata e isolata per i compagni di squadra con checklist, riepilogo spese e separazione tra dati pubblici e riferimenti privati locali.
* **Privacy by Design:** Nessun dato clinico sensibile o recapito privato nei file pubblici.

## Avvio Locale

Avviare un server HTTP statico dalla root del repository con `py -m http.server 8000 --directory public` e aprire `http://localhost:8000/index.html`.
