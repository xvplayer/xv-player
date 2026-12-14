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
