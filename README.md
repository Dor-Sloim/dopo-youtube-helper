# Dopo Youtube Helper

Chrome extension for YouTube watch pages: shows the video length and current time, and can close the tab when the video ends.

![UI Screenshot](assets/ui.png)

## Features

- **Hidden by default**: a small "Dopo" pill sits in the bottom-left corner. Click it to open the panel, click `−` to hide it again.
- **Close this tab when the video ends**: per tab. Untick it on the tabs you want to keep; other tabs still close.
- **Close new tabs by default**: the saved starting value for new tabs.
- **Red dot on the pill**: this tab will close when its video ends.
- **Keeps playing**: when a tab closes and Chrome lands on a YouTube tab, that video resumes.

## Install

1. Open `chrome://extensions/` and turn on Developer mode.
2. Click **Load unpacked** and pick this folder.
3. After changing the code, click the reload icon on the extension's card, then reload the YouTube tab.

## Test

End-to-end on real YouTube in a throwaway headless Chrome profile (needs a `puppeteer-core` copy, any npx cache one works):

```powershell
$env:PUPPETEER_CORE = (Resolve-Path ~\AppData\Local\npm-cache\_npx\*\node_modules\puppeteer-core)[0]
node test\e2e.js
```
