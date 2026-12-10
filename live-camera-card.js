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
 *   muted: true                # start muted (default)
 *   player: auto               # auto (WebRTC Camera if installed) | webrtc | native
 *   mode: webrtc,mse           # WebRTC Camera modes, tried in order (default)
 */

const VERSION = "1.0.7";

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
  },
};

const STYLE = `
  :host { display: block; --lcc-radius: var(--ha-card-border-radius, 12px); }
  [hidden] { display: none !important; }
  /* No frame of its own: video and thumbnails use the full width, like
     Camera Gallery Card; corners match the other cards. */
  ha-card {
    background: none !important; border: none !important; box-shadow: none !important;
    overflow: visible;
  }
  .body { display: flex; flex-direction: column; gap: 10px; padding: 0; min-width: 0; }

  /* ---- live viewer: a rounded picture inside the card ---- */
  .viewer {
    position: relative; aspect-ratio: 16 / 9; overflow: hidden;
    border-radius: var(--lcc-radius);
    background: var(--secondary-background-color);
    -webkit-mask-image: -webkit-radial-gradient(white, black);
    transform: translateZ(0); isolation: isolate;
  }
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
  .viewer.playing .still { opacity: 0; }
  .center {
    position: absolute; inset: 0; z-index: 2;
    display: flex; align-items: center; justify-content: center;
    pointer-events: none;
  }
  .spinner {
    width: 30px; height: 30px; border-radius: 50%;
    border: 3px solid rgba(255, 255, 255, 0.28); border-top-color: #fff;
    animation: spin 0.9s linear infinite;
  }
  @keyframes spin { to { transform: rotate(360deg); } }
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
  .tag {
    display: inline-flex; align-items: center; gap: 6px;
    height: 24px; padding: 0 10px; box-sizing: border-box; border-radius: 12px;
    font-size: 11px; font-weight: 600; letter-spacing: 0.7px; text-transform: uppercase;
    white-space: nowrap;
  }
  .tag::before {
    content: ""; width: 7px; height: 7px; border-radius: 50%; background: currentColor;
  }
  .tag.live { background: rgba(219, 68, 55, 0.9); }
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
    border: none; background: #ff3b30; box-shadow: 0 0 0 2px rgba(255, 59, 48, 0.3);
    animation: blink 2s ease-in-out infinite;
  }

  /* Exactly as wide as the live view: nothing sticks out of the card. */
  .strip {
    display: grid; grid-template-columns: repeat(var(--lcc-columns, 2), minmax(0, 1fr));
    gap: 10px; width: 100%; min-width: 0; box-sizing: border-box;
  }
  /* Same shape as the live view: the corner scales down with the tile. */
  .tile {
    all: unset; pointer-events: auto; cursor: pointer; min-width: 0; box-sizing: border-box;
    position: relative; display: block; aspect-ratio: 16 / 9;
    border-radius: max(6px, calc(var(--lcc-radius) * 1.3 / var(--lcc-columns, 2)));
    overflow: hidden; contain: layout paint;
    transition: transform 0.15s ease;
  }
  .tile:active { transform: scale(0.97); }
  /* Selected: a ring in the theme colour drawn inside the tile, over the picture. */
  .tile::after {
    content: ""; position: absolute; inset: 0; z-index: 2; pointer-events: none;
    border-radius: inherit; box-shadow: inset 0 0 0 2px transparent;
    transition: box-shadow 0.2s ease;
  }
  .tile.active::after { box-shadow: inset 0 0 0 2.5px var(--primary-color, #03a9f4); }
  .tile:focus-visible::after { box-shadow: inset 0 0 0 2px var(--primary-text-color); }
  .thumb {
    position: absolute; inset: 0; overflow: hidden; border-radius: inherit;
    background: var(--secondary-background-color);
    -webkit-mask-image: -webkit-radial-gradient(white, black);
  }
  .thumb img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; }
  /* Live thumbnail: a muted video over the snapshot, which stays as poster. */
  .thumb .mini { position: absolute; inset: 0; pointer-events: none; }
  .thumb .mini > * {
    position: absolute !important; inset: 0 !important; width: 100% !important; height: 100% !important;
    max-width: 100%; object-fit: cover; display: block;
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
  .tbat { flex: none; font-size: 11px; }
  :host([dense]) .strip { gap: 8px; }
  :host([dense]) .caption { left: 5px; right: 5px; bottom: 5px; }
  :host([dense]) .cpill { height: 20px; padding: 0 7px; font-size: 11px; gap: 4px; }
  :host([dense]) .tbat { font-size: 10.5px; }
  .message { padding: 4px; color: var(--secondary-text-color); }
  @media (prefers-reduced-motion: reduce) {
    .tag.live::before, .tile.active .dot, .spinner { animation: none; }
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
    this._frames = {}; // entity -> { url, t }: last frame of the live video
    this._onVisibility = () => {
      if (document.visibilityState === "hidden") this._stop();
      else this._autostart();
      this._syncMinis();
    };
    this._minis = {}; // entity -> live thumbnail player
  }

  static getStubConfig() {
    return {};
  }

  static getConfigElement() {
    return document.createElement("live-camera-card-editor");
  }

  setConfig(config) {
    this._config = { muted: true, player: "auto", mode: "webrtc,mse", ...(config || {}) };
    this._muted = this._config.muted !== false;
    this._built = false;
    if (this._hass) this._render();
  }

  set hass(hass) {
    const first = !this._hass;
    this._hass = hass;
    if (first || !this._built) this._render();
    else this._update();
    if (this._player) this._player.hass = hass;
    for (const el of Object.values(this._minis)) el.hass = hass;
  }

  getCardSize() {
    return 6;
  }

  getGridOptions() {
    return { columns: 12, min_columns: 6 };
  }

  connectedCallback() {
    document.addEventListener("visibilitychange", this._onVisibility);
    // A closed pop-up hides the card without removing it: stop when hidden,
    // start the first camera again when it is shown.
    this._io = new IntersectionObserver((entries) => {
      this._visible = entries.some((e) => e.isIntersecting);
      if (this._visible) this._autostart();
      else this._stop();
      this._syncMinis();
    });
    this._io.observe(this);
    // Keeps snapshot thumbnails fresh while the card is on screen.
    this._tick = setInterval(() => {
      if (this._visible && this._built) this._update();
    }, 10000);
  }

  disconnectedCallback() {
    document.removeEventListener("visibilitychange", this._onVisibility);
    if (this._io) this._io.disconnect();
    clearInterval(this._tick);
    this._visible = false;
    this._stop();
    this._syncMinis();
  }

  /** Start the opening camera (autoplay, else the first) if nothing plays. */
  _autostart() {
    if (!this._visible || this._active || document.visibilityState === "hidden") return;
    if (this._config.autoplay === false) return;
    const cam = this._previewCam(this._cameras());
    if (cam) this._play(cam.entity);
  }

  // ---------- data ----------

  _t(key) {
    const lang = (this._hass && this._hass.language) || "en";
    return (STRINGS[lang.slice(0, 2)] || STRINGS.en)[key];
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
    const out = { ptz: {} };
    const hass = this._hass;
    const reg = hass.entities || {};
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
    const cls = v < 15 ? "critical" : v < 30 ? "low" : "";
    return `<span class="bat ${cls}">${v}%</span>`;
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
    const s = this._state(cam.entity);
    const pic = s && s.attributes.entity_picture;
    if (!pic) return null;
    const li = this._state(cam.lastImage);
    // A frame grabbed from the live video is the newest picture we have,
    // unless the camera saved a newer image since (Neolink Local's last image).
    const frame = this._frames[cam.entity];
    if (frame && !(li && Date.parse(li.state) > frame.t)) return frame.url;
    if (/^(data|blob):/.test(pic)) return pic;
    let bust = "";
    if (li) bust = encodeURIComponent(li.state);
    else {
      // Plain cameras: a fresh snapshot every `thumbnail_refresh` seconds.
      const every = this._liveThumbs() ? 30 : Number(this._config.thumbnail_refresh ?? 30);
      if (every > 0) bust = String(Math.floor(Date.now() / (every * 1000)));
      // A button that changes the picture (privacy, light) was just pressed.
      if (this._bumped) bust += `-${this._bumped}`;
    }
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
      return;
    }
    const keep = this._player;
    this._layoutKey = null;
    this._clearMinis();
    root.innerHTML = `
      <style>${STYLE}</style>
      <ha-card><div class="body">
        <div class="viewer">
          <img class="still" alt="" hidden>
          <div class="player"></div>
          <div class="center"></div>
          <div class="slot top-left"></div><div class="slot top-center"></div><div class="slot top-right"></div>
          <div class="slot bottom-left"></div><div class="slot bottom-center"></div><div class="slot bottom-right"></div>
          <div class="tag glass"></div>
          <div class="ents"></div>
          <div class="pad" hidden>
            <button class="pbtn up" data-dir="up"><ha-icon icon="mdi:chevron-up"></ha-icon></button>
            <button class="pbtn left" data-dir="left"><ha-icon icon="mdi:chevron-left"></ha-icon></button>
            <button class="pbtn right" data-dir="right"><ha-icon icon="mdi:chevron-right"></ha-icon></button>
            <button class="pbtn down" data-dir="down"><ha-icon icon="mdi:chevron-down"></ha-icon></button>
          </div>
          <div class="pill glass"><span class="pname"></span></div>
          <div class="ctrls">
            <button class="btn glass ptz" title="PTZ"><ha-icon icon="mdi:arrow-all"></ha-icon></button>
            <button class="btn glass mute"><ha-icon></ha-icon></button>
            <button class="btn glass full" title="${this._t("fullscreen")}"><ha-icon icon="mdi:fullscreen"></ha-icon></button>
          </div>
        </div>
        <div class="strip"></div>
      </div></ha-card>`;
    const $ = (sel) => root.querySelector(sel);
    $(".mute").addEventListener("click", () => this._toggleMute());
    $(".full").addEventListener("click", () => this._fullscreen());
    $(".ptz").addEventListener("click", () => {
      this._padOpen = !this._padOpen;
      this._update();
    });
    for (const b of root.querySelectorAll(".pbtn")) {
      b.addEventListener("click", () => {
        const cam = this._cameras().find((c) => c.entity === this._active);
        const target = cam && cam.ptz && cam.ptz[b.dataset.dir];
        if (target) this._runControl(target);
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
        img.hidden = true;
        tile.querySelector(".placeholder").hidden = false;
      });
      tile.addEventListener("click", () => this._play(cam.entity));
      strip.appendChild(tile);
    }
    // Thumbnails per row: all on one row up to 3 cameras, then 2 per row.
    const n = cams.length;
    const auto = n <= 3 ? n : n === 4 ? 2 : 3;
    const cols = Math.min(4, Math.max(1, parseInt(this._config.columns, 10) || auto));
    this.style.setProperty("--lcc-columns", String(cols));
    this.toggleAttribute("dense", cols >= 3);
    this._built = true;
    this._camKey = cams.map((c) => c.entity).join(",");
    if (keep && this._active) {
      $(".player").appendChild(keep);
    }
    this._update();
    this._autostart();
  }

  _update() {
    const root = this.shadowRoot;
    const cams = this._cameras();
    if (cams.map((c) => c.entity).join(",") !== this._camKey) {
      this._render();
      return;
    }
    for (const cam of cams) {
      const tile = root.querySelector(`.tile[data-entity="${cam.entity}"]`);
      if (!tile) continue;
      const status = this._status(cam);
      tile.classList.toggle("active", cam.entity === this._active);
      tile.classList.toggle("unavailable", status === "na");
      tile.querySelector(".name").textContent = cam.name;
      const dot = tile.querySelector(".dot");
      dot.className = `dot ${status}`;
      dot.title = this._t(status === "on" ? "awake" : status === "off" ? "asleep" : "unavailable");
      tile.querySelector(".tbat").innerHTML = this._batteryHtml(cam);
      const url = this._thumbUrl(cam);
      const img = tile.querySelector("img");
      if (url && img.dataset.src !== url) {
        img.dataset.src = url;
        img.src = url;
      }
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
    const on = this._liveThumbs() && this._built && this._visible && document.visibilityState !== "hidden";
    const want = new Set();
    if (on) {
      for (const cam of this._cameras()) {
        if (cam.entity !== this._active && this._status(cam) !== "na") want.add(cam.entity);
      }
    }
    for (const id of Object.keys(this._minis)) {
      if (!want.has(id)) {
        this._dispose(this._minis[id]);
        delete this._minis[id];
      }
    }
    for (const id of want) {
      if (this._minis[id]) continue;
      const box = this.shadowRoot.querySelector(`.tile[data-entity="${id}"] .mini`);
      const el = this._createMini(id);
      if (!box || !el) continue;
      this._minis[id] = el;
      box.appendChild(el);
    }
  }

  _createMini(entity) {
    if (this._usesWebrtc()) {
      const el = document.createElement("webrtc-camera");
      el.setConfig({
        entity,
        mode: this._config.mode || "webrtc,mse",
        media: "video",
        muted: true,
        ui: false,
        background: false,
        style:
          "video {object-fit: cover; pointer-events: none;} video::-webkit-media-controls {display: none !important;}" +
          " .mode, .status, .controls, .header {display: none !important;}" +
          " ha-card {border-radius: 0 !important; box-shadow: none !important; border: none !important;" +
          " background: none !important;}",
      });
      el.hass = this._hass;
      return el;
    }
    // Without WebRTC Camera: Home Assistant's MJPEG stream of the camera.
    const s = this._state(entity);
    const pic = s && s.attributes.entity_picture;
    if (!pic || !pic.includes("/api/camera_proxy/")) return null;
    const img = document.createElement("img");
    img.alt = "";
    img.src = pic.replace("/api/camera_proxy/", "/api/camera_proxy_stream/");
    return img;
  }

  _clearMinis() {
    for (const el of Object.values(this._minis)) this._dispose(el);
    this._minis = {};
  }

  /** Camera that opens with the card: the autoplay one, else the first. */
  _previewCam(cams) {
    const id = this._config.autoplay;
    return (id && cams.find((c) => c.entity === id || c.name === id)) || cams[0];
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
      active || cams.find((c) => c.entity === this._last) || this._previewCam(cams);
    const viewer = root.querySelector(".viewer");
    const state = !active ? "stopped" : this._playing ? "playing" : "loading";
    viewer.className = `viewer ${state}`;
    root.querySelector(".pname").textContent = cam.name;
    const tag = root.querySelector(".tag");
    const status = this._status(cam);
    tag.className = `tag glass ${state === "playing" ? "live" : ""}`;
    tag.textContent =
      state === "playing"
        ? this._t("live")
        : state === "loading"
        ? this._t("loading")
        : this._t(status === "na" ? "unavailable" : "stopped");
    root.querySelector(".ctrls").hidden = state !== "playing";
    const ptz = active && this._hasPtz(active);
    root.querySelector(".ptz").hidden = !ptz;
    root.querySelector(".ptz").classList.toggle("on", !!(ptz && this._padOpen));
    const pad = root.querySelector(".pad");
    pad.hidden = !(ptz && this._padOpen && state === "playing");
    if (!pad.hidden)
      for (const b of pad.querySelectorAll(".pbtn")) b.hidden = !this._state(active.ptz[b.dataset.dir]);
    this._updateControls(cam);
    this._layout(cam);
    const mute = root.querySelector(".mute");
    mute.title = this._t("mute");
    mute.querySelector("ha-icon").setAttribute("icon", this._muted ? "mdi:volume-off" : "mdi:volume-high");
    // The still keeps exactly the video's frame (same box, same crop).
    const still = root.querySelector(".still");
    const url = this._thumbUrl(cam);
    if (url && still.dataset.src !== url) {
      still.dataset.src = url;
      still.src = url;
    } else if (!url) {
      still.hidden = true;
      still.dataset.src = "";
    }
    const center = root.querySelector(".center");
    if (center.dataset.state !== state) {
      center.dataset.state = state;
      center.innerHTML =
        state === "loading"
          ? `<div class="spinner"></div>`
          : state === "stopped"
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
    const p = this._config.player;
    if (p === "native") return false;
    if (p === "webrtc") return true;
    return !!customElements.get("webrtc-camera");
  }

  async _play(entity) {
    if (this._active === entity) return;
    this._stop();
    this._active = entity;
    this._last = entity;
    this._padOpen = false;
    this._playing = false;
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
        entity,
        // WebRTC Camera tries the modes in order: WebRTC where the browser
        // supports it (e.g. iPhone), else MSE (e.g. some Android browsers).
        mode: this._config.mode || "webrtc,mse",
        media: "video,audio",
        muted: this._muted,
        ui: false,
        background: false,
        // Hide WebRTC Camera's own UI: the card's toolbar is the only one.
        style:
          "video {object-fit: cover;} video::-webkit-media-controls {display: none !important;}" +
          " .mode, .status, .controls, .header {display: none !important;}" +
          " ha-card {border-radius: 0 !important; box-shadow: none !important; border: none !important;" +
          " background: none !important;}",
      });
      el.hass = this._hass;
      return el;
    }
    const helpers = await window.loadCardHelpers();
    const el = await helpers.createCardElement({
      type: "picture-entity",
      entity,
      camera_view: "live",
      show_name: false,
      show_state: false,
      tap_action: { action: "none" },
      hold_action: { action: "none" },
    });
    el.hass = this._hass;
    return el;
  }

  /** Find the <video> inside the player (it may sit in nested shadow roots). */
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
      const v = this._video(el);
      let playing = false;
      if (v) {
        // The player may turn its native controls back on (e.g. on reconnect).
        if (v.controls) v.controls = false;
        if (v.muted !== this._muted) v.muted = this._muted;
        playing = v.readyState >= 2 && !v.paused;
      }
      if (playing !== this._playing) {
        this._playing = playing;
        this._update();
      }
      if (playing && this._grabFrame(v)) this._update();
      setTimeout(check, playing ? 1500 : 300);
    };
    check();
  }

  /** Keep the playing camera's thumbnail live: a small frame of the video. */
  _grabFrame(v) {
    const entity = this._active;
    if (!entity || !v.videoWidth) return false;
    const last = this._frames[entity];
    if (last && Date.now() - last.t < 2500) return false;
    try {
      const w = 480;
      const h = Math.round((w * v.videoHeight) / v.videoWidth);
      const c = this._canvas || (this._canvas = document.createElement("canvas"));
      c.width = w;
      c.height = h;
      c.getContext("2d").drawImage(v, 0, 0, w, h);
      this._frames[entity] = { url: c.toDataURL("image/jpeg", 0.75), t: Date.now() };
      return true;
    } catch (e) {
      return false; // e.g. a cross-origin stream: keep the snapshot
    }
  }

  _toggleMute() {
    this._muted = !this._muted;
    const v = this._video(this._player);
    if (v) v.muted = this._muted;
    this._update();
  }

  _fullscreen() {
    const viewer = this.shadowRoot.querySelector(".viewer");
    if (document.fullscreenElement) {
      document.exitFullscreen();
    } else if (viewer.requestFullscreen) {
      viewer.requestFullscreen().catch(() => this._videoFullscreen());
    } else {
      this._videoFullscreen();
    }
  }

  _videoFullscreen() {
    const v = this._video(this._player);
    if (v && v.webkitEnterFullscreen) v.webkitEnterFullscreen();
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

  _stop() {
    this._token = (this._token || 0) + 1;
    if (document.fullscreenElement && this.shadowRoot.contains(document.fullscreenElement)) {
      document.exitFullscreen().catch(() => {});
    }
    this._dispose(this._player);
    this._player = null;
    this._playing = false;
    if (this._active !== null) {
      this._active = null;
      if (this._built) this._update();
    }
  }
}

const EDITOR_LABELS = {
  it: {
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
    help_battery: "Vuoto: trovata sul dispositivo",
    help_connected: "Vuoto: trovato sul dispositivo",
    help_charging: "Vuoto: trovato sul dispositivo",
    help_ptz_off: "Vuoto sotto: frecce trovate sul dispositivo",
    help_cameras: "Vuoto: tutte le telecamere",
    help_autoplay: "Vuoto: la prima",
    help_mode: "Automatico: WebRTC, se non disponibile MSE",
    help_player: "Automatico: WebRTC Camera se installata",
  },
  en: {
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
    help_battery: "Empty: found on the device",
    help_connected: "Empty: found on the device",
    help_charging: "Empty: found on the device",
    help_ptz_off: "Empty below: arrows found on the device",
    help_cameras: "Empty: every camera",
    help_autoplay: "Empty: the first one",
    help_mode: "Automatic: WebRTC, else MSE",
    help_player: "Automatic: WebRTC Camera if installed",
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
    return (EDITOR_LABELS[lang.slice(0, 2)] || EDITOR_LABELS.en)[key];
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

  /** One collapsible section per chosen camera. */
  _cameraSections() {
    const list = (this._config.cameras || []).map((x) => (typeof x === "string" ? { entity: x } : x));
    return list
      .filter((c) => c && c.entity)
      .map((c) => {
        const st = this._hass && this._hass.states[c.entity];
        const title = c.name || (st && st.attributes.friendly_name) || c.entity;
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
              ],
            },
            { name: "controls", selector: { entity: { multiple: true } } },
            // One icon field per chosen button (empty = the entity's own icon).
            ...(c.controls || [])
              .map((k) => (typeof k === "string" ? k : k && k.entity))
              .filter(Boolean)
              .map((e) => ({ name: `icon_${e}`, selector: { icon: {} } })),
            {
              type: "grid",
              name: "",
              schema: [
                { name: "battery", selector: { entity: { filter: { domain: "sensor" } } } },
                { name: "connected", selector: { entity: { filter: { domain: "binary_sensor" } } } },
                { name: "charging", selector: { entity: { filter: { domain: "binary_sensor" } } } },
              ],
            },
            { name: "ptz_off", selector: { boolean: {} } },
            ...(c.ptz === false
              ? []
              : [
                  {
                    type: "grid",
                    name: "",
                    schema: ["up", "down", "left", "right"].map((d) => ({
                      name: `ptz_${d}`,
                      selector: { entity: { filter: { domain: "button" } } },
                    })),
                  },
                ]),
          ],
        };
      });
  }

  _schema() {
    const filter = { domain: "camera" };
    return [
      { name: "cameras", selector: { entity: { multiple: true, filter } } },
      {
        type: "grid",
        name: "",
        schema: [
          { name: "autostart", selector: { boolean: {} } },
          { name: "muted", selector: { boolean: {} } },
        ],
      },
      ...(this._config.autoplay === false
        ? []
        : [{ name: "autoplay", selector: { entity: { filter } } }]),
      {
        type: "grid",
        name: "",
        schema: [
          { name: "live_thumbs", selector: { boolean: {} } },
          ...(String(this._config.thumbnail_refresh).toLowerCase() === "live"
            ? []
            : [
                {
                  name: "thumbnail_refresh",
                  selector: { number: { min: 0, max: 3600, step: 5, mode: "box", unit_of_measurement: "s" } },
                },
              ]),
          {
            name: "columns",
            selector: {
              select: {
                mode: "dropdown",
                options: ["auto", "1", "2", "3", "4"].map((v) => ({
                  value: v,
                  label: v === "auto" ? this._l("columns_auto") : v,
                })),
              },
            },
          },
          {
            name: "player",
            selector: {
              select: {
                mode: "dropdown",
                options: ["auto", "webrtc", "native"].map((v) => ({
                  value: v,
                  label: this._l(`player_${v}`),
                })),
              },
            },
          },
          {
            name: "mode",
            selector: {
              select: {
                mode: "dropdown",
                options: ["webrtc,mse", "mse", "webrtc", "mse,webrtc"].map((v) => ({
                  value: v,
                  label: this._l(`mode_${v}`),
                })),
              },
            },
          },
          { name: "live_position", selector: this._posSelector(false) },
          { name: "name_position", selector: this._posSelector(false) },
        ],
      },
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
      columns: parseInt(c.columns, 10) ? String(parseInt(c.columns, 10)) : "auto",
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
    const old = this._config;
    const byEntity = {};
    for (const x of old.cameras || []) {
      if (x && typeof x === "object" && x.entity) byEntity[x.entity] = x;
    }
    const config = { ...old, type: old.type || "custom:live-camera-card" };
    const cams = (value.cameras || []).map((id) => {
      const cam = { ...(byEntity[id] || {}), entity: id };
      const sec = value[`cam_${id}`];
      if (sec) {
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
        for (const k of ["battery", "connected", "charging"]) {
          if (sec[k]) cam[k] = sec[k];
          else delete cam[k];
        }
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

// Old name, from when the card shipped with Neolink Local: keeps existing
// dashboards working. Use `custom:live-camera-card` in new ones.
if (!customElements.get("neolink-camera-card")) {
  customElements.define("neolink-camera-card", class extends LiveCameraCard {});
}
