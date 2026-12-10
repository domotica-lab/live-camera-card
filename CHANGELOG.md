# Changelog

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
