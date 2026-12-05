// Hidden panel, shown/hidden by clicking the toolbar icon (background.js).
// Badge on the icon: ON = this tab closes when its video ends, OFF = it stays open.
// Block scope: background.js re-injects this file into open tabs after an install/reload.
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
  const allBox = el("input", { type: "checkbox" }); // saved, shared by every tab
  const keepBox = el("input", { type: "checkbox" }); // this tab only, until it's reloaded
  const ui = el(
    "div",
    { id: "dopo-yt", hidden: true },
    el(
      "header",
      {},
      "Dopo Helper for YouTube",
      el("button", { textContent: "✕", title: "Hide (or click the toolbar icon)", onclick: () => (ui.hidden = true) })
    ),
    el("p", {}, "Video length", len),
    el("p", {}, "Current time", now),
    bar,
    el("label", {}, allBox, "Close tabs when the video ends"),
    el("label", { className: "sub" }, keepBox, "Keep this tab open")
  );

  const closing = () => allBox.checked && !keepBox.checked;
  const sendState = () => chrome.runtime.sendMessage({ closing: closing() });
  const load = () =>
    chrome.storage.local.get("closeOnEnd", (r) => {
      allBox.checked = !!r.closeOnEnd;
      keepBox.disabled = !allBox.checked;
      sendState();
    });
  allBox.onchange = () => chrome.storage.local.set({ closeOnEnd: allBox.checked }); // onChanged updates every tab
  keepBox.onchange = sendState;
  chrome.storage.onChanged.addListener(load);
  load();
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
  // In a playlist YouTube moves on to the next video by itself, so wait: if the page is still
  // on the same video after 5 s, that was the last one.
  // ponytail: fixed 5 s wait; read the playlist panel's position if slow loads ever close mid-playlist.
  document.addEventListener(
    "ended",
    (e) => {
      if (!isMain(e.target) || location.pathname !== "/watch") return;
      const url = location.href;
      const close = () => closing() && location.href === url && chrome.runtime.sendMessage("close");
      new URLSearchParams(location.search).has("list") ? setTimeout(close, 5000) : close();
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
