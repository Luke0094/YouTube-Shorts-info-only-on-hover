# YouTube Shorts: info only on hover

A userscript for desktop YouTube that keeps the Shorts video clear: the channel, title, chips and sponsor labels fade out after a moment and come back when you move the mouse over the video.

Version 1.0 · by [Luke0094](https://github.com/Luke0094/)

## Install

1. Install a userscript manager such as Tampermonkey or Violentmonkey.
2. Create a new script and paste in the contents of `YouTube_Shorts-info_only_on_hover.js`.
3. Open any Short on `www.youtube.com`.

## What it does

- **Hides the info, per group.** Three groups, each with its own mode:
  - Channel, title and sound
  - Related video and action chips
  - Sponsor and commission labels

  Modes: fade out after loading, hidden until hover, always visible, always hidden.
- **Keeps the info on the video** when the comments are open, instead of beside it.
- **Readable text.** A soft blur behind the letters, with a choice of text color, blur color and title font.
- **Pause key.** Tap Space to pause or resume. A Short paused this way stays paused. The key can be changed.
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
- After pausing with the key, resume with the key or a click; the keyboard's media keys will not resume that Short.
- "Second click closes" works once the script has seen that button or text open its panel.
