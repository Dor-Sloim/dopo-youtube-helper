// E2E on real YouTube with the unpacked extension, in a throwaway headless Chrome profile.
// Branded Chrome 137+ ignores --load-extension; puppeteer's enableExtensions still works.
// Run (PowerShell):
//   $env:PUPPETEER_CORE = (Resolve-Path ~\AppData\Local\npm-cache\_npx\*\node_modules\puppeteer-core)[0]
//   node test\e2e.js
const puppeteer = require(process.env.PUPPETEER_CORE || "puppeteer-core");
const fs = require("fs");
const os = require("os");
const path = require("path");

const EXT = path.resolve(__dirname, "..");
const URL = "https://www.youtube.com/watch?v=jNQXAC9IVRw"; // "Me at the zoo", 19 s, no ads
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
    enableExtensions: [EXT],
    userDataDir: profile,
    args: ["--autoplay-policy=no-user-gesture-required", "--mute-audio"],
    defaultViewport: { width: 1400, height: 900 },
  });
  try {
    const UA = (await browser.userAgent()).replace("HeadlessChrome", "Chrome");
    const open = async () => {
      const p = await browser.newPage();
      await p.setUserAgent(UA);
      await p.goto(URL, { waitUntil: "domcontentloaded" });
      await p.waitForSelector("#dopo-yt");
      await p.waitForSelector("#movie_player video");
      return p;
    };
    // Never return video.play()'s promise from here: it can stay pending forever.
    const vid = (p, fn) => p.$eval("#movie_player video", fn);
    const toEnd = (p) => vid(p, (v) => { v.currentTime = v.duration - 1.5; v.play(); });
    const isOpen = (p) => p.$eval("#dopo-yt", (u) => u.classList.contains("open"));

    const a = await open();
    const pill = await a.$eval("#dopo-yt .pill", (e) => e.getBoundingClientRect().toJSON());
    check("starts collapsed, pill on screen", !(await isOpen(a)) && pill.width > 20 && pill.bottom <= 900);

    await a.click("#dopo-yt .pill");
    await vid(a, (v) => { v.play(); });
    await sleep(3000);
    const times = await a.$$eval("#dopo-yt b", (bs) => bs.map((b) => b.textContent));
    check("pill opens panel, times update", (await isOpen(a)) && !times.includes("–"), times.join(" / "));

    await a.click("#dopo-yt header button");
    check("hide button collapses", !(await isOpen(a)));

    await toEnd(a);
    await sleep(5000);
    check("unticked: tab stays open after the video ends", !a.isClosed());

    await a.click("#dopo-yt .pill");
    await a.click("#dopo-yt label:not(.def) input");
    await a.click("#dopo-yt header button");
    const dot = await a.$eval("#dopo-yt .pill", (e) => getComputedStyle(e, "::after").content);
    check("ticked: red dot on the pill", dot.includes("●"));
    const closed = new Promise((r) => a.once("close", () => r(true)));
    await toEnd(a);
    check("ticked: tab closes when the video ends", await Promise.race([closed, sleep(10000).then(() => false)]));

    const b = await open();
    check("fresh install: new tab starts unticked", !(await b.$eval("#dopo-yt label:not(.def) input", (i) => i.checked)));
    await b.click("#dopo-yt .pill");
    await b.click("#dopo-yt .def input");
    await sleep(500);
    const c = await open();
    check("default ticked: next new tab starts ticked", await c.$eval("#dopo-yt label:not(.def) input", (i) => i.checked));

    await vid(c, (v) => v.pause());
    await c.bringToFront();
    const d = await browser.newPage();
    await d.close();
    await sleep(1500);
    check("closing a tab resumes the YouTube tab Chrome lands on", !(await vid(c, (v) => v.paused)));
  } finally {
    await browser.close();
    fs.rmSync(profile, { recursive: true, force: true });
  }
  process.exit(failed ? 1 : 0);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
