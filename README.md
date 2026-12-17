# Live Camera Card

Card per le dashboard di Home Assistant: **una telecamera live alla volta**,
grande e con gli angoli arrotondati, e sotto la griglia delle altre. Tocchi una
miniatura e parte quella; la precedente si chiude prima, così il Wi-Fi (e la
batteria delle telecamere a batteria) porta un solo video alla volta.

<p align="center">
  <img src="docs/esempio.png" alt="Esempio: Portone in diretta con LIVE e nome in basso a sinistra, sotto le altre tre telecamere" width="420">
</p>

- **Parte da sola** la prima telecamera (o quella che scegli) quando apri la
  card; chiudendo il popup o cambiando pagina il video si ferma.
- **Pulsanti sul video** per le entità della telecamera: faro, privacy,
  sirena, calibra… Acceso = pulsante bianco.
- **Frecce PTZ** sulle telecamere che si muovono, trovate da sole sul
  dispositivo.
- **LIVE e nome dove vuoi**, per non coprire la data stampata dalla
  telecamera: anche diversi per ogni telecamera.
- **Batteria, ricarica e collegamento** su ogni miniatura, trovati da soli sul
  dispositivo.
- **Zoom**: rotella del mouse, pizzico o doppio tocco.
- **PTZ**: tieni premuta una freccia e la telecamera continua a muoversi.
- **Schermo intero** con tutte le telecamere in fila sotto.
- In italiano, inglese, tedesco, francese e spagnolo.
- **Foto e parla**: salva una foto del video; con WebRTC puoi parlare alle
  telecamere con audio bidirezionale.
- **Si riprende da sola**: se il video si blocca lo riapre; se una telecamera
  non risponde lo dice, invece di caricare all'infinito.
- **Editor visuale** ordinato in sezioni (Riproduzione, Miniature, Etichette,
  Avanzate) più una per ogni telecamera: ogni opzione qui sotto si imposta
  anche senza YAML.
- Funziona con qualsiasi telecamera di Home Assistant (Reolink, Tapo,
  [Neolink Local](https://github.com/domotica-lab/neolink-local), …).

## Installazione

Con [HACS](https://hacs.xyz):

1. HACS → menu ⋮ → **Repository personalizzati**.
2. Repository `https://github.com/domotica-lab/live-camera-card`, tipo
   **Dashboard**.
3. Cerca **Live Camera Card**, scarica, poi ricarica la pagina del browser.

Per il video consiglio [WebRTC Camera](https://github.com/AlexxIT/WebRTC)
(HACS): si apre in pochi istanti e prova WebRTC e poi MSE da solo. Senza, la
card usa il player di Home Assistant.

## Uso

```yaml
type: custom:live-camera-card
```

Basta questo: mostra tutte le telecamere. Oppure dalla dashboard:
**Modifica → Aggiungi scheda → Live Camera Card**.

Esempio completo:

```yaml
type: custom:live-camera-card
cameras:
  - camera.portone
  - entity: camera.tapo_c410_hd_stream_direct
    name: Ingresso
    live_position: bottom-left
    controls:
      - light.tapo_c410_floodlight_timed
      - entity: switch.tapo_c410_privacy
        icon: mdi:eye-off
  - entity: camera.tapo_c206_hd_stream_direct
    name: Soggiorno
    controls:
      - button.tapo_c206_calibrate
live_position: top-left
name_position: bottom-left
```

Solo il video, senza miniature:

```yaml
type: custom:live-camera-card
cameras:
  - camera.tapo_c410_hd_stream_direct
```

(con una sola telecamera le miniature spariscono da sole; con più telecamere
usa `thumbnails: false`, e parte quella di `autoplay`).

### Opzioni

| Opzione | Predefinito | Cosa fa |
|---|---|---|
| `cameras` | tutte | Telecamere e ordine. Ogni voce è un `camera.*` o un oggetto (sotto). |
| `autoplay` | la prima | Telecamera che parte all'apertura; `false` = nessuna. |
| `live_position` | `bottom-left` | Dove sta l'etichetta LIVE. |
| `name_position` | `bottom-left` | Dove sta il nome. |
| `columns` | automatico | Miniature per riga, da 1 a 4. Automatico: fino a 3 in fila, poi 2 per riga. |
| `thumbnail_refresh` | `30` | Secondi tra un'istantanea e l'altra delle telecamere ferme; `0` = solo all'apertura. Quella in onda segue il video. `live` = video senza audio in tutte le miniature (adatto a telecamere sempre accese; quelle a batteria restano sveglie). |
| `muted` | `true` | Audio spento all'avvio. Se cambi l'audio dal pulsante, la scelta viene ricordata su quel dispositivo. |
| `snapshot` | `true` | Pulsante che salva una foto del video. |
| `connect_timeout` | `30` | Secondi di attesa prima di dire "Non raggiungibile". |
| `thumbnails` | `true` | `false` = solo il video, senza miniature sotto (la batteria compare accanto al nome). Con una sola telecamera le miniature si nascondono da sole. |
| `thumbnail_layout` | `auto` | `grid` (griglia), `row` (fila scorrevole), `auto` (fila scorrevole da 9 telecamere). |
| `player` | `auto` | `auto` (WebRTC Camera se installata), `webrtc`, `native`. |
| `mode` | `webrtc,mse` | Protocolli di WebRTC Camera, provati in ordine. |

Posizioni: `top-left`, `top-center`, `top-right`, `bottom-left`,
`bottom-center`, `bottom-right`, `hidden`. Se LIVE e nome sono nello stesso
angolo, LIVE va sopra.

### Per ogni telecamera

| Opzione | Cosa fa |
|---|---|
| `entity` | La telecamera (obbligatoria). |
| `name` | Nome mostrato. |
| `live_position`, `name_position` | Come sopra, solo per questa telecamera. |
| `controls` | Entità come pulsanti sul video: `light`, `switch`, `siren`, `input_boolean` (accendi/spegni), `button` (premi), `script`, `scene`, `lock`. Ogni voce può avere `icon` e `name`. |
| `ptz` | Pulsanti `button.*` per `left`, `right`, `up`, `down`. Se manca, li cerca sul dispositivo (`…_move_left`, `…_ptz_up`, …); `false` li nasconde. |
| `battery`, `connected`, `charging` | Sensori da usare se non vanno bene quelli trovati sul dispositivo. |
| `thumbnail_entity` | Stream più leggero per la miniatura (es. `camera.tapo_c410_sd_stream`). Con `thumbnail_refresh: live` di solito è meglio lasciarlo vuoto: la miniatura usa lo stesso stream del video grande e toccandola il video passa sopra all'istante, senza riconnettere. |
| `debug` | `true` mostra sotto la card un pannello di diagnosi: stato di ogni miniatura live e del video grande, errori di collegamento e perché un passaggio ha riaperto la connessione. |
| `stream` | Nome di uno stream di go2rtc (es. `portone`), solo con WebRTC Camera: la card riproduce quello invece di chiedere il video tramite l'entità. Serve con uno stream che go2rtc tiene sempre collegato (`preload`), così il video parte subito. Se il nome è sbagliato, la card passa al lettore di Home Assistant. |
| `live_thumbnail` | `true` / `false`: miniatura live o foto solo per questa telecamera, qualunque sia `thumbnail_refresh`. |
| `talk` | `true`: pulsante 🎤 per parlare alla telecamera. Serve WebRTC Camera con una sorgente go2rtc che supporti l'audio di ritorno (es. Tapo) e la pagina in HTTPS. |

### Gesti

| Gesto | Cosa fa |
|---|---|
| Rotella del mouse sul video | Ingrandisce dove punti, fino a 4×; indietro per tornare |
| Doppio tocco / doppio clic | Ingrandisce lì; di nuovo per tornare indietro |
| Pizzica | Ingrandisce fino a 4× |
| Trascina (ingrandito) | Sposta l'immagine |
| Tieni premuta una freccia PTZ | La telecamera continua a muoversi finché non lasci |

## Licenza

MIT
