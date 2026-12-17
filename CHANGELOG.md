# Changelog

## 1.8.1

- Tolta l'opzione `stream` (stream di go2rtc per nome, pensata per il `preload`): la card torna a chiedere il video solo tramite l'entità, come nella 1.7.15.

## 1.8.0

- Nuova opzione per telecamera `stream`: il nome di uno stream di go2rtc. Con WebRTC Camera la card riproduce quello invece di chiedere il video tramite l'entità. Insieme a `preload` di go2rtc (versione 1.9.11 o successiva) le telecamere restano sempre collegate e il video parte quasi subito all'apertura.
- Se lo stream indicato non esiste, la card passa da sola al lettore di Home Assistant.

## 1.7.15

- Miniature su iPhone: niente più pulsante di pausa sulle immagini. La causa era WebRTC Camera: con la sua interfaccia spenta lascia accesi apposta i comandi del lettore del telefono, e li riaccende a ogni ricollegamento. Ora la card accende l'interfaccia di WebRTC Camera (che spegne quei comandi da sola) e la nasconde, visto che la card ha già i suoi pulsanti. Vale anche per il video grande.

## 1.7.14

- Miniature: non compare più il pulsante play/pausa del telefono. Se il lettore accende i suoi comandi sulla miniatura la card li spegne, e se il telefono mette in pausa una miniatura da solo la card la fa ripartire.

## 1.7.13

- LIVE compare solo quando il video si muove davvero. Alcune telecamere (per esempio le Reolink) mandano subito una prima immagine ma fanno partire il video qualche secondo dopo: prima la card scriveva già LIVE con l'immagine ferma, ora scrive "Collegamento…" finché il video non parte.
- Toccando una miniatura con WebRTC Camera, LIVE resta immediato se la miniatura si muove; con il lettore di Home Assistant, che si ricollega, LIVE compare appena il video riparte.

## 1.7.12

- Miniature (soprattutto da cellulare): non si vedono più due immagini sovrapposte. Il video del lettore di Home Assistant non copriva tutta la miniatura (aveva un suo margine e i suoi angoli), e sotto spuntava la foto ferma. Ora il video è agganciato ai bordi della miniatura, anche dopo un cambio di telecamera.

## 1.7.11

- Tutto schermo: il video ora è davvero centrato. Il lettore di Home Assistant limita l'altezza del suo video a "schermo meno 97 pixel" (lo spazio della sua finestra), e questo lasciava una banda nera sotto. A tutto schermo la card ora toglie quel limite.

## 1.7.10

- Tutto schermo: il video ora è centrato. Con il lettore di Home Assistant restava attaccato in alto, con una banda nera sotto.

## 1.7.9

- Tutto schermo su PC: ora mostra la card stessa, ingrandita a tutto lo schermo. Si vedono solo la telecamera selezionata, il nome, il LIVE e i pulsanti (foto, audio, uscita), senza miniature. Non si apre più nessuna finestra di Home Assistant e non c'è una nuova connessione alla telecamera.
- iPhone: invariato, si apre il lettore nativo del telefono.

## 1.7.8

- Tutto schermo su PC: ora è davvero quello di Home Assistant. Il pulsante apre la finestra della telecamera di Home Assistant (come dall'integrazione) e mette subito a tutto schermo il suo video, con "Live", audio e comandi originali. Uscendo dal tutto schermo la finestra si chiude e torni alla card.
- Se il browser non concede il tutto schermo in tempo, la finestra della telecamera resta aperta: basta premere il suo pulsante tutto schermo.

## 1.7.7

- Tutto schermo sul PC (e Android): apre il lettore originale di Home Assistant della telecamera, lo stesso della finestra dell'integrazione (Live, volume, picture-in-picture), con l'audio. Il video della card resta sotto, muto, e riprende quando esci. Su iPhone resta il lettore del telefono.

## 1.7.6

- Tutto schermo sul PC: compaiono i comandi del browser (Live, volume, picture-in-picture, uscita), che la card nascondeva, e l'audio parte acceso come nel lettore di Home Assistant. Il volume scelto a tutto schermo resta anche dopo.

## 1.7.5

- Tutto schermo sul PC: apre il video nel lettore del browser, come fa Home Assistant (stessi pulsanti: audio, picture-in-picture, uscita), invece della vista della card. Su iPhone resta il lettore del telefono. Uscendo, la card torna com'era e il video continua.

## 1.7.4

- Miniature: se l'ultima riga non è piena (es. 5 telecamere su 3 colonne), le sue miniature stanno al centro invece che a sinistra, con la stessa misura delle altre.

## 1.7.3

- Tutto schermo su iPhone: torna ad aprire il video nel lettore nativo del telefono, come prima della 1.7.0. Sul PC (e dove la pagina può andare a tutto schermo) resta la sola telecamera selezionata.

## 1.7.2

- Tutto schermo: mostra solo la telecamera selezionata, senza miniature, sia sul PC sia sul telefono (in verticale e in orizzontale). Su iPhone la card copre lo schermo con il video e i suoi pulsanti, invece del lettore del telefono.

## 1.7.1

- Tutto schermo con il telefono in verticale: il video occupa tutta la larghezza e le miniature stanno in una riga subito sotto (tre alla volta, si scorre di lato per le altre); il gruppo è al centro dello schermo. Prima il video restava piccolo in mezzo al nero e le miniature uscivano dallo schermo.

## 1.7.0

- Rimossa la parte del movimento: niente più bordo e pallino arancioni sulla miniatura quando la telecamera rileva movimento, niente sensore di movimento cercato sul dispositivo, campo `motion` tolto dall'editor. Una riga `motion:` rimasta nello YAML viene ignorata (e tolta al primo salvataggio dall'editor).
- Tutto schermo: le miniature sono centrate sotto il video (scorrono se non ci stanno).
- Tutto schermo su iPhone: Safari e l'app non permettono a una card di andare a tutto schermo, solo al video (si apriva il lettore del telefono, senza miniature). Ora la card copre lo schermo con la stessa vista del PC: video, miniature e pulsanti.
- A tutto schermo, toccare una miniatura o una riconnessione non fa più uscire dal tutto schermo.

## 1.6.8

- Se WebRTC Camera è installata ma il suo go2rtc non conosce lo stream (`stream not found`), la card passa da sola al lettore di Home Assistant invece di restare su "Riconnessione…". Il pannello `debug` lo segnala.

## 1.6.7

- Senza WebRTC Camera: le miniature e il video grande non mostrano più la cornice della card di Home Assistant (bordo chiaro, angoli interni) e il video riempie tutto il riquadro.

## 1.6.6

- Senza WebRTC Camera: dopo un cambio di telecamera la miniatura del video appena lasciato mostra l'ultima immagine finché il lettore di Home Assistant non si è ricollegato, invece di un riquadro nero.

## 1.6.5

- Senza WebRTC Camera le miniature live ora funzionano: usano il lettore di Home Assistant come il video grande, invece dello stream MJPEG che con le Tapo non partiva mai (restavano foto e ogni tocco ricollegava). Toccando una miniatura il video passa sopra in circa 0,3 s; con WebRTC Camera installato resta istantaneo.
- Il pannello `debug: true` non si ferma più quando Home Assistant sposta la card durante il caricamento.

## 1.6.4

- Nuova opzione `debug: true` (solo YAML): sotto la card compare un pannello che mostra, per ogni telecamera, se la miniatura live è partita, il tipo di collegamento (RTC/MSE), gli errori di WebRTC Camera e lo stato del video. Indica anche perché, toccando una miniatura, si apre una nuova connessione invece di spostare il video.

## 1.6.3

- Miniature live: usano sempre lo stream della telecamera stessa, anche se il dispositivo ha uno stream SD (es. Tapo). Toccando una miniatura il video passa sopra all'istante senza "Collegamento…". Per usare uno stream più leggero indicalo a mano con `thumbnail_entity`.

## 1.6.2

- **Tolta la gestione della privacy** (1.4.3, 1.4.4 e 1.6.1): la card non
  cerca più l'interruttore privacy, non mostra più "Privacy attiva" né l'occhio
  barrato, e apre lo stream di ogni telecamera come tutte le altre.
- Al suo posto una regola generale: se una telecamera manda un'immagine ferma
  e si blocca di nuovo subito dopo essere stata riaperta per due volte, la
  card smette di riaprirla e la mostra com'è, senza riconnessioni continue.

## 1.6.1

- **Privacy accesa: nessuno stream, nessun "Collegamento…".** Con la privacy
  attiva la Tapo non manda video (al massimo l'immagine "Privacy Mode is on"),
  quindi il video restava su "Collegamento…" senza mai partire. Ora la card non
  apre lo stream di una telecamera in privacy: mostra l'ultima immagine con
  l'etichetta "Privacy attiva", e nemmeno la sua miniatura live si collega.
  Quando spegni la privacy (anche dal pulsante sul video) il video parte da
  solo.

## 1.6.0

- **Cambio telecamera istantaneo, senza ricollegare niente:** con le
  miniature live, se una telecamera non ha uno stream leggero (la miniatura
  usa lo stesso stream del video grande, come le Tapo con solo l'alta
  qualità), toccandola i due video si scambiano di posto: la miniatura diventa
  il video grande (con l'audio) e il video grande diventa la miniatura della
  sua telecamera. Tutti gli stream si aprono all'apertura del pop-up e restano
  aperti; nessuna nuova connessione quando cambi.
- Le telecamere con uno stream leggero per la miniatura usano il cambio della
  1.5.0; quelle senza miniatura live (a batteria) cambiano come sempre, uno
  stream alla volta.

## 1.5.1

- **Telecamere in privacy: niente più "Collegamento…" infinito.** La card
  considerava partito un video solo quando andava avanti; con la privacy
  accesa la Tapo manda un'unica immagine ferma, quindi il video grande restava
  su "Collegamento…" e la miniatura live non era mai considerata pronta (e non
  poteva salire subito nel riquadro grande). Ora un video è partito appena
  mostra un'immagine, anche ferma.

## 1.5.0

- **Cambio istantaneo tra telecamere sempre accese:** se la telecamera che
  tocchi ha la miniatura live in corso, quel video sale subito nel riquadro
  grande (è lo stesso stream, niente da ricollegare), con l'etichetta LIVE.
  Intanto si collega lo stream in alta qualità con l'audio, che prende il
  posto della miniatura appena è pronto. Niente più "Collegamento…" e
  schermo fermo nel cambio.
- Le telecamere senza miniatura live (per esempio quelle a batteria, con
  `live_thumbnail: false`) cambiano come prima: un solo stream alla volta, per
  preservare la batteria.

## 1.4.8

- **Niente più riquadri grigi all'apertura del pop-up:** la card salva sul
  dispositivo l'ultimo fotogramma di ogni telecamera e lo mostra subito
  all'apertura (anche dopo aver chiuso l'app), finché il video non parte.
- **Le immagini non spariscono più mentre si aggiornano:** una nuova foto
  sostituisce quella vecchia solo quando è arrivata. Le foto delle Tapo
  possono metterci secondi, o non arrivare: intanto resta l'ultima immagine.

## 1.4.7

Le novità della 1.4.4–1.4.6 rese più prudenti:

- Il video grande, una volta partito, resta sempre visibile (prima spariva per
  un attimo se il telefono rallentava). Lo stesso per le miniature live.
- Una miniatura live ferma viene riaperta solo dopo 20 secondi (prima 10) e al
  massimo una volta al minuto: niente più riaperture continue.
- L'ultimo fotogramma delle miniature si salva ogni 30 secondi (prima 10) e
  senza ridisegnare la card: meno lavoro per il telefono.

## 1.4.6

- **Il "?" blu non compare più, in nessun caso:** è l'immagine provvisoria del
  video che il telefono non riesce a disegnare, e compariva su ogni video non
  ancora partito. Invece di cambiare quell'immagine (1.4.2, non bastava), ora
  la card mostra un video, grande o miniatura, solo quando gira davvero: fino
  ad allora resta visibile la foto o l'ultimo fotogramma.

## 1.4.5

- **Torna il pallino di stato su tutte le miniature**, com'era prima della
  1.4.3: verde = collegata, rosso lampeggiante = quella in onda, rosso fisso =
  non raggiungibile, vuoto = addormentata (telecamere a batteria).

## 1.4.4

- **Miniature live che si bloccavano:** una miniatura partita e poi ferma
  (Wi-Fi, il telefono che la mette in pausa…) restava bloccata per sempre. Ora,
  se non va avanti per 10 secondi, la card la riapre da sola (non con la
  privacy accesa, dove l'immagine ferma è normale).
- **Niente più miniature grigie a caso:** la card tiene l'ultimo fotogramma di
  ogni miniatura live; se il video si ferma e la foto di Home Assistant non
  arriva (per esempio con la privacy accesa), la miniatura mostra
  quell'ultimo fotogramma invece del riquadro grigio.
- **Privacy:** una miniatura senza immagine di una telecamera in privacy
  mostra l'occhio barrato invece della telecamera.
- **Tolta la rotellina di caricamento** sul video: l'etichetta "Collegamento…"
  basta.

## 1.4.3

- **Niente più "Riconnessione…" continua con la privacy attiva:** con la
  privacy accesa le Tapo mandano una sola immagine ferma ("Privacy Mode is
  on"). La card scambiava il video fermo per uno stream bloccato e lo riapriva
  ogni 8 secondi, mostrando "Riconnessione…". Ora riconosce l'interruttore
  privacy della telecamera (trovato da solo sul dispositivo) e, finché è
  acceso, un'immagine ferma è normale.
- **Pallino di stato solo dove serve:** compare solo sulle telecamere che
  possono addormentarsi (con un sensore di collegamento, come quelle a
  batteria) o che non sono raggiungibili. Non c'è più sulle telecamere sempre
  accese, né su quella in onda (lo dice già il bordo).

## 1.4.2

- **Niente più "?" sulle miniature live:** il "?" è l'icona di Safari/iOS per
  un'immagine che non riesce a disegnare. Compariva sulle miniature live
  rimaste bloccate senza video, al posto dell'immagine provvisoria di WebRTC
  Camera. Ora quell'immagine è sostituita da una trasparente che ogni browser
  disegna.
- **Miniature live bloccate:** se una miniatura live non parte entro 15
  secondi (i telefoni limitano quanti video possono girare insieme), torna alla
  foto per un minuto e poi riprova.

## 1.4.1

- **Il video non si blocca più con lo zoom:** WebRTC Camera chiude lo stream
  quando meno del 75% del video è visibile, e con l'immagine ingrandita gran
  parte del video sta fuori dal riquadro. Per questo, ingrandendo, il video si
  fermava, e togliendo lo zoom ripartiva da capo con "Riconnessione…". Ora quel
  controllo di WebRTC Camera è spento: la card ferma già da sola i video non
  visibili.

## 1.4.0

- **Solo il video, senza miniature:** nuova opzione `thumbnails: false`
  (nell'editor: Miniature → "Mostra miniature"). Resta il video grande, con la
  batteria accanto al nome; nessuna miniatura live viene aperta. Con una sola
  telecamera le miniature si nascondono da sole.
- Nell'editor, "Miniature" (la disposizione) si chiama ora "Disposizione".

## 1.3.1

- **Editor allineato:** gli interruttori stanno uno per riga, con l'interruttore
  sempre a destra; nella sezione di ogni telecamera i menu a tendina sono
  affiancati tra loro e i selettori di entità tra loro. Sensori, stream della
  miniatura e frecce PTZ sono in sottosezioni chiuse, perché di solito si
  trovano da soli. Spariti i suggerimenti ripetuti sotto ogni campo.
- Il suggerimento di "Parla" spiega che è un pulsante: tocca per parlare,
  ritocca per smettere.

## 1.3.0

Card più semplice: tolte le funzioni poco usate, editor riordinato.

- **Editor visuale riordinato:** le opzioni sono raccolte in sezioni
  richiudibili (Riproduzione, Miniature, Etichette sul video, Avanzate), con i
  campi affiancati a due a due. Ogni telecamera ha una sezione più ordinata
  (posizioni e miniatura, sensori, pulsanti, PTZ). Nuovo campo "Attesa
  connessione" (`connect_timeout`).
- **Pulsante foto direttamente sul video:** il menu "⋯" non c'è più.
- **Tolti:** pressione lunga sulla miniatura (dettagli di Home Assistant),
  `motion_switch`, posizioni PTZ salvate (`presets`), finestra mobile
  (picture-in-picture), pulsante Registrazioni (`recordings`), link diretto
  `?camera=`, colori personalizzati (`accent_color`, `motion_color`,
  `live_color`) e il vecchio nome `custom:neolink-camera-card`.
- Le opzioni tolte, se restano nel YAML, vengono ignorate; l'editor le
  cancella al primo salvataggio. Chi usava ancora `custom:neolink-camera-card`
  deve scrivere `custom:live-camera-card`.

## 1.2.3

- **Niente più caricamento infinito al ritorno da un'altra app:** quando
  tornavi su Home Assistant, la card riapriva subito il video mentre la
  connessione con Home Assistant si stava ancora ricollegando, e la richiesta
  restava appesa. Ora la card mostra "Riconnessione…", aspetta che Home
  Assistant sia di nuovo collegato e poi riapre la stessa telecamera che stavi
  guardando (prima ripartiva dalla prima).
- **Tentativi automatici:** se il video non parte, la card riprova da sola fino
  a 3 volte entro `connect_timeout`, prima di mostrare "Non raggiungibile".

## 1.2.2

- **Il pop-up non si chiude più mentre zoomi:** spostando verso il basso
  l'immagine ingrandita, o pizzicando, Bubble Card riceveva i movimenti delle
  dita e li prendeva per lo scorrimento che chiude il pop-up. Ora, mentre zoomi
  o sposti l'immagine, i tocchi restano dentro il video. Senza zoom, lo
  scorrimento verso il basso chiude il pop-up come prima.

## 1.2.1

- **Zoom e spostamento precisi:** WebRTC Camera ha un suo zoom digitale
  attivo di default, che agiva insieme a quello della card, e ogni gesto
  veniva applicato due volte. Ora è spento e resta solo quello della card:
  il punto sotto il mouse o le dita resta fermo.
- Passando dal pizzico a un dito solo l'immagine non salta più.
- Rotella su Firefox: zoom alla stessa velocità degli altri browser.

## 1.2.0

### Novità

- **Zoom con la rotella del mouse**, centrato dove punti. Pizzico più
  affidabile sul telefono: non viene più scambiato per lo scorrimento della
  pagina.
- **PTZ tenendo premuto:** la telecamera continua a muoversi finché tieni
  premuta la freccia.
- **Posizioni PTZ salvate:** la stella al centro delle frecce apre l'elenco
  (entità `select` trovata sul dispositivo, es. Tapo "Move to preset").
- **Schermo intero completo:** immagine intera e tutte le telecamere in fila
  sotto, da cui cambiare senza uscire.
- **Finestra mobile** (picture-in-picture) e **Registrazioni**
  (`recordings:`), nel nuovo menu ⋯ insieme alla foto.
- **Apri una telecamera da un link** o da una notifica: `?camera=` nell'indirizzo.
- **Colori personalizzabili:** `accent_color`, `motion_color`, `live_color`.
- **Fila scorrevole** per tante telecamere (`thumbnail_layout`, automatica da 9).
- **Tedesco, francese e spagnolo**, oltre a italiano e inglese.
- **Test automatici nel browser** a ogni modifica; la release parte solo se
  passano.

### Modifiche

- Tolto lo scorrimento laterale sul video per cambiare telecamera.

## 1.1.3

- Le release vengono create solo dopo che il controllo di HACS è passato su
  quella versione. Nessuna modifica alla card.

## 1.1.2

- Pronta per l'elenco ufficiale di HACS: il controllo di HACS passa senza
  eccezioni (descrizione e topic impostati). Nessuna modifica alla card.

## 1.1.1

- **Modifica dashboard:** in modalità modifica la card lascia un piccolo
  margine, così video e miniature restano dentro la cornice dell'editor
  invece di uscirne. Fuori dalla modalità modifica resta a tutta larghezza.

## 1.1.0

### Novità

- **Movimento:** la miniatura si illumina di arancione quando la telecamera
  rileva movimento (sensore trovato sul dispositivo o `motion:`). Con
  `motion_switch: true` la card passa da sola a quella telecamera.
- **Miniature più leggere:** le miniature live e le foto usano lo stream SD
  del dispositivo, se c'è (`thumbnail_entity` per sceglierlo).
- **Live per singola telecamera:** `live_thumbnail: true/false` per
  telecamera, ad esempio live per le Tapo e foto per quelle a batteria.
- **In carica:** fulmine accanto alla batteria.
- **Gesti:** scorri sul video per cambiare telecamera, pizzica o tocca due
  volte per ingrandire, tieni premuta una miniatura per i dettagli.
- **Foto:** pulsante che salva il fotogramma attuale (`snapshot: false` per
  nasconderlo).
- **Parla:** pulsante 🎤 con `talk: true` (WebRTC Camera, audio
  bidirezionale).
- **Audio ricordato:** la scelta muto o audio resta alla riapertura.
- Nell'editor visuale ci sono tutte le nuove opzioni.

### Correzioni

- La miniatura di una telecamera appena guardata non resta più ferma su quel
  fotogramma: torna alle foto aggiornate.
- Se il video si blocca appare "Riconnessione…" e la card lo riapre da sola;
  se una telecamera non risponde entro 30 s appare "Non raggiungibile" con il
  tasto riprova.
- All'apertura salta le telecamere non disponibili.
- Molto più leggera sul telefono: reagisce solo ai cambi delle proprie
  entità e non scorre più tutto il registro a ogni aggiornamento; ferma gli
  aggiornamenti quando il popup è chiuso.
- Una telecamera che diventa quella grande non apre più per un attimo anche
  il proprio video in miniatura.
- Pulsanti più piccoli sui video stretti, così non coprono LIVE e nome.
- Etichette per i lettori di schermo su miniature e pulsanti.

## 1.0.7

- **Miniature dentro la card:** la fila delle miniature è larga esattamente
  quanto il video e non esce più dai bordi della card. L'anello di selezione
  ora è disegnato dentro la miniatura.
- Le miniature live restano sempre nella loro casella, qualunque player
  venga usato.

## 1.0.6

- **Miniature live:** con `thumbnail_refresh: live` (o "Miniature live"
  nell'editor) ogni miniatura mostra il video, senza audio. Si ferma quando
  la card non è visibile. Pensato per telecamere sempre accese: quelle a
  batteria restano sveglie finché il video è aperto.

## 1.0.5

- **Miniature sempre a piena luminosità:** niente più miniature scurite né
  effetto al passaggio del mouse.
- **Selezione più chiara:** la telecamera in onda ha un anello del colore del
  tema staccato dall'immagine, e il suo pallino diventa il punto rosso del
  live.

## 1.0.4

- **Editor visuale completo:** tutto quello che si scrive in YAML ora si
  imposta anche dall'editor.
  - Generali: *Avvio automatico* (spento = `autoplay: false`) e *Aggiorna
    miniature* (`thumbnail_refresh`, in secondi).
  - Per ogni telecamera: icona di ogni pulsante sul video, sensori di
    batteria, collegamento e carica, frecce PTZ una per una o *Nascondi PTZ*.

## 1.0.3

- **Miniature aggiornate:** quella della telecamera in onda segue il video
  (un fotogramma ogni ~2 s, senza svegliare nulla); le altre prendono
  un'istantanea nuova ogni 30 secondi (`thumbnail_refresh`, 0 = solo
  all'apertura) e pochi secondi dopo che premi un pulsante sul video, così
  privacy e luci si vedono anche sotto. Con Neolink Local resta l'ultima
  immagine salvata dall'add-on, che non sveglia le camere.
- **Miniature con la stessa forma della vista live:** gli angoli si
  rimpiccioliscono in proporzione, invece di essere tondi come quelli grandi.
- Nome e batteria sulle miniature in piccole etichette scure, come il nome sul
  video; etichette e pulsanti hanno un bordo sottile e si vedono anche sul nero
  (ad esempio con la privacy attiva).

## 1.0.2

- README più semplice: senza logo, con un'unica immagine di esempio aggiornata
  alle miniature nuove. La card non cambia.

## 1.0.1

- **Miniature senza barra sotto:** nome, pallino e batteria stanno sopra
  l'immagine, in bianco su una sfumatura scura, come sul video grande. Niente
  più fascia colorata dal tema e percentuale sempre leggibile.
- La telecamera in onda ha un bordo del colore principale del tema; le altre
  sono appena più scure e si illuminano al passaggio del mouse.

## 1.0.0

Prima versione come card a sé, separata da Neolink Local.

- Funziona con qualsiasi telecamera di Home Assistant, non solo Neolink.
- Una sola telecamera alla volta: parte da sola la prima, cambiando
  telecamera la precedente si chiude, chiudendo il popup si ferma tutto.
- Pulsanti sul video per le entità della telecamera (luce, privacy,
  sirena, calibra…) con l'opzione `controls`.
- Frecce PTZ sulle telecamere che si muovono, trovate da sole sul
  dispositivo (`…_move_left/right/up/down`).
- Posizione di LIVE e del nome a scelta (`live_position`,
  `name_position`), anche per singola telecamera.
- Miniature in griglia, colonne automatiche (fino a 3 in fila, poi 2 per
  riga); batteria in percentuale e pallino di collegamento.
- Editor visuale con una sezione per ogni telecamera.
- Chi usava `custom:neolink-camera-card` può tenerlo: il vecchio nome
  continua a funzionare.
