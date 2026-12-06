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
