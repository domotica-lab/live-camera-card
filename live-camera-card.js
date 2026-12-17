/*
 * Live Camera Card
 * https://github.com/domotica-lab/live-camera-card
 *
 * A camera viewer for Home Assistant dashboards: a rounded live view on top,
 * a grid of cameras below. The first camera starts when the card is shown;
 * tap another and that one plays, the previous one is closed first, so only
 * one stream is ever open (kind to Wi-Fi and battery cameras). Closing the
 * pop-up or leaving the page stops the video.
 *
 *   type: custom:live-camera-card
 *
 * Options (all optional):
 *   cameras:            # default: every camera, by name
 *     - camera.portone
 *     - entity: camera.giardino
 *       name: Giardino
 *       battery: sensor.giardino_batteria      # found on the device if omitted
 *       connected: binary_sensor.giardino_collegata
 *       live_position: top-right               # per camera, see below
 *       name_position: bottom-left
 *       charging: binary_sensor.giardino_in_carica  # bolt next to the battery
 *       thumbnail_entity: camera.giardino_sd   # lighter stream for the thumbnail
 *       live_thumbnail: false                  # override thumbnail_refresh: live
 *       stream: giardino                       # go2rtc stream name (WebRTC Camera), e.g. one kept connected with `preload`
 *       talk: true                             # push-to-talk button (WebRTC)
 *       controls:                              # buttons on the video
 *         - light.giardino_faro
 *         - entity: switch.giardino_privacy
 *           icon: mdi:eye-off
 *       ptz:                                   # found on the device if omitted
 *         left: button.giardino_move_left      # (…_move_left/right/up/down)
 *   autoplay: camera.portone   # camera that opens with the card (default: the
 *                              # first; false = start nothing)
 *   live_position: bottom-left # top-left | top-center | top-right | bottom-left |
 *   name_position: bottom-left # bottom-center | bottom-right | hidden
 *   columns: auto              # thumbnails per row: auto (all on one row up to 3,
 *                              # 2 per row from 4) or 1-4
 *   thumbnail_refresh: 30      # `live`: every thumbnail plays muted video; else seconds between snapshots of cameras that are not
 *                              # playing (0 = only at open); the playing one is live
 *   muted: true                # start muted (default); the last choice is remembered
 *   snapshot: true             # button that saves a photo of the live video
 *   thumbnails: true           # false: only the video, no thumbnails below
 *                              # (hidden by itself with a single camera)
 *   thumbnail_layout: auto     # auto (a scrolling row from 9 cameras) | grid | row
 *   player: auto               # auto (WebRTC Camera if installed) | webrtc | native
 *   mode: webrtc,mse           # WebRTC Camera modes, tried in order (default)
 */

const VERSION = "1.8.0";

// A 1×1 transparent GIF: a video placeholder every browser can draw.
const BLANK = "data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7";

const POSITIONS = [
  "top-left", "top-center", "top-right",
  "bottom-left", "bottom-center", "bottom-right", "hidden",
];
const DEFAULT_LIVE = "bottom-left";
const DEFAULT_NAME = "bottom-left";

const STRINGS = {
  it: {
    play: "Guarda",
    awake: "Collegata",
    asleep: "In standby",
    unavailable: "Non disponibile",
    live: "Live",
    noImage: "Nessuna immagine",
    stop: "Chiudi",
    mute: "Audio",
    fullscreen: "Schermo intero",
    none: "Nessuna telecamera trovata",
    loading: "Collegamento…",
    stopped: "In pausa",
    failed: "Non raggiungibile",
    reconnecting: "Riconnessione…",
    talk: "Parla",
    snapshot: "Foto",
    charging: "In carica",
    battery: "Batteria",
  },
  en: {
    play: "Watch",
    awake: "Connected",
    asleep: "Standby",
    unavailable: "Unavailable",
    live: "Live",
    noImage: "No image yet",
    stop: "Close",
    mute: "Audio",
    fullscreen: "Full screen",
    none: "No camera found",
    loading: "Connecting…",
    stopped: "Paused",
    failed: "Unreachable",
    reconnecting: "Reconnecting…",
    talk: "Talk",
    snapshot: "Snapshot",
    charging: "Charging",
    battery: "Battery",
  },
  de: {
    "play": "Ansehen",
    "awake": "Verbunden",
    "asleep": "Standby",
    "unavailable": "Nicht verfügbar",
    "live": "Live",
    "noImage": "Noch kein Bild",
    "stop": "Schließen",
    "mute": "Ton",
    "fullscreen": "Vollbild",
    "none": "Keine Kamera gefunden",
    "loading": "Verbinde…",
    "stopped": "Pausiert",
    "failed": "Nicht erreichbar",
    "reconnecting": "Verbinde neu…",
    "talk": "Sprechen",
    "snapshot": "Foto",
    "charging": "Lädt",
    "battery": "Akku",
  },
  fr: {
    "play": "Regarder",
    "awake": "Connectée",
    "asleep": "En veille",
    "unavailable": "Indisponible",
    "live": "Direct",
    "noImage": "Pas encore d'image",
    "stop": "Fermer",
    "mute": "Son",
    "fullscreen": "Plein écran",
    "none": "Aucune caméra trouvée",
    "loading": "Connexion…",
    "stopped": "En pause",
    "failed": "Injoignable",
    "reconnecting": "Reconnexion…",
    "talk": "Parler",
    "snapshot": "Photo",
    "charging": "En charge",
    "battery": "Batterie",
  },
  es: {
    "play": "Ver",
    "awake": "Conectada",
    "asleep": "En reposo",
    "unavailable": "No disponible",
    "live": "En vivo",
    "noImage": "Aún sin imagen",
    "stop": "Cerrar",
    "mute": "Audio",
    "fullscreen": "Pantalla completa",
    "none": "No se encontró ninguna cámara",
    "loading": "Conectando…",
    "stopped": "En pausa",
    "failed": "Inalcanzable",
    "reconnecting": "Reconectando…",
    "talk": "Hablar",
    "snapshot": "Foto",
    "charging": "Cargando",
    "battery": "Batería",
  },
};

const STYLE = `
  :host {
    display: block; --lcc-radius: var(--ha-card-border-radius, 12px);
    --lcc-accent: var(--primary-color, #03a9f4);
      --lcc-live: rgba(219, 68, 55, 0.9);
  }
  [hidden] { display: none !important; }
  /* No frame of its own: video and thumbnails use the full width, like
     Camera Gallery Card; corners match the other cards. */
  ha-card {
    background: none !important; border: none !important; box-shadow: none !important;
    overflow: visible;
  }
  .body { display: flex; flex-direction: column; gap: 10px; padding: 0; min-width: 0; }
  /* Dashboard edit mode draws its frame on the card's edge: keep everything
     inside it. Outside edit mode the card stays edge to edge. */
  :host([editing]) .body { padding: 8px; }

  /* ---- live viewer: a rounded picture inside the card ---- */
  .viewer {
    position: relative; aspect-ratio: 16 / 9; overflow: hidden;
    border-radius: var(--lcc-radius);
    background: var(--secondary-background-color);
    -webkit-mask-image: -webkit-radial-gradient(white, black);
    transform: translateZ(0); isolation: isolate;
    container-type: inline-size;
    /* A double tap zooms: it must not select the picture. */
    -webkit-user-select: none; user-select: none; -webkit-touch-callout: none;
    /* Vertical scrolling stays with the page; swipe and pinch belong to the card. */
    touch-action: pan-y;
  }
  .viewer.zoomed { touch-action: none; }
  .player, .still { transform-origin: 0 0; }
  /* Same for the big video: the last picture stays until the stream runs. */
  .viewer:not(.started) .player { opacity: 0; }
  .viewer.zoom-anim .player, .viewer.zoom-anim .still { transition: transform 0.2s ease; }
  .player, .player > * {
    position: absolute; inset: 0; width: 100%; height: 100%;
  }
  .player video { object-fit: cover; }
  /* The player's own card chrome would draw corners/background inside ours. */
  .player ha-card {
    border-radius: 0 !important; box-shadow: none !important;
    border: none !important; background: none !important; padding: 0 !important;
  }
  /* Still image while connecting: exactly the frame the video will fill. */
  .still {
    position: absolute; inset: 0; z-index: 1; width: 100%; height: 100%;
    object-fit: cover; pointer-events: none;
    transition: opacity 0.35s ease, filter 0.35s ease;
  }
  .viewer.loading .still, .viewer.stopped .still { filter: brightness(0.7); }
  /* A live thumbnail moved up while the full-quality stream connects. */
  .preview { position: absolute; inset: 0; z-index: 1; pointer-events: none; }
  .preview > * { position: absolute !important; inset: 0 !important; width: 100% !important; height: 100% !important; }
  .viewer.playing .still { opacity: 0; }
  .center {
    position: absolute; inset: 0; z-index: 2;
    display: flex; align-items: center; justify-content: center;
    pointer-events: none;
  }
  .retry {
    width: 52px; height: 52px; border-radius: 50%; pointer-events: auto; cursor: pointer;
    display: flex; align-items: center; justify-content: center;
    background: rgba(0, 0, 0, 0.45); color: #fff;
    -webkit-backdrop-filter: blur(8px); backdrop-filter: blur(8px);
  }
  .retry ha-icon { --mdc-icon-size: 30px; }

  /* ---- overlays on the video (glass pills, like Camera Gallery Card) ---- */
  .glass, .btn.glass {
    background: rgba(0, 0, 0, 0.42); color: #fff;
    box-shadow: inset 0 0 0 1px rgba(255, 255, 255, 0.12);
    -webkit-backdrop-filter: blur(10px) saturate(140%);
    backdrop-filter: blur(10px) saturate(140%);
  }
  /* Six anchor slots; the name, the live tag and the buttons sit in them. */
  .slot {
    position: absolute; z-index: 3; max-width: calc(100% - 20px);
    display: flex; flex-direction: column; gap: 6px; pointer-events: none;
  }
  .slot:empty { display: none; }
  .slot.top-left, .slot.top-center, .slot.top-right { top: 10px; }
  .slot.bottom-left, .slot.bottom-center, .slot.bottom-right { bottom: 10px; justify-content: flex-end; }
  .slot.top-left, .slot.bottom-left { left: 10px; align-items: flex-start; }
  .slot.top-right, .slot.bottom-right { right: 10px; align-items: flex-end; }
  .slot.top-center, .slot.bottom-center {
    left: 50%; transform: translateX(-50%); align-items: center; max-width: 60%;
  }
  .pill {
    max-width: 100%;
    display: inline-flex; align-items: center;
    height: 30px; padding: 0 12px; box-sizing: border-box; border-radius: 15px;
    font-size: 14px; font-weight: 500; letter-spacing: 0.1px; white-space: nowrap;
  }
  .pill .pname { overflow: hidden; text-overflow: ellipsis; }
  /* Only the video: the battery goes next to the name. */
  .pill .pbat { display: none; gap: 2px; align-items: center; margin-left: 8px; font-size: 13px; }
  .pill .pbat:empty { display: none !important; }
  .pill .pbat ha-icon { --mdc-icon-size: 14px; color: #ffd54f; }
  :host([single]) .pill .pbat { display: inline-flex; }
  :host([single]) .strip { display: none !important; }
  .tag {
    display: inline-flex; align-items: center; gap: 6px;
    height: 24px; padding: 0 10px; box-sizing: border-box; border-radius: 12px;
    font-size: 11px; font-weight: 600; letter-spacing: 0.7px; text-transform: uppercase;
    white-space: nowrap;
  }
  .tag::before {
    content: ""; width: 7px; height: 7px; border-radius: 50%; background: currentColor;
  }
  .tag.live { background: var(--lcc-live); }
  .tag.live::before { background: #fff; animation: blink 2s ease-in-out infinite; }
  @keyframes blink { 50% { opacity: 0.3; } }
  .ctrls, .ents { display: flex; gap: 8px; pointer-events: auto; }
  .btn {
    all: unset; pointer-events: auto; cursor: pointer; box-sizing: border-box;
    width: 34px; height: 34px; border-radius: 50%;
    display: flex; align-items: center; justify-content: center;
    transition: background 0.15s, transform 0.15s;
  }
  .btn.glass:hover { background: rgba(0, 0, 0, 0.62); }
  .btn:active { transform: scale(0.94); }
  .btn:focus-visible { outline: 2px solid #fff; }
  .btn ha-icon { --mdc-icon-size: 19px; color: #fff; }
  .btn.glass.on { background: rgba(255, 255, 255, 0.92); }
  .btn.glass.on ha-icon, .btn.glass.on ha-state-icon { color: #1c1c1c; }
  .btn.glass.flash { background: var(--primary-color); }
  .btn.na { opacity: 0.4; pointer-events: none; }
  .btn.glass.talk.on { background: #ff3b30; }
  .btn.glass.talk.on ha-icon { color: #fff; }
  /* Small live views: slightly smaller buttons, so they never cover the tags. */
  @container (max-width: 440px) {
    .btn { width: 30px; height: 30px; }
    .btn ha-icon, .btn ha-state-icon { --mdc-icon-size: 17px; }
    .ctrls, .ents { gap: 6px; }
  }
  .btn ha-state-icon { --mdc-icon-size: 19px; color: #fff; display: flex; }
  .pad {
    position: absolute; z-index: 3; left: 50%; top: 50%;
    width: 112px; height: 112px; margin: -56px 0 0 -56px; border-radius: 50%;
    background: rgba(0, 0, 0, 0.32);
    -webkit-backdrop-filter: blur(8px); backdrop-filter: blur(8px);
  }
  .pbtn {
    all: unset; pointer-events: auto; cursor: pointer; position: absolute;
    width: 38px; height: 38px; border-radius: 50%;
    display: flex; align-items: center; justify-content: center; color: #fff;
  }
  .pbtn:hover { background: rgba(255, 255, 255, 0.16); }
  .pbtn:active { background: rgba(255, 255, 255, 0.3); }
  .pbtn ha-icon { --mdc-icon-size: 26px; }
  .pbtn.up { top: 2px; left: 37px; }
  .pbtn.down { bottom: 2px; left: 37px; }
  .pbtn.left { left: 2px; top: 37px; }
  .pbtn.right { right: 2px; top: 37px; }
  .viewer:fullscreen { border-radius: 0; background: #000; }
  /* Full screen: only the camera on screen, the whole picture. Where a page
     can't go full screen (iPhone), the card covers the screen instead. */
  .body:fullscreen, .body.fs { background: #000; padding: 0 !important; gap: 0; height: 100%; }
  .body.fs {
    position: fixed; inset: 0; z-index: 9999; height: auto;
    display: flex; flex-direction: column;
    padding: env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left) !important;
  }
  .body:fullscreen .viewer, .body.fs .viewer {
    flex: 1 1 auto; min-height: 0; aspect-ratio: auto; border-radius: 0; background: #000;
  }
  .body:fullscreen .still, .body:fullscreen .player video,
  .body.fs .still, .body.fs .player video { object-fit: contain; }
  .body:fullscreen .player, .body.fs .player { --video-max-height: 100%; }
  .body:fullscreen .strip, .body.fs .strip, .body:fullscreen .dbg, .body.fs .dbg { display: none !important; }
  .viewer:fullscreen .still, .viewer:fullscreen .player video { object-fit: contain; }

  /* ---- camera grid: picture tiles, name and battery on the picture ---- */
  .bat { font-variant-numeric: tabular-nums; }
  .bat.low { color: #ffc062; }
  .bat.critical { color: #ff7b70; }
  .dot { width: 7px; height: 7px; border-radius: 50%; flex: none; box-sizing: border-box;
    background: transparent; border: 1.5px solid rgba(255, 255, 255, 0.75); }
  .dot.on, .dot.na { border: none; }
  .dot.on { background: #4ade80; box-shadow: 0 0 0 2px rgba(74, 222, 128, 0.25); }
  .dot.na { background: #ff5a52; }
  /* The camera on screen: a red live dot, like the LIVE tag. */
  .tile.active .dot {
    border: none; background: var(--lcc-live); box-shadow: 0 0 0 2px rgba(255, 59, 48, 0.3);
    animation: blink 2s ease-in-out infinite;
  }

  /* Exactly as wide as the live view: nothing sticks out of the card. */
  .dbg {
    margin: 8px 0 0; padding: 8px; border-radius: 8px; white-space: pre-wrap; word-break: break-all;
    font: 11px/1.4 monospace; background: rgba(0,0,0,.6); color: #9f9; user-select: text;
  }
  .dbg[hidden] { display: none; }
  /* Rows of tiles; a last row that isn't full sits in the middle. */
  .strip {
    --lcc-gap: 10px;
    display: flex; flex-wrap: wrap; justify-content: center;
    gap: var(--lcc-gap); width: 100%; min-width: 0; box-sizing: border-box;
  }
  .strip:not(.row) > .tile {
    flex: 0 0 calc((100% - (var(--lcc-columns, 2) - 1) * var(--lcc-gap)) / var(--lcc-columns, 2));
  }
  /* Many cameras: one row that scrolls sideways, three tiles in view. */
  .strip.row {
    display: flex; flex-wrap: nowrap; justify-content: flex-start; overflow-x: auto; scroll-snap-type: x mandatory; scrollbar-width: none;
  }
  .strip.row::-webkit-scrollbar { display: none; }
  .strip.row .tile { flex: 0 0 calc((100% - 20px) / 3); scroll-snap-align: start; }
  /* Same shape as the live view: the corner scales down with the tile. */
  .tile {
    all: unset; pointer-events: auto; cursor: pointer; min-width: 0; box-sizing: border-box;
    position: relative; display: block; aspect-ratio: 16 / 9;
    border-radius: max(6px, calc(var(--lcc-radius) * 1.3 / var(--lcc-columns, 2)));
    overflow: hidden; contain: layout paint;
    -webkit-user-select: none; user-select: none; -webkit-touch-callout: none;
    transition: transform 0.15s ease;
  }
  .tile:active { transform: scale(0.97); }
  /* Selected: a ring in the theme colour drawn inside the tile, over the picture. */
  .tile::after {
    content: ""; position: absolute; inset: 0; z-index: 2; pointer-events: none;
    border-radius: inherit; box-shadow: inset 0 0 0 2px transparent;
    transition: box-shadow 0.2s ease;
  }
  .tile.active::after { box-shadow: inset 0 0 0 2.5px var(--lcc-accent); }
  .tile:focus-visible::after { box-shadow: inset 0 0 0 2px var(--primary-text-color); }
  .thumb {
    position: absolute; inset: 0; overflow: hidden; border-radius: inherit;
    background: var(--secondary-background-color);
    -webkit-mask-image: -webkit-radial-gradient(white, black);
  }
  .thumb img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; }
  /* Live thumbnail: a muted video over the snapshot, which stays as poster. */
  .thumb .mini { position: absolute; inset: 0; pointer-events: none; }
  /* A live thumbnail shows only once its video runs: before that (or if it
     never starts) the picture below stays, never a placeholder the phone
     can't draw (Android draws it as a blue "?"). */
  .thumb .mini > :not(.ok) { opacity: 0; }
  .thumb .mini > * {
    position: absolute !important; inset: 0 !important; width: 100% !important; height: 100% !important;
    max-width: 100%; object-fit: cover; display: block;
  }
  .thumb .mini .native > * { position: absolute; inset: 0; width: 100%; height: 100%; }
  /* Home Assistant's own player is a picture card: no frame of its own. */
  .native, .player {
    --ha-card-border-radius: 0; --ha-card-border-width: 0; --ha-card-border-color: transparent;
    --ha-card-box-shadow: none; --ha-card-background: transparent; --card-background-color: transparent;
  }
  .tile.unavailable .thumb img { filter: grayscale(1) brightness(0.6); }
  .thumb .placeholder {
    position: absolute; inset: 0; display: flex; align-items: center; justify-content: center;
    color: var(--disabled-text-color, #8a8a8a);
  }
  .thumb .placeholder ha-icon { --mdc-icon-size: 22px; }
  /* Name and battery: small glass pills, like the name on the live view. */
  .caption {
    position: absolute; left: 6px; right: 6px; bottom: 6px;
    display: flex; align-items: center; justify-content: space-between; gap: 4px;
    pointer-events: none; z-index: 3;
  }
  .cpill {
    display: inline-flex; align-items: center; gap: 5px; min-width: 0;
    height: 22px; padding: 0 8px; box-sizing: border-box; border-radius: 11px;
    background: rgba(0, 0, 0, 0.5); color: #fff;
    box-shadow: inset 0 0 0 1px rgba(255, 255, 255, 0.12);
    -webkit-backdrop-filter: blur(8px); backdrop-filter: blur(8px);
    font-size: 12px; font-weight: 500; line-height: 1; white-space: nowrap;
  }
  .cpill:empty { display: none; }
  .cname .name { overflow: hidden; text-overflow: ellipsis; }
  .tbat { flex: none; font-size: 11px; gap: 2px; }
  .tbat ha-icon { --mdc-icon-size: 12px; color: #ffd54f; margin-left: -2px; }
  :host([dense]) .strip { --lcc-gap: 8px; }
  :host([dense]) .caption { left: 5px; right: 5px; bottom: 5px; }
  :host([dense]) .cpill { height: 20px; padding: 0 7px; font-size: 11px; gap: 4px; }
  :host([dense]) .tbat { font-size: 10.5px; }
  .message { padding: 4px; color: var(--secondary-text-color); }
  @media (prefers-reduced-motion: reduce) {
    .tag.live::before, .tile.active .dot { animation: none; }
    .viewer.zoom-anim .player, .viewer.zoom-anim .still { transition: none; }
  }
`;

class LiveCameraCard extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: "open" });
    this._config = {};
    this._hass = null;
    this._active = null; // entity id playing
    this._player = null;
    this._muted = true;
    this._built = false;
    this._visible = false;
    // entity -> { url, t }: last frame of the live video. Kept on the device,
    // so a reopened pop-up (or app) shows a picture straight away.
    this._frames = this._loadFrames();
    this._sib = { reg: null, t: 0, map: new Map() }; // device siblings, cached
    this._zoom = { z: 1, x: 0, y: 0 };
    this._onVisibility = () => {
      if (document.visibilityState === "hidden") {
        // Back from another app: the same camera starts again.
        if (this._active) this._resumeCam = this._active;
        this._stop();
      } else this._resume();
      this._syncMinis();
    };
    // Mobile browsers may freeze the page without a visibility change.
    this._onPageShow = () => this._resume();
    this._minis = {}; // entity -> live thumbnail player
    this._miniFail = {}; // entity -> when its live thumbnail last failed to start
  }

  static getStubConfig() {
    return {};
  }

  static getConfigElement() {
    return document.createElement("live-camera-card-editor");
  }

  setConfig(config) {
    this._config = { muted: true, player: "auto", mode: "webrtc,mse", ...(config || {}) };
    const saved = this._savedMuted();
    this._muted = saved === null ? this._config.muted !== false : saved;
    this._built = false;
    this._empty = false;
    if (this._hass) this._render();
  }

  set hass(hass) {
    const old = this._hass;
    this._hass = hass;
    if (this._player) this._player.hass = hass;
    for (const el of Object.values(this._minis)) el.hass = hass;
    if (!old) return this._render();
    if (!this._built) {
      // Nothing to show: rebuild only once a camera appears.
      if (this._empty && !this._cameras().length) return;
      return this._render();
    }
    // Hidden (closed pop-up): catch up when shown again.
    if (!this._visible) {
      this._dirty = true;
      return;
    }
    if (this._relevantChanged(old, hass)) this._update();
  }

  /** Home Assistant sends every state change in the house: react only to ours. */
  _relevantChanged(old, hass) {
    if (old.entities !== hass.entities || old.language !== hass.language) return true;
    if (!this._config.cameras || !this._config.cameras.length) return true;
    if (!this._watch) return true;
    for (const id of this._watch) if (old.states[id] !== hass.states[id]) return true;
    return false;
  }

  _savedMuted() {
    try {
      const v = localStorage.getItem("live-camera-card:muted");
      return v === null ? null : v === "1";
    } catch (e) {
      return null;
    }
  }

  getCardSize() {
    return 6;
  }

  getGridOptions() {
    return { columns: 12, min_columns: 6 };
  }

  /** Set by Home Assistant on cards shown in dashboard edit mode. */
  set preview(v) {
    this._preview = !!v;
    this._checkEditing();
  }

  set editMode(v) {
    this._editMode = !!v;
    this._checkEditing();
  }

  /** Inside the dashboard editor's frame (sections view) or a preview. */
  _checkEditing() {
    let editing = !!(this._preview || this._editMode);
    for (let n = this, i = 0; n && !editing && i < 60; i++) {
      if (n.tagName === "HUI-CARD-EDIT-MODE" || n.tagName === "HUI-CARD-OPTIONS") editing = true;
      n = n.parentNode || n.host;
    }
    if (this.hasAttribute("editing") !== editing) this.toggleAttribute("editing", editing);
  }

  connectedCallback() {
    this._checkEditing();
    document.addEventListener("visibilitychange", this._onVisibility);
    this._onFullscreen = () => {
      const v = this._video(this._player);
      // The video's own controls are for its full screen only.
      this._fsVideo = document.fullscreenElement && this._fsVideo === v ? v : null;
      if (v && !document.fullscreenElement) v.controls = false;
      if (v) v.style.objectFit = document.fullscreenElement ? "contain" : "";
      this._resetZoom();
      if (this._built) this._update();
    };
    document.addEventListener("fullscreenchange", this._onFullscreen);
    window.addEventListener("pageshow", this._onPageShow);
    document.addEventListener("resume", this._onPageShow);
    // A closed pop-up hides the card without removing it: stop when hidden,
    // start the first camera again when it is shown.
    this._io = new IntersectionObserver((entries) => {
      this._visible = entries.some((e) => e.isIntersecting);
      if (this._visible) {
        this._dirty = false;
        // Pick the camera first, so its tile doesn't open a live thumbnail too.
        this._autostart();
        if (this._built) this._update();
      } else this._stop();
      this._syncMinis();
    });
    this._io.observe(this);
    // Keeps snapshot thumbnails fresh while the card is on screen.
    this._tick = setInterval(() => {
      this._checkEditing();
      if (this._visible && this._built) this._update();
    }, 10000);
  }

  disconnectedCallback() {
    document.removeEventListener("visibilitychange", this._onVisibility);
    document.removeEventListener("fullscreenchange", this._onFullscreen);
    window.removeEventListener("pageshow", this._onPageShow);
    document.removeEventListener("resume", this._onPageShow);
    this._unwaitConnection();
    if (this._io) this._io.disconnect();
    clearInterval(this._tick);
    clearInterval(this._dbgTimer);
    this._dbgTimer = null;
    this._visible = false;
    this._stop();
    this._syncMinis();
  }

  /**
   * The page is shown again (back from another app, phone unlocked). Home
   * Assistant's connection may still be reconnecting: a stream asked for now
   * would wait forever, so wait for the connection, then start the camera that
   * was on screen.
   */
  _resume() {
    if (!this._visible || document.visibilityState === "hidden") return;
    const conn = this._hass && this._hass.connection;
    if (conn && conn.connected === false) {
      if (!this._connWait) {
        this._connWait = () => {
          this._unwaitConnection();
          this._resume();
        };
        conn.addEventListener("ready", this._connWait);
        this._connWaitOn = conn;
      }
      if (this._built) this._update();
      return;
    }
    this._unwaitConnection();
    // Already playing fine (e.g. a pageshow right after a visibility change).
    if (this._active && this._playing && !this._stalled) return;
    const cams = this._cameras();
    const want = this._resumeCam && cams.find((c) => c.entity === this._resumeCam);
    this._resumeCam = null;
    if (this._active) this._play(this._active, true);
    else if (want && this._config.autoplay !== false) this._play(want.entity);
    else this._autostart();
  }

  _unwaitConnection() {
    if (this._connWait && this._connWaitOn) {
      try {
        this._connWaitOn.removeEventListener("ready", this._connWait);
      } catch (e) {
        /* old connection object */
      }
    }
    this._connWait = null;
    this._connWaitOn = null;
  }

  /** Start the opening camera (autoplay, else the first) if nothing plays. */
  _autostart() {
    if (!this._visible || this._active || document.visibilityState === "hidden") return;
    const conn = this._hass && this._hass.connection;
    if (conn && conn.connected === false) return this._resume(); // waits for it
    if (this._config.autoplay === false) return;
    const cam = this._previewCam(this._cameras());
    if (cam) this._play(cam.entity);
  }

  // ---------- data ----------

  _t(key) {
    const lang = (this._hass && this._hass.language) || "en";
    const own = STRINGS[lang.slice(0, 2)];
    return (own && own[key]) || STRINGS.en[key];
  }

  /** Cameras to show, with their battery / connected sensors. */
  _cameras() {
    const hass = this._hass;
    if (!hass) return [];
    let list = this._config.cameras;
    if (!list || !list.length) {
      list = Object.keys(hass.states)
        .filter((id) => id.startsWith("camera."))
        .sort((a, b) => this._friendly(a).localeCompare(this._friendly(b)));
    }
    return list
      .map((item) => (typeof item === "string" ? { entity: item } : { ...item }))
      .filter((c) => c.entity)
      .map((c) => {
        const found = this._siblings(c.entity);
        return {
          entity: c.entity,
          name: c.name || this._friendly(c.entity),
          battery: c.battery || found.battery,
          connected: c.connected || found.connected,
          charging: c.charging || found.charging,
          thumbEntity: c.thumbnail_entity || found.sub,
          // Live thumbnails play the camera's own stream, so tapping one just
          // moves that video up; a lighter stream only when set by hand.
          liveEntity: c.thumbnail_entity || null,
          liveThumb: c.live_thumbnail === true ? true : c.live_thumbnail === false ? false : null,
          // A go2rtc stream name: WebRTC Camera plays that stream (e.g. one go2rtc
          // keeps connected with `preload`) instead of asking by entity.
          stream: typeof c.stream === "string" && c.stream.trim() ? c.stream.trim() : null,
          talk: c.talk === true,
          lastImage: found.lastImage,
          controls: (c.controls || [])
            .map((x) => (typeof x === "string" ? { entity: x } : { ...x }))
            .filter((x) => x.entity),
          ptz: c.ptz === false ? null : { ...found.ptz, ...(c.ptz || {}) },
          livePos: POSITIONS.includes(c.live_position) ? c.live_position : null,
          namePos: POSITIONS.includes(c.name_position) ? c.name_position : null,
        };
      });
  }

  /** Find the other entities on the camera's device. */
  _siblings(entityId) {
    const hass = this._hass;
    const reg = hass.entities || {};
    // Scanning the whole registry is costly: once per camera, refreshed when
    // the registry changes or every minute (entities may load late).
    const now = Date.now();
    if (this._sib.reg !== reg || now - this._sib.t > 60000) {
      this._sib = { reg, t: now, map: new Map() };
    }
    if (this._sib.map.has(entityId)) return this._sib.map.get(entityId);
    const out = this._findSiblings(entityId, hass, reg);
    this._sib.map.set(entityId, out);
    return out;
  }

  _findSiblings(entityId, hass, reg) {
    const out = { ptz: {} };
    const device = reg[entityId] && reg[entityId].device_id;
    if (!device) return out;
    for (const [id, e] of Object.entries(reg)) {
      if (e.device_id !== device || !hass.states[id]) continue;
      const dc = hass.states[id].attributes.device_class;
      if (id.startsWith("sensor.") && dc === "battery") out.battery = id;
      else if (id.startsWith("binary_sensor.") && dc === "battery_charging") out.charging = id;
      else if (id.startsWith("binary_sensor.") && e.translation_key === "connected") out.connected = id;
      else if (id.startsWith("binary_sensor.") && !out.connected && dc === "connectivity") out.connected = id;
      else if (id.startsWith("sensor.") && e.translation_key === "last_image") out.lastImage = id;
      else if (id.startsWith("camera.") && id !== entityId && /(_|^)(sd|sub|substream|fluent|low|minor)(_|$)/.test(id.split(".")[1]))
        out.sub = id; // the lighter stream of the same camera (e.g. Tapo "SD Stream")
      else if (id.startsWith("button.")) {
        // PTZ step buttons, e.g. button.tapo_c200_move_left / ..._ptz_up
        const m = id.match(/(?:move|ptz|pan|tilt)_(left|right|up|down)$/);
        if (m) out.ptz[m[1]] = id;
      }
    }
    return out;
  }

  _friendly(entityId) {
    const s = this._hass.states[entityId];
    return (s && s.attributes.friendly_name) || entityId.split(".")[1];
  }

  _state(entityId) {
    return entityId ? this._hass.states[entityId] : undefined;
  }

  _status(cam) {
    const camState = this._state(cam.entity);
    if (!camState || camState.state === "unavailable") return "na";
    // The camera on screen is connected, whatever the sensor says (it lags).
    if (cam.entity === this._active && this._playing) return "on";
    const conn = this._state(cam.connected);
    if (!conn) return "on"; // no connectivity sensor (e.g. a wired camera)
    return conn.state === "on" ? "on" : "off";
  }

  _batteryHtml(cam) {
    const s = this._state(cam.battery);
    if (!s || isNaN(parseFloat(s.state))) return "";
    const v = Math.round(parseFloat(s.state));
    const ch = this._state(cam.charging);
    const charging = !!ch && ch.state === "on";
    const cls = charging ? "" : v < 15 ? "critical" : v < 30 ? "low" : "";
    const bolt = charging ? `<ha-icon icon="mdi:lightning-bolt" title="${this._t("charging")}"></ha-icon>` : "";
    return `${bolt}<span class="bat ${cls}" aria-label="${this._t("battery")} ${v}%">${v}%</span>`;
  }

  _hasPtz(cam) {
    const p = cam.ptz;
    return !!(p && ["left", "right", "up", "down"].some((d) => this._state(p[d])));
  }

  /** Icon element for an entity: Home Assistant's own icon when available. */
  _entityIcon(ctl) {
    const st = this._state(ctl.entity);
    if (!ctl.icon && st && customElements.get("ha-state-icon")) {
      const el = document.createElement("ha-state-icon");
      el.hass = this._hass;
      el.stateObj = st;
      return el;
    }
    const el = document.createElement("ha-icon");
    const domain = ctl.entity.split(".")[0];
    const on = st && st.state === "on";
    const fallback = {
      light: on ? "mdi:lightbulb-on" : "mdi:lightbulb-outline",
      switch: on ? "mdi:toggle-switch" : "mdi:toggle-switch-off-outline",
      input_boolean: on ? "mdi:toggle-switch" : "mdi:toggle-switch-off-outline",
      siren: "mdi:alarm-light",
      button: "mdi:gesture-tap-button",
      script: "mdi:script-text-play",
      scene: "mdi:palette",
      lock: st && st.state === "unlocked" ? "mdi:lock-open-variant" : "mdi:lock",
    }[domain];
    el.setAttribute("icon", ctl.icon || (st && st.attributes.icon) || fallback || "mdi:flash");
    return el;
  }

  _runControl(entity) {
    // Snapshots of the other cameras catch up a few seconds after the change.
    clearTimeout(this._bumpTimer);
    this._bumpTimer = setTimeout(() => {
      this._bumped = Date.now();
      if (this._built) this._update();
    }, 4000);
    const domain = entity.split(".")[0];
    const st = this._state(entity);
    const call = (d, svc) => this._hass.callService(d, svc, { entity_id: entity });
    if (domain === "button" || domain === "input_button") return call(domain, "press");
    if (domain === "script" || domain === "scene") return call(domain, "turn_on");
    if (domain === "lock") return call("lock", st && st.state === "locked" ? "unlock" : "lock");
    return call("homeassistant", "toggle");
  }

  _thumbUrl(cam) {
    // The lighter stream's snapshot when there is one (same picture, smaller).
    const sub = cam.thumbEntity && this._state(cam.thumbEntity);
    const s = sub && sub.attributes.entity_picture ? sub : this._state(cam.entity);
    const pic = s && s.attributes.entity_picture;
    if (!pic) return null;
    const li = this._state(cam.lastImage);
    const frame = this._frames[cam.entity];
    // The camera on screen: its own video is always the newest picture.
    if (frame && cam.entity === this._active) return frame.url;
    // When the newest snapshot was taken (or would be, for plain cameras).
    let since = 0;
    let bust = "";
    if (li) {
      since = Date.parse(li.state) || 0;
      bust = encodeURIComponent(li.state);
    } else {
      // Plain cameras: a fresh snapshot every `thumbnail_refresh` seconds.
      const every = this._liveThumbs() ? 30 : Number(this._config.thumbnail_refresh ?? 30);
      if (every > 0) {
        const slot = Math.floor(Date.now() / (every * 1000));
        since = slot * every * 1000;
        bust = String(slot);
      }
      // A button that changes the picture (privacy, light) was just pressed.
      if (this._bumped) {
        since = Math.max(since, this._bumped);
        bust += `-${this._bumped}`;
      }
    }
    // A frame grabbed from the live video, until a newer snapshot exists.
    if (frame && frame.t >= since) return frame.url;
    if (/^(data|blob):/.test(pic)) return pic;
    return `${pic}${pic.includes("?") ? "&" : "?"}v=${bust}`;
  }

  // ---------- rendering ----------

  _render() {
    if (!this._hass) return;
    const cams = this._cameras();
    const root = this.shadowRoot;
    if (!cams.length) {
      root.innerHTML = `<style>${STYLE}</style><ha-card><div class="body message">${this._t("none")}</div></ha-card>`;
      this._built = false;
      this._empty = true;
      return;
    }
    this._empty = false;
    const keep = this._player;
    this._layoutKey = null;
    this._zoom = { z: 1, x: 0, y: 0 };
    this._clearMinis();
    root.innerHTML = `
      <style>${STYLE}</style>
      <ha-card><div class="body">
        <div class="viewer">
          <img class="still" alt="" hidden>
          <div class="preview"></div>
          <div class="player"></div>
          <div class="center"></div>
          <div class="slot top-left"></div><div class="slot top-center"></div><div class="slot top-right"></div>
          <div class="slot bottom-left"></div><div class="slot bottom-center"></div><div class="slot bottom-right"></div>
          <div class="tag glass"></div>
          <div class="ents"></div>
          <div class="pad" hidden>
            <button class="pbtn up" data-dir="up" aria-label="PTZ up"><ha-icon icon="mdi:chevron-up"></ha-icon></button>
            <button class="pbtn left" data-dir="left" aria-label="PTZ left"><ha-icon icon="mdi:chevron-left"></ha-icon></button>
            <button class="pbtn right" data-dir="right" aria-label="PTZ right"><ha-icon icon="mdi:chevron-right"></ha-icon></button>
            <button class="pbtn down" data-dir="down" aria-label="PTZ down"><ha-icon icon="mdi:chevron-down"></ha-icon></button>
          </div>
          <div class="pill glass"><span class="pname"></span><span class="pbat"></span></div>
          <div class="ctrls">
            <button class="btn glass talk" title="${this._t("talk")}" aria-label="${this._t("talk")}" hidden><ha-icon icon="mdi:microphone"></ha-icon></button>
            <button class="btn glass ptz" title="PTZ" aria-label="PTZ"><ha-icon icon="mdi:arrow-all"></ha-icon></button>
            <button class="btn glass snap" title="${this._t("snapshot")}" aria-label="${this._t("snapshot")}"><ha-icon icon="mdi:camera"></ha-icon></button>
            <button class="btn glass mute" aria-label="${this._t("mute")}"><ha-icon></ha-icon></button>
            <button class="btn glass full" title="${this._t("fullscreen")}" aria-label="${this._t("fullscreen")}"><ha-icon icon="mdi:fullscreen"></ha-icon></button>
          </div>
        </div>
        <div class="strip"></div>
        <pre class="dbg" hidden></pre>
      </div></ha-card>`;
    const $ = (sel) => root.querySelector(sel);
    $(".mute").addEventListener("click", () => this._toggleMute());
    $(".snap").addEventListener("click", () => this._snapshot());
    $(".talk").addEventListener("click", () => this._toggleTalk());
    this._setupGestures($(".viewer"));
    $(".full").addEventListener("click", () => this._fullscreen());
    $(".ptz").addEventListener("click", () => {
      this._padOpen = !this._padOpen;
      this._update();
    });
    // PTZ arrows: one step per tap; held down, the camera keeps moving.
    for (const b of root.querySelectorAll(".pbtn[data-dir]")) {
      let timer = null;
      const step = () => {
        const cam = this._cameras().find((c) => c.entity === this._active);
        const target = cam && cam.ptz && cam.ptz[b.dataset.dir];
        if (target) this._runControl(target);
      };
      const stop = () => {
        clearTimeout(timer);
        clearInterval(timer);
        timer = null;
      };
      b.addEventListener("pointerdown", (e) => {
        e.preventDefault();
        stop();
        step();
        timer = setTimeout(() => (timer = setInterval(step, 350)), 450);
      });
      for (const ev of ["pointerup", "pointerleave", "pointercancel"]) b.addEventListener(ev, stop);
      b.addEventListener("keydown", (e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          step();
        }
      });
    }
    $(".center").addEventListener("click", () => {
      if (!this._active) this._playPreview();
    });
    const still = $(".still");
    still.addEventListener("load", () => (still.hidden = false));
    still.addEventListener("error", () => (still.hidden = true));
    const strip = $(".strip");
    for (const cam of cams) {
      const tile = document.createElement("button");
      tile.className = "tile";
      tile.dataset.entity = cam.entity;
      tile.innerHTML = `
        <div class="thumb">
          <div class="placeholder" title="${this._t("noImage")}"><ha-icon icon="mdi:cctv"></ha-icon></div>
          <img alt="" hidden>
          <div class="mini"></div>
        </div>
        <div class="caption">
          <span class="cpill cname"><span class="dot"></span><span class="name"></span></span>
          <span class="cpill tbat"></span>
        </div>`;
      const img = tile.querySelector("img");
      img.addEventListener("load", () => {
        img.hidden = false;
        tile.querySelector(".placeholder").hidden = true;
      });
      img.addEventListener("error", () => {
        // No snapshot: the last frame seen of this camera, if any.
        const frame = this._frames[cam.entity];
        if (frame && img.src !== frame.url) {
          img.dataset.src = frame.url;
          img.src = frame.url;
          return;
        }
        img.hidden = true;
        tile.querySelector(".placeholder").hidden = false;
      });
      tile.addEventListener("click", () => this._play(cam.entity));
      strip.appendChild(tile);
    }
    // Thumbnails per row: all on one row up to 3 cameras, then 2 per row.
    const n = cams.length;
    const auto = n <= 3 ? n : n === 4 ? 2 : 3;
    const layout = this._config.thumbnail_layout || "auto";
    const row = layout === "row" || (layout === "auto" && n > 8);
    strip.classList.toggle("row", row);
    const cols = row ? 3 : Math.min(4, Math.max(1, parseInt(this._config.columns, 10) || auto));
    this.style.setProperty("--lcc-columns", String(cols));
    this.toggleAttribute("dense", cols >= 3);
    // Only the video: no thumbnails, or a single camera.
    this._single = this._config.thumbnails === false || n === 1;
    this.toggleAttribute("single", this._single);
    this._built = true;
    clearInterval(this._dbgTimer);
    this._dbgTimer = null;
    if (this._config.debug) {
      $(".dbg").hidden = false;
      this._dbgTimer = setInterval(() => this._debugPanel(), 1000);
    }
    this._camKey = cams.map((c) => c.entity).join(",");
    if (keep && this._active) {
      $(".player").appendChild(keep);
    }
    this._autostart();
    this._update();
  }

  _update() {
    // The diagnostics panel (debug: true) follows the card on and off the page.
    if (this._config.debug && !this._dbgTimer && this.isConnected) {
      const pre = this.shadowRoot && this.shadowRoot.querySelector(".dbg");
      if (pre) pre.hidden = false;
      this._dbgTimer = setInterval(() => this._debugPanel(), 1000);
    }
    const root = this.shadowRoot;
    const cams = this._cameras();
    if (cams.map((c) => c.entity).join(",") !== this._camKey) {
      this._render();
      return;
    }
    // Entities whose changes matter (see _relevantChanged).
    const watch = new Set();
    for (const cam of cams) {
      for (const id of [cam.entity, cam.battery, cam.connected, cam.charging, cam.lastImage, cam.thumbEntity])
        if (id) watch.add(id);
      for (const c of cam.controls) watch.add(c.entity);
      for (const id of Object.values(cam.ptz || {})) if (id) watch.add(id);
    }
    this._watch = watch;
    for (const cam of cams) {
      const tile = root.querySelector(`.tile[data-entity="${cam.entity}"]`);
      if (!tile) continue;
      const status = this._status(cam);
      const active = cam.entity === this._active;
      tile.classList.toggle("active", active);
      tile.setAttribute("aria-pressed", String(active));
      tile.setAttribute("aria-label", cam.name);
      tile.classList.toggle("unavailable", status === "na");
      tile.querySelector(".name").textContent = cam.name;
      const dot = tile.querySelector(".dot");
      dot.className = `dot ${status}`;
      dot.title = this._t(status === "on" ? "awake" : status === "off" ? "asleep" : "unavailable");
      tile.querySelector(".tbat").innerHTML = this._batteryHtml(cam);
      const url = this._thumbUrl(cam);
      const img = tile.querySelector("img");
      this._showPic(img, url, cam.entity);
    }
    this._updateViewer(cams);
    this._syncMinis();
  }

  // ---------- live thumbnails ----------

  _liveThumbs() {
    return String(this._config.thumbnail_refresh).toLowerCase() === "live";
  }

  /** With `thumbnail_refresh: live`, every camera not in the big view plays muted in its tile. */
  _syncMinis() {
    const on = this._built && !this._single && this._visible && document.visibilityState !== "hidden";
    const want = new Map(); // camera -> entity whose stream plays in the tile
    if (on) {
      for (const cam of this._cameras()) {
        const live = cam.liveThumb === null ? this._liveThumbs() : cam.liveThumb;
        if (!live || cam.entity === this._active || this._status(cam) === "na") continue;
        // Didn't start a moment ago: the snapshot for a minute, then try again.
        if (Date.now() - (this._miniFail[cam.entity] || 0) < 60000) continue;
        const sub = cam.liveEntity && this._state(cam.liveEntity) ? cam.liveEntity : cam.entity;
        want.set(cam.entity, sub);
      }
    }
    for (const id of Object.keys(this._minis)) {
      if (!want.has(id)) {
        this._dispose(this._minis[id]);
        delete this._minis[id];
      }
    }
    for (const [id, source] of want) {
      if (this._minis[id]) continue;
      const box = this.shadowRoot.querySelector(`.tile[data-entity="${id}"] .mini`);
      // Its own full stream (no lighter one): with audio, so it can become
      // the big video as it is when tapped.
      const el = this._createMini(source, source === id);
      if (!box || !el) continue;
      el._lccStart = Date.now();
      el._lccSource = source;
      this._minis[id] = el;
      box.appendChild(el);
    }
    const any = Object.keys(this._minis).length > 0;
    if (any && !this._miniTimer) this._miniTimer = setInterval(() => this._checkMinis(), 1000);
    if (!any && this._miniTimer) {
      clearInterval(this._miniTimer);
      this._miniTimer = null;
    }
  }

  /**
   * Live thumbnails that don't start (phones limit how many videos play at
   * once) go back to the snapshot. WebRTC Camera's placeholder picture is
   * swapped for a plain transparent one: Safari drew it as a broken "?".
   */
  // ---------- diagnostics (debug: true) ----------

  _dbg(msg) {
    if (!this._config.debug) return;
    const log = this._dbgLog || (this._dbgLog = []);
    log.push(new Date().toTimeString().slice(0, 8) + " " + msg);
    if (log.length > 8) log.shift();
  }

  /**
   * WebRTC Camera set up but unable to serve the camera (its go2rtc doesn't
   * know the stream): Home Assistant's own player takes over for this page.
   */
  _checkWebrtc(el) {
    if (this._noWebrtc || !el || el.tagName !== "WEBRTC-CAMERA") return false;
    const q = (s) => (el.querySelector(s) && el.querySelector(s).innerText.trim()) || "";
    if (q(".mode") !== "error" || !/stream not found|not found/i.test(q(".status"))) return false;
    this._noWebrtc = true;
    this._dbg(`WebRTC Camera: '${q(".status")}', using Home Assistant's player`);
    console.warn("live-camera-card: WebRTC Camera can't open the stream (" + q(".status") + "): using Home Assistant's player");
    this._clearMinis();
    this._miniFail = {};
    if (this._active) this._play(this._active, true);
    this._syncMinis();
    return true;
  }

  /** One line on a player: WebRTC Camera's own mode/status, then the video. */
  _dbgEl(el) {
    if (!el) return "-";
    const q = (s) => (el.querySelector(s) && el.querySelector(s).innerText.trim()) || "";
    const st = ["connecting", "open", "closing", "closed"]; // WebSocket constants
    const parts = [];
    if (el.tagName === "WEBRTC-CAMERA") {
      parts.push(`${q(".mode") || "?"}${q(".status") ? " '" + q(".status") + "'" : ""}`);
      parts.push(`ws:${st[el.wsState] || el.wsState} pc:${st[el.pcState] || el.pcState}`);
      if (el.pc) parts.push(`ice:${el.pc.iceConnectionState}`);
    }
    const v = this._video(el);
    if (v) {
      parts.push(`rs:${v.readyState} ${v.paused ? "paused" : "play"} ${v.videoWidth}x${v.videoHeight} t:${v.currentTime.toFixed(1)}`);
      if (v.error) parts.push(`err:${v.error.code}`);
    }
    if (el._lccStart) parts.push(`${Math.round((Date.now() - el._lccStart) / 1000)}s`);
    return parts.join(" ");
  }

  _debugPanel() {
    const pre = this.shadowRoot && this.shadowRoot.querySelector(".dbg");
    if (!pre || !this._hass) return;
    const now = Date.now();
    const lines = [`live-camera-card ${VERSION} · ${navigator.userAgent.replace(/^.*?\((.*?)\).*$/, "$1").slice(0, 60)}`];
    for (const cam of this._cameras()) {
      const id = cam.entity;
      let what;
      if (id === this._active) what = "BIG " + (this._everPlayed ? "started " : "connecting ") + this._dbgEl(this._player);
      else if (this._minis[id]) what = (this._minis[id]._lccOk ? "thumb live " : "thumb starting ") + this._dbgEl(this._minis[id]);
      else if (now - (this._miniFail[id] || 0) < 60000) what = `thumb failed, retry in ${Math.round((60000 - (now - this._miniFail[id])) / 1000)}s`;
      else what = `photo (state ${this._state(id) ? this._state(id).state : "missing"}, ${this._status(cam)})`;
      lines.push(`${cam.name}: ${what}`);
    }
    lines.push(...(this._dbgLog || []));
    pre.textContent = lines.join("\n");
  }

  _checkMinis() {
    const now = Date.now();
    for (const [id, el] of Object.entries(this._minis)) {
      if (this._checkWebrtc(el)) return;
      const v = this._video(el);
      if (v) {
        const poster = v.getAttribute("poster");
        if (poster && poster.startsWith("data:image/png")) v.setAttribute("poster", BLANK);
        if (!v.muted) v.muted = true;
        // The phone's own play/pause button must never show on a thumbnail:
        // no controls, and a video the phone paused by itself plays again.
        if (v.controls && document.fullscreenElement !== v) v.controls = false;
        if (v.paused && v.readyState >= 2 && this._visible !== false && document.visibilityState === "visible" &&
            now - (el._lccReplay || 0) > 3000) {
          el._lccReplay = now;
          v.play().catch(() => {});
        }
        const playing = v.readyState >= 2 && !v.paused;
        // When it last showed a new picture: tapped, the big video is LIVE at
        // once only if the thumbnail really moves.
        const f = this._shownFrames(v);
        if (f !== null && f !== el._lccFrames) {
          el._lccFrames = f;
          el._lccFrameAt = now;
        }
        if (playing && v.currentTime !== el._lccTime) {
          el._lccTime = v.currentTime;
          el._lccProgress = now;
        }
        // Running as soon as there is a picture, even a still one.
        // Home Assistant's player sizes its video by itself (as tall as the
        // picture, letterboxed, round corners): stretch it over the whole
        // tile, or the picture below shows around it.
        if (el.tagName !== "WEBRTC-CAMERA" && el._lccFilled !== v && this._pin(v, el)) el._lccFilled = v;
        if (playing && v.videoWidth > 0 && !el._lccOk) {
          el._lccOk = true;
          el._lccProgress = now;
        }
        if (el._lccOk) el.classList.add("ok");
        // The last frame stays under the video: what the tile shows if the
        // live thumbnail stops, instead of an empty tile.
        if (playing) this._grabFrame(v, id, 30000);
      }
      if (!el._lccOk && now - el._lccStart > 15000) {
        this._miniFail[id] = now;
        this._dbg(`${id}: thumbnail did not start in 15 s (${this._dbgEl(el)})`);
        this._dispose(el);
        delete this._minis[id];
        this._update();
        continue;
      }
      // Started, then froze (Wi-Fi hiccup, the phone paused it…): open it again.
      const lastRestart = (this._miniRestart || (this._miniRestart = {}))[id] || 0;
      if (el._lccOk && now - el._lccProgress > 20000 && now - lastRestart > 60000) {
        this._miniRestart[id] = now;
        this._dbg(`${id}: thumbnail froze, reopened`);
        this._dispose(el);
        delete this._minis[id];
      }
    }
    this._syncMinis();
  }

  /** What WebRTC Camera plays: the camera's go2rtc stream if set, else its entity. */
  _webrtcSource(entity) {
    const cam = this._cameras().find((c) => c.entity === entity);
    return cam && cam.stream ? { url: cam.stream } : { entity };
  }

  _createMini(entity, audio = false) {
    if (this._usesWebrtc()) {
      const el = document.createElement("webrtc-camera");
      el.setConfig({
        ...this._webrtcSource(entity),
        mode: this._config.mode || "webrtc,mse",
        media: audio ? "video,audio" : "video",
        muted: true,
        // WebRTC Camera keeps the phone's own controls on its video when its
        // UI is off (an iPhone then shows its pause button on the picture).
        // With its UI on it turns them off; the card hides that UI instead.
        ui: true,
        background: false,
        // WebRTC Camera's own zoom would act together with the card's
        // (every gesture applied twice): the card's zoom is the only one.
        digital_ptz: false,
        // WebRTC Camera closes the stream when under 75% of the video is on
        // screen, and a zoomed picture is mostly outside its box: zooming
        // made it reconnect. The card already stops hidden videos itself.
        intersection: 0,
        style:
          "video {object-fit: cover; pointer-events: none;} video:fullscreen {pointer-events: auto;}" +
          " video:not([controls])::-webkit-media-controls {display: none !important;}" +
          " video::-webkit-media-controls-start-playback-button {display: none !important;}" +
          " .mode, .status, .controls, .header, .ui {display: none !important;}" +
          " ha-card {border-radius: 0 !important; box-shadow: none !important; border: none !important;" +
          " background: none !important;}",
      });
      el.hass = this._hass;
      return el;
    }
    // Without WebRTC Camera: Home Assistant's own live player, as for the big
    // video (its MJPEG stream often never starts, e.g. with Tapo cameras).
    const box = document.createElement("div");
    box.className = "native";
    this._nativePlayer(entity).then((el) => {
      if (box.isConnected || box.parentNode) box.appendChild(el);
    }).catch(() => {});
    return box;
  }

  _clearMinis() {
    for (const el of Object.values(this._minis)) this._dispose(el);
    this._minis = {};
    clearInterval(this._miniTimer);
    this._miniTimer = null;
  }

  /** Camera that opens with the card: the autoplay one, else the first. */
  _previewCam(cams) {
    const id = this._config.autoplay;
    const want = id && cams.find((c) => c.entity === id || c.name === id);
    // Skip cameras that are unavailable, unless none is available.
    const ok = (c) => this._status(c) !== "na";
    return (want && ok(want) && want) || cams.find(ok) || want || cams[0];
  }

  /** Restart after a failure: the last camera watched, else the opening one. */
  _playPreview() {
    const cams = this._cameras();
    const cam = cams.find((c) => c.entity === this._last) || this._previewCam(cams);
    if (cam) this._play(cam.entity);
  }

  _updateViewer(cams) {
    const root = this.shadowRoot;
    const active = cams.find((c) => c.entity === this._active);
    const cam =
      active ||
      cams.find((c) => c.entity === this._resumeCam) ||
      cams.find((c) => c.entity === this._last) ||
      this._previewCam(cams);
    const viewer = root.querySelector(".viewer");
    const state = !active
      ? this._connWait
        ? "loading"
        : "stopped"
      : this._playing && !this._stalled && this._moving
      ? "playing"
      : "loading";
    viewer.classList.remove("playing", "loading", "stopped");
    viewer.classList.add(state);
    viewer.classList.toggle("started", !!(active && this._everPlayed));
    root.querySelector(".pname").textContent = cam.name;
    const pbat = this._single ? this._batteryHtml(cam) : "";
    const pb = root.querySelector(".pbat");
    if (pb.innerHTML !== pbat) pb.innerHTML = pbat;
    const tag = root.querySelector(".tag");
    const status = this._status(cam);
    // The live thumbnail shown while the big video connects: LIVE only if it moves.
    const previewing = state === "loading" && !!this._previewEl && !this._stalled && !!this._pvMoving;
    tag.className = `tag glass ${state === "playing" || previewing ? "live" : ""}`;
    tag.textContent =
      state === "playing" || previewing
        ? this._t("live")
        : state === "loading"
        ? this._t(this._reconnecting || this._stalled || this._connWait ? "reconnecting" : "loading")
        : this._t(
            status === "na" ? "unavailable" : this._failed === cam.entity ? "failed" : "stopped"
          );
    root.querySelector(".ctrls").hidden = state !== "playing";
    const talk = root.querySelector(".talk");
    talk.hidden = !(active && active.talk && this._usesWebrtc() && window.isSecureContext);
    talk.classList.toggle("on", !!this._talking);
    talk.setAttribute("aria-pressed", String(!!this._talking));
    root.querySelector(".snap").hidden = this._config.snapshot === false;
    const fs = !!document.fullscreenElement || this._coverFs;
    root.querySelector(".full ha-icon").setAttribute("icon", fs ? "mdi:fullscreen-exit" : "mdi:fullscreen");
    const ptz = active && this._hasPtz(active);
    root.querySelector(".ptz").hidden = !ptz;
    root.querySelector(".ptz").classList.toggle("on", !!(ptz && this._padOpen));
    const pad = root.querySelector(".pad");
    pad.hidden = !(ptz && this._padOpen && state === "playing");
    if (!pad.hidden)
      for (const b of pad.querySelectorAll(".pbtn[data-dir]")) b.hidden = !this._state((active.ptz || {})[b.dataset.dir]);
    this._updateControls(cam);
    this._layout(cam);
    const mute = root.querySelector(".mute");
    mute.title = this._t("mute");
    mute.setAttribute("aria-pressed", String(!this._muted));
    mute.querySelector("ha-icon").setAttribute("icon", this._muted ? "mdi:volume-off" : "mdi:volume-high");
    // The still keeps exactly the video's frame (same box, same crop).
    const still = root.querySelector(".still");
    const url = this._thumbUrl(cam);
    if (url) this._showPic(still, url, cam.entity);
    else {
      still.hidden = true;
      still.dataset.src = "";
    }
    const center = root.querySelector(".center");
    if (center.dataset.state !== state) {
      center.dataset.state = state;
      center.innerHTML =
        // Loading: the tag already says "Connecting…", no spinner on the picture.
        state === "stopped"
          ? `<div class="retry glass" title="${this._t("play")}"><ha-icon icon="mdi:play"></ha-icon></div>`
          : "";
    }
  }

  /** Put the live tag, the name and the buttons in their slots. */
  _layout(cam) {
    const root = this.shadowRoot;
    const pick = (own, global, def) =>
      own || (POSITIONS.includes(global) ? global : def);
    const live = pick(cam.livePos, this._config.live_position, DEFAULT_LIVE);
    const name = pick(cam.namePos, this._config.name_position, DEFAULT_NAME);
    const key = `${live}|${name}`;
    if (this._layoutKey === key && root.querySelector(".slot .ents")) return;
    this._layoutKey = key;
    const tag = root.querySelector(".tag");
    const pill = root.querySelector(".pill");
    const ents = root.querySelector(".ents");
    const ctrls = root.querySelector(".ctrls");
    const slots = {};
    for (const sl of root.querySelectorAll(".slot")) slots[sl.classList[1]] = [];
    slots["top-right"].push(ents);
    if (live !== "hidden") slots[live].push(tag);
    if (name !== "hidden") slots[name].push(pill);
    slots["bottom-right"].push(ctrls);
    // Bottom slots grow upwards: keep the buttons at the very bottom.
    for (const [pos, items] of Object.entries(slots)) {
      const sl = root.querySelector(`.slot.${pos}`);
      for (const el of items) sl.appendChild(el);
    }
    const viewer = root.querySelector(".viewer");
    if (live === "hidden") viewer.appendChild(tag);
    if (name === "hidden") viewer.appendChild(pill);
    tag.style.display = live === "hidden" ? "none" : "";
    pill.style.display = name === "hidden" ? "none" : "";
  }

  /** Entity buttons (floodlight, privacy, siren…) in the video's top-right corner. */
  _updateControls(cam) {
    const box = this.shadowRoot.querySelector(".ents");
    const ctls = (cam.controls || []).filter((c) => this._state(c.entity));
    const key = cam.entity + "|" + ctls.map((c) => c.entity + (c.icon || "")).join(",");
    if (box.dataset.key !== key) {
      box.dataset.key = key;
      box.innerHTML = "";
      for (const ctl of ctls) {
        const b = document.createElement("button");
        b.className = "btn glass ent";
        b.dataset.entity = ctl.entity;
        b.appendChild(this._entityIcon(ctl));
        b.addEventListener("click", () => {
          if (ctl.entity.startsWith("button.")) {
            b.classList.add("flash");
            setTimeout(() => b.classList.remove("flash"), 400);
          }
          this._runControl(ctl.entity);
        });
        box.appendChild(b);
      }
    }
    for (const b of box.children) {
      const ctl = ctls.find((c) => c.entity === b.dataset.entity);
      const st = this._state(b.dataset.entity);
      b.title = ctl.name || (st && st.attributes.friendly_name) || b.dataset.entity;
      b.classList.toggle("on", !!st && ["on", "unlocked", "open"].includes(st.state));
      b.classList.toggle("na", !st || st.state === "unavailable");
      const icon = b.firstElementChild;
      if (icon.tagName === "HA-STATE-ICON") {
        icon.hass = this._hass;
        icon.stateObj = st;
      } else {
        const fresh = this._entityIcon(ctl).getAttribute("icon");
        if (icon.getAttribute("icon") !== fresh) icon.setAttribute("icon", fresh);
      }
    }
  }

  // ---------- player ----------

  _usesWebrtc() {
    if (this._noWebrtc) return false;
    const p = this._config.player;
    if (p === "native") return false;
    if (p === "webrtc") return true;
    return !!customElements.get("webrtc-camera");
  }

  async _play(entity, keep = false) {
    // keep: reopen the same camera (frozen picture, talk on/off).
    if (this._active === entity && !keep) return;
    if (!keep && this._swap(entity)) return;
    // An always-on camera whose live thumbnail is running: that video moves
    // up at once (same stream, nothing to reconnect) and stays until the
    // full-quality stream is ready. Battery cameras have no live thumbnail
    // and keep the one-stream-at-a-time switch.
    const mini = !keep && this._minis[entity];
    const preview = mini && mini._lccOk ? mini : null;
    if (preview) delete this._minis[entity];
    const talking = keep && this._talking;
    const reconnecting = keep;
    if (!keep) {
      this._attempts = 1;
      this._freezes = 0;
    }
    this._stop(true);
    this._active = entity;
    this._last = entity;
    this._failed = null;
    this._talking = talking;
    this._reconnecting = reconnecting;
    this._padOpen = false;
    this._playing = false;
    this._stalled = false;
    this._everPlayed = false;
    this._moving = false;
    this._pvMoving = false;
    this._wasMoving = false;
    this._frames0 = undefined;
    this._pvTime = undefined;
    this._pvAt = 0;
    this._startedAt = Date.now();
    this._lastProgress = Date.now();
    this._lastTime = -1;
    this._resetZoom();
    if (preview) {
      this._previewEl = preview;
      this.shadowRoot.querySelector(".preview").appendChild(preview);
    }
    if (this._built) this._update();
    const token = (this._token = (this._token || 0) + 1);
    let el;
    try {
      el = await this._createPlayer(entity);
    } catch (err) {
      console.error("live-camera-card: player failed", err);
      if (token === this._token) this._stop();
      return;
    }
    // The user picked another camera (or closed) while this one was loading.
    if (token !== this._token || this._active !== entity) {
      this._dispose(el);
      return;
    }
    this._player = el;
    this.shadowRoot.querySelector(".player").appendChild(el);
    this._watchPlaying(el, token);
    this._update();
  }

  async _createPlayer(entity) {
    if (this._usesWebrtc()) {
      const el = document.createElement("webrtc-camera");
      el.setConfig({
        ...this._webrtcSource(entity),
        // WebRTC Camera tries the modes in order: WebRTC where the browser
        // supports it (e.g. iPhone), else MSE (e.g. some Android browsers).
        mode: this._config.mode || "webrtc,mse",
        media: this._talking ? "video,audio,microphone" : "video,audio",
        muted: this._muted,
        // WebRTC Camera keeps the phone's own controls on its video when its
        // UI is off (an iPhone then shows its pause button on the picture).
        // With its UI on it turns them off; the card hides that UI instead.
        ui: true,
        background: false,
        // WebRTC Camera's own zoom would act together with the card's
        // (every gesture applied twice): the card's zoom is the only one.
        digital_ptz: false,
        // WebRTC Camera closes the stream when under 75% of the video is on
        // screen, and a zoomed picture is mostly outside its box: zooming
        // made it reconnect. The card already stops hidden videos itself.
        intersection: 0,
        // Hide WebRTC Camera's own UI: the card's toolbar is the only one.
        style:
          "video {object-fit: cover;} video:not([controls])::-webkit-media-controls {display: none !important;}" +
          " .mode, .status, .controls, .header, .ui {display: none !important;}" +
          " ha-card {border-radius: 0 !important; box-shadow: none !important; border: none !important;" +
          " background: none !important;}",
      });
      el.hass = this._hass;
      return el;
    }
    return this._nativePlayer(entity);
  }

  async _nativePlayer(entity) {
    const helpers = await window.loadCardHelpers();
    const el = await helpers.createCardElement({
      type: "picture-entity",
      entity,
      camera_view: "live",
      fit_mode: "cover",
      show_name: false,
      show_state: false,
      tap_action: { action: "none" },
      hold_action: { action: "none" },
    });
    el.hass = this._hass;
    return el;
  }

  /** Find the <video> inside the player (it may sit in nested shadow roots). */
  /**
   * Pin the video to root's edges, whatever boxes the player puts around it
   * (padding, its own size, round corners): those boxes stop being what the
   * video is placed in, so it covers root exactly.
   */
  _pin(v, root) {
    const list = [];
    const up = (x) => {
      const p = x.parentNode;
      return p && p.nodeType === 11 ? p.host : p;
    };
    let n = up(v);
    for (let i = 0; n && n !== root && i < 30; i++) {
      list.push(n);
      n = up(n);
    }
    if (n !== root) return false;
    for (const e of list) {
      e.style.position = "static";
      e.style.transform = "none";
      e.style.contain = "none";
      e.style.filter = "none";
    }
    Object.assign(v.style, {
      position: "absolute", inset: "0", top: "0", left: "0", width: "100%", height: "100%",
      maxHeight: "none", maxWidth: "none", objectFit: "cover", borderRadius: "0", margin: "0",
    });
    return true;
  }

  /**
   * Stretch every box from the video up to root (through the player's own
   * shadow roots) over the whole of root. Returns the boxes with their old
   * sizes, or null when the video isn't inside root.
   */
  _stretch(v, root, fit) {
    const list = [];
    let n = v;
    for (let i = 0; n && n !== root && i < 30; i++) {
      if (n.nodeType === 1) list.push(n);
      n = n.parentNode;
      if (n && n.nodeType === 11) n = n.host;
    }
    if (n !== root) return null;
    const old = list.map((e) => [e, e.style.height, e.style.width, e.style.maxHeight, e.style.borderRadius]);
    for (const e of list) {
      e.style.height = "100%";
      e.style.maxHeight = "none";
      e.style.borderRadius = "0";
      if (e === v) {
        e.style.width = "100%";
        if (fit) e.style.objectFit = fit;
      }
    }
    return old;
  }

  /**
   * Full screen: the player's own boxes (e.g. Home Assistant's) are only as
   * tall as the video, which would sit at the top. Stretch them to the whole
   * screen so the picture is centred; put them back afterwards.
   */
  _fillPlayer(v, on) {
    const player = this.shadowRoot && this.shadowRoot.querySelector(".player");
    if (on && this._filled && this._filled.v === v) return;
    if (this._filled) {
      for (const [n, h, w, m, r] of this._filled) {
        n.style.height = h;
        n.style.width = w;
        n.style.maxHeight = m;
        n.style.borderRadius = r;
      }
      this._filled = null;
    }
    if (!on || !v || !player) return;
    this._filled = this._stretch(v, player);
    if (this._filled) this._filled.v = v;
  }

  /**
   * Pictures the video has really shown so far (null where the browser can't
   * tell). A live stream's clock runs on even when no new picture arrives.
   */
  _shownFrames(v) {
    if (!v || typeof v.requestVideoFrameCallback !== "function") return null;
    if (!v._lccRvfc) {
      v._lccRvfc = true;
      v._lccFrames = 0;
      const count = () => {
        v._lccFrames++;
        v.requestVideoFrameCallback(count);
      };
      v.requestVideoFrameCallback(count);
    }
    return v._lccFrames;
  }

  _video(el) {
    const seen = new Set();
    const walk = (node, depth) => {
      if (!node || depth > 8 || seen.has(node)) return null;
      seen.add(node);
      if (node.tagName === "VIDEO") return node;
      const kids = [...(node.children || []), ...(node.shadowRoot ? node.shadowRoot.children : [])];
      for (const k of kids) {
        const v = walk(k, depth + 1);
        if (v) return v;
      }
      return null;
    };
    return el ? walk(el, 0) : null;
  }

  _watchPlaying(el, token) {
    const check = () => {
      if (token !== this._token) return;
      if (this._checkWebrtc(el)) return;
      const v = this._video(el);
      let playing = false;
      const now = Date.now();
      if (v) {
        // The player may turn its native controls back on (e.g. on reconnect).
        const own = document.fullscreenElement && (document.fullscreenElement === v || this._fsVideo === v);
        if (v.controls && !own) v.controls = false;
        // Full screen: the browser's own sound button decides (and is kept after).
        if (this._fsVideo === v && document.fullscreenElement) this._muted = v.muted;
        else if (v.muted !== this._muted) v.muted = this._muted;
        // Full screen shows the whole picture (the player's own style crops it).
        const fit = document.fullscreenElement || this._coverFs ? "contain" : "";
        if (v.style.objectFit !== fit) v.style.objectFit = fit;
        this._fillPlayer(v, !!fit);
        playing = v.readyState >= 2 && !v.paused;
        // LIVE only once the picture really moves: the first frame often
        // comes seconds before the video runs (e.g. Reolink cameras).
        const frames = this._shownFrames(v);
        if (this._everPlayed && !this._moving) {
          if (frames !== null) {
            if (this._frames0 === undefined) this._frames0 = frames;
            else if (frames > this._frames0) this._moving = true;
          } else if (v.currentTime !== this._lastTime && this._lastTime >= 0) this._moving = true;
        }
        if (v.currentTime !== this._lastTime) {
          this._lastTime = v.currentTime;
          this._lastProgress = now;
          this._movedAt = now;
        }
        // Started as soon as there is a picture, even one that doesn't move
        // (some cameras send a single still frame at times).
        if (playing && v.videoWidth > 0 && !this._everPlayed) {
          this._everPlayed = true;
          this._attempts = 1;
          this._lastProgress = now;
          this._dropPreview();
        }
      }
      // A picture that moves again after the start: the stream is fine.
      if (this._everPlayed && now - (this._movedAt || 0) < 1500 && now - this._startedAt > 3000) this._freezes = 0;
      // Froze again right after reopening twice: the camera is sending a still
      // picture on purpose (some do, e.g. with privacy on). Keep showing it.
      const still = (this._freezes || 0) >= 2;
      // A camera that sends a still picture on purpose: that is its live view.
      if (still && playing) this._moving = true;
      const pv = this._previewEl && this._video(this._previewEl);
      let pvMoving = false;
      if (pv) {
        const f = this._shownFrames(pv);
        const mark = f !== null ? f : pv.currentTime;
        if (this._pvTime !== undefined && mark !== this._pvTime) this._pvAt = now;
        this._pvTime = mark;
        pvMoving = now - (this._pvAt || 0) < 1500;
      }
      if (still && playing) this._lastProgress = now;
      const idle = now - this._lastProgress;
      if (this._everPlayed && idle > 8000) {
        this._freezes = (this._freezes || 0) + 1;
        // Frozen picture: reopen the same camera.
        this._play(this._active, true);
        return;
      }
      const limit = (Number(this._config.connect_timeout) || 30) * 1000;
      // Up to 3 attempts within connect_timeout: a stuck request (e.g. asked
      // while Home Assistant was reconnecting) usually works the second time.
      const attempt = Math.max(1000, limit / 3);
      if (!this._everPlayed && now - this._startedAt > attempt && (this._attempts || 1) < 3) {
        this._attempts = (this._attempts || 1) + 1;
        this._play(this._active, true);
        return;
      }
      if (!this._everPlayed && now - this._startedAt > attempt) {
        // Never started: say so, and offer to retry.
        const entity = this._active;
        this._stop();
        this._attempts = 1;
        this._failed = entity;
        this._last = entity;
        this._update();
        return;
      }
      const stalled = this._everPlayed && idle > 3000;
      if (playing && this._everPlayed) this._reconnecting = false;
      const moving = !!this._moving;
      if (playing !== this._playing || stalled !== this._stalled || moving !== this._wasMoving || pvMoving !== this._pvMoving) {
        this._playing = playing;
        this._stalled = stalled;
        this._wasMoving = moving;
        this._pvMoving = pvMoving;
        this._update();
      }
      if (playing && this._grabFrame(v, this._active, 2500)) this._update();
      setTimeout(check, playing && this._moving ? 1000 : 300);
    };
    check();
  }

  /** Keep the playing camera's thumbnail live: a small frame of the video. */
  _grabFrame(v, entity, gap) {
    if (!entity || !v.videoWidth) return false;
    const last = this._frames[entity];
    if (last && Date.now() - last.t < gap) return false;
    try {
      const w = 480;
      const h = Math.round((w * v.videoHeight) / v.videoWidth);
      const c = this._canvas || (this._canvas = document.createElement("canvas"));
      c.width = w;
      c.height = h;
      c.getContext("2d").drawImage(v, 0, 0, w, h);
      const url = c.toDataURL("image/jpeg", 0.75);
      if (url.length < 100) return false; // "data:," — nothing drawn
      this._frames[entity] = { url, t: Date.now() };
      this._saveFrames();
      return true;
    } catch (e) {
      return false; // e.g. a cross-origin stream: keep the snapshot
    }
  }

  /**
   * Show a new picture without a blank in between: what is on screen (or the
   * last frame seen) stays until the new one has loaded. Snapshots of some
   * cameras take seconds, or fail: the old picture then simply stays.
   */
  _showPic(img, url, entity) {
    if (!url || img.dataset.src === url) return;
    img.dataset.src = url;
    const shown = img.getAttribute("src") && img.complete && img.naturalWidth > 0 && !img.hidden;
    if (!shown) {
      const f = this._frames[entity];
      if (!f || f.url === url || /^data:/.test(url)) {
        img.src = url;
        return;
      }
      img.src = f.url;
    }
    if (/^data:/.test(url)) {
      img.src = url;
      return;
    }
    const pre = new Image();
    pre.onload = () => {
      if (img.dataset.src === url) img.src = url;
    };
    pre.src = url;
  }

  _loadFrames() {
    try {
      const o = JSON.parse(localStorage.getItem("live-camera-card:frames") || "{}");
      return o && typeof o === "object" ? o : {};
    } catch (e) {
      return {};
    }
  }

  /** At most every 30 s: a few small JPEGs, one per camera. */
  _saveFrames() {
    const now = Date.now();
    if (now - (this._framesSaved || 0) < 30000) return;
    this._framesSaved = now;
    try {
      localStorage.setItem("live-camera-card:frames", JSON.stringify(this._frames));
    } catch (e) {
      /* full or blocked: they stay in memory only */
    }
  }

  _toggleMute() {
    this._muted = !this._muted;
    const v = this._video(this._player);
    if (v) v.muted = this._muted;
    try {
      localStorage.setItem("live-camera-card:muted", this._muted ? "1" : "0");
    } catch (e) {
      /* private mode: just not remembered */
    }
    this._update();
  }

  /** Talk: reopen the stream with the microphone (two-way audio via go2rtc). */
  _toggleTalk() {
    const entity = this._active;
    if (!entity) return;
    const on = !this._talking;
    if (on && this._muted) this._muted = false; // hear the answer
    // Reopen with (or without) the microphone; keep=true carries _talking over.
    this._talking = on;
    this._play(entity, true);
  }

  /** Save the current frame of the live video as a JPEG. */
  _snapshot() {
    const v = this._video(this._player);
    if (!v || !v.videoWidth) return;
    const c = document.createElement("canvas");
    c.width = v.videoWidth;
    c.height = v.videoHeight;
    try {
      c.getContext("2d").drawImage(v, 0, 0);
    } catch (e) {
      return;
    }
    const cam = this._cameras().find((x) => x.entity === this._active);
    const d = new Date();
    const pad = (n) => String(n).padStart(2, "0");
    const stamp = `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}-${pad(d.getHours())}${pad(d.getMinutes())}${pad(d.getSeconds())}`;
    const name = ((cam && cam.name) || "camera").replace(/[^\w-]+/g, "_");
    c.toBlob(
      (blob) => {
        if (!blob) return;
        const a = document.createElement("a");
        a.href = URL.createObjectURL(blob);
        a.download = `${name}-${stamp}.jpg`;
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(a.href), 10000);
      },
      "image/jpeg",
      0.92
    );
    const b = this.shadowRoot.querySelector(".snap");
    b.classList.add("flash");
    setTimeout(() => b.classList.remove("flash"), 400);
  }

  // ---------- gestures: double tap / pinch / mouse wheel to zoom ----------

  _setupGestures(viewer) {
    const onControl = (e) =>
      e.composedPath().some(
        (n) =>
          n.classList &&
          ["btn", "pbtn", "retry", "pad", "plist"].some((c) => n.classList.contains(c))
      );
    const local = (x, y) => {
      const r = viewer.getBoundingClientRect();
      return { x: x - r.left, y: y - r.top };
    };
    const zoomAt = (z, px, py, animate) => {
      const k = z / this._zoom.z;
      this._setZoom(z, px - (px - this._zoom.x) * k, py - (py - this._zoom.y) * k, animate);
    };

    // Mouse wheel (and trackpad pinch, which browsers send as ctrl+wheel).
    viewer.addEventListener(
      "wheel",
      (e) => {
        if (onControl(e)) return;
        // deltaY in pixels (Chrome, Safari), lines (Firefox) or pages.
        const dy = e.deltaY * (e.deltaMode === 1 ? 33 : e.deltaMode === 2 ? 400 : 1);
        const z = Math.min(4, Math.max(1, this._zoom.z * Math.exp(-dy * (e.ctrlKey ? 0.01 : 0.0015))));
        if (z === this._zoom.z) return; // fully out: let the page scroll
        e.preventDefault();
        const p = local(e.clientX, e.clientY);
        if (z < 1.02) this._resetZoom(false);
        else zoomAt(z, p.x, p.y, false);
      },
      { passive: false }
    );

    // Two fingers: pinch. Touch events, so the browser can't turn it into a scroll.
    let pinch = null;
    let start = null; // one finger / mouse: where the drag started
    const two = (t) => {
      const a = local(t[0].clientX, t[0].clientY);
      const b = local(t[1].clientX, t[1].clientY);
      return { d: Math.hypot(a.x - b.x, a.y - b.y) || 1, cx: (a.x + b.x) / 2, cy: (a.y + b.y) / 2 };
    };
    // While zooming or moving a zoomed picture the fingers belong to the video:
    // the page and pop-ups around the card (e.g. Bubble Card closes on a swipe
    // down) must not see these touches.
    const ours = () => !!pinch || this._zoom.z > 1;
    viewer.addEventListener(
      "touchstart",
      (e) => {
        if ((e.touches.length >= 2 || this._zoom.z > 1) && !onControl(e)) e.stopPropagation();
        if (e.touches.length === 2 && !onControl(e)) {
          e.preventDefault();
          const g = two(e.touches);
          pinch = { ...g, z: this._zoom.z, x: this._zoom.x, y: this._zoom.y };
        }
      },
      { passive: false }
    );
    viewer.addEventListener(
      "touchmove",
      (e) => {
        if (ours()) e.stopPropagation();
        if (pinch && e.touches.length >= 2) {
          e.preventDefault();
          const g = two(e.touches);
          const z = Math.min(4, Math.max(1, (pinch.z * g.d) / pinch.d));
          const k = z / pinch.z;
          // The point between the fingers stays under the fingers (and follows them).
          this._setZoom(z, g.cx - (pinch.cx - pinch.x) * k, g.cy - (pinch.cy - pinch.y) * k, false);
        } else if (this._zoom.z > 1) e.preventDefault(); // panning, not scrolling
      },
      { passive: false }
    );
    const touchEnd = (e) => {
      if (ours()) e.stopPropagation();
      if (pinch && e.touches.length < 2) {
        pinch = null;
        this._ignoreTap = Date.now();
        if (this._zoom.z < 1.05) this._resetZoom(true);
        // The finger still down goes on moving the picture from here, no jump.
        if (e.touches.length === 1) {
          const p = local(e.touches[0].clientX, e.touches[0].clientY);
          // t: 0, so lifting it is never taken for a tap; id: null, any finger ends it.
          start = { ...p, t: 0, zx: this._zoom.x, zy: this._zoom.y, id: null };
        }
      }
    };
    viewer.addEventListener("touchend", touchEnd);
    viewer.addEventListener("touchcancel", touchEnd);

    // One finger or the mouse: drag to move when zoomed in, double tap to zoom.
    let lastTap = 0;
    viewer.addEventListener("pointerdown", (e) => {
      if (onControl(e)) return;
      if (this._zoom.z > 1) e.stopPropagation();
      if (!e.isPrimary) return;
      const p = local(e.clientX, e.clientY);
      start = { ...p, t: Date.now(), zx: this._zoom.x, zy: this._zoom.y, id: e.pointerId };
    });
    viewer.addEventListener("pointermove", (e) => {
      if (ours()) e.stopPropagation();
      if (!start || pinch || this._zoom.z <= 1) return;
      const p = local(e.clientX, e.clientY);
      this._setZoom(this._zoom.z, start.zx + p.x - start.x, start.zy + p.y - start.y, false);
    });
    const end = (e) => {
      if (!start || (start.id !== null && e.pointerId !== start.id)) return;
      const p = local(e.clientX, e.clientY);
      const s0 = start;
      start = null;
      if (e.type === "pointercancel" || pinch) return;
      if (this._ignoreTap && Date.now() - this._ignoreTap < 400) return;
      if (Math.abs(p.x - s0.x) > 10 || Math.abs(p.y - s0.y) > 10 || Date.now() - s0.t > 300) return;
      const now = Date.now();
      if (now - lastTap < 320) {
        lastTap = 0;
        if (this._zoom.z > 1) this._resetZoom(true);
        else this._setZoom(2.5, p.x - p.x * 2.5, p.y - p.y * 2.5, true);
      } else lastTap = now;
    };
    viewer.addEventListener("pointerup", end);
    viewer.addEventListener("pointercancel", end);
  }

  _setZoom(z, x, y, animate) {
    const viewer = this.shadowRoot.querySelector(".viewer");
    if (!viewer) return;
    const w = viewer.clientWidth;
    const h = viewer.clientHeight;
    // Never show past the edges of the picture.
    x = Math.min(0, Math.max(w - w * z, x));
    y = Math.min(0, Math.max(h - h * z, y));
    this._zoom = { z, x, y };
    const t = z === 1 ? "" : `translate(${x}px, ${y}px) scale(${z})`;
    viewer.classList.toggle("zoom-anim", !!animate);
    viewer.classList.toggle("zoomed", z > 1);
    for (const el of viewer.querySelectorAll(".player, .still")) el.style.transform = t;
  }

  _resetZoom(animate = false) {
    this._setZoom(1, 0, 0, animate);
  }

  /**
   * Full screen: the card as it is (name, LIVE, buttons), only the selected
   * camera, on the whole screen. On iPhone (no full screen for a
   * page) the video opens in the phone's own player.
   */
  _fullscreen() {
    const body = this.shadowRoot.querySelector(".body");
    this._resetZoom();
    if (this._coverFs) return this._setCoverFs(false);
    if (document.fullscreenElement) {
      document.exitFullscreen().catch(() => {});
    } else if (body.requestFullscreen && document.fullscreenEnabled !== false) {
      // PC / Android: the card itself, as it is, on the whole screen.
      body.requestFullscreen().catch(() => this._videoFullscreen());
    } else {
      this._videoFullscreen();
    }
  }

  /**
   * The browser's own full screen video, as Home Assistant's player does:
   * its own sound, picture-in-picture and exit buttons. iPhone: the phone's
   * player. Without a video yet, the card covers the screen.
   */
  _videoFullscreen() {
    const v = this._video(this._player);
    if (v && v.requestFullscreen && document.fullscreenEnabled !== false) {
      this._fsVideo = v;
      v.controls = true;
      // Like Home Assistant's player: with sound (a tap allows it).
      v.muted = false;
      this._muted = false;
      v.requestFullscreen().catch(() => {
        this._fsVideo = null;
        v.controls = false;
        this._setCoverFs(true);
      });
      return;
    }
    if (v && v.webkitEnterFullscreen) {
      try {
        v.webkitEnterFullscreen();
        return;
      } catch (e) {
        /* not allowed here: cover the screen */
      }
    }
    this._setCoverFs(true);
  }

  _setCoverFs(on) {
    this._coverFs = on;
    const body = this.shadowRoot && this.shadowRoot.querySelector(".body");
    if (body) body.classList.toggle("fs", on);
    const v = this._video(this._player);
    if (v) v.style.objectFit = on ? "contain" : "";
    this._resetZoom();
    if (this._built) this._update();
  }

  _dispose(el) {
    if (!el) return;
    // webrtc-camera waits 5 s before closing a detached stream: close now.
    try {
      if ("DISCONNECT_TIMEOUT" in el) el.DISCONNECT_TIMEOUT = 0;
    } catch (e) {
      /* ignore */
    }
    el.remove();
  }

  /**
   * Always-on camera whose live thumbnail plays its own full stream: the two
   * videos swap places, nothing reconnects. The tapped thumbnail becomes the
   * big video; the big one becomes its camera's thumbnail.
   */
  _swap(entity) {
    const mini = this._minis[entity];
    if (!mini || !mini._lccOk || mini._lccSource !== entity || this._talking) {
      if (this._config.debug)
        this._dbg(`open ${entity}: new connection, ` + (!mini ? "no live thumbnail" : !mini._lccOk ? "thumbnail not started" : mini._lccSource !== entity ? "thumbnail on " + mini._lccSource : "talking"));
      return false;
    }
    if (this._config.debug) this._dbg(`open ${entity}: thumbnail moved up, no new connection`);
    const old = this._player;
    const oldId = this._active;
    delete this._minis[entity];
    this._player = null;
    this._stop(true);
    const oldCam = oldId && this._cameras().find((c) => c.entity === oldId);
    const box = oldCam && this.shadowRoot.querySelector(`.tile[data-entity="${oldId}"] .mini`);
    const live = oldCam && (oldCam.liveThumb === null ? this._liveThumbs() : oldCam.liveThumb);
    const ownStream = oldCam && !(oldCam.liveEntity && this._state(oldCam.liveEntity));
    if (old && box && live && ownStream) {
      const now = Date.now();
      // WebRTC Camera keeps its stream when moved; Home Assistant's own player
      // reconnects, so its tile keeps the last picture until it runs again.
      const keeps = old.tagName === "WEBRTC-CAMERA";
      const ov = this._video(old);
      if (!keeps && ov && ov.readyState >= 2) this._grabFrame(ov, oldId, 0);
      Object.assign(old, { _lccOk: keeps, _lccStart: now, _lccProgress: now, _lccSource: oldId, _lccTime: undefined });
      old.classList.toggle("ok", keeps);
      const v = this._video(old);
      if (v) v.muted = true;
      this._minis[oldId] = old;
      box.appendChild(old);
    } else this._dispose(old);
    const now = Date.now();
    Object.assign(this, {
      _active: entity, _last: entity, _failed: null, _talking: false, _reconnecting: false,
      _padOpen: false, _playing: false, _stalled: false, _everPlayed: false, _attempts: 1, _freezes: 0,
      _startedAt: now, _lastProgress: now, _lastTime: -1,
      // WebRTC Camera carries on when moved: LIVE at once if it moves.
      // Home Assistant's own player starts again: LIVE once it moves again.
      _moving: mini.tagName === "WEBRTC-CAMERA" &&
        now - ((mini._lccFrameAt !== undefined ? mini._lccFrameAt : mini._lccProgress) || 0) < 2500,
      _wasMoving: false, _frames0: undefined, _pvMoving: false, _pvTime: undefined, _pvAt: 0,
    });
    this._resetZoom();
    this._player = mini;
    this.shadowRoot.querySelector(".player").appendChild(mini);
    const token = (this._token = (this._token || 0) + 1);
    this._watchPlaying(mini, token);
    this._update();
    return true;
  }

  _dropPreview() {
    if (!this._previewEl) return;
    this._dispose(this._previewEl);
    this._previewEl = null;
  }

  /** quiet: a new camera opens right away, so don't redraw in between. */
  _stop(quiet = false) {
    this._token = (this._token || 0) + 1;
    // Switching camera (quiet) stays full screen; stopping leaves it.
    if (!quiet) {
      if (this._coverFs) this._setCoverFs(false);
      if (document.fullscreenElement && this.shadowRoot.contains(document.fullscreenElement)) {
        document.exitFullscreen().catch(() => {});
      }
    }
    this._dispose(this._player);
    this._player = null;
    this._dropPreview();
    this._playing = false;
    this._stalled = false;
    this._talking = false;
    this._reconnecting = false;
    if (this._active !== null) {
      this._active = null;
      if (this._built && !quiet) this._update();
    }
  }
}

const EDITOR_LABELS = {
  it: {
    thumbnails: "Mostra miniature",
    help_thumbnails: "Spento: solo il video, senza miniature sotto",
    sub_ptz: "Frecce PTZ — vuoto: trovate sul dispositivo",
    sub_sensors: "Sensori e stream miniatura — vuoto: trovati sul dispositivo",
    help_muted: "Puoi sempre accenderlo dal pulsante sul video",
    help_talk: "Pulsante 🎤 sul video: tocca per parlare, ritocca per smettere",
    help_ptz_off: "Nasconde le frecce anche se la telecamera si muove",
    sec_play: "Riproduzione",
    sec_thumbs: "Miniature",
    sec_labels: "Etichette sul video",
    sec_advanced: "Avanzate",
    connect_timeout: "Attesa connessione",
    help_connect_timeout: "Secondi prima di \"Non raggiungibile\"",
    cameras: "Telecamere",
    autoplay: "All'apertura",
    muted: "Audio spento",
    player: "Player",
    player_auto: "Automatico",
    player_webrtc: "WebRTC Camera",
    player_native: "Home Assistant",
    mode: "Protocollo",
    columns: "Colonne",
    columns_auto: "Automatico",
    "mode_webrtc,mse": "Automatico",
    "mode_mse": "MSE",
    "mode_webrtc": "WebRTC",
    "mode_mse,webrtc": "MSE, poi WebRTC",
    live_position: "LIVE",
    name_position: "Nome",
    pos_default: "Predefinita",
    "pos_top-left": "Alto a sinistra",
    "pos_top-center": "Alto al centro",
    "pos_top-right": "Alto a destra",
    "pos_bottom-left": "Basso a sinistra",
    "pos_bottom-center": "Basso al centro",
    "pos_bottom-right": "Basso a destra",
    pos_hidden: "Nascosto",
    name: "Nome",
    controls: "Pulsanti sul video",
    autostart: "Avvio automatico",
    thumbnail_refresh: "Aggiorna miniature",
    live_thumbs: "Miniature live",
    help_live_thumbs: "Video anche nelle miniature; tiene sveglie tutte le telecamere",
    battery: "Batteria",
    connected: "Collegamento",
    charging: "In carica",
    ptz_off: "Nascondi PTZ",
    ptz_up: "PTZ su",
    ptz_down: "PTZ giù",
    ptz_left: "PTZ sinistra",
    ptz_right: "PTZ destra",
    icon_for: "Icona",
    help_autostart: "Spento: parte solo la telecamera che tocchi",
    help_thumbnail_refresh: "Secondi tra le foto delle telecamere ferme; 0 = solo all'apertura",
    help_cameras: "Vuoto: tutte le telecamere",
    help_autoplay: "Vuoto: la prima",
    help_mode: "Automatico: WebRTC, se non disponibile MSE",
    help_player: "Automatico: WebRTC Camera se installata",
    snapshot: "Pulsante foto",
    help_snapshot: "Salva una foto del video sul dispositivo",
    thumbnail_entity: "Stream miniatura",
    live_thumbnail: "Miniatura",
    lt_default: "Predefinita",
    lt_live: "Live",
    lt_photo: "Foto",
    talk: "Parla",
    thumbnail_layout: "Disposizione",
    layout_auto: "Automatico",
    layout_grid: "Griglia",
    layout_row: "Fila scorrevole",
    help_thumbnail_layout: "Automatico: fila scorrevole da 9 telecamere",
  },
  en: {
    thumbnails: "Show thumbnails",
    help_thumbnails: "Off: only the video, no thumbnails below",
    sub_ptz: "PTZ arrows — empty: found on the device",
    sub_sensors: "Sensors and thumbnail stream — empty: found on the device",
    help_muted: "You can always turn it on from the button on the video",
    help_talk: "🎤 button on the video: tap to talk, tap again to stop",
    help_ptz_off: "Hides the arrows even if the camera can move",
    sec_play: "Playback",
    sec_thumbs: "Thumbnails",
    sec_labels: "Labels on the video",
    sec_advanced: "Advanced",
    connect_timeout: "Connection wait",
    help_connect_timeout: "Seconds before \"Unreachable\"",
    cameras: "Cameras",
    autoplay: "On open",
    muted: "Muted",
    player: "Player",
    player_auto: "Automatic",
    player_webrtc: "WebRTC Camera",
    player_native: "Home Assistant",
    mode: "Protocol",
    columns: "Columns",
    columns_auto: "Automatic",
    "mode_webrtc,mse": "Automatic",
    "mode_mse": "MSE",
    "mode_webrtc": "WebRTC",
    "mode_mse,webrtc": "MSE, then WebRTC",
    live_position: "LIVE",
    name_position: "Name",
    pos_default: "Default",
    "pos_top-left": "Top left",
    "pos_top-center": "Top center",
    "pos_top-right": "Top right",
    "pos_bottom-left": "Bottom left",
    "pos_bottom-center": "Bottom center",
    "pos_bottom-right": "Bottom right",
    pos_hidden: "Hidden",
    name: "Name",
    controls: "Buttons on the video",
    autostart: "Autoplay",
    thumbnail_refresh: "Refresh thumbnails",
    live_thumbs: "Live thumbnails",
    help_live_thumbs: "Video in the thumbnails too; keeps every camera awake",
    battery: "Battery",
    connected: "Connected",
    charging: "Charging",
    ptz_off: "Hide PTZ",
    ptz_up: "PTZ up",
    ptz_down: "PTZ down",
    ptz_left: "PTZ left",
    ptz_right: "PTZ right",
    icon_for: "Icon",
    help_autostart: "Off: only the camera you tap plays",
    help_thumbnail_refresh: "Seconds between photos of idle cameras; 0 = only on open",
    help_cameras: "Empty: every camera",
    help_autoplay: "Empty: the first one",
    help_mode: "Automatic: WebRTC, else MSE",
    help_player: "Automatic: WebRTC Camera if installed",
    snapshot: "Snapshot button",
    help_snapshot: "Save a photo of the video to the device",
    thumbnail_entity: "Thumbnail stream",
    live_thumbnail: "Thumbnail",
    lt_default: "Default",
    lt_live: "Live",
    lt_photo: "Photo",
    talk: "Talk",
    thumbnail_layout: "Layout",
    layout_auto: "Automatic",
    layout_grid: "Grid",
    layout_row: "Scrolling row",
    help_thumbnail_layout: "Automatic: scrolling row from 9 cameras",
  },
  de: {
    "thumbnails": "Vorschaubilder zeigen",
    "help_thumbnails": "Aus: nur das Video, ohne Vorschaubilder",
    "sub_ptz": "PTZ-Pfeile — leer: am Gerät gefunden",
    "sub_sensors": "Sensoren und Vorschau-Stream — leer: am Gerät gefunden",
    "help_muted": "Über die Taste im Video jederzeit einschaltbar",
    "help_talk": "🎤-Taste im Video: tippen zum Sprechen, erneut tippen zum Beenden",
    "help_ptz_off": "Blendet die Pfeile aus, auch wenn die Kamera schwenkbar ist",
    "sec_play": "Wiedergabe",
    "sec_thumbs": "Vorschaubilder",
    "sec_labels": "Beschriftungen im Video",
    "sec_advanced": "Erweitert",
    "connect_timeout": "Verbindungswartezeit",
    "help_connect_timeout": "Sekunden bis \"Nicht erreichbar\"",
    "cameras": "Kameras",
    "autoplay": "Beim Öffnen",
    "muted": "Stumm",
    "player": "Player",
    "player_auto": "Automatisch",
    "mode": "Protokoll",
    "columns": "Spalten",
    "columns_auto": "Automatisch",
    "mode_webrtc,mse": "Automatisch",
    "mode_mse,webrtc": "MSE, dann WebRTC",
    "live_position": "LIVE",
    "name_position": "Name",
    "pos_default": "Standard",
    "pos_top-left": "Oben links",
    "pos_top-center": "Oben Mitte",
    "pos_top-right": "Oben rechts",
    "pos_bottom-left": "Unten links",
    "pos_bottom-center": "Unten Mitte",
    "pos_bottom-right": "Unten rechts",
    "pos_hidden": "Ausgeblendet",
    "name": "Name",
    "controls": "Tasten im Video",
    "autostart": "Automatisch starten",
    "thumbnail_refresh": "Vorschaubilder aktualisieren",
    "live_thumbs": "Live-Vorschaubilder",
    "help_live_thumbs": "Video auch in den Vorschaubildern; hält alle Kameras wach",
    "battery": "Akku",
    "connected": "Verbindung",
    "charging": "Lädt",
    "ptz_off": "PTZ ausblenden",
    "ptz_up": "PTZ hoch",
    "ptz_down": "PTZ runter",
    "ptz_left": "PTZ links",
    "ptz_right": "PTZ rechts",
    "icon_for": "Symbol",
    "help_autostart": "Aus: nur die angetippte Kamera startet",
    "help_thumbnail_refresh": "Sekunden zwischen Fotos ruhender Kameras; 0 = nur beim Öffnen",
    "help_cameras": "Leer: alle Kameras",
    "help_autoplay": "Leer: die erste",
    "help_mode": "Automatisch: WebRTC, sonst MSE",
    "help_player": "Automatisch: WebRTC Camera, falls installiert",
    "snapshot": "Foto-Taste",
    "help_snapshot": "Speichert ein Foto des Videos auf dem Gerät",
    "thumbnail_entity": "Vorschau-Stream",
    "live_thumbnail": "Vorschaubild",
    "lt_default": "Standard",
    "lt_live": "Live",
    "lt_photo": "Foto",
    "talk": "Sprechen",
    "thumbnail_layout": "Anordnung",
    "layout_auto": "Automatisch",
    "layout_grid": "Raster",
    "layout_row": "Scrollende Reihe",
    "help_thumbnail_layout": "Automatisch: scrollende Reihe ab 9 Kameras",
  },
  fr: {
    "thumbnails": "Afficher les vignettes",
    "help_thumbnails": "Désactivé : seulement la vidéo, sans vignettes",
    "sub_ptz": "Flèches PTZ — vide : trouvées sur l'appareil",
    "sub_sensors": "Capteurs et flux miniature — vide : trouvés sur l'appareil",
    "help_muted": "Réactivable à tout moment avec le bouton sur la vidéo",
    "help_talk": "Bouton 🎤 sur la vidéo : touchez pour parler, encore pour arrêter",
    "help_ptz_off": "Masque les flèches même si la caméra est motorisée",
    "sec_play": "Lecture",
    "sec_thumbs": "Miniatures",
    "sec_labels": "Étiquettes sur la vidéo",
    "sec_advanced": "Avancé",
    "connect_timeout": "Attente de connexion",
    "help_connect_timeout": "Secondes avant \"Injoignable\"",
    "cameras": "Caméras",
    "autoplay": "À l'ouverture",
    "muted": "Son coupé",
    "player": "Lecteur",
    "player_auto": "Automatique",
    "mode": "Protocole",
    "columns": "Colonnes",
    "columns_auto": "Automatique",
    "mode_webrtc,mse": "Automatique",
    "mode_mse,webrtc": "MSE, puis WebRTC",
    "live_position": "DIRECT",
    "name_position": "Nom",
    "pos_default": "Par défaut",
    "pos_top-left": "En haut à gauche",
    "pos_top-center": "En haut au centre",
    "pos_top-right": "En haut à droite",
    "pos_bottom-left": "En bas à gauche",
    "pos_bottom-center": "En bas au centre",
    "pos_bottom-right": "En bas à droite",
    "pos_hidden": "Masqué",
    "name": "Nom",
    "controls": "Boutons sur la vidéo",
    "autostart": "Lecture automatique",
    "thumbnail_refresh": "Actualiser les vignettes",
    "live_thumbs": "Vignettes en direct",
    "help_live_thumbs": "Vidéo aussi dans les vignettes ; garde toutes les caméras éveillées",
    "battery": "Batterie",
    "connected": "Connexion",
    "charging": "En charge",
    "ptz_off": "Masquer le PTZ",
    "ptz_up": "PTZ haut",
    "ptz_down": "PTZ bas",
    "ptz_left": "PTZ gauche",
    "ptz_right": "PTZ droite",
    "icon_for": "Icône",
    "help_autostart": "Désactivé : seule la caméra touchée démarre",
    "help_thumbnail_refresh": "Secondes entre les photos des caméras inactives ; 0 = seulement à l'ouverture",
    "help_cameras": "Vide : toutes les caméras",
    "help_autoplay": "Vide : la première",
    "help_mode": "Automatique : WebRTC, sinon MSE",
    "help_player": "Automatique : WebRTC Camera si installée",
    "snapshot": "Bouton photo",
    "help_snapshot": "Enregistre une photo de la vidéo sur l'appareil",
    "thumbnail_entity": "Flux de la vignette",
    "live_thumbnail": "Vignette",
    "lt_default": "Par défaut",
    "lt_live": "Direct",
    "lt_photo": "Photo",
    "talk": "Parler",
    "thumbnail_layout": "Disposition",
    "layout_auto": "Automatique",
    "layout_grid": "Grille",
    "layout_row": "Rangée défilante",
    "help_thumbnail_layout": "Automatique : rangée défilante dès 9 caméras",
  },
  es: {
    "thumbnails": "Mostrar miniaturas",
    "help_thumbnails": "Apagado: solo el vídeo, sin miniaturas",
    "sub_ptz": "Flechas PTZ — vacío: encontradas en el dispositivo",
    "sub_sensors": "Sensores y stream de miniatura — vacío: encontrados en el dispositivo",
    "help_muted": "Siempre puedes activarlo con el botón del vídeo",
    "help_talk": "Botón 🎤 en el vídeo: toca para hablar, otra vez para parar",
    "help_ptz_off": "Oculta las flechas aunque la cámara se mueva",
    "sec_play": "Reproducción",
    "sec_thumbs": "Miniaturas",
    "sec_labels": "Etiquetas en el vídeo",
    "sec_advanced": "Avanzado",
    "connect_timeout": "Espera de conexión",
    "help_connect_timeout": "Segundos antes de \"Inalcanzable\"",
    "cameras": "Cámaras",
    "autoplay": "Al abrir",
    "muted": "Silenciado",
    "player": "Reproductor",
    "player_auto": "Automático",
    "mode": "Protocolo",
    "columns": "Columnas",
    "columns_auto": "Automático",
    "mode_webrtc,mse": "Automático",
    "mode_mse,webrtc": "MSE, luego WebRTC",
    "live_position": "EN VIVO",
    "name_position": "Nombre",
    "pos_default": "Predeterminada",
    "pos_top-left": "Arriba a la izquierda",
    "pos_top-center": "Arriba al centro",
    "pos_top-right": "Arriba a la derecha",
    "pos_bottom-left": "Abajo a la izquierda",
    "pos_bottom-center": "Abajo al centro",
    "pos_bottom-right": "Abajo a la derecha",
    "pos_hidden": "Oculto",
    "name": "Nombre",
    "controls": "Botones en el vídeo",
    "autostart": "Reproducción automática",
    "thumbnail_refresh": "Actualizar miniaturas",
    "live_thumbs": "Miniaturas en vivo",
    "help_live_thumbs": "Vídeo también en las miniaturas; mantiene despiertas todas las cámaras",
    "battery": "Batería",
    "connected": "Conexión",
    "charging": "Cargando",
    "ptz_off": "Ocultar PTZ",
    "ptz_up": "PTZ arriba",
    "ptz_down": "PTZ abajo",
    "ptz_left": "PTZ izquierda",
    "ptz_right": "PTZ derecha",
    "icon_for": "Icono",
    "help_autostart": "Apagado: solo arranca la cámara que tocas",
    "help_thumbnail_refresh": "Segundos entre fotos de las cámaras en reposo; 0 = solo al abrir",
    "help_cameras": "Vacío: todas las cámaras",
    "help_autoplay": "Vacío: la primera",
    "help_mode": "Automático: WebRTC, si no MSE",
    "help_player": "Automático: WebRTC Camera si está instalada",
    "snapshot": "Botón de foto",
    "help_snapshot": "Guarda una foto del vídeo en el dispositivo",
    "thumbnail_entity": "Stream de la miniatura",
    "live_thumbnail": "Miniatura",
    "lt_default": "Predeterminada",
    "lt_live": "En vivo",
    "lt_photo": "Foto",
    "talk": "Hablar",
    "thumbnail_layout": "Disposición",
    "layout_auto": "Automático",
    "layout_grid": "Cuadrícula",
    "layout_row": "Fila desplazable",
    "help_thumbnail_layout": "Automático: fila desplazable desde 9 cámaras",
  },
};


/** Visual editor: an ha-form over the card's options. */
class LiveCameraCardEditor extends HTMLElement {
  constructor() {
    super();
    this._config = {};
    this._hass = null;
  }

  setConfig(config) {
    this._config = { ...(config || {}) };
    this._render();
  }

  set hass(hass) {
    this._hass = hass;
    if (this._form) this._form.hass = hass;
    else this._render();
  }

  connectedCallback() {
    this._render();
  }

  _l(key) {
    const lang = (this._hass && this._hass.language) || "en";
    const own = EDITOR_LABELS[lang.slice(0, 2)];
    return (own && own[key]) || EDITOR_LABELS.en[key];
  }

  _posSelector(withDefault) {
    const values = withDefault ? ["default", ...POSITIONS] : POSITIONS;
    return {
      select: {
        mode: "dropdown",
        options: values.map((v) => ({ value: v, label: this._l(`pos_${v}`) })),
      },
    };
  }

  _select(values, label) {
    return { select: { mode: "dropdown", options: values.map((v) => ({ value: v, label: label(v) })) } };
  }

  /** A collapsible group of options, stored at the top level of the config. */
  _section(name, icon, schema, expanded = false) {
    return { type: "expandable", name, flatten: true, title: this._l(name), icon, expanded, schema };
  }

  /** One collapsible section per chosen camera. */
  _cameraSections() {
    const list = (this._config.cameras || []).map((x) => (typeof x === "string" ? { entity: x } : x));
    const domain = (d) => ({ entity: { filter: { domain: d } } });
    return list
      .filter((c) => c && c.entity)
      .map((c) => {
        const st = this._hass && this._hass.states[c.entity];
        const title = c.name || (st && st.attributes.friendly_name) || c.entity;
        const icons = (c.controls || [])
          .map((k) => (typeof k === "string" ? k : k && k.entity))
          .filter(Boolean)
          .map((e) => ({ name: `icon_${e}`, selector: { icon: {} } }));
        return {
          type: "expandable",
          name: `cam_${c.entity}`,
          title,
          icon: "mdi:cctv",
          schema: [
            { name: "name", selector: { text: {} } },
            {
              type: "grid",
              name: "",
              schema: [
                { name: "live_position", selector: this._posSelector(true) },
                { name: "name_position", selector: this._posSelector(true) },
                { name: "live_thumbnail", selector: this._select(["default", "live", "photo"], (v) => this._l(`lt_${v}`)) },
              ],
            },
            { name: "controls", selector: { entity: { multiple: true } } },
            ...(icons.length ? [{ type: "grid", name: "", schema: icons }] : []),
            { name: "talk", selector: { boolean: {} } },
            { name: "ptz_off", selector: { boolean: {} } },
            ...(c.ptz === false
              ? []
              : [
                  {
                    type: "expandable",
                    name: "sub_ptz",
                    flatten: true,
                    title: this._l("sub_ptz"),
                    icon: "mdi:arrow-all",
                    schema: [
                      {
                        type: "grid",
                        name: "",
                        schema: ["up", "down", "left", "right"].map((d) => ({ name: `ptz_${d}`, selector: domain("button") })),
                      },
                    ],
                  },
                ]),
            {
              type: "expandable",
              name: "sub_sensors",
              flatten: true,
              title: this._l("sub_sensors"),
              icon: "mdi:tune-variant",
              schema: [
                {
                  type: "grid",
                  name: "",
                  schema: [
                    { name: "thumbnail_entity", selector: domain("camera") },
                    { name: "battery", selector: domain("sensor") },
                    { name: "charging", selector: domain("binary_sensor") },
                    { name: "connected", selector: domain("binary_sensor") },
                  ],
                },
              ],
            },
          ],
        };
      });
  }

  _schema() {
    const filter = { domain: "camera" };
    const c = this._config;
    return [
      { name: "cameras", selector: { entity: { multiple: true, filter } } },
      this._section("sec_play", "mdi:play-circle-outline", [
        { name: "autostart", selector: { boolean: {} } },
        { name: "muted", selector: { boolean: {} } },
        { name: "snapshot", selector: { boolean: {} } },
        ...(c.autoplay === false ? [] : [{ name: "autoplay", selector: { entity: { filter } } }]),
      ], true),
      this._section("sec_thumbs", "mdi:view-grid-outline", [
        { name: "thumbnails", selector: { boolean: {} } },
        ...(c.thumbnails === false ? [] : [
        { name: "live_thumbs", selector: { boolean: {} } },
        {
          type: "grid",
          name: "",
          schema: [
            ...(String(c.thumbnail_refresh).toLowerCase() === "live"
              ? []
              : [
                  {
                    name: "thumbnail_refresh",
                    selector: { number: { min: 0, max: 3600, step: 5, mode: "box", unit_of_measurement: "s" } },
                  },
                ]),
            {
              name: "columns",
              selector: this._select(["auto", "1", "2", "3", "4"], (v) => (v === "auto" ? this._l("columns_auto") : v)),
            },
            { name: "thumbnail_layout", selector: this._select(["auto", "grid", "row"], (v) => this._l(`layout_${v}`)) },
          ],
        },
        ]),
      ]),
      this._section("sec_labels", "mdi:label-outline", [
        {
          type: "grid",
          name: "",
          schema: [
            { name: "live_position", selector: this._posSelector(false) },
            { name: "name_position", selector: this._posSelector(false) },
          ],
        },
      ]),
      this._section("sec_advanced", "mdi:cog-outline", [
        {
          type: "grid",
          name: "",
          schema: [
            { name: "player", selector: this._select(["auto", "webrtc", "native"], (v) => this._l(`player_${v}`)) },
            { name: "mode", selector: this._select(["webrtc,mse", "mse", "webrtc", "mse,webrtc"], (v) => this._l(`mode_${v}`)) },
            {
              name: "connect_timeout",
              selector: { number: { min: 5, max: 120, step: 5, mode: "box", unit_of_measurement: "s" } },
            },
          ],
        },
      ]),
      ...this._cameraSections(),
    ];
  }

  /** The form only edits entity ids; keep any per-camera overrides. */
  _formData() {
    const c = this._config;
    const data = {
      cameras: (c.cameras || []).map((x) => (typeof x === "string" ? x : x.entity)).filter(Boolean),
      autoplay: c.autoplay || "",
      autostart: c.autoplay !== false,
      live_thumbs: String(c.thumbnail_refresh).toLowerCase() === "live",
      thumbnail_refresh: Number.isFinite(Number(c.thumbnail_refresh)) ? Number(c.thumbnail_refresh) : 30,
      muted: c.muted !== false,
      player: c.player || "auto",
      mode: c.mode || "webrtc,mse",
      connect_timeout: Number(c.connect_timeout) > 0 ? Number(c.connect_timeout) : 30,
      columns: parseInt(c.columns, 10) ? String(parseInt(c.columns, 10)) : "auto",
      thumbnails: c.thumbnails !== false,
      thumbnail_layout: ["grid", "row"].includes(c.thumbnail_layout) ? c.thumbnail_layout : "auto",
      snapshot: c.snapshot !== false,
      live_position: POSITIONS.includes(c.live_position) ? c.live_position : DEFAULT_LIVE,
      name_position: POSITIONS.includes(c.name_position) ? c.name_position : DEFAULT_NAME,
    };
    for (const x of c.cameras || []) {
      const cam = typeof x === "string" ? { entity: x } : x;
      if (!cam || !cam.entity) continue;
      data[`cam_${cam.entity}`] = {
        name: cam.name || "",
        live_position: cam.live_position || "default",
        name_position: cam.name_position || "default",
        controls: (cam.controls || []).map((k) => (typeof k === "string" ? k : k.entity)),
        battery: cam.battery || "",
        connected: cam.connected || "",
        charging: cam.charging || "",
        thumbnail_entity: cam.thumbnail_entity || "",
        live_thumbnail: cam.live_thumbnail === true ? "live" : cam.live_thumbnail === false ? "photo" : "default",
        talk: cam.talk === true,
        ptz_off: cam.ptz === false,
      };
      const sec = data[`cam_${cam.entity}`];
      for (const k of cam.controls || []) {
        if (k && typeof k === "object" && k.icon) sec[`icon_${k.entity}`] = k.icon;
      }
      for (const d of ["up", "down", "left", "right"]) {
        sec[`ptz_${d}`] = (cam.ptz && cam.ptz[d]) || "";
      }
    }
    return data;
  }

  async _render() {
    if (!this._hass || !this.isConnected) return;
    if (!customElements.get("ha-form")) {
      // ha-form is lazy-loaded: creating a built-in card's editor loads it.
      try {
        const helpers = await window.loadCardHelpers();
        const card = await helpers.createCardElement({ type: "entities", entities: [] });
        if (card.constructor.getConfigElement) await card.constructor.getConfigElement();
      } catch (e) {
        /* ignore: the form shows once ha-form is defined */
      }
      await customElements.whenDefined("ha-form");
    }
    if (!this._form) {
      this._form = document.createElement("ha-form");
      this._form.computeLabel = (field) => {
        if (field.name && field.name.startsWith("icon_")) {
          const id = field.name.slice(5);
          const st = this._hass && this._hass.states[id];
          return `${this._l("icon_for")}: ${(st && st.attributes.friendly_name) || id}`;
        }
        return this._l(field.name) || field.name;
      };
      this._form.computeHelper = (field) => this._l(`help_${field.name}`) || "";
      this._form.addEventListener("value-changed", (ev) => this._changed(ev.detail.value));
      this.appendChild(this._form);
    }
    this._form.hass = this._hass;
    this._form.schema = this._schema();
    this._form.data = this._formData();
  }

  _changed(value) {
    // Fields of sections that older Home Assistant versions nest.
    for (const k of ["sec_play", "sec_thumbs", "sec_labels", "sec_advanced"]) {
      if (value[k] && typeof value[k] === "object") {
        const nested = value[k];
        value = { ...value };
        delete value[k];
        for (const [f, v] of Object.entries(nested)) if (!/^(cam_|sec_)/.test(f) && f !== "cameras") value[f] = v;
      }
    }
    const old = this._config;
    const byEntity = {};
    for (const x of old.cameras || []) {
      if (x && typeof x === "object" && x.entity) byEntity[x.entity] = x;
    }
    const config = { ...old, type: old.type || "custom:live-camera-card" };
    const cams = (value.cameras || []).map((id) => {
      const cam = { ...(byEntity[id] || {}), entity: id };
      let sec = value[`cam_${id}`];
      if (sec) {
        for (const k of ["sub_ptz", "sub_sensors"]) if (sec[k] && typeof sec[k] === "object") sec = { ...sec, ...sec[k] };
        if (sec.name) cam.name = sec.name;
        else delete cam.name;
        for (const k of ["live_position", "name_position"]) {
          if (sec[k] && sec[k] !== "default") cam[k] = sec[k];
          else delete cam[k];
        }
        // Keep per-button options (icon, name) of buttons still chosen.
        const old = {};
        for (const k of cam.controls || []) if (k && typeof k === "object") old[k.entity] = k;
        const ctl = (sec.controls || []).map((e) => {
          const item = { ...(old[e] || {}), entity: e };
          const icon = sec[`icon_${e}`];
          if (icon) item.icon = icon;
          else if (`icon_${e}` in sec) delete item.icon;
          return Object.keys(item).length === 1 ? e : item;
        });
        if (ctl.length) cam.controls = ctl;
        else delete cam.controls;
        for (const k of ["battery", "connected", "charging", "thumbnail_entity"]) {
          if (sec[k]) cam[k] = sec[k];
          else delete cam[k];
        }
        delete cam.motion; // no longer used
        if (sec.live_thumbnail === "live") cam.live_thumbnail = true;
        else if (sec.live_thumbnail === "photo") cam.live_thumbnail = false;
        else delete cam.live_thumbnail;
        if (sec.talk) cam.talk = true;
        else delete cam.talk;
        delete cam.presets;
        delete cam.recordings;
        if (sec.ptz_off) cam.ptz = false;
        else {
          const ptz = {};
          for (const d of ["up", "down", "left", "right"]) if (sec[`ptz_${d}`]) ptz[d] = sec[`ptz_${d}`];
          if (Object.keys(ptz).length) cam.ptz = ptz;
          else delete cam.ptz;
        }
      }
      return Object.keys(cam).length === 1 ? id : cam;
    });
    if (cams.length) config.cameras = cams;
    else delete config.cameras;
    if (value.autostart === false) config.autoplay = false;
    else if (value.autoplay) config.autoplay = value.autoplay;
    else delete config.autoplay;
    const refresh = Number(value.thumbnail_refresh);
    if (value.live_thumbs) config.thumbnail_refresh = "live";
    else if (Number.isFinite(refresh) && refresh !== 30 && value.thumbnail_refresh !== "") {
      config.thumbnail_refresh = Math.max(0, refresh);
    } else delete config.thumbnail_refresh;
    if (value.muted === false) config.muted = false;
    else delete config.muted;
    const timeout = Number(value.connect_timeout);
    if (Number.isFinite(timeout) && timeout > 0 && timeout !== 30) config.connect_timeout = timeout;
    else delete config.connect_timeout;
    if (value.snapshot === false) config.snapshot = false;
    else delete config.snapshot;
    if (value.thumbnails === false) config.thumbnails = false;
    else delete config.thumbnails;
    if (value.thumbnail_layout && value.thumbnail_layout !== "auto") config.thumbnail_layout = value.thumbnail_layout;
    else delete config.thumbnail_layout;
    // Options that no longer exist.
    for (const k of ["motion_switch", "accent_color", "motion_color", "live_color"]) delete config[k];
    if (value.player && value.player !== "auto") config.player = value.player;
    else delete config.player;
    if (value.mode && value.mode !== "webrtc,mse") config.mode = value.mode;
    else delete config.mode;
    if (parseInt(value.columns, 10)) config.columns = parseInt(value.columns, 10);
    else delete config.columns;
    for (const [k, def] of [["live_position", DEFAULT_LIVE], ["name_position", DEFAULT_NAME]]) {
      if (value[k] && value[k] !== def) config[k] = value[k];
      else delete config[k];
    }
    this._config = config;
    this.dispatchEvent(
      new CustomEvent("config-changed", { detail: { config }, bubbles: true, composed: true })
    );
  }
}

if (!customElements.get("live-camera-card-editor")) {
  customElements.define("live-camera-card-editor", LiveCameraCardEditor);
}

if (!customElements.get("live-camera-card")) {
  customElements.define("live-camera-card", LiveCameraCard);
  window.customCards = window.customCards || [];
  window.customCards.push({
    type: "live-camera-card",
    name: "Live Camera Card",
    description: "One live camera at a time, with a grid of cameras, buttons and PTZ on the video.",
    preview: true,
    documentationURL: "https://github.com/domotica-lab/live-camera-card",
  });
  console.info(`%c LIVE-CAMERA-CARD %c ${VERSION} `, "color:white;background:#0a84ff", "");
}
