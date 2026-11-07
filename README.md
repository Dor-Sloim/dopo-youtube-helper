# Dopo Youtube Helper

Chrome extension for YouTube: shows the video length and current time, and can close the tab when the video ends.

![UI Screenshot](assets/ui.png)

## Features

- **Hidden by default**: click the extension's toolbar icon to show or hide the panel (or `✕` on the panel).
- **Badge on the icon**: `ON` (red) = this tab closes when its video ends, `OFF` (grey) = it stays open.
- **Close tabs when the video ends**: one saved switch for every tab. Changing it updates all open tabs at once and survives Chrome restarts.
- **Keep this tab open**: exception for the current tab only, until it's reloaded.
- **Keeps playing**: when a tab closes and Chrome lands on a YouTube tab, that video resumes.
- Works on videos opened from inside YouTube (home, search) too, and on Hebrew (RTL) YouTube. Ads never trigger a close.

## Install

1. Open `chrome://extensions/` and turn on Developer mode.
2. Click **Load unpacked** and pick this folder.
3. Pin it: puzzle-piece icon in the toolbar → pin "Dopo Youtube Helper".
4. After changing the code, click the reload icon on the extension's card. Open YouTube tabs get the new version automatically.

## Test

End-to-end on real YouTube in a throwaway headless Chrome profile (needs a `puppeteer-core` copy, any npx cache one works):

```powershell
$env:PUPPETEER_CORE = (Resolve-Path ~\AppData\Local\npm-cache\_npx\*\node_modules\puppeteer-core)[0]
node test\e2e.js
```
