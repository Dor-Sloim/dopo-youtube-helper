// Panel in the bottom-left corner: a small "Dopo" pill, click it to open.
// Red dot on the pill = this tab closes when the video ends.

const fmt = (s) =>
  isFinite(s)
    ? [s / 3600, (s % 3600) / 60, s % 60]
        .map((v) => String(Math.floor(v)).padStart(2, "0"))
        .join(":")
        .replace(/^00:/, "")
    : "–";

function el(tag, props, ...kids) {
  const e = Object.assign(document.createElement(tag), props);
  e.append(...kids);
  return e;
}

const len = el("b", {}, "–");
const now = el("b", {}, "–");
const bar = el("progress", { max: 1, value: 0 });
const closeBox = el("input", { type: "checkbox" }); // this tab only
const defBox = el("input", { type: "checkbox" }); // saved default for new tabs
const ui = el(
  "div",
  { id: "dopo-yt" },
  el("button", {
    className: "pill",
    textContent: "Dopo",
    title: "Dopo Youtube Helper (red dot: this tab closes when the video ends)",
    onclick: () => ui.classList.add("open"),
  }),
  el(
    "div",
    { className: "panel" },
    el(
      "header",
      {},
      "Dopo Youtube Helper",
      el("button", { textContent: "−", title: "Hide", onclick: () => ui.classList.remove("open") })
    ),
    el("p", {}, "Video length", len),
    el("p", {}, "Current time", now),
    bar,
    el("label", {}, closeBox, "Close this tab when the video ends"),
    el("label", { className: "def" }, defBox, "Close new tabs by default")
  )
);

const showDot = () => ui.classList.toggle("closing", closeBox.checked);
closeBox.onchange = showDot;
defBox.onchange = () => chrome.storage.sync.set({ isCloseTabEnabled: defBox.checked });
chrome.storage.sync.get("isCloseTabEnabled", (r) => {
  closeBox.checked = defBox.checked = !!r.isCloseTabEnabled;
  showDot();
});
document.body.append(ui);

// Media events don't bubble, but a capturing listener on document still sees them.
document.addEventListener(
  "timeupdate",
  ({ target: v }) => {
    if (!v.closest("#movie_player")) return;
    len.textContent = fmt(v.duration);
    now.textContent = fmt(v.currentTime);
    bar.value = v.currentTime / v.duration || 0;
  },
  true
);

document.addEventListener(
  "ended",
  ({ target: v }) => {
    const player = v.closest("#movie_player");
    if (closeBox.checked && player && !player.classList.contains("ad-showing"))
      chrome.runtime.sendMessage("close");
  },
  true
);

// background.js: another tab was closed and this one became active.
chrome.runtime.onMessage.addListener((msg) => {
  if (msg === "play") document.querySelector("#movie_player video")?.play();
});
