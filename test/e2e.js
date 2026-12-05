// E2E on real YouTube with the unpacked extension, in a throwaway headless Chrome profile.
// Branded Chrome 137+ ignores --load-extension; puppeteer's installExtension still works.
// Run (PowerShell):
//   $env:PUPPETEER_CORE = (Resolve-Path ~\AppData\Local\npm-cache\_npx\*\node_modules\puppeteer-core)[0]
//   node test\e2e.js            # set $env:SHOTS = "<folder>" to also save screenshots
const puppeteer = require(process.env.PUPPETEER_CORE || "puppeteer-core");
const fs = require("fs");
const os = require("os");
const path = require("path");

const EXT = path.resolve(__dirname, "..");
const ZOO = "https://www.youtube.com/watch?v=jNQXAC9IVRw"; // "Me at the zoo", 19 s, no ads
const TEN = "https://www.youtube.com/watch?v=R6DiFlAXrS0"; // 10 s test video
const CHROME = process.env.CHROME || "C:/Program Files (x86)/Google/Chrome/Application/chrome.exe";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let failed = 0;
const check = (name, ok, extra = "") => {
  if (!ok) failed++;
  console.log(`${ok ? "PASS" : "FAIL"} ${name} ${extra}`);
};

const profile = fs.mkdtempSync(path.join(os.tmpdir(), "dopo-yt-e2e-"));
let browser, id, sw, cdp, UA;

async function launch() {
  browser = await puppeteer.launch({
    executablePath: CHROME,
    headless: true,
    enableExtensions: true,
    userDataDir: profile,
    args: ["--autoplay-policy=no-user-gesture-required", "--mute-audio"],
    defaultViewport: { width: 1280, height: 800 }, // Chrome Web Store screenshot size
  });
  UA = (await browser.userAgent()).replace("HeadlessChrome", "Chrome");
  cdp = await browser.target().createCDPSession();
}
let swTarget;
const findWorker = async () => {
  const old = swTarget;
  swTarget = await browser.waitForTarget((t) => t !== old && t.type() === "service_worker" && t.url().includes(id));
  sw = await swTarget.worker();
};
const open = async (url = ZOO) => {
  const p = await browser.newPage();
  await p.setUserAgent(UA);
  await p.goto(url, { waitUntil: "domcontentloaded" });
  await p.waitForSelector("#movie_player video");
  await ready(p);
  return p;
};
const ready = (p) => p.waitForFunction(() => document.getElementById("dopo-yt"));
// Waits up to 5 s for the panel to be shown (want = true) or hidden (want = false).
const shown = (p, want = true) =>
  p
    .waitForFunction((w) => { const u = document.getElementById("dopo-yt"); return !!u && !u.hidden === w; }, { timeout: 5000 }, want)
    .then(() => want, () => !want);
const clickIcon = (p) => cdp.send("Extensions.triggerAction", { id, targetId: p._tabId }); // tab target, not page
const openPanel = async (p) => { if (!(await p.$eval("#dopo-yt", (u) => !u.hidden))) await clickIcon(p); return shown(p); };
const tick = async (p, which, on) => {
  await p.bringToFront(); // background tabs render no frames, so a click there hangs
  await openPanel(p);
  const sel = `#dopo-yt label${which === "keep" ? ".sub" : ":not(.sub)"} input`;
  if ((await p.$eval(sel, (i) => i.checked)) !== on) await p.click(sel);
};
// Polls the toolbar badge of tab p for up to 5 s.
const badge = async (p, want) => {
  await p.bringToFront();
  let text;
  for (let i = 0; i < 20; i++, await sleep(250)) {
    text = await sw.evaluate(async () => {
      const [t] = await chrome.tabs.query({ active: true });
      return chrome.action.getBadgeText({ tabId: t.id });
    });
    if (text === want) return true;
  }
  console.log(`  (badge is "${text}", wanted "${want}")`);
  return false;
};
const shot = async (p, name, sel) =>
  process.env.SHOTS && (sel ? await p.$(sel) : p).screenshot({ path: path.join(process.env.SHOTS, name) });
// Never return video.play()'s promise from these: it can stay pending forever.
const vid = (p, fn) => p.$eval("#movie_player video", fn);
const closes = async (p, seek = true, ms = 10000) => {
  const closed = new Promise((r) => p.once("close", () => r(true)));
  await vid(p, seek ? (v) => { v.currentTime = v.duration - 1.5; v.play(); } : (v) => { v.play(); });
  return Promise.race([closed, sleep(ms).then(() => false)]);
};

(async () => {
  await launch();
  try {
    // 1. A tab that was already open when the extension got installed.
    const pre = await browser.newPage();
    await pre.setUserAgent(UA);
    await pre.goto(ZOO, { waitUntil: "domcontentloaded" });
    // A fresh profile's first YouTube visit reloads itself (&themeRefresh=1) ~2 s in: let it, or it races the install.
    await pre.waitForNavigation({ timeout: 5000 }).catch(() => {});
    await pre.waitForSelector("#movie_player video");
    id = await browser.installExtension(EXT);
    await findWorker();
    await ready(pre);
    await vid(pre, (v) => v.pause()); // or it ends by itself once the switch is ON, before step 5 uses this tab
    check("tab open before install: gets the panel, badge OFF", (await badge(pre, "OFF")) && (await openPanel(pre)));

    // 2. Reload the extension with the tab open (what you do after a code change), then tick.
    const oldWorker = swTarget;
    check("reload keeps the same extension id", (await browser.installExtension(EXT)) === id);
    swTarget = oldWorker;
    await findWorker();
    await shown(pre, false); // the fresh copy replaced the old panel
    await tick(pre, "all", true);
    check("after an extension reload: ticking turns this tab's badge ON", await badge(pre, "ON"));

    // 3. New tab inherits it; Hebrew (RTL) page keeps the panel readable.
    const a = await open(ZOO + "&hl=he");
    check("new tab starts ON", await badge(a, "ON"));
    await openPanel(a);
    await vid(a, (v) => { v.play(); });
    await sleep(3000);
    const look = await a.$eval("#dopo-yt", (u) => {
      const r = u.getBoundingClientRect();
      const [label, value] = [...u.querySelector("p").childNodes].map((n) => {
        const range = document.createRange();
        range.selectNodeContents(n);
        return range.getBoundingClientRect().x;
      });
      return { dir: getComputedStyle(u).direction, onScreen: r.left >= 0 && r.right <= innerWidth && r.top >= 56 && r.bottom <= innerHeight, labelLeft: label < value, times: [...u.querySelectorAll("b")].map((b) => b.textContent) };
    });
    check("panel on Hebrew page: LTR, on screen, times update", look.dir === "ltr" && look.onScreen && look.labelLeft && !look.times.includes("–"), JSON.stringify(look));
    await shot(a, "panel-he.png");
    await a.click("#dopo-yt header button");
    const hiddenByX = !(await shown(a, false));
    await clickIcon(a);
    const reopened = await shown(a);
    await clickIcon(a);
    check("✕ hides, icon toggles open and closed", hiddenByX && reopened && !(await shown(a, false)));

    // 4. One switch for every tab, live.
    await tick(a, "all", false);
    const offEverywhere = (await badge(a, "OFF")) && (await badge(pre, "OFF"));
    await tick(a, "all", true);
    check("switching it in one tab updates every tab's badge", offEverywhere && (await badge(pre, "ON")) && (await badge(a, "ON")));

    // 5. Per-tab exception.
    await tick(a, "keep", true);
    check("Keep this tab open: this tab OFF, others stay ON", (await badge(a, "OFF")) && (await badge(pre, "ON")));
    check("kept tab stays open when its video ends", !(await closes(a, true, 6000)));
    check("other tab still closes when its video ends", await closes(pre));

    // 6. Your 10 s test video, played from the start without seeking.
    const ten = await open(TEN);
    check("10 s test video: tab closes when it ends", await closes(ten, false, 60000));

    // 7. Closing a tab resumes the YouTube tab Chrome lands on.
    const c = await open();
    await vid(c, (v) => v.pause());
    await c.bringToFront();
    const d = await browser.newPage();
    await d.close();
    await sleep(1500);
    check("closing a tab resumes the YouTube tab Chrome lands on", !(await vid(c, (v) => v.paused)));

    // 8. Reaching a video by clicking a link inside YouTube (no page load).
    const s = await browser.newPage();
    await s.setUserAgent(UA);
    await s.goto("https://www.youtube.com/results?search_query=me+at+the+zoo&hl=en", { waitUntil: "domcontentloaded" });
    const link = "a[href^='/watch?v=jNQXAC9IVRw']";
    await s.waitForSelector(link);
    await s.$eval(link, (e) => e.click());
    await s.waitForFunction(() => location.pathname === "/watch" && document.querySelector("#movie_player video")?.duration > 0);
    check("video opened from search results: panel opens", await openPanel(s));
    check("video opened from search results: tab closes at end", await closes(s));

    // 9. Playlist: YouTube plays the next video by itself, so only the last one closes the tab.
    const pl = await open("https://www.youtube.com/watch_videos?video_ids=jNQXAC9IVRw,R6DiFlAXrS0");
    check("playlist page has list=", new URL(pl.url()).searchParams.has("list"), pl.url());
    const stayed = !(await closes(pl, true, 10000));
    const next = !pl.isClosed() && await pl
      .waitForFunction(() => new URLSearchParams(location.search).get("v") === "R6DiFlAXrS0" && document.querySelector("#movie_player video")?.duration > 0, { timeout: 10000 })
      .then(() => true, () => false);
    check("playlist: first video ends, tab stays and plays the next one", stayed && next, pl.isClosed() ? "(tab closed)" : pl.url());
    if (!pl.isClosed()) check("playlist: tab closes after the last video", await closes(pl, true, 15000));

    // README screenshots (assets/): English page, paused at 0:05 so the times are fixed.
    if (process.env.SHOTS) {
      const e = await open(ZOO + "&hl=en");
      await e.bringToFront();
      await openPanel(e);
      await vid(e, (v) => { v.pause(); v.currentTime = 5; });
      await sleep(1500);
      const clip = await e.evaluate(() => { // player + panel, without the recommendations column
        const [a, b] = ["#movie_player", "#dopo-yt"].map((s) => document.querySelector(s).getBoundingClientRect());
        const x = Math.min(a.left, b.left) - 8, y = Math.min(a.top, b.top) - 8;
        return { x, y, width: Math.max(a.right, b.right) + 8 - x, height: Math.max(a.bottom, b.bottom) + 8 - y };
      });
      await e.screenshot({ path: path.join(process.env.SHOTS, "screenshot.png"), clip });
      await shot(e, "ui.png", "#dopo-yt");
      await e.close();
    }

    // 10. Chrome restart keeps the setting.
    await browser.close();
    await launch();
    swTarget = null;
    id = await browser.installExtension(EXT);
    await findWorker();
    const r = await open();
    check("after a Chrome restart: still ON", await badge(r, "ON"));
  } finally {
    await browser.close();
    fs.rmSync(profile, { recursive: true, force: true });
  }
  process.exit(failed ? 1 : 0);
})().catch(async (e) => {
  console.error(e);
  await browser?.close();
  fs.rmSync(profile, { recursive: true, force: true });
  process.exit(1);
});
