# XV Player

A better player and playlist builder for XVideos, Pornhub, XNXX and more. Free for Chrome and Firefox.
Pick videos as you browse, then flick through them full screen with the keyboard.

**Works on:** XVideos, XNXX, Pornhub, YouPorn, RedTube, SpankBang and Eporner.

**18+ only.** Not made by, or connected with, any of these sites.

![The player](docs/img/player.png)

## What it does

- **+ Add** button on every thumbnail. Build a list of picks as you browse, then **Play picks**.
- **Play this page** or **Play this list** plays a whole page, your liked videos or a playlist, one after another.
- One clean full-window player: next / previous, shuffle, auto-play, a seek bar with a preview picture, volume, full screen.
- **Keyboard first.** Right / Left skip 15 s / 10 s (Shift: 60 s / 30 s), Up / Down change video, hold an arrow to scan fast. Press **?** for the full list.
- **Skip start** jumps past the first 10, 20, 30 or 60 seconds of every video.
- **Watched marks.** A thin bar on thumbnails shows how far you got, and the player carries on where you left off. **Hide watched** skips anything you've seen and takes it off the list, or **Clear watched** removes it in one go.
- **Save your picks as your own playlists** (kept in the extension, not on the site).
- Tidy a list fast: an ✕ on each thumbnail, or **Select** to remove many at once, with Undo.
- 👍 likes the video on the site without leaving the player (you need to be signed in to the site).
- Arrow keys also skip on the site's own video pages.

## Install (2 minutes)

The browser add-on stores don't accept add-ons for adult sites, so there are two ways in.

### Easiest: as a userscript (Chrome, Firefox, Edge, Safari)

1. Install [Tampermonkey](https://www.tampermonkey.net/) or [Violentmonkey](https://violentmonkey.github.io/) from your browser's add-on store.
2. Open [XV Player on Sleazy Fork](https://sleazyfork.org/en/scripts/610898-xv-player) and click **Install this script**.
3. Open or refresh a tab on any of the sites above.

No Developer mode, stays installed after restarts. In Chrome, Tampermonkey may ask you to switch on "Allow user scripts" for it.

### Or: as a Chrome extension

1. Download **xv-player.zip** from the [latest release](../../releases/latest) and unzip it.
2. In Chrome, go to `chrome://extensions`.
3. Switch on **Developer mode** (top right).
4. Click **Load unpacked** and choose the unzipped **extension** folder.
5. Open or refresh a tab on any of the sites above. You'll see the red buttons in the bottom-right corner.

Keep the folder somewhere permanent (not Downloads, if you tidy that): Chrome loads it from there each time.
Chrome may show a "developer mode extensions" notice now and then. That's normal for anything installed this way.

**Updating:** download the new zip, replace the files in the same folder, then press the reload arrow on the extension in `chrome://extensions`. Your picks, playlists and watched marks are kept.

### Firefox (128 or later)*

The same download works in Firefox, but Firefox only keeps add-ons it hasn't signed for as long as it stays open:

1. Download **xv-player.zip** from the [latest release](../../releases/latest) and unzip it.
2. In Firefox, go to `about:debugging`, click **This Firefox**, then **Load Temporary Add-on…**
3. Open the unzipped **extension** folder and choose **manifest.json**.
4. Open or refresh a tab on any of the sites above.

It's removed when Firefox quits, so repeat steps 2–3 after a restart.

\* Unfortunately, regular Firefox removes add-ons that Mozilla hasn't signed. To keep XV Player installed for good, use [Firefox Developer Edition](https://www.mozilla.org/firefox/developer/): go to `about:config` and set `xpinstall.signatures.required` to **false**. Then download **xv-player.xpi** from the [latest release](../../releases/latest), go to `about:addons`, click the gear and choose **Install Add-on From File…**

## Privacy

Everything stays in your own browser. The extension only talks to the site you're on. No accounts, no tracking, no analytics, nothing sent anywhere else. The code is all here to check.

## Problems?

[Open an issue](../../issues). If the red buttons say something went wrong, click them to copy the details and paste them in.

## Licence

MIT. See [LICENSE](LICENSE).
