# dopo-youtube-helper

Load unpacked in `chrome://extensions`; E2E: `node test\e2e.js` (see README). Git remote Dor-Sloim/dopo-youtube-helper: **commit only, push only when the user asks.** Moved from `..\chrome-extention\`.

- Branded Chrome 137+ ignores `--load-extension`; E2E uses cached `puppeteer-core` with `enableExtensions: [path]` on the installed Chrome, headless.
- An unpacked extension's ID (and its `chrome.storage`) is keyed by folder path, so moving the folder = remove + Load unpacked again, settings reset.
- On YouTube, `ended`/`timeupdate` are caught with a capturing listener on `document` (no polling, no waiting for `<video>`).
- Test the toolbar icon with CDP `Extensions.triggerAction` using `page._tabId` (the tab target; the page target is rejected).
- After an extension reload, old content scripts in open tabs are orphaned and their `chrome.storage` writes silently fail (that's how the user's setting never saved): `onInstalled` re-injects into every YouTube tab.
- In headless E2E, `bringToFront()` before clicking, or the click hangs; simulate the reload button with a second `installExtension` (`chrome.runtime.reload()` loses the worker).
- The user's YouTube is Hebrew/RTL: keep the panel `direction: ltr`.
- Any extension UI must be reachable from the toolbar icon (a faint in-page pill was invisible on dark YouTube).
- Name stays "X for YouTube" (store trademark rule: "YouTube" must not lead the product's own name). README holds the store listing answers.
- A fresh profile's first YouTube visit reloads itself (`&themeRefresh=1`) ~2 s in: E2E step 1 waits for it, or the install races it (crashed 2 of 4 runs).
- In a playlist `ended` fires for every item: the close waits 5 s and only fires if the URL didn't change. E2E tests it with an ad-hoc `watch_videos?video_ids=a,b` playlist.
- README images: `$env:SHOTS = "<folder>"; node test\e2e.js`, then copy `screenshot.png` + `ui.png` into `assets/`.
