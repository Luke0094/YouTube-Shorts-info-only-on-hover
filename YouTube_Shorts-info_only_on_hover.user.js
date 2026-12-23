// ==UserScript==
// @name         YouTube Shorts: info only on hover
// @namespace    local.shorts.hover
// @version      1.1
// @description  Fades out Shorts info on load or hides it until hover, per group, with a settings panel
// @author       Luke0094
// @homepageURL  https://github.com/Luke0094/
// @downloadURL  https://raw.githubusercontent.com/Luke0094/YouTube-Shorts-info-only-on-hover/main/YouTube_Shorts-info_only_on_hover.user.js
// @updateURL    https://raw.githubusercontent.com/Luke0094/YouTube-Shorts-info-only-on-hover/main/YouTube_Shorts-info_only_on_hover.user.js
// @match        https://www.youtube.com/*
// @match        https://www.youtube-nocookie.com/*
// @match        https://m.youtube.com/*
// @run-at       document-idle
// @grant        GM_registerMenuCommand
// ==/UserScript==

(function () {
  'use strict';

  const GROUPS = {
    info: ['Channel, title and sound', [
      'yt-reel-metapanel-view-model',
      '.metadata-container.ytd-reel-player-overlay-renderer']],
    related: ['Related video and action chips', [
      'yt-shorts-suggested-action-view-model',
      'yt-reel-multi-format-link-view-model']],
    paid: ['Sponsor and commission labels', [
      'player-disclosure-view-model',     // "Includes paid promotion", inside the info block
      'yt-shorts-disclosures-view-model', // "Earns commission", inside the info block
      '.ytp-paid-content-overlay',
      '.ytmPaidContentOverlayHost',
      'ytm-paid-content-overlay-renderer',
      'ytd-paid-content-overlay-renderer']]
  };

  const MODES = {
    load: 'Fade out after loading',
    hover: 'Hidden until hover',
    show: 'Always visible',
    hide: 'Always hidden'
  };

  const FONTS = { regular: 'Regular', large: 'Large bold', youtube: 'YouTube default' };
  const CURSOR_TIP = 'Also fade out when the mouse cursor hides';

  const DEFAULTS = {
    enabled: true, info: 'load', related: 'load', paid: 'load',
    infoCursor: false, relatedCursor: false, paidCursor: false, // fade out with the mouse cursor too
    delay: 2, hint: true, hintTime: 2, font: 'regular', playKey: 'Space',
    textColor: '', blur: true, blurColor: '#000000' // textColor '' = YouTube's own
  };
  const KEY = 'shortsHoverSettings4';
  const FADE_MS = 600;
  const settings = { ...DEFAULTS };
  const load = () => {
    try { Object.assign(settings, DEFAULTS, JSON.parse(localStorage.getItem(KEY))); } catch (e) {}
  };
  load();

  const save = () => {
    try { localStorage.setItem(KEY, JSON.stringify(settings)); } catch (e) {}
    applyLook();
  };

  // The settings are shared by all YouTube tabs. A change made in another tab is
  // taken over at once: otherwise this tab would keep its old values until it is
  // reloaded, and write them back with its own next change.
  const reload = () => {
    load();
    applyLook();
    if (document.getElementById('sh-panel')) { togglePanel(); togglePanel(); } // show the new values
  };
  window.addEventListener('storage', e => {
    if (e.storageArea === localStorage && (e.key === KEY || e.key === null)) reload();
  });
  window.addEventListener('pageshow', e => { if (e.persisted) reload(); }); // back from the page cache

  const el = (tag, props = {}, ...children) => {
    const node = Object.assign(document.createElement(tag), props);
    node.append(...children);
    return node;
  };

  const onShorts = () => location.pathname.startsWith('/shorts/');

  const GROUP_KEYS = Object.keys(GROUPS);
  const SELECTOR = Object.fromEntries(GROUP_KEYS.map(k => [k, GROUPS[k][1].join(', ')]));
  const ALL = Object.values(SELECTOR).join(', ');
  const MOVABLE = `${SELECTOR.info}, ${SELECTOR.related}`; // the blocks shown on the video
  const SOLID = '.ytSpecButtonShapeNextFilled'; // Subscribe button: keeps its own colours
  const BADGE = 'ytd-shorts yt-reel-metapanel-view-model yt-badge-view-model'; // "Dubbed"
  const groupOf = node => GROUP_KEYS.find(k => node.matches(SELECTOR[k]));
  // selector of the groups that hovering brings back
  const hoverable = () => GROUP_KEYS
    .filter(k => settings[k] === 'hover' || settings[k] === 'load').map(k => SELECTOR[k]).join(', ');

  // ---------- styles ----------
  const baseStyle = el('style', { textContent: `
    #sh-hint, #sh-key {
      position: fixed; z-index: 2100; pointer-events: none;
      padding: 6px 12px; border-radius: 16px;
      background: rgba(0,0,0,.6); color: #fff;
      font: 12px Roboto, Arial, sans-serif;
      opacity: 0; transition: opacity .6s ease;
    }
    #sh-key { translate: -50%; font-weight: 500; transition-duration: .15s; }
    :is(#sh-hint, #sh-key).show { opacity: 1; }
    /* YouTube's theme colours, with fallbacks in case it renames them again */
    #sh-panel, .sh-menu-item {
      --sh-bg: var(--yt-sys-color-baseline--menu-background, #fff);
      --sh-text: var(--yt-sys-color-baseline--text-primary, #0f0f0f);
      --sh-line: var(--yt-sys-color-baseline--outline, rgba(128,128,128,.25));
      --sh-fill: var(--yt-sys-color-baseline--tonal-background, rgba(128,128,128,.2));
      --sh-accent: var(--yt-sys-color-baseline--call-to-action, #3ea6ff);
      color-scheme: light;
    }
    html[dark] :is(#sh-panel, .sh-menu-item) {
      --sh-bg: var(--yt-sys-color-baseline--menu-background, #282828);
      --sh-text: var(--yt-sys-color-baseline--text-primary, #f1f1f1);
      color-scheme: dark;
    }
    /* A block moved onto the video gets the dark attribute, which gives it YouTube's
       dark colours, and white text as where YouTube itself draws the info on the video */
    ytd-shorts [dark] { --reel-metadata-color: #fff; }
    /* Where YouTube draws the info on the video (narrow window, side panel open) it
       also shades the video behind it, even while the info is hidden, and gives
       every part of the info a shadow. The blur does that job, the same in every
       layout. */
    ytd-shorts yt-reel-player-overlay-view-model div:has(yt-reel-metapanel-view-model) {
      background-image: none !important; filter: none !important;
    }
    /* the badge opens the list of audio tracks; the ⋮ menu is unseen on the way there */
    ${BADGE} { cursor: pointer; }
    html.sh-picking ytd-popup-container tp-yt-iron-dropdown { opacity: 0 !important; }
    #sh-panel {
      position: fixed; z-index: 2300; top: 50%; left: 50%;
      transform: translate(-50%, -50%); box-sizing: border-box;
      width: 470px; max-width: 92vw; max-height: 90vh; overflow-y: auto; padding: 8px 0 12px;
      border-radius: 12px; box-shadow: 0 4px 32px rgba(0,0,0,.4);
      background: var(--sh-bg); color: var(--sh-text);
      font: 14px/20px Roboto, Arial, sans-serif;
    }
    #sh-panel h2 { margin: 0; padding: 12px 20px; font: 700 18px/24px Roboto, Arial, sans-serif; }
    #sh-panel h3 {
      margin: 8px 0 0; padding: 12px 20px 4px; font: 500 14px/20px Roboto, Arial, sans-serif;
      border-top: 1px solid var(--sh-line);
    }
    #sh-panel label {
      display: flex; align-items: center; justify-content: space-between; gap: 12px;
      box-sizing: border-box; min-height: 40px; padding: 4px 20px; cursor: pointer;
    }
    #sh-panel label:hover { background: var(--sh-line); }
    #sh-panel :is(select, input[type=number], button) {
      box-sizing: border-box; height: 32px; border: 0; border-radius: 16px; padding: 0 12px;
      background: var(--sh-fill);
      color: inherit; font: 500 13px Roboto, Arial, sans-serif; cursor: pointer;
    }
    #sh-panel option { background: var(--sh-bg); color: var(--sh-text); }
    #sh-panel input[type=number] { width: 72px; cursor: text; }
    #sh-panel input[type=color] {
      width: 40px; height: 32px; padding: 0; border: 0; background: none; cursor: pointer;
    }
    #sh-panel :is(button, input[type=checkbox]):disabled { opacity: .4; cursor: default; }
    #sh-panel .sh-note { margin: 0; padding: 0 20px 4px; text-align: right; font-size: 12px; opacity: .7; }
    #sh-panel .sh-pair { display: flex; align-items: center; gap: 8px; }
    #sh-panel input[type=checkbox] {
      appearance: none; position: relative; flex: none; width: 36px; height: 20px; margin: 0;
      border-radius: 10px; background: #717171; cursor: pointer;
    }
    #sh-panel input[type=checkbox]::after {
      content: ''; position: absolute; top: 2px; left: 2px; width: 16px; height: 16px;
      border-radius: 50%; background: #fff; transition: left .2s;
    }
    #sh-panel input[type=checkbox]:checked { background: var(--sh-accent); }
    #sh-panel input[type=checkbox]:checked::after { left: 18px; }
    #sh-panel .sh-row { display: flex; justify-content: flex-end; gap: 8px; padding: 12px 20px 0; }
    .sh-menu-item {
      display: flex; align-items: center; gap: 12px; box-sizing: border-box;
      width: 100%; min-height: 40px; padding: 0 16px; border: 0;
      background: transparent; text-align: left; cursor: pointer;
      color: var(--sh-text); font: 14px/20px Roboto, Arial, sans-serif;
    }
    .sh-menu-item svg { width: 24px; height: 24px; flex: none; fill: currentColor; }
    .sh-menu-item:hover { background: rgba(128,128,128,.25); }
    /* not in a list of choices, such as the audio tracks */
    ytd-popup-container yt-list-view-model:has([role="menuitemradio"]) .sh-menu-item { display: none; }
    /* let the menu grow to fit the extra entry instead of scrolling */
    ytd-popup-container tp-yt-iron-dropdown:has(.sh-menu-item)
      :is(#contentWrapper, #contentWrapper > *, yt-contextual-sheet-layout, yt-list-view-model, tp-yt-paper-listbox) {
      height: auto !important; max-height: 90vh !important;
    }
  ` });
  const lookStyle = el('style');
  document.head.append(baseStyle, lookStyle);

  // Title font (the same with comments open or closed), text colour and the blur.
  // The blur is a soft halo behind the letters that keeps them readable on any video.
  // It is kept light and low (3px at most): a heavier one outlines the letters in
  // black, a taller one fills its whole line as a dark band that reaches the
  // Subscribe button above a long title.
  // Chips are pills with a backdrop of their own, so they get no halo: one layer
  // only. That backdrop is too faint to read on, and differs between YouTube's
  // layouts, so it takes the blur colour.
  // The badge is small and grey in YouTube's own look: it reads as the channel name.
  function applyLook() {
    const hex = value => (/^#[0-9a-f]{6}$/i.test(value) ? value : '');
    const font = { regular: '400 14px/20px', large: '700 18px/24px' }[settings.font];
    const title = 'ytd-shorts :is(yt-shorts-video-title-view-model, yt-reel-metapanel-view-model h2)';
    const info = `ytd-shorts :is(${MOVABLE})`;
    const text = `ytd-shorts :is(${SELECTOR.info})`;
    const chip = `:is([class*="ButtonShape"], ${SELECTOR.related}, player-disclosure-view-model)`;
    const badge = `${BADGE} :is(badge-shape, badge-shape *)`;
    const color = hex(settings.textColor);
    const halo = settings.blur && hex(settings.blurColor);
    lookStyle.textContent = [
      font && `${title}, ${title} * { font: ${font} Roboto, Arial, sans-serif !important; }`,
      font && `${badge} { font: 400 14px/20px Roboto, Arial, sans-serif !important; }`,
      `${badge} { color: ${color || 'var(--reel-metadata-color, #fff)'} !important; }`,
      color && `${info} :not(${SOLID}, ${SOLID} *) { color: ${color} !important; }`,
      halo && `${text}, ${text} button { text-shadow: 0 0 2px ${halo}, 0 0 3px ${halo}; }
        ${text} svg { filter: drop-shadow(0 0 2px ${halo}); }
        ${text} ${chip}, ${text} ${chip} button { text-shadow: none; }
        ${text} ${chip} :is(svg, [class*="ButtonShapeNextIcon"]) { filter: none; }
        ${info} :is(a, button):is(${chip}, ${chip} *):not(${SOLID}) {
          background-color: color-mix(in srgb, ${halo} 55%, transparent) !important;
          backdrop-filter: none !important; }`
    ].filter(Boolean).join('\n');
  }

  // ---------- active video and pointer ----------
  const inside = (x, y, r) => x >= r.left && x <= r.right && y >= r.top && y <= r.bottom;

  function activeVideo() {
    for (const v of document.querySelectorAll('ytd-shorts video')) {
      const r = v.getBoundingClientRect();
      const middle = r.top + r.height / 2;
      if (r.width > 0 && middle > 0 && middle < innerHeight) return v;
    }
    return null;
  }

  // What the Short is shown in: its player. A video of another shape, such as a
  // square one, does not always fill it: beside the comments it plays between two
  // black bars, and YouTube draws the info on the lower bar, below the picture.
  const frameOf = video => (video.closest('.html5-video-player') || video).getBoundingClientRect();

  let hovering = false;
  const mouse = { x: -1, y: -1, at: 0 }; // where the mouse last moved to, and when

  document.addEventListener('mousemove', e => {
    if (!onShorts()) return;
    // not the moves the browser makes up when the page changes under a resting mouse
    if (e.clientX !== mouse.x || e.clientY !== mouse.y) {
      Object.assign(mouse, { x: e.clientX, y: e.clientY, at: Date.now() });
      cursorGone = false;
    }
    const v = activeVideo();
    const s = hoverable();
    const overInfo = !!(s && e.target.closest?.(s));
    hovering = overInfo || (!!v && inside(e.clientX, e.clientY, frameOf(v)));
  }, { capture: true, passive: true });

  document.documentElement.addEventListener('mouseleave', () => { hovering = false; });

  // YouTube hides the mouse cursor once it has rested on the video for a few
  // seconds, and shows it again on the next move. For the groups set so, a mouse
  // whose cursor is gone no longer holds the info. What counts is the cursor
  // itself, where the mouse is, not a time of the script's own: it stays on the
  // info and beside the video, and so does the info.
  let cursorGone = false;
  let cursorAt = 0; // when it was last looked at
  function cursorHidden(now) {
    if (now - mouse.at < 500) return false; // it has just moved
    if (now - cursorAt > 100) {
      cursorAt = now;
      const under = document.elementFromPoint(mouse.x, mouse.y);
      cursorGone = !!under && getComputedStyle(under).cursor === 'none';
    }
    return cursorGone;
  }

  // ---------- fading ----------
  // The pieces to fade, as [element, group]. A hidden parent would also hide its
  // children, so a block that contains another group is split into its parts.
  function parts(blocks) {
    const out = [];
    const walk = (node, group) => {
      if (node.matches(ALL)) group = groupOf(node);
      if (!node.querySelector(ALL)) { out.push([node, group]); return; }
      setHidden(node, false);
      for (const child of node.children) walk(child, group);
    };
    for (const node of blocks) {
      if (!node.parentElement.closest(ALL)) walk(node);
    }
    return out;
  }

  const seen = new WeakSet();
  const hiddenAt = new WeakMap(); // part -> when it was hidden (0 = at once, without a fade)

  // inert: also let clicks through, for parts that never come back
  function setHidden(node, hidden, inert = false) {
    const s = node.style;
    if (hidden) {
      // a part that arrives hidden disappears at once, later changes fade
      if (!hiddenAt.has(node)) hiddenAt.set(node, seen.has(node) ? Date.now() : 0);
      s.setProperty('transition', seen.has(node) ? `opacity ${FADE_MS}ms ease` : 'none', 'important');
      // The value becomes !important only after the fade. A fade to an !important
      // value is run by the page's main thread: whenever YouTube keeps that busy,
      // as it does while a page loads, the fade freezes and then jumps to its end.
      const fadeOver = Date.now() - hiddenAt.get(node) > FADE_MS + 500;
      s.setProperty('opacity', '0', fadeOver ? 'important' : '');
    } else {
      hiddenAt.delete(node);
      s.removeProperty('opacity');
    }
    seen.add(node);
    if (inert) s.setProperty('pointer-events', 'none', 'important');
    else s.removeProperty('pointer-events');
  }

  // ---------- keep the info on the video when comments are open ----------
  const shifted = new WeakMap(); // element -> [x, y] currently applied

  // frame: the player's box; reel: the element of the playing Short
  function realign(blocks, frame, reel) {
    const move = (node, to) => { // to: [x, y], or null for the place YouTube gave it
      node.style.translate = to ? `${to[0]}px ${to[1]}px` : '';
      node.style.maxWidth = to ? `${frame.width - 32}px` : '';
      node.toggleAttribute('dark', !!to); // dark colours on the video, see the styles
      if (to) shifted.set(node, to); else shifted.delete(node);
    };
    const items = [];
    for (const node of blocks) {
      // move outer blocks only
      if (!node.matches(MOVABLE) || node.parentElement.closest(MOVABLE)) continue;
      const r = node.getBoundingClientRect();
      const [x, y] = shifted.get(node) || [0, 0];
      // position without our correction
      const n = { node, left: r.left - x, right: r.right - x, top: r.top - y, bottom: r.bottom - y };
      if (r.width && r.height && n.bottom > frame.top && n.top < frame.bottom) items.push(n);
      // a block of this Short that is no longer next to its player keeps no old correction
      else if (shifted.has(node) && reel?.contains(node)) move(node, null);
    }
    if (!items.length) return;
    const left = Math.min(...items.map(n => n.left));
    const right = Math.max(...items.map(n => n.right));
    const bottom = Math.max(...items.map(n => n.bottom));
    const centre = (left + right) / 2;
    const misplaced = centre < frame.left || centre > frame.right;
    // 16px from the edges, as where YouTube itself draws the info on the video
    const to = misplaced ? [Math.round(frame.left + 16 - left), Math.round(frame.bottom - 16 - bottom)] : null;
    for (const { node } of items) move(node, to);
  }

  // ---------- timers: first the groups fade out, then the hint ----------
  const hint = el('div', { id: 'sh-hint', textContent: 'ⓘ Info hidden · hover to show' });
  const keyBadge = el('div', { id: 'sh-key' }); // what the pause key did: ❚❚, ▶ or 2× ▶▶
  document.body.append(hint, keyBadge);
  const shownAt = new WeakMap(); // part -> when it appeared on the playing Short
  let currentPath = '';
  let changedAt = 0; // when this Short became the current one
  let hintAt = 0;    // when its hint starts, 0 = not yet, -1 = not for this Short any more
  let feedTop = 0;   // scroll offset of the feed at the last frame
  const cutHint = () => { hint.style.transition = 'none'; hint.classList.remove('show'); }; // no fade

  function update() {
    if (!onShorts()) { cutHint(); wish = null; return; }
    const now = Date.now();
    let cut = false; // the hint goes at once in this frame
    if (location.pathname !== currentPath) { // new Short
      currentPath = location.pathname;
      changedAt = now;
      hintAt = 0;
      hovering = false;
      cut = true;
      lastClick = null; // see "a second click"
      if (wish && wish.moved++) wish = null; // see the pause key
    }
    const video = activeVideo();
    const box = video && frameOf(video);
    const ready = !!video && video.readyState >= 2;
    const delay = settings.delay * 1000;
    const feedBox = document.querySelector('#shorts-container');
    const resizing = !!feedBox && feedResizing(feedBox);
    // The address changes only after the feed has scrolled to the next Short. The
    // hint goes when the scrolling starts, or it would travel along with the video.
    const top = feedBox ? feedBox.scrollTop : 0;
    if (top !== feedTop) feedMovedAt = now; // see the pause key
    if (top !== feedTop && !resizing) { cut = true; lastClick = null; if (hintAt > 0) hintAt = -1; }
    feedTop = top;
    learnOpener();
    grantWish(video);

    const blocks = document.querySelectorAll(`ytd-shorts :is(${ALL})`);
    let fading = false;     // a part is shown and waiting for its fade out
    let hoverHides = false; // a part is hidden and hovering would bring it back
    // the mouse is on the video, but its cursor is hidden
    const unseen = hovering && GROUP_KEYS.some(k => settings[`${k}Cursor`]) && cursorHidden(now);
    for (const [node, group] of parts(blocks)) {
      const mode = settings.enabled ? settings[group] : 'show';
      const held = hovering && !(unseen && settings[`${group}Cursor`]); // the mouse holds this part
      let hide = mode === 'hide' || (mode === 'hover' && !held);
      if (mode === 'load') {
        // Each part counts from the moment it is really there, next to a loaded player.
        // YouTube shows the previous Short's block until the new one arrives: that
        // one keeps its old time and stays faded, the new one starts counting.
        const r = node.getBoundingClientRect();
        const visible = !!box && r.width > 0 && r.height > 0 && r.bottom > box.top && r.top < box.bottom;
        if (!visible) shownAt.delete(node);
        else if (ready && !shownAt.has(node)) shownAt.set(node, now);
        const since = shownAt.get(node);
        const done = since !== undefined && now - since >= delay;
        // the mouse on the video keeps the part: it fades out once the mouse has left
        hide = done && !held;
        if (visible && !done) fading = true;
        if (hide && since >= changedAt) hoverHides = true; // not the previous Short's block
      } else if (hide && mode === 'hover') {
        hoverHides = true;
      }
      setHidden(node, hide, mode === 'hide');
    }

    if (!hintAt && ready && hoverHides && !fading) hintAt = now + FADE_MS;
    if (hovering && hintAt > 0) hintAt = -1; // hovering ends the hint: it does not come back on leaving
    // with the Short, the hint goes and so does a tap's badge (not the one of a held key)
    if (cut) { cutHint(); if (keyTimer) showKey(''); } else hint.style.transition = '';
    hint.classList.toggle('show', settings.enabled && settings.hint && !hovering &&
      hintAt > 0 && now >= hintAt && now < hintAt + settings.hintTime * 1000);

    if (box) {
      realign(blocks, box, video.closest('ytd-reel-video-renderer'));
      hint.style.left = `${box.left + 12}px`;
      hint.style.top = `${box.bottom - 56}px`;
      keyBadge.style.left = `${box.left + box.width / 2}px`;
      keyBadge.style.top = `${box.top + 12}px`;
    }
  }

  // ---------- keep the current Short when the window is resized ----------
  // YouTube works out the current Short from the scroll offset of the feed and an
  // item height it measured earlier. When the feed changes height the browser keeps
  // the Short in place but still fires a scroll event, and with the old height
  // YouTube jumps to another Short. Keep those scroll events from YouTube until it
  // has measured again (meanwhile it sets overflow-y: hidden on the feed).
  let feed = null;
  let feedHeight = 0;
  let feedResizedAt = 0;

  function feedResizing(box) {
    if (box !== feed) { feed = box; feedHeight = box.clientHeight; }
    if (box.clientHeight !== feedHeight) { feedHeight = box.clientHeight; feedResizedAt = Date.now(); }
    return Date.now() - feedResizedAt < 400 || box.style.overflowY === 'hidden';
  }

  document.addEventListener('scroll', e => {
    if (e.target.id === 'shorts-container' && feedResizing(e.target)) e.stopImmediatePropagation();
  }, true);

  // ---------- pause / resume key, double speed while it is held ----------
  const HOLD_MS = 400;  // pressed for longer, the key counts as held
  const WISH_MS = 2500; // how long a pause asked for too early waits for its Short to start
  let rebinding = null;
  let press = null;     // the key is down: { video, paused, timer, boosted, rate }
  let wish = null;      // a pause is waiting for the Short to start: { until, moved }
  let feedMovedAt = 0;  // when the feed last scrolled
  let pressing = false; // the script is pressing YouTube's play button itself
  const typing = t => t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName));

  const block = e => { e.preventDefault(); e.stopImmediatePropagation(); };

  // Pause and resume are YouTube's to do, and seen to be asked for. A video paused
  // behind the page's back, after a key that nothing else got to see, is a pause
  // that nobody asked for to YouTube and to other extensions: some start the video
  // again a moment later. So the key press is left visible (see below), and the
  // script presses YouTube's own play button of the Short, as a click would.

  // YouTube's play / pause button of a Short: there also while its controls are hidden
  const playButton = video => video.closest('ytd-reel-video-renderer')
    ?.querySelector('ytd-shorts-player-controls #play-pause-button-shape button') || null;

  function pressButton(button) {
    const r = button.getBoundingClientRect();
    const at = { bubbles: true, cancelable: true, composed: true, button: 0,
      clientX: r.left + r.width / 2, clientY: r.top + r.height / 2 };
    pressing = true;
    try {
      button.dispatchEvent(new PointerEvent('pointerdown', { ...at, pointerType: 'mouse', buttons: 1 }));
      button.dispatchEvent(new MouseEvent('mousedown', { ...at, buttons: 1 }));
      button.dispatchEvent(new PointerEvent('pointerup', { ...at, pointerType: 'mouse' }));
      button.dispatchEvent(new MouseEvent('mouseup', at));
      button.click();
    } finally {
      pressing = false;
    }
  }

  // Without that button, or if it did not do it: YouTube's player is told, where the
  // script can reach it (not from the isolated world that some script managers run
  // it in), and only then the video itself.
  function direct(video, paused) {
    const node = video.closest('.html5-video-player');
    const player = [node, node?.wrappedJSObject].find(p => // wrappedJSObject: the page's side, in Firefox
      p && typeof p.pauseVideo === 'function' && typeof p.playVideo === 'function');
    if (player) { if (paused) player.pauseVideo(); else player.playVideo(); }
    else if (paused) video.pause();
    else video.play().catch(() => {});
  }

  let checkTimer = 0;
  function setPaused(video, paused) {
    clearTimeout(checkTimer);
    if (video.paused === paused) return;
    const button = playButton(video);
    if (button) pressButton(button); else direct(video, paused);
    checkTimer = setTimeout(() => { if (video.paused !== paused) direct(video, paused); }, 150);
  }

  // On the way to the next Short the player still holds the previous one, and
  // YouTube keeps it hidden until the new Short has started. A pause in between
  // would stop the wrong Short, or leave the new one half started: no picture, no
  // info. So it waits for the Short it was meant for.
  const feedMoving = () => Date.now() - feedMovedAt < 300;
  function arriving(video) {
    const p = video.closest('.html5-video-player');
    return feedMoving() ||
      (!!p && (p.classList.contains('unstarted-mode') || getComputedStyle(p).visibility === 'hidden'));
  }

  // Every frame: the pause that is waiting. It is for the Short the user was on the
  // way to, so it is dropped once the user has moved on (a second new Short since
  // the tap). It does not wait for ever: if YouTube never shows the Short as
  // started, a video that plays is paused all the same.
  function grantWish(video) {
    if (!wish) return;
    const late = Date.now() > wish.until;
    if (!video || video.paused || feedMoving()) { if (late) wish = null; return; }
    if (arriving(video) && !late) return;
    wish = null;
    setPaused(video, true);
    showKey('❚❚', 700);
  }

  // The key is the user's own way to ask for a pause, so the press is not hidden:
  // only what the browser would do with it (scroll, press a focused button) is
  // stopped. YouTube and extensions see it. If YouTube acts on it itself, the
  // script finds the video already as wanted and leaves it. The repeats of a held
  // key, and its release after a hold, are of no use to anyone and are hidden.
  window.addEventListener('keydown', e => {
    if (!e.isTrusted) return;
    if (rebinding) {
      block(e);
      if (e.code !== 'Escape') { settings.playKey = e.code; save(); }
      rebinding();
      rebinding = null;
      return;
    }
    const target = e.composedPath()[0];
    if (!onShorts() || e.code !== settings.playKey || e.ctrlKey || e.altKey || e.metaKey ||
        typing(target) || target.closest?.('#sh-panel')) return;
    const v = activeVideo();
    if (!v) return;
    if (e.repeat || press) { block(e); return; }
    e.preventDefault();
    press = { video: v, paused: v.paused, timer: setTimeout(() => {
      Object.assign(press, { boosted: true, rate: v.playbackRate });
      wish = null;
      v.playbackRate = 2;
      setPaused(v, false);
      showKey('2× ▶▶');
    }, HOLD_MS) };
  }, true);

  // The badge on the video. It stays while the key is held; after a tap it shows
  // for a moment (ms) what the tap did. No text hides it.
  let keyTimer = 0;
  function showKey(text, ms = 0) {
    clearTimeout(keyTimer);
    if (text) keyBadge.textContent = text;
    keyBadge.classList.toggle('show', !!text);
    keyTimer = ms && setTimeout(() => keyBadge.classList.remove('show'), ms);
  }

  // A tap pauses or resumes, a hold ends the way it started: paused is how the
  // video was when the key went down.
  function release(tap) {
    if (!press) return;
    const { video, paused, timer, boosted, rate } = press;
    press = null;
    clearTimeout(timer);
    showKey('');
    if (boosted) {
      video.playbackRate = rate;
      setPaused(video, paused);
    } else if (tap) {
      const pause = !paused && !wish; // a second tap takes a waiting pause back
      wish = null;
      showKey(pause ? '❚❚' : '▶', 700);
      // once YouTube has had the key too
      setTimeout(() => {
        if (pause && !video.paused && arriving(video)) wish = { until: Date.now() + WISH_MS, moved: 0 };
        else setPaused(video, pause);
      }, 0);
    }
  }

  window.addEventListener('keyup', e => {
    if (!e.isTrusted || e.code !== settings.playKey || !press) return;
    if (press.boosted) block(e); else e.preventDefault();
    release(true);
  }, true);
  window.addEventListener('blur', () => release(false));

  // ---------- a second click on what opened a side panel closes it ----------
  // YouTube's comments button, the title (description) and the shop sticker only open
  // their panel. Which click opens which panel is learned by watching: a panel that
  // appears right after a click was opened by it. A button is recognised by its
  // icon, another part of the info by its element's name. Links that lead elsewhere
  // and plain text buttons are left alone. Only the user's own clicks count, and
  // only on the Short they were made on: a panel that YouTube brings back on the
  // next Short was not opened by the click on the arrow that led there.
  const openPanel = () => [...document.querySelectorAll(
    'ytd-shorts ytd-engagement-panel-section-list-renderer[visibility$="EXPANDED"]')].find(p => p.offsetWidth);
  const CLOSE = '#visibility-button button, yt-video-title-header-view-model button';
  const openers = new Set(); // panel id + what opens it
  let lastClick = null;      // { opener, at }: the latest click that may open a panel
  let shownPanel = '';       // id of the panel that was open at the last frame
  let shownSince = 0;        // when it appeared
  let closeTried = 0;        // shownSince of the panel the script has tried to close

  // every frame: only the latest click, and only a moment ago, counts as the opener
  function learnOpener() {
    const id = openPanel()?.getAttribute('target-id') || '';
    if (id === shownPanel) return;
    if (id && lastClick && Date.now() - lastClick.at < 600) openers.add(id + lastClick.opener);
    shownPanel = id;
    shownSince = Date.now();
    lastClick = null;
  }

  function openerOf(target) {
    if (target.closest('a[href]')) return null;
    const icon = target.closest('ytd-shorts button')?.querySelector('svg path')?.getAttribute('d');
    if (icon || !target.closest(`ytd-shorts :is(${ALL})`)) return icon;
    const named = node => (node.localName.includes('-') ? node : named(node.parentElement));
    const name = named(target).localName;
    return name.includes('button') ? null : name;
  }

  document.addEventListener('click', e => {
    const panel = openPanel();
    const opener = e.isTrusted && !pressing && onShorts() && e.target.closest &&
      !panel?.contains(e.target) && openerOf(e.target);
    if (!opener) return;
    const id = panel?.getAttribute('target-id') || '';
    const close = panel?.querySelector(CLOSE);
    const known = close && openers.has(id + opener);
    // A panel that is still there after the script's try to close it: this click is
    // YouTube's and the next one tries again, so that a button can never stay dead.
    if (known && closeTried !== shownSince) {
      block(e);
      if (Date.now() - shownSince > 500) { // not the second half of a double click
        closeTried = shownSince;
        close.click();
      }
    } else {
      if (known) closeTried = 0;
      lastClick = { opener, at: Date.now() };
    }
  }, true);

  // ---------- the badge of a dubbed Short opens the list of audio tracks ----------
  // YouTube shows the badge as plain text and keeps the choice of the audio track
  // two clicks away, in the ⋮ menu of the player. A click on the badge goes that
  // way for the user: it opens the menu, unseen, and picks its audio track entry,
  // recognised by its icon or its name. If the menu has none, the menu itself is
  // shown. With the list open a click only closes it, as any click outside a menu.
  const AUDIO_ICON = 'M19.4.2a1 1 0 00-.2 1.4'; // how the icon of that entry starts
  const shown = node => node.getClientRects().length > 0;
  const menuList = () =>
    [...document.querySelectorAll('ytd-popup-container yt-list-view-model')].find(shown);
  let menuWasOpen = false; // when the mouse button went down
  let picking = null;      // on the way to the list: { until, entry, text }

  window.addEventListener('pointerdown', () => { menuWasOpen = !!menuList(); },
    { capture: true, passive: true });

  // The ⋮ button of the playing Short. Its place among the buttons and its label
  // differ between YouTube's layouts and languages (the last button of the player
  // can be the full screen one), so it is recognised by its icon: the only one
  // that is a thin line of dots. No such button, no click.
  function moreButton() {
    const scope = activeVideo()?.closest('ytd-reel-video-renderer') || document.querySelector('ytd-shorts');
    const dots = button => {
      try {
        const { width, height } = button.querySelector('svg').getBBox();
        return Math.min(width, height) > 0 && Math.max(width, height) > 2.5 * Math.min(width, height);
      } catch (e) { return false; } // no icon, or one that is not drawn
    };
    return [...(scope?.querySelectorAll('button') || [])].find(b =>
      shown(b) && !b.closest('ytd-engagement-panel-section-list-renderer') && dots(b));
  }

  document.addEventListener('click', e => {
    if (!onShorts() || !e.target.closest?.(BADGE) || menuWasOpen || picking) return;
    const more = moreButton();
    if (!more) return;
    document.documentElement.classList.add('sh-picking');
    picking = { until: Date.now() + 1000 };
    more.click();
  }, true);

  // every frame on the way: click the entry, then show what has replaced the menu
  function pickAudioTracks() {
    if (!picking) return;
    const list = menuList();
    const items = list ? [...list.querySelectorAll('yt-list-item-view-model')] : [];
    if (!picking.entry) {
      const entry = items.find(i => i.querySelector(`path[d^="${AUDIO_ICON}"]`)) ||
        items.find(i => /[aá]udio/i.test(i.textContent));
      if (entry) {
        Object.assign(picking, { entry, text: entry.textContent });
        (entry.querySelector('button') || entry).click();
        return;
      }
    }
    const replaced = picking.entry && list &&
      (!items.includes(picking.entry) || picking.entry.textContent !== picking.text);
    if (replaced || Date.now() > picking.until) {
      picking = null;
      document.documentElement.classList.remove('sh-picking');
    }
  }

  // ---------- settings panel ----------
  function togglePanel() {
    const open = document.getElementById('sh-panel');
    rebinding = null;
    if (open) return open.remove();

    const check = (key, text) => {
      const box = el('input', { type: 'checkbox', checked: settings[key] });
      box.addEventListener('change', () => { settings[key] = box.checked; save(); });
      return el('label', {}, text, box);
    };
    const choice = (key, text, options) => {
      const list = el('select', {},
        ...Object.entries(options).map(([value, label]) => el('option', { value, textContent: label })));
      list.value = settings[key];
      list.addEventListener('change', () => { settings[key] = list.value; save(); });
      return el('label', {}, text, list);
    };
    // a group: its mode and, beside it, the switch for the mouse cursor
    const group = (key, text) => {
      const row = choice(key, text, MODES);
      const list = row.lastChild;
      const box = el('input', { type: 'checkbox', checked: settings[`${key}Cursor`], title: CURSOR_TIP });
      const sync = () => { box.disabled = settings[key] !== 'load' && settings[key] !== 'hover'; };
      box.addEventListener('change', () => { settings[`${key}Cursor`] = box.checked; save(); });
      list.addEventListener('change', sync);
      sync();
      row.append(el('span', { className: 'sh-pair' }, list, box));
      return row;
    };
    const seconds = (key, text) => {
      const input = el('input', { type: 'number', min: 0, max: 30, step: 0.5, value: settings[key] });
      input.addEventListener('change', () => {
        settings[key] = Math.max(0, Number(input.value) || 0); save();
      });
      return el('label', {}, text, input);
    };
    const button = (text, action) => {
      const b = el('button', { type: 'button', textContent: text });
      b.addEventListener('click', action);
      return b;
    };
    const color = (key, text) => {
      const input = el('input', { type: 'color' });
      const reset = button('Default', () => { settings[key] = DEFAULTS[key]; save(); sync(); });
      const sync = () => {
        input.value = settings[key] || '#ffffff';
        reset.disabled = settings[key] === DEFAULTS[key];
      };
      input.addEventListener('input', () => { settings[key] = input.value; save(); sync(); });
      sync();
      return el('label', {}, text, el('span', { className: 'sh-pair' }, input, reset));
    };
    const keyName = () => settings.playKey.replace(/^(Key|Digit)/, '');
    const keyButton = button(keyName(), () => {
      keyButton.textContent = 'Press a key… (Esc cancels)';
      rebinding = () => { keyButton.textContent = keyName(); };
    });
    const resetKey = button('Reset', () => {
      rebinding = null;
      settings.playKey = DEFAULTS.playKey; save();
      keyButton.textContent = keyName();
    });

    const panel = el('div', { id: 'sh-panel' },
      el('h2', { textContent: 'Shorts hover settings' }),
      check('enabled', 'Enabled'),
      el('h3', { textContent: 'Groups' }),
      el('p', { className: 'sh-note', textContent: `Switch: ${CURSOR_TIP.toLowerCase()}` }),
      ...Object.entries(GROUPS).map(([k, g]) => group(k, g[0])),
      seconds('delay', 'Fade out after (seconds)'),
      el('h3', { textContent: 'Hint' }),
      check('hint', 'Show hint'),
      seconds('hintTime', 'Hint stays for (seconds)'),
      el('h3', { textContent: 'Appearance' }),
      choice('font', 'Title font', FONTS),
      color('textColor', 'Text color'),
      check('blur', 'Blur behind text'),
      color('blurColor', 'Blur color'),
      el('h3', { textContent: 'Pause / resume key · hold for 2× speed' }),
      el('div', { className: 'sh-row' }, keyButton, resetKey),
      el('div', { className: 'sh-row' }, button('Close', togglePanel)));
    panel.addEventListener('keydown', e => e.stopPropagation());
    document.body.append(panel);
  }

  // Add an entry to YouTube's own popup menus (such as the ⋮ menu) on Shorts
  function addMenuItem() {
    if (!onShorts()) return;
    const lists = document.querySelectorAll(
      'ytd-popup-container yt-list-view-model, ytd-popup-container ytd-menu-popup-renderer tp-yt-paper-listbox');
    for (const list of lists) {
      if (!list.getClientRects().length || list.querySelector('.sh-menu-item')) continue;
      const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
      svg.setAttribute('viewBox', '0 0 24 24');
      path.setAttribute('d', 'M19.4 13a7.6 7.6 0 000-2l2.1-1.6-2-3.5-2.5 1a7.4 7.4 0 00-1.7-1L15 3.3h-4l-.4 2.6a7.4 7.4 0 00-1.7 1l-2.5-1-2 3.5L6.6 11a7.6 7.6 0 000 2l-2.1 1.6 2 3.5 2.5-1a7.4 7.4 0 001.7 1l.4 2.6h4l.4-2.6a7.4 7.4 0 001.7-1l2.5 1 2-3.5zM13 15.5a3.5 3.5 0 110-7 3.5 3.5 0 010 7z');
      svg.append(path);
      const item = el('button', { className: 'sh-menu-item' }, svg, 'Shorts hover settings');
      item.addEventListener('click', togglePanel);
      list.prepend(item); // top, so it is visible without scrolling
      window.dispatchEvent(new Event('resize')); // ask the menu to refit
    }
  }
  document.addEventListener('click', () => [100, 400].forEach(t => setTimeout(addMenuItem, t)), true);

  // Fallbacks if YouTube changes its menus
  document.addEventListener('keydown', e => {
    if (e.altKey && e.code === 'KeyH') togglePanel();
  });
  if (typeof GM_registerMenuCommand === 'function') {
    GM_registerMenuCommand('Shorts hover settings', togglePanel);
  }

  applyLook();
  // every frame, so that a new block is hidden or moved before it is painted
  (function frame() {
    requestAnimationFrame(frame);
    update();
    pickAudioTracks();
  })();
})();
