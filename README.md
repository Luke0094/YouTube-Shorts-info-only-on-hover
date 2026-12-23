# YouTube Shorts: info only on hover

A userscript for desktop YouTube that keeps the Shorts video clear: the channel, title, chips and sponsor labels fade out after a moment and come back when you move the mouse over the video.

Version 1.1 · by [Luke0094](https://github.com/Luke0094/)

[![Install with Tampermonkey](https://img.shields.io/badge/Install%20with-Tampermonkey-00485b?style=for-the-badge)](https://www.tampermonkey.net/script_installation.php#url=https://raw.githubusercontent.com/Luke0094/YouTube-Shorts-info-only-on-hover/main/YouTube_Shorts-info_only_on_hover.user.js)
[![Install with Violentmonkey](https://img.shields.io/badge/Install%20with-Violentmonkey-a34a28?style=for-the-badge)](https://raw.githubusercontent.com/Luke0094/YouTube-Shorts-info-only-on-hover/main/YouTube_Shorts-info_only_on_hover.user.js)
[![Install with Greasemonkey](https://img.shields.io/badge/Install%20with-Greasemonkey-6b4f1d?style=for-the-badge)](https://raw.githubusercontent.com/Luke0094/YouTube-Shorts-info-only-on-hover/main/YouTube_Shorts-info_only_on_hover.user.js)

## Install

1. Install a userscript manager: Tampermonkey, Violentmonkey or Greasemonkey.
2. Click the **Install** button of your manager above and confirm in its install page.
3. Open any Short on `www.youtube.com`.

The Violentmonkey and Greasemonkey buttons are a plain link to the script, which also works with other userscript managers. If another program answers that link instead of your manager (AdGuard's desktop app does), turn off its userscript detection, or use the Tampermonkey button. Install the script in one manager only, or it runs twice.

To install by hand instead, create a new script in the manager and paste in the contents of `YouTube_Shorts-info_only_on_hover.user.js`.

**Updates.** The userscript manager checks this repository on its own schedule and installs a newer version when there is one. To check right away, use the manager's "Check for userscript updates" command.

## What it does

- **Hides the info, per group.** Three groups, each with its own mode:
  - Channel, title and sound
  - Related video and action chips
  - Sponsor and commission labels

  Modes: fade out after loading, hidden until hover, always visible, always hidden.
- **Fades out with the mouse cursor, if you want.** While the mouse is on the video the info stays. With the switch beside a group turned on, that group also fades out when YouTube hides the mouse cursor (a few seconds after the mouse stops on the video) and comes back when the mouse moves.
- **Keeps the info on the video** when the comments are open, instead of beside it.
- **Readable text.** A soft blur behind the letters, with a choice of text color, blur color and title font.
- **One look everywhere.** The info looks the same with a side panel open or closed and in a narrow window: the blur replaces the dark gradient and the shadows YouTube adds there, so the video is also clear while the info is hidden.
- **Dubbed badge opens the audio tracks.** On a dubbed Short the "Dubbed" badge reads like the rest of the text, and a click on it opens the list of audio tracks directly; a second click closes it.
- **Pause key.** Tap Space to pause or resume; a ❚❚ or ▶ badge on the video confirms it for a moment. Pressed while the next Short is still arriving, it pauses that Short as soon as it has started. The key can be changed.
- **2× speed while holding.** Hold the same key and the Short plays at double speed, with a "2× ▶▶" badge on the video; release it to return to normal speed. Held on a paused Short, it plays at 2× and pauses again on release.
- **Second click closes.** Clicking the comments button, the title or the shop sticker again closes the panel it opened.
- **Resize fix.** Resizing the window no longer makes YouTube jump to another Short.
- **Follows YouTube's theme**, light or dark.

## Settings

Open the settings panel in any of these ways:

- the ⋮ menu on a Short → **Shorts hover settings**
- **Alt + H**
- the userscript manager's menu

| Setting | Default |
| --- | --- |
| Enabled | on |
| Mode of each group | fade out after loading |
| Also fade out when the mouse cursor hides (switch beside each group) | off |
| Fade out after | 2 seconds |
| Show hint ("Info hidden · hover to show") | on, for 2 seconds |
| Title font | regular |
| Text color | YouTube's own |
| Blur behind text | on, black |
| Pause / resume key (hold it for 2× speed) | Space |

Settings are saved in the browser, per browser profile, and are shared by all YouTube tabs: a change made in one tab applies in the others at once.

## Notes

- Desktop `www.youtube.com` only.
- The script depends on YouTube's current page structure and may need an update when YouTube changes it.
- The pause key works through YouTube's own play/pause button of the Short. The key press stays visible to YouTube and to other extensions; only the browser's own reaction to it (scrolling, pressing a focused button) is stopped.
- "Second click closes" works once the script has seen that button or text open its panel.
- The "Dubbed" badge takes YouTube's own way to the audio tracks, through the ⋮ menu of the player. If it cannot find the audio track entry there, it leaves that menu open instead.
