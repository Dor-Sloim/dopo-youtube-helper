<p align="center"><img src="icons/128.png" width="96" height="96" alt=""></p>

<h1 align="center">Dopo Helper for YouTube</h1>

<p align="center">
  A Chrome extension that closes the YouTube tab when its video ends,<br>
  and shows the video's length and current time in a small panel.
</p>

<p align="center">
  <img alt="Chrome Manifest V3" src="https://img.shields.io/badge/Chrome-Manifest%20V3-3f51b5">
  <img alt="No data collected" src="https://img.shields.io/badge/data%20collected-none-2e7d32">
  <img alt="No build step" src="https://img.shields.io/badge/build-none-555">
</p>

<p align="center"><img src="assets/screenshot.png" width="720" alt="The extension's panel on a YouTube video: video length 00:19, current time 00:05, and the 'Close tabs when the video ends' switch turned on"></p>

Open a few videos in tabs and walk away: each tab closes when its video ends, and the next YouTube tab picks up playing.

## Contents

- [Features](#features)
- [Install](#install)
- [Usage](#usage)
- [Permissions](#permissions)
- [Privacy](#privacy)
- [How it works](#how-it-works)
- [Development](#development)
- [Chrome Web Store listing](#chrome-web-store-listing)

## Features

- **Close tabs when the video ends.** One saved switch for every tab. Changing it updates all open tabs at once, and it survives Chrome restarts.
- **Keep this tab open.** An exception for the current tab only, until it's reloaded.
- **Keeps playing.** When a tab closes and Chrome lands on another YouTube tab, that video resumes.
- **Playlists.** In a playlist, the tab closes only after the last video.
- **Time panel.** Video length, current time and a progress bar. Hidden by default; the toolbar icon shows and hides it.
- **Badge on the icon.** `ON` (red) means this tab closes when its video ends, `OFF` (grey) means it stays open.
- **Stays out of the way.** Ads and hover previews never trigger a close. Works on videos opened from inside YouTube (home, search) and on right-to-left YouTube, such as Hebrew.

## Install

The extension isn't on the Chrome Web Store yet. Install it from source:

1. Download this repository (**Code → Download ZIP**, then unzip) or clone it:
   ```sh
   git clone https://github.com/Dor-Sloim/dopo-youtube-helper.git
   ```
2. Open `chrome://extensions` and turn on **Developer mode** (top right).
3. Click **Load unpacked** and pick the repository folder.
4. Pin it: puzzle-piece icon in the toolbar → pin **Dopo Helper for YouTube**.

To update, pull or download the new version, then click the reload icon on the extension's card. Open YouTube tabs get the new version without a page reload.

Tested in Chrome. Other Chromium browsers with Manifest V3 (Edge, Brave) should work but aren't tested.

## Usage

1. Open a YouTube video and click the extension's toolbar icon. The panel opens.
2. Tick **Close tabs when the video ends**. The badge turns `ON`.
3. Leave it running. When the video ends, the tab closes.
4. To keep one tab open, tick **Keep this tab open** in that tab.

<img src="assets/ui.png" width="260" alt="The panel: video length, current time, progress bar, and the two switches">

## Permissions

| Permission | Why it's needed |
|---|---|
| `storage` | Saves the one setting, *Close tabs when the video ends*, so it applies to every tab and survives restarts. |
| `scripting` | After an install or update, adds the panel to YouTube tabs that are already open, so they work without a reload. |
| Host access to `www.youtube.com` | Shows the panel on YouTube and detects when the video ends. The extension runs on no other site. |

## Privacy

- **Collects no data.** No analytics, no tracking, no accounts, no ads.
- **Makes no network requests** and loads no remote code.
- **Stores one setting** (the on/off switch) in `chrome.storage.local`, on your device only.

## How it works

- `content.js` adds the panel and listens for the video's `timeupdate` and `ended` events with one capturing listener on `document`, so nothing polls the page. It only follows the main player (`#movie_player`) and skips it while an ad is showing.
- When the video ends on a `/watch` page with the switch on, `background.js` closes the tab. In a playlist it waits 5 seconds first: if YouTube has moved on to the next video, nothing closes.
- `background.js` also sets the `ON`/`OFF` badge per tab, resumes the video in the tab Chrome lands on after a close, and re-injects the content script into open YouTube tabs on install.

```
manifest.json    Manifest V3 config
background.js    service worker: closes tabs, badge, toolbar click, resume, re-inject on install
content.js       the panel and video-end detection
ui.css           panel styles
icons/           extension icons (16, 32, 48, 128 px)
assets/          README screenshots
test/e2e.js      end-to-end tests on real YouTube
```

## Development

No build step and no runtime dependencies. Edit the files, then click the reload icon on the extension's card in `chrome://extensions`.

### Tests

`test/e2e.js` loads the extension into a throwaway headless Chrome profile and runs 18 checks on real YouTube: install and reload with tabs open, the switch across tabs, *Keep this tab open*, playlists, videos opened from search results, right-to-left pages, and a Chrome restart.

```sh
npm install --no-save puppeteer-core
node test/e2e.js
```

| Variable | Purpose |
|---|---|
| `CHROME` | Path to Chrome. Default: `C:/Program Files (x86)/Google/Chrome/Application/chrome.exe` |
| `PUPPETEER_CORE` | Path to an existing `puppeteer-core` copy, instead of installing one |
| `SHOTS` | Folder to save screenshots in (the README images come from here) |

Branded Chrome 137+ ignores `--load-extension`, so the tests load the extension with Puppeteer's `installExtension`.

## Chrome Web Store listing

Ready-to-paste answers for the store's developer dashboard.

<details>
<summary>Listing, permissions and privacy form</summary>

**Name:** Dopo Helper for YouTube

**Summary** (132 characters max):
> Closes the YouTube tab when its video ends, and shows the video length and current time in a small panel.

**Category:** Tools

**Single purpose:**
> Closes a YouTube tab when its video ends. The panel shows the video's length and current time, and holds the on/off switch.

**Permission justifications:**
- `storage`: Saves the user's one on/off setting so it applies to all tabs and persists across browser restarts.
- `scripting`: After install or update, injects the content script into YouTube tabs that are already open, so they work without a reload.
- Host permission `*://www.youtube.com/*`: Needed to show the panel on YouTube pages and detect when the video ends. No other sites are accessed.

**Remote code:** No, the extension uses no remote code.

**Data usage:** Collects none of the listed data types. Certify all three: data is not sold to third parties, not used for purposes unrelated to the single purpose, and not used for creditworthiness or lending.

**Privacy policy URL:** Not required when no user data is collected. Link to [Privacy](#privacy) if the form asks.

**Screenshots:** The store takes 1280×800 or 640×400. `assets/screenshot.png` is a crop, so pad it to 1280×800 before uploading.

**Icon:** `icons/128.png`

</details>

---

YouTube is a trademark of Google LLC. This project is not affiliated with or endorsed by Google or YouTube.
