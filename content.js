// Hidden panel, shown/hidden by clicking the toolbar icon (background.js).
// Badge on the icon: ON = this tab closes when its video ends, OFF = it stays open.
// Block scope: background.js may inject this file into a tab that ran an older copy.
{
  document.getElementById("dopo-yt")?.remove(); // left by a copy from before an extension reload

  const fmt = (s) =>
    isFinite(s)
      ? [s / 3600, (s % 3600) / 60, s % 60]
          .map((v) => String(Math.floor(v)).padStart(2, "0"))
          .join(":")
          .replace(/^00:/, "")
      : "–";

  const el = (tag, props, ...kids) => {
    const e = Object.assign(document.createElement(tag), props);
    e.append(...kids);
    return e;
  };

  const len = el("b", {}, "–");
  const now = el("b", {}, "–");
  const bar = el("progress", { max: 1, value: 0 });
  const closeBox = el("input", { type: "checkbox" }); // this tab only
  const defBox = el("input", { type: "checkbox" }); // saved default for new tabs
  const ui = el(
    "div",
    { id: "dopo-yt", hidden: true },
    el(
      "header",
      {},
      "Dopo Youtube Helper",
      el("button", { textContent: "✕", title: "Hide (or click the toolbar icon)", onclick: () => (ui.hidden = true) })
    ),
    el("p", {}, "Video length", len),
    el("p", {}, "Current time", now),
    bar,
    el("label", {}, closeBox, "Close this tab when the video ends"),
    el("label", { className: "def" }, defBox, "Close new tabs by default")
  );

  const sendState = () => chrome.runtime.sendMessage({ closing: closeBox.checked });
  closeBox.onchange = sendState;
  defBox.onchange = () => chrome.storage.sync.set({ isCloseTabEnabled: defBox.checked });
  chrome.storage.sync.get("isCloseTabEnabled", (r) => {
    closeBox.checked = defBox.checked = !!r.isCloseTabEnabled;
    sendState();
  });
  document.body.append(ui);

  // The watched video only: not ads, hover previews or other <video>s.
  const isMain = (v) => {
    const player = v?.closest("#movie_player");
    return !!player && !player.classList.contains("ad-showing");
  };
  const render = (v) => {
    if (!isMain(v)) return;
    len.textContent = fmt(v.duration);
    now.textContent = fmt(v.currentTime);
    bar.value = v.currentTime / v.duration || 0;
  };

  // Media events don't bubble, but a capturing listener on document still sees them.
  document.addEventListener("timeupdate", (e) => render(e.target), true);
  document.addEventListener(
    "ended",
    (e) => {
      if (closeBox.checked && isMain(e.target) && location.pathname === "/watch")
        chrome.runtime.sendMessage("close");
    },
    true
  );

  chrome.runtime.onMessage.addListener((msg) => {
    const v = document.querySelector("#movie_player video");
    if (msg === "toggle") {
      ui.hidden = !ui.hidden;
      render(v); // a paused video sends no timeupdate
    }
    if (msg === "play") v?.play(); // another tab was closed and this one became active
  });
}
