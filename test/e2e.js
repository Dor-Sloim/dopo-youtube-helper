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
const CHROME = process.env.CHROME || "C:/Program Files (x86)/Google/Chrome/Application/chrome.exe";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let failed = 0;
const check = (name, ok, extra = "") => {
  if (!ok) failed++;
  console.log(`${ok ? "PASS" : "FAIL"} ${name} ${extra}`);
};

(async () => {
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), "dopo-yt-e2e-"));
  const browser = await puppeteer.launch({
    executablePath: CHROME,
    headless: true,
    enableExtensions: true,
    userDataDir: profile,
    args: ["--autoplay-policy=no-user-gesture-required", "--mute-audio"],
    defaultViewport: { width: 1400, height: 900 },
  });
  try {
    const UA = (await browser.userAgent()).replace("HeadlessChrome", "Chrome");
    const open = async (url = ZOO) => {
      const p = await browser.newPage();
      await p.setUserAgent(UA);
      await p.goto(url, { waitUntil: "domcontentloaded" });
      await p.waitForSelector("#movie_player video");
      return p;
    };
    const ready = (p) => p.waitForFunction(() => document.getElementById("dopo-yt"));
    // Waits up to 5 s for the panel to be shown (want = true) or hidden (want = false).
    const shown = (p, want = true) =>
      p
        .waitForFunction((w) => { const u = document.getElementById("dopo-yt"); return !!u && !u.hidden === w; }, { timeout: 5000 }, want)
        .then(() => want, () => !want);
    const shot = (p, name) => process.env.SHOTS && p.screenshot({ path: path.join(process.env.SHOTS, name) });
    // Never return video.play()'s promise from these: it can stay pending forever.
    const vid = (p, fn) => p.$eval("#movie_player video", fn);
    const toEnd = (p) => vid(p, (v) => { v.currentTime = v.duration - 1.5; v.play(); });
    const closesAtEnd = async (p) => {
      const closed = new Promise((r) => p.once("close", () => r(true)));
      await toEnd(p);
      return Promise.race([closed, sleep(10000).then(() => false)]);
    };

    // A tab that was already open when the extension got installed.
    const pre = await open();
    const id = await browser.installExtension(EXT);
    const sw = await (await browser.waitForTarget((t) => t.type() === "service_worker" && t.url().includes(id))).worker();
    const cdp = await browser.target().createCDPSession();
    const clickIcon = (p) => cdp.send("Extensions.triggerAction", { id, targetId: p._tabId }); // tab target, not page
    const badge = async (p, want) => {
      await p.bringToFront();
      for (let i = 0; i < 20; i++, await sleep(250)) {
        const text = await sw.evaluate(async () => {
          const [t] = await chrome.tabs.query({ active: true });
          return chrome.action.getBadgeText({ tabId: t.id });
        });
        if (text === want) return true;
      }
      return false;
    };
    await clickIcon(pre);
    check("toolbar icon opens the panel on a tab opened before install", await shown(pre));
    await pre.close();

    // Hebrew YouTube is RTL: the panel must stay LTR and on screen.
    const a = await open(ZOO + "&hl=he");
    await ready(a);
    check("panel hidden on load, badge OFF", !(await shown(a, false)) && (await badge(a, "OFF")));
    await clickIcon(a);
    await shown(a);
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
    check("icon opens panel: LTR on Hebrew page, on screen, times update", look.dir === "ltr" && look.onScreen && look.labelLeft && !look.times.includes("–"), JSON.stringify(look));
    await shot(a, "panel-he.png");
    await a.click("#dopo-yt header button");
    const hiddenByX = !(await shown(a, false));
    await clickIcon(a);
    const reopened = await shown(a);
    await clickIcon(a);
    check("✕ hides, icon toggles open and closed", hiddenByX && reopened && !(await shown(a, false)));

    await toEnd(a);
    await sleep(5000);
    check("unticked: tab stays open after the video ends", !a.isClosed());

    await clickIcon(a);
    await shown(a);
    await a.click("#dopo-yt label:not(.def) input");
    check("ticked: badge ON", await badge(a, "ON"));
    check("ticked: tab closes when the video ends", await closesAtEnd(a));

    const b = await open();
    await ready(b);
    check("fresh install: new tab starts unticked", !(await b.$eval("#dopo-yt label:not(.def) input", (i) => i.checked)));
    await clickIcon(b);
    await shown(b);
    await b.click("#dopo-yt .def input");
    await sleep(500);
    const c = await open();
    await ready(c);
    check("default ticked: next new tab starts ticked, badge ON", await badge(c, "ON"));

    await vid(c, (v) => v.pause());
    await c.bringToFront();
    const d = await browser.newPage();
    await d.close();
    await sleep(1500);
    check("closing a tab resumes the YouTube tab Chrome lands on", !(await vid(c, (v) => v.paused)));

    // Reaching a video by clicking a link inside YouTube (no page load).
    const s = await browser.newPage();
    await s.setUserAgent(UA);
    await s.goto("https://www.youtube.com/results?search_query=me+at+the+zoo&hl=en", { waitUntil: "domcontentloaded" });
    const link = "a[href^='/watch?v=jNQXAC9IVRw']";
    await s.waitForSelector(link);
    await s.$eval(link, (e) => e.click());
    await s.waitForFunction(() => location.pathname === "/watch" && document.querySelector("#movie_player video")?.duration > 0);
    await clickIcon(s);
    check("video opened from search results: panel works", await shown(s));
    await shot(s, "panel-en.png");
    check("video opened from search results: tab closes at end", await closesAtEnd(s));
  } finally {
    await browser.close();
    fs.rmSync(profile, { recursive: true, force: true });
  }
  process.exit(failed ? 1 : 0);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
