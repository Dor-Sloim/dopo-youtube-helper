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
