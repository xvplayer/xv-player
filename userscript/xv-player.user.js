// ==UserScript==
// @name         XV Player
// @namespace    https://github.com/xvplayer/xv-player
// @version      4.1
// @description  Pick videos as you browse XVideos, XNXX, Pornhub, YouPorn, RedTube, SpankBang or Eporner, then flick through them in one keyboard-driven player. 18+.
// @author       XV Player contributors
// @license      MIT
// @homepageURL  https://xvplayer.github.io/xv-player/
// @supportURL   https://github.com/xvplayer/xv-player/issues
// @match        *://*.eporner.com/*
// @match        *://*.pornhub.com/*
// @match        *://*.pornhub.org/*
// @match        *://*.redtube.com/*
// @match        *://*.spankbang.com/*
// @match        *://*.xnxx.com/*
// @match        *://*.xvideos.com/*
// @match        *://*.youporn.com/*
// @grant        GM_getValue
// @grant        GM_setValue
// @grant        GM_deleteValue
// @grant        GM_addValueChangeListener
// @grant        GM_addStyle
// @run-at       document-start
// ==/UserScript==
(() => {
// Stands in for the extension's chrome.* calls, using the script manager's storage (shared by all tabs, kept until cleared).
const chrome = (() => {
  const heard = [], watching = new Set();
  const watch = key => {
    if (watching.has(key)) return;
    watching.add(key);
    GM_addValueChangeListener(key, (k, oldValue, newValue, remote) => {
      if (remote) for (const f of heard) f({ [k]: { oldValue, newValue } }, 'local');
    });
  };
  const local = {
    async get(keys) {
      const out = {};
      for (const k of [].concat(keys)) { watch(k); const v = GM_getValue(k); if (v !== undefined) out[k] = v; }
      return out;
    },
    async set(items) { for (const [k, v] of Object.entries(items)) { watch(k); GM_setValue(k, v); } },
    async remove(keys) { for (const k of [].concat(keys)) GM_deleteValue(k); },
  };
  return {
    storage: { local, session: local, onChanged: { addListener: f => heard.push(f) } },
    runtime: { sendMessage: async msg => (msg === 'aks-ready' ? 'local' : undefined) },
    extension: {},
  };
})();

// ---------- seek.js ----------
(() => {
  // Seconds per key press (player.js has the same numbers).
  const ARROW = { fwd: 15, back: 10 };
  const BIG_ARROW = { fwd: 60, back: 30 }; // with Shift

  function pickVideo() {
    const vids = [...document.querySelectorAll('video')];
    if (!vids.length) return null;
    const playing = vids.find(v => !v.paused && v.readyState > 1);
    if (playing) return playing;
    return vids.sort((a, b) => (b.clientWidth * b.clientHeight) - (a.clientWidth * a.clientHeight))[0];
  }

  window.addEventListener('keydown', (e) => {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    if (document.getElementById('aks-player')) return; // the player handles its own keys
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const t = e.target;
    if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))) return;

    const v = pickVideo();
    if (!v || !isFinite(v.duration)) return;

    const size = e.shiftKey ? BIG_ARROW : ARROW;
    v.currentTime = Math.max(0, Math.min(v.duration, v.currentTime + (e.key === 'ArrowRight' ? size.fwd : -size.back)));
    e.preventDefault();
    e.stopImmediatePropagation(); // stop the site also seeking (double jump)
  }, true);
})();

// ---------- the player: top page only, once the page has loaded ----------
if (window.top === window) {
  GM_addStyle(`
#aks-launch { position: fixed; right: 20px; bottom: 20px; z-index: 2147483646; display: flex; align-items: center; gap: 8px; }
#aks-launch button { padding: 12px 18px; border: 0; border-radius: 8px; background: #c8102e; color: #fff; font: 600 15px system-ui, sans-serif; cursor: pointer; }
#aks-launch button.aks-small { padding: 9px 12px; background: #333; font-size: 13px; }
#aks-launch [hidden], #aks-player [hidden] { display: none !important; }
#aks-player { position: fixed; inset: 0; z-index: 2147483647; display: flex; flex-direction: column; background: #000; color: #fff; font: 15px system-ui, sans-serif; }
#aks-player * { box-sizing: border-box; }
#aks-player .aks-top { display: flex; justify-content: space-between; align-items: center; gap: 16px; padding: 10px 16px; }
#aks-player .aks-title { color: #fff; overflow: hidden; white-space: nowrap; text-overflow: ellipsis; }
#aks-player .aks-stage { position: absolute; inset: 0; }
#aks-player video { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: contain; }
#aks-player .aks-msg { position: absolute; inset: 0; display: flex; align-items: center; justify-content: center; padding: 20px; text-align: center; pointer-events: none; }
#aks-player .aks-seek { width: calc(100% - 32px); margin: 10px 16px 0; accent-color: #c8102e; cursor: pointer; }
#aks-player .aks-bar { display: flex; align-items: center; justify-content: center; flex-wrap: wrap; gap: 8px; padding: 10px 16px 14px; }
#aks-player button { white-space: nowrap; flex: none; padding: 9px 14px; border: 0; border-radius: 6px; background: #2b2b2b; color: #fff; font: inherit; cursor: pointer; }
#aks-player button:hover:not(:disabled) { background: #444; }
#aks-player button:disabled { opacity: .35; cursor: default; }
#aks-player button[aria-pressed="true"] { background: #fff; color: #000; }
#aks-player .aks-play { min-width: 84px; background: #c8102e; }
#aks-player .aks-time, #aks-player .aks-count { min-width: 120px; font-variant-numeric: tabular-nums; }
#aks-player .aks-count { text-align: right; }
#aks-player .aks-strip { position: relative; flex: none; display: flex; gap: 6px; padding: 0 16px 10px; overflow-x: auto; overflow-y: hidden; scrollbar-width: thin; scrollbar-color: #555 #000; }
#aks-player .aks-tile { position: relative; width: 96px; height: 54px; padding: 0; overflow: hidden; border-radius: 4px; opacity: .65; }
#aks-player .aks-tile:hover, #aks-player .aks-tile[aria-current] { opacity: 1; }
#aks-player .aks-tile[aria-current] { cursor: default; }
#aks-player .aks-tile[aria-current]::after { content: ""; position: absolute; inset: 0; border: 3px solid #c8102e; border-radius: 4px; }
#aks-player .aks-tile span { position: absolute; inset: 4px; overflow: hidden; white-space: normal; font-size: 11px; line-height: 1.2; text-align: left; }
#aks-player .aks-tile img { position: absolute; inset: 0; width: 100%; height: 100%; max-width: none; object-fit: cover; }
#aks-player .aks-top, #aks-player .aks-bottom { position: absolute; left: 0; right: 0; transition: opacity .25s; }
#aks-player .aks-top { top: 0; background: linear-gradient(rgba(0,0,0,.8), transparent); }
#aks-player .aks-bottom { bottom: 0; background: linear-gradient(transparent, rgba(0,0,0,.85) 30%); }
#aks-player .aks-corner { display: flex; gap: 8px; flex: none; }
#aks-player .aks-strip { scrollbar-color: #777 transparent; }
#aks-player .aks-vol { width: 90px; accent-color: #c8102e; cursor: pointer; }
#aks-player .aks-full { font-size: 18px; line-height: 1; }
#aks-player.aks-idle, #aks-player.aks-idle * { cursor: none !important; }
#aks-player.aks-idle .aks-top, #aks-player.aks-idle .aks-bottom { opacity: 0; pointer-events: none; }
#aks-player .aks-flash { position: absolute; top: 18%; left: 50%; transform: translateX(-50%); padding: 8px 16px; border-radius: 8px; background: rgba(0,0,0,.7); font-size: 20px; opacity: 0; transition: opacity .15s; pointer-events: none; }
#aks-player .aks-flash.aks-on { opacity: 1; }
#aks-player .aks-help { position: absolute; top: 50%; left: 50%; transform: translate(-50%, -50%); display: grid; grid-template-columns: auto auto; gap: 8px 24px; padding: 22px 28px; border-radius: 10px; background: rgba(20,20,20,.95); }
#aks-player .aks-bar { gap: 6px; }
#aks-player .aks-bar button { padding: 8px 10px; font-size: 14px; }
#aks-player .aks-bar .aks-full { font-size: 18px; padding: 8px 10px; }
#aks-player .aks-time, #aks-player .aks-count { min-width: 80px; white-space: nowrap; }

.aks-pickable { position: relative !important; }
.aks-pick { all: initial !important; position: absolute !important; top: 6px !important; left: 6px !important; z-index: 2147483000 !important; padding: 6px 10px !important; border-radius: 6px !important; background: rgba(0,0,0,.8) !important; color: #fff !important; font: 600 13px system-ui, sans-serif !important; cursor: pointer !important; }
.aks-pick:hover { background: #555 !important; }
.aks-pick.aks-in { background: #c8102e !important; }
.aks-picked { outline: 3px solid #c8102e !important; outline-offset: -3px !important; }
#aks-player .aks-tile { width: 52px; height: 30px; }
#aks-player .aks-strip { gap: 4px; }
#aks-player .aks-tile span { font-size: 8px; inset: 2px; }
#aks-player .aks-big { position: absolute; width: min(360px, 60vw); overflow: hidden; border: 2px solid #fff; border-radius: 8px; background: #111; box-shadow: 0 6px 24px rgba(0,0,0,.7); pointer-events: none; }
#aks-player .aks-big img { display: block; width: 100%; aspect-ratio: 16 / 9; max-width: none; object-fit: cover; }
#aks-player .aks-big div { padding: 8px 10px; overflow: hidden; white-space: nowrap; text-overflow: ellipsis; font-size: 14px; }
#aks-player .aks-nav { display: flex; gap: 6px; margin-right: auto; }
#aks-player .aks-count { margin-left: auto; }

.aks-menu { position: absolute; display: flex; flex-direction: column; gap: 4px; width: min(280px, 80vw); max-height: min(60vh, 480px); padding: 8px; overflow-y: auto; border-radius: 10px; background: rgba(20,20,20,.97); color: #fff; box-shadow: 0 6px 24px rgba(0,0,0,.6); font: 14px system-ui, sans-serif; }
#aks-launch .aks-menu { right: 0; bottom: calc(100% + 8px); }
#aks-player .aks-menu { top: 60px; right: 16px; }
#aks-launch .aks-menu .aks-item, #aks-player .aks-menu .aks-item { flex: none; width: 100%; padding: 10px 12px; overflow: hidden; border-radius: 6px; background: transparent; color: #fff; font: 14px system-ui, sans-serif; text-align: left; white-space: nowrap; text-overflow: ellipsis; }
#aks-launch .aks-menu .aks-item:hover, #aks-player .aks-menu .aks-item:hover { background: #444; }
.aks-menu .aks-note { padding: 8px 10px; line-height: 1.4; }
#aks-player .aks-pickme { min-width: 42px; font-weight: 600; }
#aks-player.aks-idle.aks-peek .aks-bottom { opacity: 1; }
#aks-player .aks-x { display: none; position: absolute; top: 0; right: 0; width: 20px; height: 20px; border-radius: 0 4px 0 6px; background: rgba(0,0,0,.85); color: #fff; font: 700 12px/20px system-ui, sans-serif; text-align: center; cursor: pointer; z-index: 1; }
#aks-player .aks-tile:hover .aks-x { display: block; }
#aks-player .aks-x:hover { background: #c8102e; }
#aks-player .aks-tile.aks-leaving img, #aks-player .aks-tile.aks-leaving span { opacity: .3; }
#aks-player .aks-tile.aks-leaving .aks-x { display: none; }
#aks-player .aks-undo { position: absolute; top: 64px; left: 50%; transform: translateX(-50%); display: flex; align-items: center; gap: 14px; padding: 8px 8px 8px 16px; border-radius: 8px; background: rgba(20,20,20,.95); white-space: nowrap; }
#aks-player .aks-undo button { background: #c8102e; }
#aks-ontop { all: initial; position: absolute; z-index: 2147483645; padding: 10px 14px; border-radius: 8px; background: #c8102e; color: #fff; font: 600 14px system-ui, sans-serif; white-space: nowrap; cursor: pointer; box-shadow: 0 2px 10px rgba(0,0,0,.5); opacity: .9; }
#aks-ontop:hover { opacity: 1; background: #e0173a; }
#aks-player .aks-look { position: absolute; width: 240px; max-width: 45vw; overflow: hidden; border: 2px solid #fff; border-radius: 8px; background: #111; box-shadow: 0 6px 24px rgba(0,0,0,.7); pointer-events: none; text-align: center; font-variant-numeric: tabular-nums; }
#aks-player .aks-look video { position: static; display: block; width: 100%; height: auto; aspect-ratio: 16 / 9; object-fit: contain; background: #000; opacity: .35; }
#aks-player .aks-look.aks-ready video { opacity: 1; }
#aks-player .aks-look.aks-nopic video { display: none; }
#aks-player .aks-look.aks-nopic { width: auto; min-width: 70px; }
#aks-player .aks-look div { padding: 4px 8px; font-size: 14px; }

/* Buttons: icons, three fixed groups, big targets */
#aks-player .aks-info { display: flex; justify-content: space-between; padding: 6px 16px 0; font-variant-numeric: tabular-nums; }
#aks-player .aks-bar { display: grid; grid-template-columns: 1fr auto 1fr; align-items: center; gap: 12px; padding: 4px 16px 12px; }
#aks-player .aks-group { display: flex; align-items: center; gap: 8px; }
#aks-player .aks-group:last-child { justify-content: flex-end; }
#aks-player .aks-bar button, #aks-player .aks-bar .aks-full, #aks-player .aks-corner button { position: relative; display: flex; align-items: center; justify-content: center; gap: 8px; min-width: 38px; height: 36px; padding: 0 8px; border-radius: 9px; background: rgba(50,50,50,.9); font: 600 14px system-ui, sans-serif; }
#aks-player .aks-bar .aks-play { width: 48px; min-width: 48px; height: 48px; border-radius: 50%; background: #fff; color: #000; }
#aks-player .aks-bar button:hover:not(:disabled), #aks-player .aks-corner button:hover { background: #666; }
#aks-player .aks-bar .aks-play:hover:not(:disabled) { background: #ddd; }
#aks-player .aks-bar button[aria-pressed="true"], #aks-player .aks-corner button[aria-pressed="true"] { background: #c8102e; color: #fff; }
#aks-player .aks-bar button[aria-pressed="true"]:hover, #aks-player .aks-corner button[aria-pressed="true"]:hover { background: #e0173a; }
#aks-player .aks-bar svg, #aks-player .aks-corner svg { display: block; flex: none; width: 21px; height: 21px; fill: currentColor; pointer-events: none; }
#aks-player .aks-bar .aks-play svg { width: 28px; height: 28px; }
#aks-player .aks-bar .aks-back svg, #aks-player .aks-bar .aks-fwd svg { width: 26px; height: 26px; }
#aks-player svg .aks-line { fill: none; stroke: currentColor; stroke-width: 2; stroke-linecap: round; }
#aks-player svg text { font: 700 6.5px system-ui, sans-serif; text-anchor: middle; }
#aks-player .aks-qm { font-size: 18px; }
#aks-player button[data-tip]:hover::after { content: attr(data-tip); position: absolute; bottom: calc(100% + 8px); left: 50%; transform: translateX(-50%); padding: 6px 10px; border-radius: 6px; background: #fff; color: #000; font: 600 13px system-ui, sans-serif; white-space: nowrap; pointer-events: none; z-index: 2; }
#aks-player .aks-group:first-child button[data-tip]:hover::after { left: 0; transform: none; }
#aks-player .aks-group:last-child button[data-tip]:hover::after { left: auto; right: 0; transform: none; }
#aks-player .aks-corner button[data-tip]:hover::after { top: calc(100% + 8px); bottom: auto; left: auto; right: 0; transform: none; }
@media (max-width: 1280px) { #aks-player .aks-word { display: none; } }
@media (max-width: 680px) {
  #aks-player .aks-vol { display: none; }
  #aks-player .aks-bar { gap: 6px; padding: 4px 8px 10px; }
  #aks-player .aks-group { gap: 4px; }
  #aks-player .aks-bar button, #aks-player .aks-bar .aks-full { min-width: 34px; padding: 0 5px; }
  #aks-player .aks-bar .aks-play { width: 44px; min-width: 44px; height: 44px; }
}
@media (max-width: 480px) {
  #aks-player .aks-bar { grid-template-columns: 1fr 1fr; }
  #aks-player .aks-group:nth-child(2) { grid-column: 1 / -1; grid-row: 1; justify-content: center; }
}

/* Red line: 8px circle (was 16), with a taller area that still takes clicks */
#aks-player .aks-seek { -webkit-appearance: none; appearance: none; height: 16px; padding: 0; border: 0; background: transparent; }
#aks-player .aks-seek::-webkit-slider-runnable-track { height: 6px; border: 0; border-radius: 3px; background: linear-gradient(#c8102e, #c8102e) 0 / calc(4px + (100% - 8px) * var(--aks-at, 0)) 100% no-repeat #777; }
#aks-player .aks-seek::-webkit-slider-thumb { -webkit-appearance: none; appearance: none; width: 8px; height: 8px; margin-top: -1px; border: 0; border-radius: 50%; background: #c8102e; box-shadow: none; }
#aks-player .aks-bar button.aks-busy { opacity: .5; cursor: progress; }
#aks-player .aks-info { align-items: center; }
#aks-player .aks-info-r { display: flex; align-items: center; gap: 10px; margin-left: auto; }
#aks-player .aks-info button.aks-selbtn { padding: 3px 10px; border-radius: 5px; font-size: 13px; }
#aks-player .aks-selbar { display: flex; align-items: center; justify-content: flex-end; gap: 10px; padding: 0 16px 8px; font-size: 14px; }
#aks-player .aks-selbar span { margin-right: auto; color: #ddd; }
#aks-player .aks-selbar button { padding: 6px 12px; }
#aks-player .aks-selbar button.aks-selremove:not(:disabled) { background: #c8102e; }
#aks-player .aks-selbar button.aks-selremove:hover:not(:disabled) { background: #e0173a; }
#aks-player.aks-selecting .aks-strip { user-select: none; }
#aks-player.aks-selecting .aks-tile .aks-x { display: none; }
#aks-player.aks-selecting .aks-tile { cursor: pointer; }
#aks-player .aks-tile.aks-ticked { opacity: 1; }
#aks-player .aks-tile.aks-ticked::before { content: "\\2713"; position: absolute; inset: 0; z-index: 1; display: flex; align-items: center; justify-content: center; border: 3px solid #fff; border-radius: 4px; background: rgba(200,16,46,.55); color: #fff; font: 700 22px/1 system-ui, sans-serif; }
#aks-player .aks-spacer { flex: none; width: 0; height: 1px; }
/* watched: red bar for how far you got, on the site's thumbnails and in the player's strip */
.aks-seen { all: initial !important; position: absolute !important; left: 0 !important; right: 0 !important; bottom: 0 !important; height: 4px !important; background: rgba(255,255,255,.35) !important; z-index: 2147482999 !important; pointer-events: none !important; }
.aks-seen > b { all: initial !important; display: block !important; height: 100% !important; background: #c8102e !important; }
.aks-seen > span { all: initial !important; position: absolute !important; left: 4px !important; bottom: 7px !important; padding: 2px 6px !important; border-radius: 4px !important; background: rgba(0,0,0,.8) !important; color: #fff !important; font: 600 11px system-ui, sans-serif !important; }
#aks-player .aks-tile .aks-seen { height: 3px !important; }
#aks-player .aks-tile .aks-seen > span { display: none !important; }
/* your own playlists in the menu: name, with a delete x */
.aks-menu .aks-row { display: flex; align-items: center; gap: 4px; }
.aks-menu .aks-row .aks-item { flex: 1 1 auto !important; min-width: 0; width: auto !important; }
#aks-launch .aks-menu .aks-del, #aks-player .aks-menu .aks-del { flex: none; width: 32px; height: 32px; padding: 0; border-radius: 6px; background: transparent; color: #aaa; font: 14px system-ui, sans-serif; }
#aks-launch .aks-menu .aks-del:hover, #aks-player .aks-menu .aks-del:hover { background: #c8102e; color: #fff; }
/* the "save as playlist" box (3.21) */
#aks-player .aks-savebox { position: absolute; inset: 0; z-index: 5; display: flex; align-items: center; justify-content: center; padding: 16px; background: rgba(0,0,0,.6); transition: opacity .3s; cursor: auto !important; }
#aks-player .aks-savebox * { cursor: auto !important; }
#aks-player .aks-savepanel { width: 440px; max-width: 100%; padding: 26px 28px; border: 1px solid #333; border-radius: 14px; background: #1e1e1e; box-shadow: 0 12px 40px rgba(0,0,0,.6); }
#aks-player .aks-savetag { display: flex; align-items: center; gap: 6px; color: #e5484d; font: 600 12px system-ui, sans-serif; }
#aks-player .aks-savetag svg { width: 16px; height: 16px; fill: currentColor; flex: none; }
#aks-player .aks-savehead { margin: 10px 0 18px; color: #fff; font: 600 18px system-ui, sans-serif; }
#aks-player .aks-savename { display: block; width: 100%; margin: 0; padding: 4px 0 6px; border: 0; border-bottom: 2px solid #555; border-radius: 0; background: transparent; color: #fff; font: 26px system-ui, sans-serif; caret-color: #e5484d; outline: none; cursor: text !important; }
#aks-player .aks-savename:focus { border-bottom-color: #e5484d; }
#aks-player .aks-saverow { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 12px; margin-top: 22px; }
#aks-player .aks-savehint { color: #888; font: 12px system-ui, sans-serif; }
#aks-player .aks-savebtns { display: flex; gap: 10px; margin-left: auto; }
#aks-player .aks-savepanel button { padding: 8px 18px; border: 1px solid #555; border-radius: 8px; background: transparent; color: #fff; font: 600 14px system-ui, sans-serif; cursor: pointer !important; }
#aks-player .aks-savepanel .aks-saveok { border-color: #e5484d; background: #e5484d; }
#aks-player .aks-savepanel .aks-saveok:disabled { border-color: #3a3a3a; background: #3a3a3a; color: #777; cursor: default !important; }
#aks-player .aks-savebox.aks-done { background: transparent; pointer-events: none; }
#aks-player .aks-done .aks-savepanel { width: auto; padding: 12px 20px; color: #fff; font: 600 15px system-ui, sans-serif; }
#aks-player .aks-savetick { color: #3ecf6e; font-weight: 700; }
#aks-player .aks-savebox.aks-gone { opacity: 0; }
@media (max-width: 480px) { #aks-player .aks-savepanel { padding: 22px 20px; } #aks-player .aks-savename { font-size: 22px; } }
/* Hide watched (3.22) */
#aks-player .aks-tile.aks-hide { display: none; }
`);
  const start = () => {
// The rules for each site XV Player works on: which links are videos, where the thumbnail pictures are,
// and where the site's own player finds the video file. player.js uses the rules for the site you are on
// and is otherwise the same everywhere. A site that is not listed here gets no player (arrow keys still work).
(() => {
  const toUrl = (raw, base = location.href) => { try { return new URL(raw, base); } catch (e) { return null; } };
  const unescape = s => s.replace(/\\\//g, '/').replace(/\\u0026/gi, '&').replace(/&amp;/g, '&');
  const number = s => parseInt(String(s).replace(/^4k$/i, '2160'), 10) || 0; // "1080p" -> 1080
  const best = list => list.sort((a, b) => b.q - a.q).map(x => x.url);
  // Same site, other language address (de.pornhub.com vs www.pornhub.com): ask our own address, or the browser refuses.
  const here = raw => {
    const u = toUrl(raw);
    if (!u) return null;
    const base = h => h.split('.').slice(-2).join('.');
    if (u.host !== location.host && base(u.hostname) === base(location.hostname)) u.host = location.host;
    return u;
  };
  async function getJson(raw, signal) {
    const u = here(raw);
    if (!u) return null;
    const r = await fetch(u.href, { credentials: 'same-origin', signal, headers: { 'X-Requested-With': 'XMLHttpRequest' } });
    if (!r.ok) return null;
    try { return await r.json(); } catch (e) { return null; }
  }

  // XVideos and XNXX (same company, same player): html5player.setVideoHLS / setVideoUrlHigh / setVideoUrlLow.
  function html5player(html, { canHls }) {
    const names = ['setVideoUrlHigh', 'setVideoUrlLow'];
    if (canHls) names.unshift('setVideoHLS');
    const out = [];
    for (const n of names) {
      const m = html.match(new RegExp(n + '\\(\\s*[\'"]([^\'"]+)[\'"]'));
      if (m) out.push(unescape(m[1]));
    }
    return out;
  }

  // Pornhub, YouPorn and RedTube (same company): a list called mediaDefinitions. MP4 entries usually point to
  // a small file on the site that lists the real MP4 addresses by quality; HLS entries are streams.
  async function aylo(html, { canHls, signal }) {
    const defs = [];
    for (const m of html.matchAll(/\{[^{}]*"videoUrl"\s*:\s*"[^"]*"[^{}]*\}/g)) {
      try { defs.push(JSON.parse(m[0])); } catch (e) { /* not one of them */ }
    }
    const mp4 = [], hls = [], seen = new Set();
    const add = (list, raw, q) => {
      const url = raw && unescape(String(raw));
      if (!url || seen.has(url)) return;
      seen.add(url); list.push({ url, q: number(q) });
    };
    for (const d of defs) {
      const url = d.videoUrl && unescape(d.videoUrl), kind = String(d.format || '').toLowerCase();
      if (!url) continue;
      if (kind === 'hls' || /\.m3u8(?:$|\?)/.test(url)) { if (canHls && !d.remote) add(hls, url, d.quality); continue; }
      if (/get_media|\/media\/(?:mp4|hls)/.test(url) || d.remote) {
        const more = await getJson(url, signal).catch(() => null);
        for (const x of Array.isArray(more) ? more : []) {
          const xu = x && x.videoUrl, xk = String(x && x.format || '').toLowerCase();
          if (!xu) continue;
          if (xk === 'hls' || /\.m3u8(?:$|\?)/.test(xu)) { if (canHls) add(hls, xu, x.quality); } else add(mp4, xu, x.quality);
        }
        continue;
      }
      add(mp4, url, d.quality);
    }
    return [...best(hls).slice(0, 1), ...best(mp4)];
  }

  // SpankBang: the page lists each quality, as "720p": ["address"] (newer) or stream_url_720p = 'address' (older).
  function spankbang(html, { canHls }) {
    const mp4 = [], hls = [], seen = new Set();
    const add = (q, raw) => {
      const url = unescape(raw);
      if (!/^https?:/.test(url) || seen.has(url)) return;
      seen.add(url);
      if (/m3u8/i.test(q) || /\.m3u8(?:$|\?)/.test(url)) { if (canHls) hls.push({ url, q: number(q.replace(/\D+/g, '')) }); }
      else if (!/mpd/i.test(q)) mp4.push({ url, q: number(q) });
    };
    for (const m of html.matchAll(/["'](240p|320p|480p|720p|1080p|4k|m3u8(?:_\w+)?)["']\s*:\s*\[\s*["']([^"']+)["']/gi)) add(m[1], m[2]);
    for (const m of html.matchAll(/stream_url_(\w+)\s*=\s*["']([^"']+)["']/g)) add(m[1], m[2]);
    return [...best(hls).slice(0, 1), ...best(mp4)];
  }

  // Eporner: the page has the video's id and a code; the site's own file of addresses is asked for with that code.
  async function eporner(html, { item, signal }) {
    const hash = (html.match(/\bhash\s*[:=]\s*["']([\da-f]{32})["']/i) || [])[1];
    const vid = (html.match(/\bvid\s*[:=]\s*["']([\w]+)["']/) || [])[1] || item.key;
    if (!hash || !vid) return [];
    const code = [0, 8, 16, 24].map(i => parseInt(hash.slice(i, i + 8), 16).toString(36)).join('');
    const data = await getJson(`/xhr/video/${encodeURIComponent(vid)}?hash=${code}&domain=${location.host}&fallback=false&embed=true&supportedFormats=mp4`, signal);
    const list = data && data.sources && data.sources.mp4;
    if (!list || typeof list !== 'object') return [];
    return best(Object.entries(list).filter(([, v]) => v && v.src).map(([k, v]) => ({ url: v.src, q: number(k) })));
  }

  const path = re => u => (u.pathname.match(re) || [])[1] || '';
  const SITES = [
    {
      name: 'XVideos', hosts: /(?:^|\.)xvideos\.com$/i,
      key: u => /^\/video[.\d]/.test(u.pathname) ? u.pathname.split('/')[1] : '',
      // Some lists use redirect-style links but mark the box with the video's id.
      boxKey: box => box.dataset.eid ? 'video.' + box.dataset.eid : 'video' + box.dataset.id,
      boxMark: '[data-eid], [id^="video_"][data-id]',
      blocks: '.thumb-block', titleEnd: /\s*-\s*XVIDEOS\.COM\s*$/i, sources: html5player,
    },
    {
      name: 'XNXX', hosts: /(?:^|\.)xnxx\.com$/i,
      key: u => /^\/video-?(?=[a-z0-9]*\d)[a-z0-9]+(?:\/|$)/i.test(u.pathname) ? u.pathname.split('/')[1] : '',
      blocks: '.thumb-block', titleEnd: /\s*-\s*XNXX\.COM\s*$/i, sources: html5player,
    },
    {
      name: 'Pornhub', hosts: /(?:^|\.)pornhub\.(?:com|org)$/i,
      key: u => u.pathname === '/view_video.php' ? (u.searchParams.get('viewkey') || '').replace(/[^\w]/g, '') : '',
      blocks: '.pcVideoListItem', pager: '.pagination3 a[href], .page_next a[href]',
      titleEnd: /\s*-\s*Pornhub\.com\s*$/i, sources: aylo,
    },
    {
      name: 'YouPorn', hosts: /(?:^|\.)youporn\.com$/i, key: path(/^\/watch\/(\d+)/),
      titleEnd: /\s*[-|]\s*YouPorn(?:\.com)?\s*$/i, sources: aylo,
    },
    {
      name: 'RedTube', hosts: /(?:^|\.)redtube\.com$/i, key: path(/^\/(\d{3,})\/?$/),
      titleEnd: /\s*[-|]\s*RedTube\s*$/i, sources: aylo,
    },
    {
      name: 'SpankBang', hosts: /(?:^|\.)spankbang\.com$/i,
      key: u => (u.pathname.match(/^\/([a-z0-9]+)\/(?:video|play)\//i) || u.pathname.match(/^\/[a-z0-9]+-([a-z0-9]+)\/playlist\//i) || [])[1] || '',
      titleEnd: /\s*[-|]\s*SpankBang\s*$/i, sources: spankbang,
    },
    {
      name: 'Eporner', hosts: /(?:^|\.)eporner\.com$/i, key: path(/^\/(?:video-|hd-porn\/)(\w+)/),
      titleEnd: /\s*[-|]\s*EPORNER\s*$/i, sources: eporner,
    },
  ];
  globalThis.XVP_SITE = SITES.find(s => s.hosts.test(location.hostname)) || null;
})();

// Pick videos on any page (or use a whole page, or your liked list) and flick through them in one player.
(() => {
  const SITE = globalThis.XVP_SITE; // this site's rules (sites.js)
  if (!SITE) return;
  const STEP = 10;        // seconds for the on-screen back/forward buttons
  const ARROW = { fwd: 15, back: 10 };      // seconds for the right / left arrow keys (seek.js has the same numbers)
  const BIG_ARROW = { fwd: 60, back: 30 };  // the same with Shift
  const PEEK_MS = 2000;   // how long the bar shows after an arrow-key skip; skips within this time add up
  const UNDO_MS = 6000;   // how long Undo is offered after removing a thumbnail
  const REST_MS = 120;    // how long the mouse pauses on the red line before its picture loads
  const SKIPS = [0, 10, 20, 30, 60]; // choices for skipping the start of each video, in seconds
  const SKIP_KEY = 'aks-skip';
  const HOLD_MS = 300;    // holding an arrow key this long starts fast scanning
  const IDLE_MS = 3000;   // how long the mouse is still before the controls fade
  const PICKS_KEY = 'aks-picks';
  const VERSION = '4.1';
  const MAX_PAGES = 40;   // most list pages to read
  const LIST_PAGE = /like|favou?rite|playlist/i;
  // The video a page address is for, or '' if it is not a video page.
  const keyOf = u => { try { return u ? SITE.key(u) || '' : ''; } catch (e) { return ''; } };
  const pageKey = () => keyOf(toUrl(location.href));

  // ---------- reading the list ----------
  // Pages can contain broken addresses; those must never stop the plugin.
  function toUrl(raw, base = location.href) {
    try { return new URL(raw, base); } catch (e) { return null; }
  }
  // Which video a link leads to, or '' if it is not a video link.
  function videoKey(a) {
    const u = toUrl(a.getAttribute('href'));
    if (!u || u.origin !== location.origin) return '';
    const key = keyOf(u);
    if (key || !SITE.boxMark) return key;
    // Some lists use redirect-style links, but mark the box with the video's id.
    const box = a.closest(SITE.boxMark);
    if (!box || !(a.querySelector('img') || a.closest('.title'))) return '';
    return SITE.boxKey(box);
  }
  // Thumbnail picture for a block. Sites keep the real address in data-src (or similar) until it is scrolled to.
  const PIC_ATTRS = ['data-src', 'data-mediumthumb', 'data-thumb_url', 'data-original', 'data-thumbnail', 'data-lazy-src', 'src'];
  function thumbIn(block) {
    const img = block.querySelector('img');
    if (!img) return '';
    for (const name of PIC_ATTRS) {
      const raw = (img.getAttribute(name) || '').trim();
      if (!raw || /^data:/i.test(raw)) continue;
      const u = toUrl(raw.replace('THUMBNUM', '1'));
      if (u && (u.protocol === 'https:' || u.origin === location.origin)) return u.href;
    }
    return '';
  }

  function videosInBlock(block, thumb = thumbIn(block)) {
    const found = new Map();
    for (const a of block.querySelectorAll('a[href]')) {
      const key = videoKey(a);
      if (!key) continue;
      const u = toUrl(a.getAttribute('href'));
      const full = (a.getAttribute('title') || '').trim();
      const text = [...a.childNodes].filter(n => !n.classList?.contains('aks-pick')).map(n => n.textContent).join(' ').trim();
      const old = found.get(key);
      if (!old) found.set(key, { key, url: u.href, title: full || text, thumb, full: !!full });
      else if (!old.full && (full || !old.title)) { old.title = full || text; old.full = !!full; }
    }
    return [...found.values()].map(({ full, ...v }) => v);
  }

  // The page's videos. Uses the site's thumbnail blocks if it has them, otherwise any link to a video.
  function videosIn(doc) {
    let all = SITE.blocks ? [...doc.querySelectorAll(SITE.blocks)].flatMap(b => videosInBlock(b)) : [];
    if (!all.length) {
      const cards = cardsIn(doc);
      all = cards.length ? cards.map(c => c.item) : videosInBlock(doc, '');
    }
    return [...new Map(all.map(v => [v.key, v])).values()];
  }

  // Is this element about one video only?
  function onlyOne(node, key) {
    for (const a of node.querySelectorAll('a[href]')) {
      const k = videoKey(a);
      if (k && k !== key) return false;
    }
    return true;
  }
  // Finds each video's box on the page: start at its link and widen until the box holds a picture.
  function cardsIn(doc) {
    const out = [], used = new Set();
    for (const a of doc.querySelectorAll('a[href]')) {
      if (a.closest('#aks-player, #aks-launch')) continue;
      const key = videoKey(a);
      if (!key) continue;
      let box = a;
      for (let i = 0; i < 6 && !box.querySelector('img'); i++) {
        const up = box.parentElement;
        if (!up || up === doc.body || !onlyOne(up, key)) break;
        box = up;
      }
      if (!box.querySelector('img')) continue;
      const block = SITE.blocks && a.closest(SITE.blocks);
      if (block && onlyOne(block, key)) box = block;
      else if (box === a && a.parentElement && a.parentElement !== doc.body && onlyOne(a.parentElement, key)) box = a.parentElement;
      let dup = false;
      for (const u of used) if (u.contains(box) || box.contains(u)) { dup = true; break; }
      if (dup) continue;
      used.add(box);
      const item = videosInBlock(box)[0] || { key, url: a.href, title: '', thumb: thumbIn(box) };
      out.push({ box, item });
    }
    // Some layouts keep the title outside the picture's box.
    const bare = out.filter(c => !c.item.title);
    if (bare.length) {
      const titles = new Map(videosInBlock(doc, '').map(v => [v.key, v.title]));
      for (const c of bare) c.item.title = titles.get(c.item.key) || '';
    }
    return out;
  }

  function pagesIn(doc, base = location.href) {
    return [...doc.querySelectorAll(SITE.pager || '.pagination a[href]')]
      .map(a => toUrl(a.getAttribute('href'), base))
      .filter(u => u && u.origin === location.origin && LIST_PAGE.test(u.pathname))
      .map(u => u.origin + u.pathname + u.search);
  }

  async function getDoc(url) {
    const r = await fetch(url, { credentials: 'same-origin' });
    if (!r.ok) throw new Error('HTTP ' + r.status);
    // Sent somewhere else (a sign-in page, say) is not the list that was asked for.
    const asked = toUrl(url), got = toUrl(r.url);
    if (r.redirected && LIST_PAGE.test(asked.pathname) && !(got.origin === location.origin && LIST_PAGE.test(got.pathname))) throw new Error('moved');
    return new DOMParser().parseFromString(await r.text(), 'text/html');
  }

  // ---------- shortcuts ----------
  // Finds links to the liked list and playlists among the links the page already has (shown or in a closed menu).
  // Nothing is hard-coded, so this depends on how the real page words its links and addresses.
  const LIKED_PART = /^_?(?:tab)?(?:my[-_]?)?(?:videos?[-_]?)?(?:i[-_]?)?like[sd]?(?:[-_]?videos?)?$/i;
  const LIKE_ACTION = /^(?:video[-_]?)?like(?:[-_]?videos?)?$/i; // "like this video", not a list
  const LIST_PART = /^_?(?:tab)?(?:my[-_]?)?(?:favou?rites?|playlists?)(?:[-_]?(?:videos?|lists?))?$/i;
  const LIKED_TEXT = /^(?:my |your )?(?:liked(?: videos)?|likes|videos i(?:'ve)? liked?|i like)$/i;
  const LIST_TEXT = /^(?:my |your )?(?:favou?rites?(?: videos)?|playlists?)$/i;
  const ACTION = /^(?:add|remove|delete|edit|create|unlike|vote|report|share|log-?in|log-?out|sign-?in|sign-?up)$/i;
  const ACTION_TEXT = /^\W*(?:add|remove|delete|edit|create|new|save|share|report|rename)\b.*\b(?:playlists?|favou?rites?|likes?)\b/i;
  const MENU_AREA = ['header', 'nav', '[role="navigation"]', '[role="menu"]',
    ...['menu', 'header', 'account'].flatMap(w => [`[id*="${w}" i]`, `[class*="${w}" i]`])].join(',');
  const kindOf = part => LIKED_PART.test(part) && !LIKE_ACTION.test(part) ? 'liked' : LIST_PART.test(part) ? 'list' : '';

  const LIST_WORD = /\b(?:playlists|favou?rites)\b/i;
  const ACCOUNT = /^(?:my[-_ ]?)?(?:account|profile)$/i;

  // own: the page is one of the user's own list pages, so addresses deeper down count too.
  function shortcutsIn(doc, base = location.href, own = false) {
    const found = new Map();
    for (const a of doc.querySelectorAll('a[href]')) {
      if (a.closest('#aks-player, #aks-launch, .pagination') || a.hasAttribute('download')) continue;
      const raw = a.getAttribute('href').trim(), u = toUrl(raw, base);
      if (!u || u.origin !== location.origin || !raw || raw === '#' || videoKey(a)) continue;
      const parts = u.pathname.split('/').filter(Boolean);
      if (/^(?:tags?|search)$/i.test(parts[0] || '')) continue;
      if (parts.some(p => ACTION.test(p)) || [...u.searchParams].flat().some(v => ACTION.test(v))) continue;
      const text = (a.textContent || '').replace(/\s+/g, ' ').trim();
      const name = (text && !/^[\d.,\s]*(?:videos?)?$/i.test(text) ? text : (a.getAttribute('title') || '').trim());
      if (ACTION_TEXT.test(name)) continue;
      const area = a.closest(MENU_AREA), inMenu = !!area && !/^(?:BODY|HTML)$/.test(area.tagName);
      // Deep links outside a menu are usually somebody else's profile.
      const at = raw[0] === '#' ? -1 : parts.slice(0, inMenu || own ? 3 : 2).findIndex(kindOf);
      let kind = '', key = '', index = true; // index: a page of playlists rather than one playlist
      if (at >= 0) {
        kind = kindOf(parts[at]);
        index = kind === 'list' && parts.length === at + 1 && !u.search;
        key = '/' + parts.slice(0, kind === 'liked' ? at + 1 : at + 2).join('/');
        if (kind === 'list' && parts.length === at + 1) key += u.search;
        u.hash = '';
      } else if (inMenu) {
        const tab = u.hash.slice(1).split('/').find(kindOf);
        const plain = name.replace(/\s*\(?[\d.,]+k?\)?$/i, '');
        kind = tab ? kindOf(tab) : LIKED_TEXT.test(plain) ? 'liked' : LIST_TEXT.test(plain) || (plain.length < 30 && LIST_WORD.test(plain)) ? 'list' : '';
        if (kind && raw[0] === '#' && !tab) continue;
        key = u.pathname + u.search + (tab ? u.hash : '');
      }
      if (!kind) continue;
      const old = found.get(key);
      if (!old) found.set(key, { key, kind, index, name, inMenu, url: u.href, slug: parts[parts.length - 1] || '' });
      else {
        if (!old.name) old.name = name;
        old.inMenu = old.inMenu || inMenu;
      }
    }
    const all = [...found.values()];
    const liked = all.filter(s => s.kind === 'liked').sort((x, y) => y.inMenu - x.inMenu);
    const lists = all.filter(s => s.kind === 'list');
    for (const s of all) {
      const slug = /^\d*$/.test(s.slug) ? '' : s.slug.replace(/[-_]+/g, ' ');
      s.label = (s === liked[0] ? 'Liked videos' : s.name || slug || (s.kind === 'liked' ? 'Liked videos' : 'Playlist')).slice(0, 80);
    }
    return [...liked, ...lists].map(({ key, kind, index, label, url }) => ({ key, kind, index, label, url }));
  }

  // ---------- shared between tabs ----------
  // Picks and found playlists are shared by all tabs of the same site (each site keeps its own): picks are saved on this computer, playlists
  // last until Chrome quits. If that is not available (or in a private window) they stay in this tab.
  const ME = Math.random().toString(36).slice(2);
  const shareKey = name => name + '@' + location.origin;
  const WATCHED_KEY = 'aks-watched', SAVED_KEY = 'aks-saved';
  const AREA = { [PICKS_KEY]: 'local', [WATCHED_KEY]: 'local', [SAVED_KEY]: 'local' }; // everything else: SHORT
  let SHORT = 'session'; // 'local' in browsers that keep 'session' from pages (background.js then wipes it at each start)
  const areaOf = name => AREA[name] || SHORT;
  const readShared = async name => (await chrome.storage[areaOf(name)].get(shareKey(name)))[shareKey(name)];
  let sharing = false;
  function readTab(name) {
    try { const l = JSON.parse(sessionStorage.getItem(name) || '[]'); return Array.isArray(l) ? l : []; } catch (e) { return []; }
  }
  const writes = {};
  function saveShared(name, list) {
    writes[name] = (writes[name] || 0) + 1;
    const inTab = () => { try { sessionStorage.setItem(name, JSON.stringify(list)); } catch (e) { /* still works on this page */ } };
    if (!sharing) return inTab();
    try { chrome.storage[areaOf(name)].set({ [shareKey(name)]: { by: ME, list } }).catch(inTab); } catch (e) { sharing = false; inTab(); }
  }
  async function pull(name, take) {
    const before = writes[name];
    try {
      const got = await readShared(name);
      if (writes[name] === before) take(got?.list || []);
    } catch (e) { /* plugin was reloaded: this page carries on by itself */ }
  }
  // The lists that are shared: how to read each, and what to do when another tab changes it.
  const shares = [
    { name: PICKS_KEY, get: () => picks, take: l => { picks = l.filter(okPick); if (ui) ui.aksPicksChanged(); update(); } },
    { name: 'aks-lists', get: () => known, take: l => { known = l.filter(okList); } },
    { name: SAVED_KEY, get: () => saved, take: l => { saved = l.filter(okSaved); } },
    { name: WATCHED_KEY, get: () => seen, take: l => { seen = l.filter(okSeen); indexSeen(); if (ui) ui.aksSeenChanged(); update(); } },
  ];
  async function startSharing() {
    try {
      if (chrome.extension?.inIncognitoContext) return;
      const area = await chrome.runtime.sendMessage('aks-ready');
      if (!area) return;
      if (area === 'local') SHORT = 'local';
      for (const s of shares) {
        const had = (await readShared(s.name))?.list || [];
        const keys = new Set(had.map(i => i.key));
        const extra = s.get().filter(i => !keys.has(i.key)); // picked in this tab before sharing was ready
        s.take([...had, ...extra]);
        if (extra.length) await chrome.storage[areaOf(s.name)].set({ [shareKey(s.name)]: { by: ME, list: s.get() } });
        try { sessionStorage.removeItem(s.name); } catch (e) { /* not important */ }
      }
      chrome.storage.onChanged.addListener((changes, area) => {
        for (const s of shares) {
          if (area !== areaOf(s.name)) continue;
          const now = changes[shareKey(s.name)]?.newValue;
          if (now && now.by !== ME) s.take(now.list);
        }
      });
      sharing = true;
      const catchUp = () => { if (!document.hidden) for (const s of shares) pull(s.name, s.take); };
      document.addEventListener('visibilitychange', catchUp);
      window.addEventListener('pageshow', e => { if (e.persisted) catchUp(); });
    } catch (e) { /* sharing not available: everything stays in this tab */ }
  }

  // Playlists already found.
  const LISTS_KEY = 'aks-lists';
  const okList = s => {
    try { return typeof s.key === 'string' && typeof s.label === 'string' && new URL(s.url).origin === location.origin; } catch (e) { return false; }
  };
  let known = readTab(LISTS_KEY).filter(okList);
  function remember(list) {
    const fresh = list.filter(s => s.kind === 'list' && !s.index && !known.some(k => k.key === s.key));
    if (!fresh.length) return;
    known.push(...fresh);
    saveShared(LISTS_KEY, known);
  }
  const pageOf = raw => { const u = toUrl(raw); return u.origin + u.pathname + u.search; };
  // The user's own pages that may list their playlists: pages of playlists, the liked list, the account page.
  function ownPages(doc, base = location.href) {
    const list = shortcutsIn(doc, base);
    const account = [...doc.querySelectorAll('a[href]')].filter(a => {
      const area = a.closest(MENU_AREA), u = toUrl(a.getAttribute('href'), base);
      if (!area || /^(?:BODY|HTML)$/.test(area.tagName) || !u || u.origin !== location.origin || !/^https?:/.test(u.protocol)) return false;
      const parts = u.pathname.split('/').filter(Boolean);
      return !parts.some(p => ACTION.test(p)) && parts.length < 3 &&
        (parts.length === 1 && ACCOUNT.test(parts[0]) || ACCOUNT.test(a.textContent.trim()) && parts.length > 0);
    }).map(a => toUrl(a.getAttribute('href'), base).href);
    return [...new Set([...list.filter(s => s.kind === 'list' && s.index).map(s => s.url),
      ...list.filter(s => s.kind === 'liked').slice(0, 1).map(s => s.url), ...account].map(pageOf))];
  }
  // A page of playlists by its own address, title or heading: it need not link to itself.
  // Not another member's or channel's page, not a single playlist, not a video.
  const SOMEONE = /^(?:profiles?|channels?|models?|pornstars?|amateurs?|users?|members?|[a-z]+-channels?)$/i;
  const LISTS_PART = /(?:^|[-_])(?:playlists|favou?rites)(?:[-_]|$)/i;
  function isPlaylistsPage() {
    const parts = location.pathname.split('/').filter(Boolean), last = parts[parts.length - 1] || '';
    if (pageKey() || SOMEONE.test(parts[0] || '') || /^(?:tags?|search)$/i.test(parts[0] || '')) return false;
    if (parts.slice(0, -1).some(p => kindOf(p) === 'list')) return false; // one playlist
    if (LISTS_PART.test(last) || kindOf(last) === 'list' || parts.length === 1 && ACCOUNT.test(last)) return true;
    if (location.hash.slice(1).split(/[\/&=]/).some(p => kindOf(p) === 'list')) return true;
    const names = [document.title.split(/\s+[-|\u2013]\s+/)[0], ...[...document.querySelectorAll('h1')].map(h => h.textContent)];
    return names.some(n => LIST_TEXT.test(n.replace(/\s+/g, ' ').trim()));
  }
  // On one of those pages, note the playlists it shows.
  function rememberHere() {
    if (isPlaylistsPage() || ownPages(document).includes(pageOf(location.href))) remember(shortcutsIn(document, location.href, true));
  }
  // Reads those pages once per page visit, so playlists appear wherever you are.
  let lookup = null;
  const LOOKUPS = 5; // most pages to read
  async function findPlaylists() {
    const seen = new Set(), queue = ownPages(document);
    while (queue.length && seen.size < LOOKUPS) {
      const url = queue.shift();
      if (seen.has(url)) continue;
      seen.add(url);
      try {
        const doc = await getDoc(url);
        const list = shortcutsIn(doc, url, true);
        remember(list);
        queue.unshift(...list.filter(s => s.kind === 'list' && s.index).map(s => pageOf(s.url)));
      } catch (e) { /* skip a page that fails */ }
    }
  }

  // Fills a menu with the shortcuts, or says why it is empty.
  function fillMenu(box, onPick) {
    let searching = true;
    const draw = () => {
      rememberHere();
      const list = [...new Map([...known, ...shortcutsIn(document)].map(s => [s.key, s])).values()];
      const rank = s => s.kind === 'liked' ? 0 : s.index ? 2 : 1;
      list.sort((x, y) => rank(x) - rank(y));
      const at = box.scrollTop;
      box.replaceChildren();
      const liked = list.filter(s => s.kind === 'liked'), rest = list.filter(s => s.kind !== 'liked');
      for (const s of liked) {
        const b = el('button', 'aks-item', s.label);
        b.type = 'button';
        b.onclick = () => { b.blur(); onPick(s); };
        box.append(b);
      }
      // Your own playlists, under Liked videos.
      for (const l of saved) {
        const row = el('div', 'aks-row');
        const b = el('button', 'aks-item', `\u2605 ${l.label} (${l.items.length})`);
        b.type = 'button'; b.title = 'Your playlist, saved on this computer';
        b.onclick = () => { b.blur(); onPick({ kind: 'saved', key: l.key, label: l.label, items: l.items.filter(okPick) }); };
        const del = el('button', 'aks-del', '\u2715');
        del.type = 'button'; del.title = 'Delete this playlist'; del.setAttribute('aria-label', 'Delete ' + l.label);
        del.onclick = e => { e.stopPropagation(); del.blur(); if (deletePlaylist(l)) draw(); };
        row.append(b, del);
        box.append(row);
      }
      for (const s of rest) {
        const b = el('button', 'aks-item', s.label);
        b.type = 'button';
        b.onclick = () => { b.blur(); onPick(s); };
        box.append(b);
      }
      if (searching) box.append(el('div', 'aks-note', 'Looking for your playlists\u2026'));
      else if (!list.length && !saved.length) box.append(el('div', 'aks-note', 'No liked or playlist links found. Check you are signed in, or open the site\u2019s own account or playlists page and try again there.'));
      else if (!list.some(s => s.kind === 'list' && !s.index)) box.append(el('div', 'aks-note', 'No playlists found. Open your playlists page on the site once and they should appear here.'));
      box.scrollTop = at;
    };
    draw();
    lookup = lookup || findPlaylists();
    lookup.then(() => { searching = false; if (!box.hidden) draw(); });
  }

  // ---------- liking on the site ----------
  // The site's own thumbs-up on a video page. Its real markup is not known, so it is found by its
  // class, title or label, never by a link to a list (such as "Liked videos").
  const LIKE = /votes?[-_ ]?(?:action[-_ ]?)?(?:good|up|like)|thumbs?[-_ ]?up|\blike(?: this)?\b/i;
  const NOT_LIKE = /dislike|vote[-_ ]?(?:action[-_ ]?)?(?:bad|down)|thumbs?[-_ ]?down|videos?-i-like|favou?rite|playlist|comment/i;
  function likeButtonIn(doc) {
    let best = null, bestScore = 0;
    for (const n of doc.querySelectorAll('button, a, [role="button"], [class*="vote"]')) {
      if (n.closest('#aks-player, #aks-launch, nav, header, footer')) continue;
      const href = n.getAttribute('href');
      if (href && !/^(?:#|javascript:)/i.test(href.trim())) continue;
      const words = [n.id, n.getAttribute('class'), n.getAttribute('title'), n.getAttribute('aria-label'), n.getAttribute('data-tooltip')].join(' ');
      if (!LIKE.test(words) || NOT_LIKE.test(words)) continue;
      const score = (/vote/i.test(words) ? 2 : 1) + (n.matches('button, [role="button"]') ? 1 : 0);
      if (score > bestScore) { best = n; bestScore = score; }
    }
    return best;
  }
  const isOn = b => !!b && (b.getAttribute('aria-pressed') === 'true' || /(?:^|[\s_-])(?:active|voted|selected|checked|on|liked)(?:$|[\s_-])/i.test(b.getAttribute('class') || ''));
  // What the plugin knows about each video's like: true, false, or missing (not known).
  const likedOnSite = new Map();
  // Presses the site's own thumbs-up for a video, in a hidden copy of its page, so it works exactly like
  // clicking it there (and needs you signed in, the same way). Returns 'liked', 'unliked' or a reason it failed.
  async function likeOnSite(item) {
    const frame = el('iframe');
    frame.setAttribute('allow', "autoplay 'none'");
    frame.setAttribute('aria-hidden', 'true'); frame.tabIndex = -1;
    frame.style.cssText = 'position:fixed;left:-3000px;top:0;width:800px;height:600px;opacity:0;pointer-events:none;border:0';
    const wait = ms => new Promise(r => setTimeout(r, ms));
    const loaded = new Promise(r => { frame.onload = r; setTimeout(r, 20000); });
    frame.src = item.url;
    document.documentElement.append(frame);
    try {
      await loaded;
      let doc;
      try { doc = frame.contentDocument; } catch (e) { doc = null; }
      if (!doc || !doc.body) return 'the site would not open the page';
      const hush = () => { for (const v of doc.querySelectorAll('video')) { v.muted = true; v.pause(); } };
      let btn = null;
      for (let t = 0; t < 30 && !btn; t++) { hush(); btn = likeButtonIn(doc); if (!btn) await wait(200); }
      if (!btn) return 'no like button found on the page';
      const before = isOn(btn);
      await wait(300); // let the site's own scripts finish setting up
      btn.click();
      for (let t = 0; t < 25; t++) {
        await wait(200); hush();
        const now = likeButtonIn(doc);
        if (now && isOn(now) !== before) return isOn(now) ? 'liked' : 'unliked';
      }
      return 'the like did not seem to go through (are you signed in?)';
    } finally { frame.remove(); }
  }

  // Finds the stream address the site's own player would use.
  async function sourcesFor(item, signal) {
    const r = await fetch(item.url, { credentials: 'same-origin', signal });
    if (!r.ok) throw new Error('HTTP ' + r.status);
    const html = await r.text();
    try {
      const b = likeButtonIn(new DOMParser().parseFromString(html, 'text/html'));
      if (b) likedOnSite.set(item.key, isOn(b));
    } catch (e) { /* liking is optional */ }
    const canHls = !!document.createElement('video').canPlayType('application/vnd.apple.mpegurl');
    const found = await SITE.sources(html, { item, signal, canHls });
    const out = [];
    for (const raw of found || []) {
      const u = toUrl(raw);
      if (u && (u.protocol === 'https:' || u.origin === location.origin) && !out.includes(u.href)) out.push(u.href);
    }
    return out;
  }

  // ---------- the player ----------
  let ui = null;

  function el(tag, cls, text) {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text) n.textContent = text;
    return n;
  }
  // Icons on a 24 x 24 grid. 'line' shapes are drawn as strokes.
  const ICONS = {
    play: 'M8 5v14l11-7z', pause: 'M6 5h4v14H6zM14 5h4v14h-4z',
    prev: 'M6 6h2v12H6zM9.5 12l8.5 6V6z', next: 'M6 18l8.5-6L6 6zM16 6h2v12h-2z',
    back: 'M12 5V1L7 6l5 5V7a6 6 0 1 1-6 6H4a8 8 0 1 0 8-8z', fwd: 'M12 5V1l5 5-5 5V7a6 6 0 1 0 6 6h2a8 8 0 1 1-8-8z',
    mix: 'M10.6 9.2 5.4 4 4 5.4l5.2 5.2zM14.5 4l2 2L4 18.6 5.4 20 18 7.5l2 2V4zm.3 9.4-1.4 1.4 3.1 3.1-2 2.1H20v-5.5l-2 2z',
    auto: 'M3 6h12v2H3zM3 10h12v2H3zM3 14h8v2H3zM14 12v9l7-4.5z',
    intro: 'M3 5h2v14H3zM7 5l7 7-7 7zM14 5l7 7-7 7z',
    sound: 'M3 9v6h4l5 5V4L7 9z', full: 'M5 14H3v7h7v-2H5zM3 10h2V5h5V3H3zM19 19h-5v2h7v-7h-2zM14 3v2h5v5h2V3z',
    lists: 'M3 6h18v2H3zM3 11h18v2H3zM3 16h18v2H3z', listadd: 'M3 6h12v2H3zM3 10h12v2H3zM3 14h8v2H3zM17 10v4h-4v2h4v4h2v-4h4v-2h-4v-4z', plus: 'M11 5h2v6h6v2h-6v6h-2v-6H5v-2h6z',
    like: 'M1 21h4V9H1zm22-11a2 2 0 0 0-2-2h-6.3l.9-4.6v-.3c0-.4-.2-.8-.4-1.1L14.2 1 7.6 7.6C7.2 8 7 8.4 7 9v10a2 2 0 0 0 2 2h9c.8 0 1.5-.5 1.8-1.2l3-7.1c.1-.2.2-.5.2-.7z',
    eye: 'M12 5C7 5 2.7 8.1 1 12c1.7 3.9 6 7 11 7s9.3-3.1 11-7c-1.7-3.9-6-7-11-7zm0 11.5a4.5 4.5 0 1 1 0-9 4.5 4.5 0 0 1 0 9zm0-7a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5z',
    save: 'M17 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V7zm-5 16a3 3 0 1 1 0-6 3 3 0 0 1 0 6zm3-10H5V5h10z',
    tick: 'M9 16.2 4.8 12l-1.4 1.4L9 19 21 7l-1.4-1.4z',
    close: 'M19 6.4 17.6 5 12 10.6 6.4 5 5 6.4 10.6 12 5 17.6 6.4 19 12 13.4 17.6 19 19 17.6 13.4 12z',
  };
  const LINES = { sound: 'M15 8.5a4.5 4.5 0 0 1 0 7M17.5 5.5a8.5 8.5 0 0 1 0 13', muted: 'M15.5 9.5l5 5M20.5 9.5l-5 5' };
  function icon(name, number) {
    const ns = 'http://www.w3.org/2000/svg', svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('aria-hidden', 'true');
    const put = (d, line) => {
      const p = document.createElementNS(ns, 'path');
      p.setAttribute('d', d);
      if (line) p.setAttribute('class', 'aks-line');
      svg.append(p);
    };
    put(ICONS[name === 'muted' ? 'sound' : name]);
    if (LINES[name]) put(LINES[name], true);
    if (number) {
      const t = document.createElementNS(ns, 'text');
      t.setAttribute('x', 12); t.setAttribute('y', 15.6); t.textContent = number;
      svg.append(t);
    }
    return svg;
  }
  // Dresses a button: picture, optional word (hidden in narrow windows), optional value, and the name shown on hover.
  function dress(b, { pic, number, word, value, tip }) {
    b.replaceChildren(pic === '?' ? el('span', 'aks-qm', '?') : icon(pic, number));
    if (word) b.append(el('span', 'aks-word', word));
    if (value) b.append(el('span', 'aks-value', value));
    b.dataset.tip = tip;
    b.setAttribute('aria-label', tip);
  }
  const clock = s => {
    if (!isFinite(s)) return '0:00';
    s = Math.floor(s);
    const h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60, x = String(s % 60).padStart(2, '0');
    return h ? `${h}:${String(m).padStart(2, '0')}:${x}` : `${m}:${x}`;
  };

  // Kept while this page is open, so closing and reopening the player keeps them.
  const prefs = { volume: 1, muted: false, autoNext: true, skip: 0, skipSeen: false };
  // The skip setting is remembered for good (just the number), and followed by every tab.
  function takeSkip(n) {
    if (!SKIPS.includes(n)) return;
    prefs.skip = n;
    if (ui) ui.aksSkipChanged();
  }
  try {
    chrome.storage.local.get(SKIP_KEY).then(got => takeSkip(got[SKIP_KEY]), () => {});
    chrome.storage.onChanged.addListener((c, area) => { if (area === 'local' && c[SKIP_KEY]) takeSkip(c[SKIP_KEY].newValue); });
  } catch (e) { /* it still works on this page */ }

  function open(list, readMorePages, playingPicks = false) {
    if (ui || !list.length) return;
    const items = [...list];
    document.activeElement?.blur?.();

    for (const v of document.querySelectorAll('video')) v.pause();
    const root = el('div'); root.id = 'aks-player';
    const top = el('div', 'aks-top');
    const title = el('a', 'aks-title'); title.target = '_blank'; title.rel = 'noopener';
    const help = el('button'), close = el('button', 'aks-close');
    dress(help, { pic: '?', tip: 'Shortcuts (?)' });
    dress(close, { pic: 'close', tip: 'Close (Esc)' });
    const lists = el('button', 'aks-lists'), pick = el('button', 'aks-pickme');
    dress(lists, { pic: 'lists', word: 'Lists', tip: 'Switch to another list' });
    const saveBtn = el('button', 'aks-save');
    dress(saveBtn, { pic: 'save', word: 'Save', tip: 'Save these picks as a playlist' });
    const showSave = () => { saveBtn.hidden = !playingPicks; };
    showSave();
    const corner = el('div', 'aks-corner'); corner.append(lists, saveBtn, pick, help, close);
    top.append(title, corner);
    const video = el('video'); video.autoplay = true; video.playsInline = true;
    video.volume = prefs.volume; video.muted = prefs.muted;
    const msg = el('div', 'aks-msg'), flash = el('div', 'aks-flash');
    const stage = el('div', 'aks-stage'); stage.append(video, msg);
    const seek = el('input', 'aks-seek');
    Object.assign(seek, { type: 'range', min: 0, max: 1000, value: 0 });
    seek.setAttribute('aria-label', 'Position in video');
    const paintSeek = () => seek.style.setProperty('--aks-at', seek.value / 1000); // red up to the circle
    const bar = el('div', 'aks-bar');
    const prev = el('button', 'aks-prev'), back = el('button', 'aks-back'), play = el('button', 'aks-play'),
      fwd = el('button', 'aks-fwd'), next = el('button', 'aks-next'), mix = el('button', 'aks-mix'),
      auto = el('button', 'aks-auto'), intro = el('button', 'aks-intro'), skipSeenBtn = el('button', 'aks-skipseen'),
      like = el('button', 'aks-like'), mute = el('button', 'aks-mute'), vol = el('input', 'aks-vol'), full = el('button', 'aks-full'),
      time = el('span', 'aks-time'), count = el('span', 'aks-count');
    Object.assign(vol, { type: 'range', min: 0, max: 100, value: prefs.volume * 100 });
    vol.setAttribute('aria-label', 'Volume');
    dress(prev, { pic: 'prev', tip: 'Previous video (Up)' });
    dress(next, { pic: 'next', tip: 'Next video (Down)' });
    dress(back, { pic: 'back', number: STEP, tip: `Back ${STEP}s` });
    dress(fwd, { pic: 'fwd', number: STEP, tip: `Forward ${STEP}s` });
    dress(full, { pic: 'full', tip: 'Full screen (F)' });
    const settings = el('div', 'aks-group'), centre = el('div', 'aks-group'), right = el('div', 'aks-group');
    settings.append(mix, auto, intro, skipSeenBtn);
    centre.append(prev, back, play, fwd, next);
    right.append(like, mute, vol, full);
    bar.append(settings, centre, right);
    // Select mode: tick several thumbnails, then remove them together.
    const selectBtn = el('button', 'aks-selbtn', 'Select');
    selectBtn.title = 'Tick several thumbnails, then remove them together';
    // Clear watched: takes every watched video off this list in one go (asks first; Undo puts them back).
    const clearSeenBtn = el('button', 'aks-selbtn aks-clearseen');
    clearSeenBtn.title = 'Remove every watched video from this list';
    clearSeenBtn.hidden = true;
    const infoRight = el('div', 'aks-info-r'); infoRight.append(clearSeenBtn, selectBtn, count);
    const info = el('div', 'aks-info'); info.append(time, infoRight);
    const selBar = el('div', 'aks-selbar'), selText = el('span'), selRemove = el('button', 'aks-selremove'), selCancel = el('button', '', 'Cancel');
    selBar.append(selText, selRemove, selCancel); selBar.hidden = true;
    const clearBar = el('div', 'aks-selbar aks-clearbar'), clearText = el('span'), clearYes = el('button', 'aks-selremove'), clearNo = el('button', '', 'Cancel');
    clearBar.append(clearText, clearYes, clearNo); clearBar.hidden = true;
    const helpBox = el('div', 'aks-help'); helpBox.hidden = true;
    for (const [k, what] of [
      ['Up / Down', 'Previous / next video'], ['Left / Right', `Back ${ARROW.back}s / forward ${ARROW.fwd}s`],
      ['Shift + Left / Right', `Back ${BIG_ARROW.back}s / forward ${BIG_ARROW.fwd}s`], ['Hold Left / Right', 'Scan fast'], ['0 to 9', 'Jump to a point (5 = halfway)'],
      ['Space', 'Play / pause'], ['F or double-click', 'Full screen'], ['Shift + Up / Down', 'Volume'],
      ['M', 'Mute'], ['S', 'Shuffle'], ['A', 'Auto-play next'], ['I', `Skip the start: off, ${SKIPS.slice(1).join(', ')}s`], ['W', 'Hide watched videos (skipped and off the strip)'],
      ['P', 'Add to / remove from picks'], ['\ud83d\udc4d button', 'Like on the site (press again to undo)'], ['\u2630 button', 'Switch to another list (\u2605 = your own playlists)'], ['Save (top right, when playing picks)', 'Save the picks as your own playlist (in the \u2630 menu)'], ['\u2715 on a thumbnail', 'Remove from this list'], ['Select', 'Tick thumbnails (Shift-click ticks a range), then Remove'], ['Clear watched', 'Remove every watched video from this list (asks first)'], ['Esc', 'Leave full screen, then close'], ['?', 'Show / hide this list'], ['Version', VERSION],
    ]) helpBox.append(el('b', '', k), el('span', '', what));
    const strip = el('div', 'aks-strip');
    const bottom = el('div', 'aks-bottom'); bottom.append(seek, info, bar, selBar, clearBar, strip);
    const menu = el('div', 'aks-menu'); menu.hidden = true;
    root.append(stage, top, bottom, flash, helpBox, menu);
    document.documentElement.append(root);
    const oldOverflow = document.documentElement.style.overflow;
    document.documentElement.style.overflow = 'hidden';

    let index = 0, sources = [], request = null, dragging = false, loading = readMorePages, switching = null;

    // ----- controls fade when the mouse is still -----
    let idleTimer = 0, mouseAt = '';
    function rest() {
      const pausedByUser = video.paused && video.readyState > 0;
      const busy = pausedByUser || asking || selecting || !clearBar.hidden || dragging || !helpBox.hidden || !menu.hidden || msg.dataset.failed ||
        top.matches(':hover') || bottom.matches(':hover');
      if (busy) { idleTimer = setTimeout(rest, 500); return; }
      root.classList.add('aks-idle');
    }
    function wake() {
      root.classList.remove('aks-idle');
      clearTimeout(idleTimer);
      idleTimer = setTimeout(rest, IDLE_MS);
    }
    root.addEventListener('mousemove', e => { // ignore "moves" where the mouse did not really move
      const at = e.screenX + ',' + e.screenY;
      if (at !== mouseAt) { mouseAt = at; wake(); }
    });
    root.addEventListener('mousedown', wake);
    root.addEventListener('wheel', wake, { passive: true });

    let flashTimer = 0;
    function say(text, ms = 900) {
      flash.textContent = text;
      flash.classList.add('aks-on');
      clearTimeout(flashTimer);
      flashTimer = setTimeout(() => flash.classList.remove('aks-on'), ms);
    }
    function fail(text) { msg.textContent = text; msg.dataset.failed = '1'; wake(); }


    // Hide watched (W): watched videos are skipped and taken off the strip. The one playing stays until you move on.
    function hiddenItem(v) { return prefs.skipSeen && v !== items[index] && seenMap.has(v.key); }
    function countText() {
      const shown = items.filter(v => !hiddenItem(v)), gone = items.length - shown.length;
      return `${shown.indexOf(items[index]) + 1} of ${shown.length}${gone ? ` \u00b7 ${gone} watched hidden` : ''}`;
    }
    const refresh = () => {
      count.textContent = countText() + (loading ? '\u2026' : '');
      prev.disabled = index === 0;
      next.disabled = index >= items.length - 1;
      showClearSeen();
    };
    function applyHide() {
      for (const [v, t] of tiles) t.classList.toggle('aks-hide', hiddenItem(v));
      refresh();
    }
    // Removing from the thumbnails. Only this list (and your picks, when playing them) changes, never the site.
    const leaving = new Set(); // removed while playing: goes when you move on
    const undoBox = el('div', 'aks-undo'), undoText = el('span'), undoBtn = el('button', '', 'Undo');
    undoBox.append(undoText, undoBtn);
    undoBox.hidden = true;
    root.append(undoBox);
    let undoTimer = 0;
    let streak = null; // removals one after another while Undo shows: Undo puts them all back
    function hideUndo() { clearTimeout(undoTimer); undoBox.hidden = true; streak = null; }
    // While the mouse is on the strip, the strip keeps its length, so the thumbnails on the right slide
    // under the mouse and the x can be clicked again without moving. It shrinks back when the mouse leaves.
    const spacer = el('i', 'aks-spacer');
    function keepLength(change) {
      if (!pointer) { change(); return; }
      const at = strip.scrollLeft, w = strip.scrollWidth;
      change();
      spacer.style.width = (parseFloat(spacer.style.width) || 0) + Math.max(0, w - strip.scrollWidth) + 'px';
      strip.scrollLeft = at;
    }
    function takeOut(item) {
      for (const l of [items, siteOrder]) { const n = l.indexOf(item); if (n >= 0) l.splice(n, 1); }
      tiles.get(item)?.remove();
      tiles.delete(item);
      leaving.delete(item);
    }
    function markLeaving(item, on) {
      if (on) leaving.add(item); else leaving.delete(item);
      tiles.get(item)?.classList.toggle('aks-leaving', on);
    }
    // Removes one or many. The one playing stays (dimmed) until you move on. Undo puts them all back.
    function removeMany(list) {
      list = list.filter(v => items.includes(v) && !leaving.has(v));
      if (!list.length) return;
      if (!streak) streak = { before: { items: [...items], site: [...siteOrder], picks: [...picks] }, gone: new Set(), goneKeys: new Set(), fromPicks: false };
      const { before, gone, goneKeys } = streak;
      const keys = new Set(list.map(v => v.key));
      for (const v of list) { gone.add(v); goneKeys.add(v.key); }
      if (playingPicks && picks.some(p => keys.has(p.key))) { streak.fromPicks = true; picks = picks.filter(p => !keys.has(p.key)); savePicks(); }
      const now = items[index];
      keepLength(() => { for (const v of list) { if (v === now) markLeaving(v, true); else takeOut(v); } });
      index = items.indexOf(now);
      refresh(); showPick(); showBig(); wake();
      const n = gone.size;
      undoText.textContent = n === 1 ? (gone.has(now) ? 'Removed. It goes when you move on' : 'Removed')
        : `Removed ${n}` + (gone.has(now) && leaving.has(now) ? '. The one playing goes when you move on' : '');
      const fromPicks = streak.fromPicks;
      undoBtn.onclick = () => {
        undoBtn.blur(); hideUndo();
        if (fromPicks) {
          const has = new Set(picks.map(p => p.key));
          picks = [...before.picks.filter(p => goneKeys.has(p.key) || has.has(p.key)), ...picks.filter(p => !before.picks.some(o => o.key === p.key))];
          savePicks();
        }
        const cur = items[index];
        for (const v of gone) if (items.includes(v)) markLeaving(v, false);
        const back = (old, now) => [...old.filter(v => now.includes(v) || gone.has(v)), ...now.filter(v => !old.includes(v))];
        items.splice(0, items.length, ...back(before.items, items));
        siteOrder.splice(0, siteOrder.length, ...back(before.site, siteOrder));
        index = items.indexOf(cur);
        drawStrip();
        refresh(); showPick(); showBig(); wake();
        say('Put back');
      };
      undoBox.hidden = false;
      clearTimeout(undoTimer);
      undoTimer = setTimeout(hideUndo, UNDO_MS);
    }
    const removeItem = item => removeMany([item]);
    // Clear watched: same rule as the red line and Hide watched. Asks first, then removes like Select > Remove.
    const watchedHere = () => items.filter(v => seenMap.has(v.key) && !leaving.has(v));
    function showClearSeen() {
      const n = watchedHere().length;
      clearSeenBtn.textContent = `Clear watched (${n})`;
      clearSeenBtn.hidden = !n || selecting || !clearBar.hidden;
      if (!clearBar.hidden && !n) clearBar.hidden = true;
    }
    function askClear(on) {
      clearBar.hidden = !on;
      if (on) {
        const n = watchedHere().length;
        clearText.textContent = `Remove ${n === 1 ? 'the 1 watched video' : `all ${n} watched videos`} from this list?` + (playingPicks ? ' They also leave your picks.' : '');
        clearYes.textContent = `Remove ${n}`;
        hideUndo();
      }
      showClearSeen(); wake();
    }
    clearSeenBtn.onclick = () => { clearSeenBtn.blur(); if (selecting) setSelecting(false); askClear(true); };
    clearNo.onclick = () => { clearNo.blur(); askClear(false); };
    clearYes.onclick = () => { clearYes.blur(); const list = watchedHere(); askClear(false); removeMany(list); };
    let selecting = false, anchor = null;
    const ticked = new Set();
    function showSel() {
      root.classList.toggle('aks-selecting', selecting);
      selBar.hidden = !selecting; selectBtn.hidden = selecting;
      for (const [v, t] of tiles) t.classList.toggle('aks-ticked', ticked.has(v));
      selText.textContent = ticked.size ? `${ticked.size} ticked. Shift-click ticks everything in between` : 'Click thumbnails to tick them. Shift-click ticks everything in between';
      selRemove.textContent = `Remove (${ticked.size})`;
      selRemove.disabled = !ticked.size;
    }
    function setSelecting(on) {
      selecting = on; ticked.clear(); anchor = null;
      if (on) { hideUndo(); clearBar.hidden = true; }
      showClearSeen();
      showSel(); showBig(); wake();
    }
    function tick(item, range) {
      if (range && anchor && items.includes(anchor)) {
        const a = items.indexOf(anchor), b = items.indexOf(item);
        for (let i = Math.min(a, b); i <= Math.max(a, b); i++) if (!leaving.has(items[i]) && !hiddenItem(items[i])) ticked.add(items[i]);
      } else if (ticked.has(item)) ticked.delete(item);
      else if (!leaving.has(item)) ticked.add(item);
      anchor = item;
      showSel();
    }
    selectBtn.onclick = () => { selectBtn.blur(); setSelecting(true); };
    selCancel.onclick = () => { selCancel.blur(); setSelecting(false); };
    selRemove.onclick = () => { selRemove.blur(); const list = items.filter(v => ticked.has(v)); setSelecting(false); removeMany(list); };
    // Thumbnail strip, in play order. Each tile is made once and then reused.
    const tiles = new Map();
    function tileFor(item) {
      let t = tiles.get(item);
      if (t) return t;
      t = el('button', 'aks-tile');
      const name = item.title || 'Video';
      t.setAttribute('aria-label', name);
      t.aksItem = item;
      t.append(el('span', '', name)); // shows if there is no picture
      if (item.thumb) {
        const img = el('img');
        img.loading = 'lazy'; img.alt = '';
        img.onerror = () => img.remove();
        img.src = item.thumb;
        t.append(img);
      }
      showSeen(t, item.key);
      const x = el('b', 'aks-x', '\u2715');
      x.title = 'Remove from this list';
      t.append(x);
      t.classList.toggle('aks-leaving', leaving.has(item));
      t.classList.toggle('aks-ticked', ticked.has(item));
      t.onclick = e => {
        t.blur();
        if (selecting) tick(item, e.shiftKey);
        else if (e.target === x) removeItem(item); else go(items.indexOf(item));
      };
      tiles.set(item, t);
      return t;
    }
    // Hovering a small tile shows a big picture above the strip.
    const big = el('div', 'aks-big'), bigPic = el('img'), bigName = el('div');
    big.hidden = true; bigPic.alt = '';
    bigPic.onerror = () => { bigPic.hidden = true; };
    big.append(bigPic, bigName);
    root.append(big);
    let pointer = null, bigItem = null;
    function showBig() {
      const at = pointer && document.elementFromPoint(pointer.x, pointer.y);
      const t = at && strip.contains(at) && at.closest('.aks-tile');
      if (!t || selecting) { big.hidden = true; bigItem = null; return; }
      if (bigItem !== t.aksItem) {
        bigItem = t.aksItem;
        bigPic.hidden = !bigItem.thumb;
        if (bigItem.thumb) bigPic.src = bigItem.thumb;
        bigName.textContent = bigItem.title || 'Video';
      }
      big.hidden = false;
      const r = t.getBoundingClientRect(), w = big.offsetWidth;
      big.style.left = Math.max(8, Math.min(root.clientWidth - w - 8, r.left + r.width / 2 - w / 2)) + 'px';
      big.style.bottom = root.clientHeight - strip.getBoundingClientRect().top + 6 + 'px';
    }
    for (const type of ['mousemove', 'mouseover']) strip.addEventListener(type, e => { pointer = { x: e.clientX, y: e.clientY }; showBig(); });
    strip.addEventListener('mouseleave', () => { pointer = null; showBig(); spacer.style.width = ''; });
    strip.addEventListener('scroll', () => { if (pointer) showBig(); });

    function drawStrip() {
      const at = strip.scrollLeft;
      strip.replaceChildren(...items.map(tileFor), spacer);
      strip.scrollLeft = at;
      markStrip();
    }
    function markStrip() {
      strip.querySelector('[aria-current]')?.removeAttribute('aria-current');
      tileFor(items[index]).setAttribute('aria-current', 'true');
      applyHide();
    }
    function showCurrent() { if (!pointer) strip.scrollLeft = tileFor(items[index]).offsetLeft - 16; }
    strip.addEventListener('wheel', e => { // ordinary mouse wheels scroll the strip sideways
      if (Math.abs(e.deltaY) <= Math.abs(e.deltaX)) return;
      strip.scrollLeft += e.deltaY * (e.deltaMode === 1 ? 30 : 1);
      e.preventDefault();
    }, { passive: false });

    // Shuffle only reorders the list: the video on screen carries on playing.
    const siteOrder = [...items];
    let shuffled = false;
    const mixText = () => `Shuffle: ${shuffled ? 'on' : 'off'}`;
    function showMix() {
      dress(mix, { pic: 'mix', word: 'Shuffle', tip: mixText() + ' (S)' });
      mix.setAttribute('aria-pressed', String(shuffled));
    }
    function setShuffle(on) {
      shuffled = on;
      const current = items[index];
      if (on) {
        const rest = items.filter(v => v !== current);
        for (let i = rest.length - 1; i > 0; i--) {
          const j = Math.floor(Math.random() * (i + 1));
          [rest[i], rest[j]] = [rest[j], rest[i]];
        }
        items.splice(0, items.length, current, ...rest);
      } else {
        items.splice(0, items.length, ...siteOrder);
      }
      index = items.indexOf(current);
      showMix();
      refresh();
      drawStrip();
      showCurrent();
    }
    // Videos from later pages: mixed in among those still to come, or added at the end.
    function addItem(v) {
      siteOrder.push(v);
      if (!shuffled) { items.push(v); return; }
      const from = index + 1;
      items.splice(from + Math.floor(Math.random() * (items.length - from + 1)), 0, v);
    }
    const start = () => video.play().catch(e => { if (e.name === 'NotAllowedError') wake(); }); // if autoplay is blocked, Play still works
    function tryNextSource() {
      const src = sources.shift();
      if (!src) { fail('This video could not be played here. Use its title to open it on the site.'); return; }
      skipDue = true; skipTo = 0;
      video.src = src;
      start();
    }
    // Moving on from a video that was removed while it played: it leaves the list now.
    function leave(target) {
      const old = items[index];
      if (!old || old === target || !(leaving.has(old) || (playingPicks && !isPicked(old.key)))) return;
      takeOut(old);
      showBig();
    }
    function showPick() {
      const on = isPicked(items[index].key);
      dress(pick, on ? { pic: 'tick', word: 'Added', tip: 'Remove from picks (P)' } : { pic: 'plus', word: 'Add', tip: 'Add to picks (P)' });
      pick.setAttribute('aria-pressed', String(on));
    }
    function showLike() {
      const on = likedOnSite.get(items[index].key) === true;
      dress(like, { pic: 'like', tip: on ? 'Liked on the site (click to undo)' : 'Like on the site' });
      like.setAttribute('aria-pressed', String(on));
    }
    let liking = null;
    async function toggleLike() {
      like.blur(); wake();
      if (liking) return;
      const item = items[index];
      liking = item;
      like.classList.add('aks-busy');
      say(likedOnSite.get(item.key) ? 'Undoing like\u2026' : 'Liking\u2026', 20000);
      let result;
      try { result = await likeOnSite(item); } catch (e) { result = 'something went wrong'; }
      liking = null;
      if (!ui) return;
      like.classList.remove('aks-busy');
      if (result === 'liked' || result === 'unliked') likedOnSite.set(item.key, result === 'liked');
      if (items[index] === item) showLike();
      say(result === 'liked' ? 'Liked on the site' : result === 'unliked' ? 'Like removed' : 'Could not like: ' + result, 2500);
    }
    function togglePicked() {
      togglePick(items[index]);
      if (playingPicks && isPicked(items[index].key)) markLeaving(items[index], false); // added back
      showPick();
      wake();
      say(`${isPicked(items[index].key) ? 'Added to' : 'Removed from'} picks (${picks.length})`);
    }
    async function go(i) {
      if (i < 0 || i >= items.length) return;
      const target = items[i];
      holdPos = null; stopHold();
      endPeek();
      resetLook();
      leave(target);
      index = i = items.indexOf(target);
      showPick(); showLike();
      if (request) request.abort();
      const mine = request = new AbortController();
      keepPlace(); saveWatch();
      nowKey = target.key; resumeAt = places.get(nowKey) || seenMap.get(nowKey)?.p || 0; skipDue = false; skipTo = 0;
      played = 0; lastAt = 0; furthest = 0; watchedNow = false;
      video.pause(); video.removeAttribute('src'); video.load();
      sources = []; showPlay(false); seek.value = 0; paintSeek(); time.textContent = '0:00 / 0:00';
      title.textContent = items[i].title || 'Video'; title.href = items[i].url;
      msg.textContent = 'Loading\u2026'; delete msg.dataset.failed;
      refresh();
      markStrip();
      showCurrent();
      try {
        const found = await sourcesFor(items[i], mine.signal);
        if (mine !== request || !ui) return;
        sources = found;
        showLike();
        looks = [...found].reverse(); // smallest picture first: it only fills a small box
        tryNextSource();
      } catch (e) {
        if (mine === request && ui && e.name !== 'AbortError') {
          fail('This video could not be loaded (it may have been removed).');
        }
      }
    }
    const jump = s => {
      if (isFinite(video.duration)) video.currentTime = Math.max(0, Math.min(video.duration, video.currentTime + s));
    };
    // Hovering the red line shows that moment, using a second, silent copy of the video.
    const look = el('div', 'aks-look'), lookPic = el('video'), lookTime = el('div');
    Object.assign(lookPic, { muted: true, playsInline: true, preload: 'metadata' });
    look.append(lookPic, lookTime);
    look.hidden = true;
    root.append(look);
    let looks = [], lookAt = -1, lookTimer = 0, dropTimer = 0;
    function dropLook() {
      clearTimeout(lookTimer); clearTimeout(dropTimer);
      look.classList.remove('aks-ready');
      lookPic.removeAttribute('src'); lookPic.load();
    }
    function resetLook() { dropLook(); looks = []; lookAt = -1; look.hidden = true; look.classList.remove('aks-nopic'); }
    function hideLook() {
      look.hidden = true;
      clearTimeout(lookTimer);
      clearTimeout(dropTimer);
      dropTimer = setTimeout(dropLook, 5000); // stop loading soon after leaving the line
    }
    function loadLook() {
      if (look.hidden || lookAt < 0) return;
      if (!lookPic.getAttribute('src')) {
        if (!looks.length) { look.classList.add('aks-nopic'); return; } // the time still shows
        lookPic.src = looks[0];
      }
      // One spot at a time: when it arrives, the "seeked" step asks for the newest spot.
      if (lookPic.readyState < 1 || lookPic.seeking) return;
      if (Math.abs(lookPic.currentTime - lookAt) < .05 && lookPic.readyState >= 2) { look.classList.add('aks-ready'); return; }
      lookPic.currentTime = lookAt;
    }
    for (const type of ['loadedmetadata', 'loadeddata', 'seeked']) lookPic.addEventListener(type, loadLook);
    lookPic.addEventListener('error', () => {
      if (!lookPic.getAttribute('src')) return;
      looks.shift();
      lookPic.removeAttribute('src');
      loadLook();
    });
    function showLook(x) {
      if (!isFinite(video.duration)) return;
      const r = seek.getBoundingClientRect(), knob = 8; // the line starts and ends half a knob in
      const part = Math.max(0, Math.min(1, (x - r.left - knob / 2) / (r.width - knob)));
      const at = Math.min(Math.floor(part * video.duration), Math.max(0, video.duration - .2));
      clearTimeout(dropTimer);
      look.hidden = false;
      lookTime.textContent = clock(part * video.duration);
      if (at !== lookAt) look.classList.remove('aks-ready');
      lookAt = at;
      const w = look.offsetWidth;
      look.style.left = Math.max(8, Math.min(root.clientWidth - w - 8, x - w / 2)) + 'px';
      look.style.bottom = root.clientHeight - r.top + 8 + 'px';
      clearTimeout(lookTimer);
      lookTimer = setTimeout(loadLook, REST_MS);
    }
    seek.addEventListener('pointermove', e => showLook(e.clientX));
    seek.addEventListener('pointerleave', () => { if (!dragging) hideLook(); });
    root.addEventListener('pointerup', e => { // let go of the line somewhere else
      if (!look.hidden && document.elementFromPoint(e.clientX, e.clientY) !== seek) hideLook();
    });
    // Arrow-key skips: show the bar, where we are now, and the total of quick presses the same way.
    let peekTimer = 0, skipped = 0, skipDir = 0;
    // Holding an arrow key scans fast, speeding up: a 10-minute video takes about 2 seconds, longer ones a little more.
    // It stops a second short of the end, so holding too long never drops you into the next video.
    let holdKey = '', holdDir = 0, holdPos = null, holdFrom = 0, holdLast = 0, holdTimer = 0;
    function startHold(key, dir) {
      stopHold();
      holdKey = key; holdDir = dir;
      holdTimer = setTimeout(() => {
        if (!isFinite(video.duration)) return;
        holdPos = video.currentTime; holdFrom = holdLast = performance.now();
        holdTimer = setInterval(scan, 50);
      }, HOLD_MS);
    }
    function scan() {
      const now = performance.now(), d = video.duration;
      if (!isFinite(d)) return stopHold();
      const ramp = Math.min(1, (now - holdFrom) / 1000);
      const slow = Math.min(d * .25, 400), fast = Math.min(d * .6, 1200); // video seconds per second held
      const before = holdPos, stop = Math.max(before, d - 1);
      holdPos = Math.max(0, Math.min(holdDir > 0 ? stop : d, holdPos + holdDir * (slow + (fast - slow) * ramp) * Math.min(.2, (now - holdLast) / 1000)));
      holdLast = now;
      skipped += Math.abs(holdPos - before);
      if (!video.seeking) video.currentTime = holdPos; // the picture keeps up as fast as the stream allows
      showTime();
      showSkipped(holdDir, holdPos);
    }
    function stopHold() {
      clearTimeout(holdTimer); clearInterval(holdTimer);
      const at = holdPos;
      holdKey = ''; holdPos = null;
      if (at !== null && isFinite(video.duration)) { video.currentTime = at; showTime(); }
    }
    function keyUp(e) { if (e.key === holdKey) stopHold(); }
    window.addEventListener('keyup', keyUp, true);
    window.addEventListener('blur', stopHold);
    // Opening this video in a new window (the title at the top: click, Cmd-click or middle-click) pauses it here, so it doesn't play twice.
    const pauseForTitle = e => { if (e.type === 'auxclick' && e.button !== 1) return; stopHold(); video.pause(); };
    title.addEventListener('click', pauseForTitle);
    title.addEventListener('auxclick', pauseForTitle);
    function showSkipped(dir, at) {
      say(`${dir < 0 ? '\u2212' : '+'}${Math.round(skipped)}s  \u2192  ${clock(at)}`, PEEK_MS);
      root.classList.add('aks-peek');
      clearTimeout(peekTimer);
      peekTimer = setTimeout(endPeek, PEEK_MS);
    }
    function endPeek() { clearTimeout(peekTimer); skipDir = 0; root.classList.remove('aks-peek'); }
    function skip(n) {
      if (!isFinite(video.duration)) return;
      const dir = Math.sign(n), from = video.currentTime;
      if (dir !== skipDir) { skipped = 0; skipDir = dir; }
      jump(n);
      skipped += Math.abs(video.currentTime - from);
      showTime();
      showSkipped(dir, video.currentTime);
    }
    const toggle = () => {
      if (!video.getAttribute('src')) return;
      if (video.paused) start(); else { video.pause(); wake(); }
    };
    // With Hide watched on, Up / Down / auto-play pass over videos you have watched (and they are off the strip).
    const isSeen = v => seenMap.has(v.key);
    function onward(i, d) {
      if (prefs.skipSeen) while (i >= 0 && i < items.length && isSeen(items[i])) i += d;
      return i;
    }
    const step = d => {
      const i = onward(index + d, d);
      if (i < 0 || i >= items.length) return say(prefs.skipSeen && index + d >= 0 && index + d < items.length ? 'No more unwatched videos this way' : i < 0 ? 'First video' : 'Last video');
      go(i);
      say(countText());
    };
    const seenText = () => `Hide watched: ${prefs.skipSeen ? 'on' : 'off'}`;
    function showSkipSeen() {
      dress(skipSeenBtn, { pic: 'eye', word: 'Hide watched', tip: seenText() + ' (W)' });
      skipSeenBtn.setAttribute('aria-pressed', String(prefs.skipSeen));
    }
    const firstToPlay = () => { const i = onward(0, 1); return i < items.length ? i : 0; };
    function toggleSkipSeen() { prefs.skipSeen = !prefs.skipSeen; showSkipSeen(); applyHide(); if (!prefs.skipSeen) showCurrent(); }
    function markSeenTiles() { for (const [v, t] of tiles) showSeen(t, v.key); applyHide(); }
    // Watching: seconds really played (not jumped over), and the furthest point reached.
    let played = 0, lastAt = 0, furthest = 0, watchedNow = false, savedAt = 0;
    function saveWatch() {
      const d = video.duration;
      if (!nowKey || !watchedNow || !isFinite(d) || !d) return;
      const done = video.ended || furthest > d - 3;
      noteSeen(nowKey, { f: done ? 1 : Math.min(1, furthest / d), p: done ? 0 : places.get(nowKey) || 0 });
      savedAt = Date.now();
      markSeenTiles();
    }
    function countWatch() {
      const at = video.currentTime, d = video.duration;
      if (!video.paused && !video.seeking && at > lastAt && at - lastAt < 1.5) played += at - lastAt;
      lastAt = at;
      if (!video.paused) furthest = Math.max(furthest, at);
      if (!watchedNow && isFinite(d) && d && played >= Math.min(30, d / 2)) { watchedNow = true; keepPlace(); saveWatch(); }
      else if (watchedNow && Date.now() - savedAt > 10000) { keepPlace(); saveWatch(); }
    }
    function showPlay(on) { dress(play, on ? { pic: 'pause', tip: 'Pause (Space)' } : { pic: 'play', tip: 'Play (Space)' }); }
    function showSound() {
      dress(mute, video.muted ? { pic: 'muted', tip: 'Sound on (M)' } : { pic: 'sound', tip: 'Mute (M)' });
      vol.value = video.muted ? 0 : video.volume * 100;
      prefs.volume = video.volume; prefs.muted = video.muted;
    }
    function setVolume(v) {
      video.volume = Math.max(0, Math.min(1, Math.round(v * 20) / 20));
      video.muted = false;
      showSound();
    }
    function toggleMute() { video.muted = !video.muted; showSound(); }
    const autoText = () => `Auto-play next: ${prefs.autoNext ? 'on' : 'off'}`;
    function showAuto() {
      dress(auto, { pic: 'auto', word: 'Auto', tip: autoText() + ' (A)' });
      auto.setAttribute('aria-pressed', String(prefs.autoNext));
    }
    function toggleAuto() { prefs.autoNext = !prefs.autoNext; showAuto(); }
    const skipText = () => `Skip start: ${prefs.skip ? prefs.skip + 's' : 'off'}`;
    function showSkip() {
      dress(intro, { pic: 'intro', word: 'Skip start', value: prefs.skip ? prefs.skip + 's' : '', tip: skipText() + ' (I)' });
      intro.setAttribute('aria-pressed', String(prefs.skip > 0));
    }
    // Jumps past the start, once per video. Very short clips (under twice the skip) play from the beginning.
    let skipDue = false, skipTo = 0;
    // Where each video was left, while the player is open. Finished ones start again.
    const places = new Map();
    let nowKey = '', resumeAt = 0;
    function keepPlace() {
      if (!nowKey || !isFinite(video.duration) || !video.duration) return; // never loaded: keep the old place
      if (skipDue && resumeAt) return; // not back at its place yet
      const at = Math.max(skipTo, video.currentTime);
      if (at < 1 || video.ended || at > video.duration - 3) places.delete(nowKey); else places.set(nowKey, at);
    }
    function skipStart() {
      if (!skipDue || !isFinite(video.duration) || !video.duration) return;
      skipDue = false;
      if (resumeAt && resumeAt < video.duration) { skipTo = resumeAt; video.currentTime = skipTo; showTime(); return; }
      if (!prefs.skip || video.duration < prefs.skip * 2 || video.currentTime >= prefs.skip) return;
      skipTo = prefs.skip;
      video.currentTime = skipTo;
      showTime();
    }
    for (const type of ['loadedmetadata', 'durationchange', 'canplay']) video.addEventListener(type, skipStart);
    video.addEventListener('playing', () => { // some streams ignore a jump made before they start
      if (skipTo && video.currentTime < skipTo - 2) video.currentTime = skipTo;
      skipTo = 0;
    });
    function nextSkip() {
      prefs.skip = SKIPS[(SKIPS.indexOf(prefs.skip) + 1) % SKIPS.length];
      showSkip();
      if (prefs.skip && !(skipDue && resumeAt)) { resumeAt = 0; skipDue = true; skipStart(); }
      try { chrome.storage.local.set({ [SKIP_KEY]: prefs.skip }).catch(() => {}); } catch (e) { /* still works on this page */ }
    }
    function toggleFull() {
      if (document.fullscreenElement === root) document.exitFullscreen();
      else root.requestFullscreen().catch(() => say('Full screen is not available'));
    }
    function toggleHelp() { helpBox.hidden = !helpBox.hidden; menu.hidden = true; wake(); }
    function toggleMenu() {
      menu.hidden = !menu.hidden;
      helpBox.hidden = true;
      if (!menu.hidden) fillMenu(menu, switchTo);
      wake();
    }
    // Swaps in another list. The current video carries on until the new list is ready.
    async function switchTo(s) {
      menu.hidden = true;
      wake();
      const mine = switching = {};
      const bad = text => { if (mine === switching && ui === root) { switching = null; say(text, 4000); wake(); } };
      if (s.kind === 'saved') {
        if (!s.items.length) return bad(s.label + ' is empty');
        switching = null;
        useList(s.items, false);
        say(s.label);
        return;
      }
      const url = toUrl(s.url);
      // Addresses with a # are filled in by the site after loading, so they cannot be read from here.
      if (url.hash) return bad('That list cannot be read from the player. Close it and open the list on the site.');
      say('Opening ' + s.label + '\u2026', 15000);
      let doc, list;
      try {
        doc = await getDoc(url.href);
        list = videosIn(doc);
      } catch (e) { return bad('That list could not be opened'); }
      if (mine !== switching || ui !== root) return;
      if (!list.length) return bad('No videos found in ' + s.label + '. Try opening it on the site.');
      switching = null;
      useList(list, true);
      say(s.label);
      readMore(doc, url.href);
    }
    function useList(list, more) {
      reading = null; // stop reading the old list's later pages
      playingPicks = false;
      showSave();
      leaving.clear(); hideUndo(); setSelecting(false);
      items.splice(0, items.length, ...list);
      siteOrder.splice(0, siteOrder.length, ...list);
      tiles.clear();
      index = 0;
      if (shuffled) {
        index = Math.floor(Math.random() * items.length);
        setShuffle(true);
      }
      loading = more;
      drawStrip();
      refresh();
      go(firstToPlay());
    }

    prev.onclick = () => step(-1);
    next.onclick = () => step(1);
    back.onclick = () => jump(-STEP);
    fwd.onclick = () => jump(STEP);
    mix.onclick = () => setShuffle(!shuffled);
    play.onclick = toggle;
    // One click plays/pauses; two go full screen. Wait briefly to tell them apart.
    let clickTimer = 0;
    stage.onclick = e => {
      clearTimeout(clickTimer);
      if (!helpBox.hidden) { toggleHelp(); return; }
      if (!menu.hidden) { toggleMenu(); return; }
      if (e.detail > 1) return;
      clickTimer = setTimeout(toggle, 250);
    };
    stage.ondblclick = () => { clearTimeout(clickTimer); toggleFull(); };
    auto.onclick = toggleAuto;
    skipSeenBtn.onclick = toggleSkipSeen;
    intro.onclick = nextSkip;
    mute.onclick = toggleMute;
    vol.oninput = () => { video.volume = vol.value / 100; video.muted = false; showSound(); };
    vol.onchange = () => vol.blur();
    full.onclick = toggleFull;
    help.onclick = toggleHelp;
    lists.onclick = toggleMenu;
    pick.onclick = togglePicked;
    saveBtn.onclick = () => { saveBtn.blur(); wake(); openSaveBox(); };

    // ----- the "save as playlist" box -----
    // Opens over the player and pauses it; Enter saves, Esc / Cancel / a click on the dimmed area closes it.
    // While it is open the player's shortcut keys are ignored, so typing a name can't trigger them.
    let asking = false;
    function openSaveBox() {
      if (asking) return;
      const list = items.filter(v => !leaving.has(v) && okPick(v));
      if (!list.length) return;
      holdPos = null; stopHold();
      const wasPlaying = !video.paused;
      video.pause();
      asking = true;
      const shade = el('div', 'aks-savebox'), panel = el('div', 'aks-savepanel');
      const tag = el('div', 'aks-savetag'); tag.append(icon('listadd'), el('span', '', 'New playlist'));
      const head = el('div', 'aks-savehead', `Save ${list.length} pick${list.length === 1 ? '' : 's'} as a playlist`);
      const field = el('input', 'aks-savename');
      Object.assign(field, { type: 'text', maxLength: 80, spellcheck: false, autocomplete: 'off' });
      field.setAttribute('aria-label', 'Playlist name');
      const row = el('div', 'aks-saverow'), btns = el('div', 'aks-savebtns');
      const cancel = el('button', 'aks-savecancel', 'Cancel'), ok = el('button', 'aks-saveok', 'Save');
      btns.append(cancel, ok);
      row.append(el('span', 'aks-savehint', 'Enter to save \u00b7 Esc to cancel'), btns);
      panel.append(tag, head, field, row);
      shade.append(panel);
      root.append(shade);
      const named = () => /[\p{L}\p{N}]/u.test(field.value);
      const check = () => { ok.disabled = !named(); };
      check();
      field.addEventListener('input', check);
      field.focus();
      const resume = () => { if (wasPlaying) video.play().catch(() => {}); wake(); };
      const done = () => { asking = false; saveBox = null; };
      const cancelBox = () => { if (!asking) return; done(); shade.remove(); resume(); };
      const trySave = () => {
        if (!asking) return;
        if (!named()) { field.focus(); return; }
        const entry = saveAsPlaylist(list, field.value);
        if (!entry) { field.focus(); return; } // kept the other playlist of that name: change the name or cancel
        done();
        const tick = el('span', 'aks-savetick', '\u2713');
        panel.replaceChildren(tick, el('span', '', ` Saved "${entry.label}"`));
        shade.classList.add('aks-done');
        resume();
        setTimeout(() => { shade.classList.add('aks-gone'); setTimeout(() => shade.remove(), 350); }, 1400);
      };
      saveBox = { cancelBox, trySave };
      cancel.onclick = cancelBox;
      ok.onclick = trySave;
      shade.addEventListener('click', e => { if (e.target === shade) cancelBox(); });
    }
    let saveBox = null;
    like.onclick = toggleLike;
    helpBox.onclick = toggleHelp;
    showSound();
    showAuto();
    showSkip();
    showSkipSeen();
    showMix();
    showPlay(false);
    close.onclick = shut;
    for (const b of root.querySelectorAll('button')) b.addEventListener('click', () => b.blur());

    video.addEventListener('play', () => showPlay(true));
    video.addEventListener('pause', () => showPlay(false));
    video.addEventListener('ended', () => {
      keepPlace(); saveWatch();
      const i = onward(index + 1, 1);
      if (!prefs.autoNext) wake();
      else if (i < items.length) go(i);
      else if (loading) wake(); // more of the list is still being read
      else shut(); // the last video has finished: back to the page (leaves full screen too)
    });
    video.addEventListener('loadedmetadata', () => { msg.textContent = ''; });
    video.addEventListener('error', () => { if (video.getAttribute('src')) tryNextSource(); });
    function showTime() {
      if (!isFinite(video.duration)) return;
      const at = holdPos ?? video.currentTime;
      if (!dragging) { seek.value = (at / video.duration) * 1000; paintSeek(); }
      time.textContent = `${clock(at)} / ${clock(video.duration)}`;
    }
    video.addEventListener('timeupdate', showTime);
    video.addEventListener('timeupdate', countWatch);
    seek.oninput = () => {
      dragging = true;
      paintSeek();
      if (isFinite(video.duration)) video.currentTime = (seek.value / 1000) * video.duration;
    };
    seek.onchange = () => {
      dragging = false; seek.blur();
    };

    // Returns false for keys the player does not use.
    function act(e) {
      const once = f => { if (!e.repeat) f(); };
      const k = e.key.toLowerCase();
      if (e.code === 'Space') once(toggle);
      else if (k === 'arrowleft' || k === 'arrowright') {
        const size = e.shiftKey ? BIG_ARROW : ARROW;
        const n = k === 'arrowleft' ? -size.back : size.fwd;
        if (e.repeat) { /* still held: the scan below is doing the moving */ }
        else { skip(n); startHold(e.key, Math.sign(n)); }
      } else if (k === 'arrowup' || k === 'arrowdown') {
        const up = k === 'arrowup';
        if (e.shiftKey) { setVolume(video.volume + (up ? .05 : -.05)); say(`Volume ${Math.round(video.volume * 100)}%`); }
        else once(() => step(up ? -1 : 1));
      } else if (/^[0-9]$/.test(k)) {
        if (isFinite(video.duration)) { video.currentTime = video.duration * k / 10; say(`${k * 10}%`); }
      } else if (k === 'f') once(toggleFull);
      else if (k === 'm') once(() => { toggleMute(); say(video.muted ? 'Muted' : 'Sound on'); });
      else if (k === 's') once(() => { setShuffle(!shuffled); say(mixText()); });
      else if (k === 'a') once(() => { toggleAuto(); say(autoText()); });
      else if (k === 'i') once(() => { nextSkip(); wake(); say(skipText()); });
      else if (k === 'p') once(togglePicked);
      else if (k === 'w') once(() => { toggleSkipSeen(); wake(); say(seenText()); });
      else if (k === '?') once(toggleHelp);
      else if (k === 'escape') {
        if (selecting) setSelecting(false);
        else if (!clearBar.hidden) askClear(false);
        else if (!helpBox.hidden) toggleHelp();
        else if (!menu.hidden) toggleMenu();
        else if (document.fullscreenElement) document.exitFullscreen();
        else shut();
      } else return false;
      return true;
    }
    function keys(e) {
      if (asking) { // the save box is open: only Enter and Esc mean anything; letters go into the name
        if (e.key === 'Escape') { e.preventDefault(); saveBox.cancelBox(); }
        else if (e.key === 'Enter') { e.preventDefault(); saveBox.trySave(); }
        e.stopImmediatePropagation();
        return;
      }
      if (holdKey && e.key !== holdKey) stopHold();
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (act(e)) { e.preventDefault(); e.stopImmediatePropagation(); }
    }
    window.addEventListener('keydown', keys, true);

    // The site's own player must not start up behind ours.
    const hush = e => { if (e.target !== video && e.target.pause) { e.target.pause(); } };
    document.addEventListener('play', hush, true);

    function shut() {
      keepPlace(); saveWatch();
      holdPos = null; stopHold();
      window.removeEventListener('keyup', keyUp, true);
      window.removeEventListener('blur', stopHold);
      dropLook();
      document.removeEventListener('play', hush, true);
      window.removeEventListener('keydown', keys, true);
      if (request) request.abort();
      clearTimeout(idleTimer); clearTimeout(flashTimer); clearTimeout(clickTimer); clearTimeout(peekTimer); clearTimeout(undoTimer);
      if (document.fullscreenElement === root) document.exitFullscreen();
      ui = null;
      video.pause(); video.removeAttribute('src'); video.load();
      root.remove();
      document.documentElement.style.overflow = oldOverflow;
    }

    ui = root;
    document.getElementById('aks-ontop')?.remove(); // comes back when the player closes
    root.aksSkipChanged = showSkip;
    root.aksPicksChanged = showPick; // picks changed in another tab
    root.aksSeenChanged = markSeenTiles;
    drawStrip();
    wake();
    go(firstToPlay());

    // Reads the rest of a list in the background, until another list takes over.
    async function readMore(firstDoc, base) {
      const run = reading = {};
      const current = () => ui === root && run === reading;
      const keysSeen = new Set(items.map(v => v.key));
      const start = toUrl(base);
      const seen = new Set([start.origin + start.pathname + start.search]);
      const queue = pagesIn(firstDoc, base);
      while (queue.length && seen.size < MAX_PAGES && current()) {
        const url = queue.shift();
        if (seen.has(url)) continue;
        seen.add(url);
        try {
          const doc = await getDoc(url);
          if (!current()) return;
          for (const v of videosIn(doc)) if (!keysSeen.has(v.key)) { keysSeen.add(v.key); addItem(v); }
          drawStrip();
          queue.push(...pagesIn(doc, url));
        } catch (e) { /* skip a page that fails */ }
        if (!current()) return;
        refresh();
      }
      loading = false;
      refresh();
    }
    let reading = null;
    if (readMorePages) readMore(document, location.href);
  }

  // ---------- picking videos ----------
  // Picks are shared by the tabs of this site and saved until they are cleared.
  function okPick(p) {
    try { return new URL(p.url).origin === location.origin && typeof p.key === 'string' && (!p.thumb || /^https?:/.test(p.thumb)); } catch (e) { return false; }
  }
  let picks = readTab(PICKS_KEY).filter(okPick);
  function savePicks() {
    saveShared(PICKS_KEY, picks);
    update();
  }
  function togglePick(item) {
    if (isPicked(item.key)) picks = picks.filter(p => p.key !== item.key); else picks.push(item);
    savePicks();
  }
  const setText = (n, t) => { if (n.textContent !== t) n.textContent = t; };
  const isPicked = key => picks.some(p => p.key === key);

  // ---------- your own playlists ----------
  // Picks saved under a name. They are the plugin's own, kept on this computer, never put on the site.
  const okSaved = l => l && typeof l.key === 'string' && l.key.startsWith('saved:') && typeof l.label === 'string' && Array.isArray(l.items);
  let saved = readTab(SAVED_KEY).filter(okSaved);
  function saveAsPlaylist(list, name) {
    list = list.filter(okPick);
    name = String(name || '').trim().slice(0, 80);
    if (!list.length || !name) return null;
    const same = saved.find(l => l.label.toLowerCase() === name.toLowerCase());
    if (same && !confirm(`You already have a playlist called "${same.label}". Replace it?`)) return null;
    const entry = { key: same ? same.key : 'saved:' + Date.now().toString(36), label: name, t: Date.now(),
      items: list.map(({ key, url, title, thumb }) => ({ key, url, title, thumb })) };
    saved = [entry, ...saved.filter(l => l !== same)];
    saveShared(SAVED_KEY, saved);
    return entry;
  }
  function deletePlaylist(entry) {
    if (!confirm(`Delete your playlist "${entry.label}" (${entry.items.length} videos)? This can't be undone.`)) return false;
    saved = saved.filter(l => l.key !== entry.key);
    saveShared(SAVED_KEY, saved);
    return true;
  }

  // ---------- watched videos ----------
  // Videos played in the player for 30 seconds or more (or half of a short one). Saved on this computer:
  // just the video's id, how far you got (f, 0 to 1), where to carry on (p, seconds) and when (t).
  const WATCHED_MAX = 2000;
  const okSeen = w => w && typeof w.key === 'string' && w.key.length < 120 && isFinite(w.f) && isFinite(w.p) && isFinite(w.t);
  let seen = readTab(WATCHED_KEY).filter(okSeen), seenMap = new Map();
  function indexSeen() { seenMap = new Map(seen.map(w => [w.key, w])); }
  indexSeen();
  function noteSeen(key, rec) {
    let w = seenMap.get(key);
    if (!w) { w = { key, f: 0, p: 0, t: 0 }; seen.push(w); }
    Object.assign(w, rec, { t: Date.now() });
    seen.sort((a, b) => b.t - a.t);
    if (seen.length > WATCHED_MAX) seen.length = WATCHED_MAX;
    indexSeen();
    saveShared(WATCHED_KEY, seen);
  }
  // A thin red bar along the bottom of a picture for how far you got.
  function showSeen(holder, key) {
    const w = seenMap.get(key);
    let bar = holder.querySelector(':scope > .aks-seen');
    if (!w) { bar?.remove(); return; }
    if (!bar) {
      bar = el('i', 'aks-seen');
      bar.append(el('b'), el('span', '', 'Watched'));
      holder.append(bar);
    }
    const at = Math.max(.04, Math.min(1, w.f));
    if (bar.dataset.at !== String(at)) { bar.dataset.at = String(at); bar.firstChild.style.setProperty('width', at * 100 + '%', 'important'); }
  }

  // Channel pages show several pictures of one video side by side: the biggest keeps the button.
  // The same video in two unrelated places on a page keeps both.
  function extraPictures(cards) {
    const extra = new Set(), kept = new Map();
    const size = c => c.box.offsetWidth * c.box.offsetHeight;
    const together = (a, b, key) => {
      let up = a;
      for (let i = 0; i < 5; i++) {
        up = up.parentElement;
        if (!up || up === document.body || !onlyOne(up, key)) return false;
        if (up.contains(b)) return true;
      }
      return false;
    };
    for (const c of cards) {
      const list = kept.get(c.item.key) || [];
      const i = list.findIndex(k => together(c.box, k.box, c.item.key));
      if (i < 0) list.push(c);
      else if (size(c) > size(list[i])) { extra.add(list[i].box); list[i] = c; }
      else extra.add(c.box);
      kept.set(c.item.key, list);
    }
    return extra;
  }

  let cardCount = 0;
  function markBlocks() {
    const cards = cardsIn(document);
    cardCount = cards.length;
    const extra = extraPictures(cards);
    for (const { box, item } of cards) {
      if (extra.has(box)) {
        box.querySelector('.aks-pick')?.remove();
        box.querySelector('.aks-seen')?.remove();
        box.classList.remove('aks-picked', 'aks-pickable');
        continue;
      }
      let btn = box.querySelector('.aks-pick');
      if (!btn) {
        btn = el('button', 'aks-pick');
        btn.type = 'button';
        for (const type of ['pointerdown', 'mousedown', 'mouseup', 'touchstart']) btn.addEventListener(type, e => e.stopPropagation());
        btn.addEventListener('click', e => {
          e.preventDefault(); e.stopPropagation();
          btn.blur();
          togglePick(btn.aksItem);
        });
        if (getComputedStyle(box).position === 'static') box.classList.add('aks-pickable');
        box.append(btn);
      }
      btn.aksItem = item;
      const img = box.querySelector('img'), holder = img?.parentElement && box.contains(img.parentElement) && img.parentElement !== box ? img.parentElement : box;
      if (holder !== box && seenMap.has(item.key) && !holder.dataset.aksPlaced) { holder.dataset.aksPlaced = '1'; if (getComputedStyle(holder).position === 'static') holder.classList.add('aks-pickable'); }
      showSeen(holder, item.key);
      const on = isPicked(item.key);
      setText(btn, on ? '\u2713 Added' : '+ Add');
      btn.classList.toggle('aks-in', on);
      box.classList.toggle('aks-picked', on);
    }
  }

  // ---------- the red button ----------
  const launch = el('div'); launch.id = 'aks-launch';
  const clear = el('button', 'aks-small', 'Clear picks');
  const single = el('button', '', '\u25b6 Play this video');
  // On a video page: add the video you're watching to your picks.
  const addThis = el('button', 'aks-small', '');
  addThis.type = 'button';
  const whole = el('button', '', ''), chosen = el('button', '', '');
  // Shown only when no videos are recognised, so a problem is visible instead of silent.
  const status = el('button', 'aks-small', '');
  // Shortcuts to the liked list and playlists.
  const listsBtn = el('button', 'aks-small aks-lists', '\u2630'), listsMenu = el('div', 'aks-menu');
  listsBtn.title = 'Liked videos and playlists'; listsBtn.setAttribute('aria-label', listsBtn.title);
  listsMenu.hidden = true;
  listsBtn.onclick = () => {
    listsMenu.hidden = !listsMenu.hidden;
    if (!listsMenu.hidden) fillMenu(listsMenu, s => { listsMenu.hidden = true; if (s.kind === 'saved') open(s.items, false); else location.assign(s.url); });
  };
  document.addEventListener('click', e => { if (!listsMenu.contains(e.target) && e.target !== listsBtn) listsMenu.hidden = true; }, true);
  window.addEventListener('keydown', e => { if (e.key === 'Escape') listsMenu.hidden = true; }, true);
  launch.append(clear, addThis, single, whole, chosen, status, listsBtn, listsMenu);
  let problem = '';
  // Describes how the page is built. No titles, pictures, video ids or page addresses.
  function layoutReport() {
    const shape = p => '/' + (p.split('/')[1] || '').replace(/[.\d].*$/, m => m[0] + '*').slice(0, 24);
    const links = {}, boxes = {};
    for (const a of document.querySelectorAll('a[href]')) {
      if (!a.querySelector('img')) continue;
      const u = toUrl(a.getAttribute('href'));
      const k = !u ? 'broken' : u.origin !== location.origin ? 'other-site' : u.pathname.split('/').length + ':' + shape(u.pathname);
      links[k] = (links[k] || 0) + 1;
      const c = a.parentElement.tagName + '.' + [...a.parentElement.classList].join('.');
      boxes[c] = (boxes[c] || 0) + 1;
    }
    const top = o => Object.entries(o).sort((x, y) => y[1] - x[1]).slice(0, 8).map(([k, n]) => `${k} x${n}`).join(', ');
    return [`XV Player ${VERSION} on ${location.hostname}`, `error: ${problem || 'none'}`,
      `links: ${document.links.length}, images: ${document.images.length}, frames: ${document.querySelectorAll('iframe').length}`,
      `thumb-block: ${document.querySelectorAll('.thumb-block').length}, data-id: ${document.querySelectorAll('[data-id]').length}, data-eid: ${document.querySelectorAll('[data-eid]').length}`,
      `picture links: ${top(links)}`, `boxes: ${top(boxes)}`].join('\n');
  }
  status.onclick = async () => {
    const text = layoutReport();
    try { await navigator.clipboard.writeText(text); setText(status, 'Copied'); }
    catch (e) { console.log(text); setText(status, 'Could not copy'); }
    statusHold = Date.now() + 3000;
  };
  let statusHold = 0;
  clear.onclick = () => { picks = []; savePicks(); };
  whole.onclick = () => {
    const list = videosIn(document);
    if (!list.length) { say0('No videos found on this page'); return; }
    open(list, isList());
  };
  // The video this page is about.
  function thisVideo() {
    const meta = n => document.querySelector(`meta[property="og:${n}"]`)?.content?.trim() || '';
    const title = meta('title') || document.title.replace(SITE.titleEnd, '').trim();
    const pic = toUrl(meta('image') || 'x:');
    return { key: pageKey(), url: location.origin + location.pathname + location.search, title,
      thumb: pic?.protocol === 'https:' ? pic.href : '' };
  }
  const playThis = () => open([thisVideo()], false);
  addThis.onclick = () => { addThis.blur(); togglePick(thisVideo()); };
  single.onclick = playThis;
  // The same button on the bottom right of the site's own video, just above its controls.
  // It sits on top of the page, not inside the site's player. With no video to sit on, the corner button is used.
  const onTop = el('button', '', '\u25b6 My player');
  onTop.id = 'aks-ontop'; onTop.type = 'button';
  onTop.title = 'Play this video in my player';
  for (const type of ['pointerdown', 'mousedown', 'mouseup', 'dblclick']) onTop.addEventListener(type, e => e.stopPropagation());
  onTop.onclick = e => { e.preventDefault(); e.stopPropagation(); onTop.blur(); playThis(); };
  function placeOnTop() {
    const room = v => { const r = v.getBoundingClientRect(); return r.width >= 240 && r.height >= 130 ? r.width * r.height : 0; };
    const site = ui || !pageKey() ? null :
      [...document.querySelectorAll('video')].filter(v => room(v) && getComputedStyle(v).visibility !== 'hidden').sort((a, b) => room(b) - room(a))[0];
    if (!site) { onTop.remove(); return false; }
    if (!onTop.isConnected) document.documentElement.append(onTop);
    const r = site.getBoundingClientRect();
    onTop.style.left = r.right + window.scrollX - onTop.offsetWidth - 12 + 'px';
    onTop.style.top = r.bottom + window.scrollY - onTop.offsetHeight - 60 + 'px';
    return true;
  }
  window.addEventListener('resize', () => placeOnTop());
  chosen.onclick = () => open([...picks].reverse(), false, true); // newest first, so the ones you just added come first
  let notice = '';
  function say0(text) { notice = text; update(); setTimeout(() => { notice = ''; update(); }, 2000); }
  const isList = () => LIST_PAGE.test(location.pathname + location.hash);

  function update() {
    try { rememberHere(); } catch (e) { /* the shortcuts must never stop the player */ }
    try { markBlocks(); problem = ''; } catch (e) { problem = String(e.message || e).slice(0, 120); }
    const onVideo = !!pageKey();
    const canWhole = !onVideo && (isList() || cardCount > 0);
    const n = picks.length;
    whole.hidden = !canWhole;
    single.hidden = !onVideo || placeOnTop();
    single.classList.toggle('aks-small', n > 0);
    chosen.hidden = clear.hidden = !n;
    addThis.hidden = !onVideo;
    if (onVideo) {
      const on = isPicked(pageKey());
      setText(addThis, on ? '\u2713 In picks' : '+ Add to picks');
      addThis.title = on ? 'Remove this video from your picks' : 'Add this video to your picks';
    }
    setText(whole, notice || (isList() ? '\u25b6 Play this list' : '\u25b6 Play this page'));
    setText(chosen, `\u25b6 Play picks (${n})`);
    whole.classList.toggle('aks-small', n > 0); // the red one is your picks, once you have some
    const nothing = !onVideo && cardCount === 0 && document.images.length > 5;
    status.hidden = !nothing && !problem;
    if (Date.now() > statusHold) setText(status, `Plugin ${VERSION}: no videos recognised (click to copy details)`);
    const want = canWhole || onVideo || n > 0 || !status.hidden;
    if (want && !launch.isConnected) document.documentElement.append(launch);
    if (!want && launch.isConnected) launch.remove();
  }
  update();
  startSharing();
  setInterval(() => { if (!ui) update(); }, 1000); // catches videos added as you scroll
})();

  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start, { once: true }); else start();
}
})();
