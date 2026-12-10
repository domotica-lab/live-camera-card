// Checks of the card in the real Home Assistant started by setup.sh.
// Run: node tests/real-ha/smoke.cjs   (copies the current card first)
// SHOTS=1 also saves screenshots in tests/real-ha/.work/.
const path = require("path");
const fs = require("fs");
const { chromium, devices } = require(require.resolve("playwright", { paths: [process.cwd(), __dirname, ...(process.env.NODE_PATH || "").split(":")] }));
const WORK = process.env.WORK || path.join(__dirname, ".work");
const B = "http://127.0.0.1:8123";
fs.copyFileSync(path.join(__dirname, "../../live-camera-card.js"), path.join(WORK, "config/www/live-camera-card.js"));
const tok = JSON.parse(fs.readFileSync(path.join(WORK, "tokens.json")));
const streams = async () => (await (await fetch("http://127.0.0.1:1984/api/streams")).json());
// Browser connections: go2rtc lists one under both "camera.x" and "x", and
// Home Assistant's own snapshots (ffmpeg, "Lavf") are not the card's.
const consumers = async () => {
  const seen = new Set();
  for (const v of Object.values(await streams()))
    for (const c of v.consumers || []) if (!/^Lavf/.test(c.user_agent || "")) seen.add(c.remote_addr || c.id);
  return seen.size;
};

let failed = 0;
const check = (name, ok, detail = "") => {
  console.log(`${ok ? "ok  " : "FAIL"} ${name}${detail ? " — " + detail : ""}`);
  if (!ok) failed++;
};

(async () => {
  const browser = await chromium.launch({ args: ["--autoplay-policy=no-user-gesture-required"] });
  const ctx = await browser.newContext({ ...devices["Pixel 7"] });
  await ctx.addInitScript(([t, B]) => {
    localStorage.setItem("hassTokens", JSON.stringify({ ...t, hassUrl: B, clientId: B + "/", expires: Date.now() + 1e9 }));
    window.findCard = () => {
      const walk = (n) => {
        if (!n) return null;
        if (n.tagName === "LIVE-CAMERA-CARD") return n;
        for (const c of [...(n.children || []), ...(n.shadowRoot ? [n.shadowRoot] : [])]) {
          const r = walk(c);
          if (r) return r;
        }
        return null;
      };
      return walk(document.body);
    };
  }, [tok, B]);
  const page = await ctx.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  const card = (fn, arg) =>
    page.evaluate(([src, a]) => new Function("c", "a", `return (${src})(c, a)`)(window.findCard(), a), [fn.toString(), arg]);
  const shot = (n) => process.env.SHOTS && page.screenshot({ path: path.join(WORK, n + ".png") });
  const waitFor = async (fn, ms) => {
    const t0 = Date.now();
    while (Date.now() - t0 < ms) {
      if (await card(fn).catch(() => false)) return Date.now() - t0;
      await page.waitForTimeout(50);
    }
    return null;
  };
  const live = (c) => c.shadowRoot.querySelector(".tag").textContent === "Live" && c.shadowRoot.querySelector(".viewer").classList.contains("started");

  // A previous run's connections linger in go2rtc for a few seconds.
  for (let i = 0; i < 60 && (await consumers()) > 0; i++) await new Promise((r) => setTimeout(r, 500));
  await page.goto(B + "/lovelace/cam");
  await page.waitForFunction(() => !!window.findCard(), null, { timeout: 30000 });
  const t = await waitFor(live, 15000);
  check("opens live", t !== null, `${t} ms`);
  const tm = await waitFor((c) => Object.values(c._minis).length === 2 && Object.values(c._minis).every((m) => m._lccOk), 15000);
  check("live thumbnails running", tm !== null, `${tm} ms`);
  await shot("open");
  const n0 = await consumers();
  check("one connection per camera", n0 === 3, String(n0));

  for (const i of [1, 2, 0]) {
    await card((c, i) => c.shadowRoot.querySelectorAll(".tile")[i].click(), i);
    const ts = await waitFor(live, 10000);
    check(`switch to tile ${i} is instant`, ts !== null && ts < 500, `${ts} ms`);
  }
  await page.waitForTimeout(2000);
  check("switching opened no connection", (await consumers()) === 3, String(await consumers()));
  await shot("switched");

  // Close the pop-up (the card is hidden): every video stops.
  await card((c) => {
    let n = c;
    while (n && n.tagName !== "HUI-CARD") n = n.parentNode || n.host;
    (n || c).style.display = "none";
  });
  await page.waitForTimeout(500);
  check("closed: no video left", await card((c) => !c._active && !Object.keys(c._minis).length && !c.shadowRoot.querySelector("webrtc-camera")));
  await page.waitForTimeout(12000);
  check("closed: go2rtc has let go of the cameras", (await consumers()) === 0, String(await consumers()));
  await card((c) => {
    let n = c;
    while (n && n.tagName !== "HUI-CARD") n = n.parentNode || n.host;
    (n || c).style.display = "";
  });
  check("reopened: pictures right away", await card((c) => [...c.shadowRoot.querySelectorAll(".tile img")].every((i) => !i.hidden && i.getAttribute("src"))));
  const tr = await waitFor(live, 15000);
  check("reopened: live again", tr !== null, `${tr} ms`);

  check("no errors in the page", errors.length === 0, errors.join(" | "));
  await browser.close();
  console.log(failed ? `\n${failed} check(s) failed` : "\nall checks passed");
  process.exit(failed ? 1 : 0);
})();
