// End-to-end checks of the card in a real browser, against a stand-in
// Home Assistant (tests/harness.html). Run: node tests/e2e.mjs
import { createRequire } from "node:module";
import { fileURLToPath, pathToFileURL } from "node:url";
import path from "node:path";

// require() so a globally installed Playwright (NODE_PATH) works too.
const { chromium } = createRequire(import.meta.url)("playwright");
const here = path.dirname(fileURLToPath(import.meta.url));
const url = pathToFileURL(path.join(here, "harness.html")).href;
const CAMS = ["camera.portone", "camera.giardino", "camera.tapo_hd_stream"];

let failed = 0;
const check = (name, ok, detail = "") => {
  console.log(`${ok ? "ok  " : "FAIL"} ${name}${detail ? " — " + detail : ""}`);
  if (!ok) failed++;
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 480, height: 900 } });
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
const card = (fn, arg) =>
  page.evaluate(
    ([src, a]) => new Function("card", "a", `return (${src})(card, a)`)(document.querySelector("live-camera-card"), a),
    [fn.toString(), arg]
  );
const mount = async (config, wait = 1500) => {
  await page.evaluate((c) => window.mount(c), config);
  await sleep(wait);
};

await page.goto(url);

// Autoplay, tiles, layout
await mount({ cameras: CAMS });
check("plays the first camera", (await card((c) => c._active)) === "camera.portone");
check("big video shown once running", await card((c) => getComputedStyle(c.shadowRoot.querySelector(".player")).opacity === "1"));
check("shows LIVE", (await card((c) => c.shadowRoot.querySelector(".tag").textContent)) === "Live");
check("one tile per camera", (await card((c) => c.shadowRoot.querySelectorAll(".tile").length)) === 3);
const box = await card((c) => {
  const r = (e) => e.getBoundingClientRect();
  const h = r(c), s = r(c.shadowRoot.querySelector(".strip"));
  return { hl: h.left, hr: h.right, sl: s.left, sr: s.right };
});
check("thumbnails stay inside the card", box.sl >= box.hl - 0.5 && box.sr <= box.hr + 0.5, JSON.stringify(box));
check(
  "status dot on every tile, red on the one on screen",
  await card((c) => [...c.shadowRoot.querySelectorAll(".tile .dot")].every((x) => !x.hidden) &&
    getComputedStyle(c.shadowRoot.querySelector(".tile.active .dot")).animationName === "blink")
);
check("charging bolt on the battery", await card((c) => c.shadowRoot.querySelector(".tbat").innerHTML.includes("lightning")));

// Switching: one stream at a time
await page.evaluate(() => (window.OPENED = []));
await card((c) => c.shadowRoot.querySelectorAll(".tile")[1].click());
await sleep(1200);
check("tap switches camera", (await card((c) => c._active)) === "camera.giardino");
check("only one player", (await card((c) => c.shadowRoot.querySelectorAll(".player > *").length)) === 1);

// Motion is not shown (removed in 1.7.0)
await page.evaluate(() => window.setState("binary_sensor.tapo_motion", "on"));
await sleep(100);
check("motion does not change the tile", await card((c) => !c.shadowRoot.querySelector(".tile.motion")));
await page.evaluate(() => window.setState("binary_sensor.tapo_motion", "off"));

// PTZ: hold to move, positions
await card((c) => c.shadowRoot.querySelectorAll(".tile")[2].click());
await sleep(1200);
await card((c) => c.shadowRoot.querySelector(".ptz").click());
await sleep(100);
await page.evaluate(() => (window.CALLS = []));
const arrow = await page.evaluateHandle(() => document.querySelector("live-camera-card").shadowRoot.querySelector(".pbtn.right"));
const ab = await arrow.boundingBox();
await page.mouse.move(ab.x + 5, ab.y + 5);
await page.mouse.down();
await sleep(1300);
await page.mouse.up();
const presses = await page.evaluate(() => window.CALLS.filter((c) => c.includes("move_right")).length);
check("holding an arrow keeps moving", presses >= 3, `${presses} presses`);
check(
  "no presets, PiP, recordings or more menu",
  await card((c) => [".pbtn.home", ".plist", ".pip", ".rec", ".more", ".extra"].every((s) => !c.shadowRoot.querySelector(s)))
);
check("photo button right on the video", await card((c) => !!c.shadowRoot.querySelector(".ctrls .snap:not([hidden])")));

// Zoom with the mouse wheel; no swipe
const vb = await card((c) => {
  const r = c.shadowRoot.querySelector(".viewer").getBoundingClientRect();
  return { x: r.x, y: r.y, w: r.width, h: r.height };
});
await page.mouse.move(vb.x + 100, vb.y + 60);
await page.mouse.wheel(0, -400);
await sleep(100);
check("wheel zooms in", (await card((c) => c._zoom.z)) > 1.2);
const zm = await card((c) => c._zoom);
check(
  "wheel keeps the point under the mouse",
  Math.abs(zm.x - (100 - 100 * zm.z)) < 1 && Math.abs(zm.y - (60 - 60 * zm.z)) < 1,
  JSON.stringify(zm)
);
await sleep(400);
check("zoomed video keeps playing", await card((c) => {
  const v = c._video(c._player);
  return !!v && !v.paused && c._zoom.z > 1.5;
}));
check(
  "WebRTC Camera's own zoom is off",
  await page.evaluate(() =>
    [...document.querySelector("live-camera-card").shadowRoot.querySelectorAll("webrtc-camera")].every(
      (el) => el.c && el.c.digital_ptz === false
    )
  )
);
await page.mouse.wheel(0, 3000);
await sleep(100);
check("wheel zooms back out", (await card((c) => c._zoom.z)) === 1);
const before = await card((c) => c._active);
await page.mouse.move(vb.x + vb.w - 40, vb.y + 60);
await page.mouse.down();
await page.mouse.move(vb.x + 40, vb.y + 60, { steps: 5 });
await page.mouse.up();
await sleep(300);
check("dragging sideways does not change camera", (await card((c) => c._active)) === before);

// Touches on a zoomed video stay in the card (pop-ups close on a swipe down)
{
  const tctx = await browser.newContext({ viewport: { width: 480, height: 900 }, hasTouch: true });
  const tp = await tctx.newPage();
  tp.on("pageerror", (e) => errors.push(e.message));
  await tp.goto(url);
  await tp.evaluate(() => window.mount({ cameras: ["camera.portone", "camera.giardino"] }));
  await sleep(1200);
  await tp.evaluate(() => {
    window.LEAKED = 0;
    document.addEventListener("touchmove", () => window.LEAKED++);
  });
  const r = await tp.evaluate(() => {
    const b = document.querySelector("live-camera-card").shadowRoot.querySelector(".viewer").getBoundingClientRect();
    return { x: b.x + b.width / 2, y: b.y + b.height / 2 };
  });
  const cdp = await tctx.newCDPSession(tp);
  const pts = (d, dy = 0) => [{ x: r.x - d, y: r.y + dy, id: 1 }, { x: r.x + d, y: r.y + dy, id: 2 }];
  await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: pts(20) });
  for (let d = 25; d <= 70; d += 5) await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: pts(d) });
  await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  const z = await tp.evaluate(() => document.querySelector("live-camera-card")._zoom.z);
  check("pinch zooms in", z > 1.5, String(z));
  // One finger dragging the zoomed picture down: like the swipe that closes a pop-up.
  await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: r.x, y: r.y - 40, id: 3 }] });
  for (let dy = -30; dy <= 60; dy += 10)
    await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: r.x, y: r.y + dy, id: 3 }] });
  await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  check("zoom touches don't reach the page", (await tp.evaluate(() => window.LEAKED)) === 0, String(await tp.evaluate(() => window.LEAKED)));
  await tctx.close();
}

// Back from another app while Home Assistant is still reconnecting
await mount({ cameras: CAMS });
await card((c) => c.shadowRoot.querySelectorAll(".tile")[1].click());
await sleep(1200);
await page.evaluate(() => window.setHidden(true));
check("hidden page stops the video", (await card((c) => c._active)) === null);
await page.evaluate(() => {
  window.connection.connected = false;
  window.OPENED = [];
  window.setHidden(false);
});
await sleep(500);
check(
  "waits for the connection",
  (await page.evaluate(() => window.OPENED.length)) === 0 &&
    (await card((c) => c.shadowRoot.querySelector(".tag").textContent)) === "Reconnecting…"
);
await page.evaluate(() => {
  window.connection.connected = true;
  window.connection.fire("ready");
});
await sleep(1200);
check("then plays the same camera", (await card((c) => c._active)) === "camera.giardino" && (await card((c) => c._playing)));

// A stuck first attempt is retried by itself
await page.evaluate(() => (window.DEAD = ["portone"]));
await mount({ cameras: CAMS, connect_timeout: 6 }, 800);
await page.evaluate(() => (window.DEAD = []));
await sleep(3500);
check("retries a stuck stream", (await card((c) => c._playing)) === true);

// Unreachable camera
await page.evaluate(() => (window.DEAD = ["giardino"]));
await mount({ cameras: CAMS, autoplay: "camera.giardino", connect_timeout: 3 }, 4500);
check("unreachable camera says so", (await card((c) => c.shadowRoot.querySelector(".tag").textContent)) === "Unreachable");
await page.evaluate(() => (window.DEAD = []));

// The address no longer picks the camera
await page.goto(url + "?camera=tapo_hd_stream");
await mount({ cameras: CAMS });
check("?camera= is ignored", (await card((c) => c._active)) === "camera.portone");

// Live thumbnails play the camera's own stream, even when an SD stream exists
await page.goto(url);
await page.evaluate(() => (window.OPENED = []));
await mount({ cameras: CAMS, thumbnail_refresh: "live" }, 2000);
{
  const o = await page.evaluate(() => window.OPENED);
  check("live thumbnail uses the camera's own stream", o.includes("camera.tapo_hd_stream") && !o.includes("camera.tapo_sd_stream"), o.join(","));
}
await page.evaluate(() => (window.OPENED = []));
await card((c) => c.shadowRoot.querySelectorAll(".tile")[2].click());
await sleep(300);
check("tapping a Tapo thumbnail: live at once, no new connection", await card((c) => c._active === "camera.tapo_hd_stream" &&
  c.shadowRoot.querySelector(".tag").textContent === "Live") && (await page.evaluate(() => window.OPENED)).length === 0);

// A camera with `stream`: WebRTC Camera plays that go2rtc stream by name
await mount({ cameras: [{ entity: "camera.portone", stream: "portone_g2r" }, "camera.giardino"], thumbnail_refresh: "live" }, 1500);
check("stream: the go2rtc stream by name for the big video and the thumbnail", await card((c) => {
  const big = c._player.c;
  const mini = Object.values(c._minis)[0];
  return big.url === "portone_g2r" && !big.entity && mini && mini.c.entity === "camera.giardino" &&
    c._webrtcSource("camera.giardino").entity === "camera.giardino";
}));
await card((c) => c._play("camera.giardino"));
await sleep(800);
check("stream: its thumbnail plays the same go2rtc stream", await card((c) => {
  const m = c._minis["camera.portone"];
  return m && m.c.url === "portone_g2r" && !m.c.entity;
}));
await mount({ cameras: CAMS, thumbnail_refresh: "live" }, 2000);

// The phone's own play/pause button never shows on a thumbnail
check("WebRTC Camera with its UI on (it then turns the phone's controls off), hidden", await card((c) =>
  Object.values(c._minis).every((el) => el.c && el.c.ui === true && /\.ui[ ,{]/.test(el.c.style)) &&
  c._player.c && c._player.c.ui === true));
await card((c) => {
  for (const el of Object.values(c._minis)) {
    const v = c._video(el);
    v.controls = true;
    v.pause();
  }
});
await sleep(1600);
check("thumbnail: no play/pause button, a paused one plays again", await card((c) =>
  Object.values(c._minis).every((el) => { const v = c._video(el); return v && !v.controls && !v.paused; })));

// A live thumbnail that never starts goes back to the snapshot, without Safari's "?"
await page.evaluate(() => (window.DEAD = ["tapo_hd_stream"]));
await mount({ cameras: CAMS, thumbnail_refresh: "live" }, 2500);
check("a live thumbnail that hasn't started stays invisible", await card((c) => {
  const el = c._minis["camera.tapo_hd_stream"];
  return !!el && getComputedStyle(el).opacity === "0";
}));
check("a running live thumbnail is shown", await card((c) => {
  const el = c._minis["camera.giardino"];
  return !!el && getComputedStyle(el).opacity === "1";
}));
await sleep(14500);
check("stuck live thumbnail falls back to the snapshot", await card((c) => !c._minis["camera.tapo_hd_stream"] && !!c._minis["camera.giardino"]));
await page.evaluate(() => (window.DEAD = []));

// A camera that sends a still picture: reopened twice at most, then shown as it is
await page.evaluate(() => (window.STILL = ["tapo_hd_stream"]));
await page.evaluate(() => (window.OPENED = []));
await mount({ cameras: CAMS, autoplay: "camera.tapo_hd_stream" }, 1000);
await sleep(38000);
const opens = (await page.evaluate(() => window.OPENED)).filter((e) => e === "camera.tapo_hd_stream").length;
check("still picture: no endless reconnecting", opens <= 3 && (await card((c) => c.shadowRoot.querySelector(".tag").textContent)) === "Live",
  `${opens} opens, tag=${await card((c) => c.shadowRoot.querySelector(".tag").textContent)}`);
await page.evaluate(() => (window.STILL = []));

// A live thumbnail that froze after playing is opened again, its last frame kept
await mount({ cameras: CAMS, thumbnail_refresh: "live" }, 2500);
await sleep(1500);
await card((c) => {
  const v = c._video(c._minis["camera.giardino"]);
  Object.defineProperty(v, "currentTime", { get: () => 1, configurable: true });
});
const firstMini = await card((c) => c._minis["camera.giardino"]._lccStart);
await page.evaluate(() => (window.OPENED = []));
await sleep(22000);
check("frozen live thumbnail is reopened", (await page.evaluate(() => window.OPENED)).includes("camera.giardino") &&
  (await card((c) => !!c._minis["camera.giardino"] && c._minis["camera.giardino"]._lccStart)) !== firstMini);
check("last frame of a live thumbnail kept", await card((c) => !!c._frames["camera.giardino"]));

// Last frames are kept on the device: a reopened page has a picture straight away
await mount({ cameras: CAMS }, 3500);
await page.reload();
await mount({ cameras: CAMS, autoplay: false }, 300);
check("last frames survive a reload", await card((c) => !!(c._frames["camera.portone"] && c._frames["camera.portone"].url.startsWith("data:image/jpeg"))));

// A lighter stream set by hand: it shows at once while the full one loads
const SUBCAMS = [...CAMS.slice(0, 2), { entity: "camera.tapo_hd_stream", thumbnail_entity: "camera.tapo_sd_stream" }];
await mount({ cameras: SUBCAMS, thumbnail_refresh: "live" }, 3500);
await page.evaluate(() => (window.SLOW = { tapo_hd_stream: 3000 }));
await card((c) => c.shadowRoot.querySelectorAll(".tile")[2].click());
await sleep(400);
check("live thumbnail moves up at once", await card((c) => {
  const p = c.shadowRoot.querySelector(".preview > *");
  const v = p && c._video(p);
  return !!v && !v.paused && v.readyState >= 2 && c.shadowRoot.querySelector(".tag").textContent === "Live";
}));
await sleep(3500);
check("then the full stream takes over", await card((c) => !c.shadowRoot.querySelector(".preview > *") && c._playing && c._active === "camera.tapo_hd_stream"));
await page.evaluate(() => (window.SLOW = {}));

// Live thumbnails on the camera's own stream: switching swaps the videos, nothing reconnects
await mount({ cameras: CAMS, thumbnail_refresh: "live" }, 3500);
await page.evaluate(() => (window.OPENED = []));
await card((c) => c.shadowRoot.querySelectorAll(".tile")[1].click());
await sleep(1200);
check("swap: tapped camera plays at once", await card((c) => c._active === "camera.giardino" && c._playing &&
  c.shadowRoot.querySelector(".viewer").classList.contains("started")));
check("swap: previous video becomes its thumbnail", await card((c) => {
  const m = c._minis["camera.portone"];
  return !!m && m.parentNode.closest(".tile").dataset.entity === "camera.portone" && c._video(m).muted;
}));
await sleep(2000);
check("swap: no new connection", (await page.evaluate(() => window.OPENED)).length === 0, JSON.stringify(await page.evaluate(() => window.OPENED)));
check("swap: one big video", await card((c) => c.shadowRoot.querySelectorAll(".player > *").length === 1));

// WebRTC Camera installed but its go2rtc doesn't know the streams: Home Assistant's player takes over
await page.evaluate(() => { window.NOTFOUND = true; window.NATIVE = []; });
await mount({ cameras: CAMS, thumbnail_refresh: "live" }, 4000);
check("stream not found: Home Assistant's player takes over", await card((c) =>
  c._noWebrtc && c._player && c._player.tagName !== "WEBRTC-CAMERA" && c.shadowRoot.querySelector(".tag").textContent === "Live"));
check("stream not found: live thumbnails with Home Assistant's player", await card((c) =>
  Object.values(c._minis).length === 2 && Object.values(c._minis).every((m) => m.tagName !== "WEBRTC-CAMERA" && m._lccOk)));
await card((c) => c.shadowRoot.querySelectorAll(".tile")[1].click());
await sleep(1500);
check("stream not found: switching still works", await card((c) => c._active === "camera.giardino" && c.shadowRoot.querySelector(".tag").textContent === "Live"));
await page.evaluate(() => { window.NOTFOUND = false; });

// PC: Home Assistant's own camera player, full screen
await page.evaluate(() => {
  if (!customElements.get("ha-camera-stream")) customElements.define("ha-camera-stream", class extends HTMLElement {});
});
await mount({ cameras: CAMS }, 1500);
check("PC full screen: the card itself, as it is, goes full screen", await card(async (c) => {
  let asked = null;
  const body = c.shadowRoot.querySelector(".body");
  const orig = HTMLElement.prototype.requestFullscreen;
  HTMLElement.prototype.requestFullscreen = function () { asked = this; return Promise.resolve(); };
  let opened = false;
  const on = () => { opened = true; };
  window.addEventListener("hass-more-info", on);
  c.shadowRoot.querySelector(".full").click();
  HTMLElement.prototype.requestFullscreen = orig;
  window.removeEventListener("hass-more-info", on);
  await new Promise((r) => setTimeout(r, 300));
  return asked === body && !opened && !c._fsVideo && c._video(c._player).controls === false;
}));

// iPhone: the phone's own player
await mount({ cameras: CAMS }, 1500);
check("iPhone full screen: the phone's own player", await card((c) => {
  const v = c._video(c._player);
  v.requestFullscreen = undefined;
  c.shadowRoot.querySelector(".body").requestFullscreen = undefined;
  let native = false;
  v.webkitEnterFullscreen = () => { native = true; };
  c.shadowRoot.querySelector(".full").click();
  return native && !c._coverFs;
}));

// Full screen where neither works: the card covers the screen
const vp = page.viewportSize();
await page.setViewportSize({ width: 1200, height: 800 });
await mount({ cameras: CAMS }, 1500);
await card((c) => {
  c._video(c._player).requestFullscreen = undefined;
  c.shadowRoot.querySelector(".body").requestFullscreen = undefined;
  c.shadowRoot.querySelector(".full").click();
});
await sleep(300);
check("iPhone full screen: the card covers the screen", await card((c) => {
  const r = c.shadowRoot.querySelector(".body").getBoundingClientRect();
  return c._coverFs && r.top <= 0 && r.left <= 0 && r.width >= innerWidth - 1 && r.height >= innerHeight - 1;
}));
check("full screen: only the selected camera, no thumbnails", await card((c) => {
  const v = c.shadowRoot.querySelector(".viewer").getBoundingClientRect();
  return getComputedStyle(c.shadowRoot.querySelector(".strip")).display === "none" && v.height >= innerHeight - 1 && v.width >= innerWidth - 1;
}));
await card((c) => c._play("camera.giardino"));
await sleep(800);
check("full screen: a reconnect or camera change stays full screen", await card((c) => c._coverFs && c._active === "camera.giardino"));
await card((c) => c.shadowRoot.querySelector(".full").click());
await sleep(200);
check("full screen: the button closes it", await card((c) => !c._coverFs && !c.shadowRoot.querySelector(".body.fs")));
// Phone upright: the selected camera alone, as wide as the screen
await page.setViewportSize({ width: 390, height: 844 });
await mount({ cameras: CAMS }, 1500);
await card((c) => {
  c._video(c._player).requestFullscreen = undefined;
  c.shadowRoot.querySelector(".body").requestFullscreen = undefined;
  c.shadowRoot.querySelector(".full").click();
});
await sleep(300);
check("upright full screen: only the selected camera, whole screen", await card((c) => {
  const v = c.shadowRoot.querySelector(".viewer").getBoundingClientRect();
  return getComputedStyle(c.shadowRoot.querySelector(".strip")).display === "none" && v.width >= innerWidth - 1 && v.height >= innerHeight - 1;
}));
await card((c) => c.shadowRoot.querySelector(".full").click());
await page.setViewportSize(vp);

// A last row that isn't full sits in the middle
await mount({ cameras: [...CAMS, "camera.tapo_sd_stream"], columns: 3, thumbnail_refresh: "photo" }, 1000);
check("last row of thumbnails centred, same size as the others", await card((c) => {
  const strip = c.shadowRoot.querySelector(".strip").getBoundingClientRect();
  const t = [...c.shadowRoot.querySelectorAll(".strip .tile")].map((x) => x.getBoundingClientRect());
  const last = t[3];
  const mid = (last.left + last.right) / 2, smid = (strip.left + strip.right) / 2;
  return t[0].top === t[2].top && last.top > t[0].top && Math.abs(mid - smid) < 1.5 && Math.abs(last.width - t[0].width) < 0.5 &&
    Math.abs(t[0].left - strip.left) < 0.5 && Math.abs(t[2].right - strip.right) < 0.5;
}));

// Only the video, no thumbnails
await page.evaluate(() => (window.OPENED = []));
await mount({ cameras: CAMS, thumbnails: false, thumbnail_refresh: "live" }, 1500);
check(
  "thumbnails: false shows only the video",
  await card((c) => getComputedStyle(c.shadowRoot.querySelector(".strip")).display === "none" && c._active === "camera.portone")
);
check("no live thumbnails opened", (await page.evaluate(() => window.OPENED)).length === 1, JSON.stringify(await page.evaluate(() => window.OPENED)));
check("battery next to the name", await card((c) => /%/.test(c.shadowRoot.querySelector(".pbat").textContent)));
await mount({ cameras: ["camera.giardino"] });
check("a single camera hides the thumbnails", await card((c) => getComputedStyle(c.shadowRoot.querySelector(".strip")).display === "none"));
await mount({ cameras: CAMS });
check("thumbnails shown by default", await card((c) => getComputedStyle(c.shadowRoot.querySelector(".strip")).display !== "none" && c.shadowRoot.querySelector(".pbat").textContent === ""));

// Visual editor round trip
const cfg = await page.evaluate(() => {
  const ed = document.createElement("live-camera-card-editor");
  ed.setConfig({ cameras: ["camera.tapo_hd_stream"], motion_switch: true, accent_color: "#f00" });
  ed._schema();
  const v = ed._formData();
  v.connect_timeout = 45;
  v.thumbnails = false;
  v.sec_thumbs = { thumbnail_layout: "row" }; // older Home Assistant: nested section
  v["cam_camera.tapo_hd_stream"] = { ...v["cam_camera.tapo_hd_stream"], live_thumbnail: "photo", talk: true, sub_sensors: { battery: "sensor.tapo_battery" } };
  let out = null;
  ed.addEventListener("config-changed", (e) => (out = e.detail.config));
  ed._changed(v);
  return out;
});
check(
  "editor writes the options",
  cfg && cfg.connect_timeout === 45 && cfg.thumbnails === false && cfg.thumbnail_layout === "row" &&
    !("motion_switch" in cfg) && !("accent_color" in cfg) && !("sec_thumbs" in cfg) &&
    cfg.cameras[0].live_thumbnail === false && cfg.cameras[0].talk === true &&
    cfg.cameras[0].battery === "sensor.tapo_battery" && !("sub_sensors" in cfg.cameras[0]),
  JSON.stringify(cfg)
);

check("no errors in the page", errors.length === 0, errors.join(" | "));
await browser.close();
if (failed) {
  console.log(`\n${failed} check(s) failed`);
  process.exit(1);
}
console.log("\nall checks passed");
