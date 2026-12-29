// Shared by the start page and every game:
// - registers the service worker (installable app, works offline)
// - on the start page: the "install as app" bar (Android/Chrome: real install button; iPhone/iPad: short how-to)
// - inside a game, when it runs as an installed app: a small home button, because there is no browser bar to go back
(() => {
  const base = new URL('.', document.currentScript.src).href; // the folder of the start page
  const isApp = () => matchMedia('(display-mode: standalone)').matches || matchMedia('(display-mode: fullscreen)').matches || navigator.standalone === true;
  const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const store = { get: k => { try { return localStorage.getItem(k); } catch (e) { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} } };

  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
    addEventListener('load', () => navigator.serviceWorker.register(base + 'sw.js', { scope: base }).catch(() => {}));
  }

  // ---------- home button in every game, top right ----------
  // It sits right under the game's own top-right buttons (sound, pause ...), lined up with their right edge,
  // and stays above menus and pause screens so you can always get back. A game can move it with
  // <meta name="spiele-home" content="top: 12; right: 12"> (pixels from the top-right corner, inside the safe area)
  // or <meta name="spiele-home" content="below: #map"> (under that element, lined up with its right edge, while it is visible)
  // or <meta name="spiele-home" content="left-of: #map"> (next to it on its left, lined up with its top).
  const SIZE = 44;
  function groupRect() { // the box around the game's own top-right buttons, if there are any
    const a = document.querySelector('#snd, #mute, #muteBtn'); if (!a) return null;
    let r = null;
    for (const el of a.parentElement.children) {
      if (el.id === 'spiele-home' || el.hidden) continue;
      const q = el.getBoundingClientRect(); if (!q.width || !q.height || getComputedStyle(el).visibility === 'hidden') continue;
      r = r ? { left: Math.min(r.left, q.left), top: Math.min(r.top, q.top), right: Math.max(r.right, q.right), bottom: Math.max(r.bottom, q.bottom) } : { left: q.left, top: q.top, right: q.right, bottom: q.bottom };
    }
    return r && r.right > innerWidth * 0.55 && r.top < innerHeight * 0.3 ? r : null;
  }
  function homeButton() {
    if (document.getElementById('spiele-home')) return;
    const b = document.createElement('button');
    b.id = 'spiele-home'; b.type = 'button'; b.setAttribute('aria-label', 'Zurück zu allen Spielen'); b.title = 'Alle Spiele';
    b.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3.5 11.5 12 4.5l8.5 7M6.5 10v9.5h4V15h3v4.5h4V10" style="fill:none;stroke:#2b2140;stroke-width:2.5;stroke-linecap:round;stroke-linejoin:round"/></svg>';
    b.style.cssText = `position:fixed;z-index:2147483647;width:${SIZE}px;height:${SIZE}px;padding:0;margin:0;border:0;border-radius:50%;background:#fff;display:grid;place-items:center;cursor:pointer;touch-action:manipulation;-webkit-tap-highlight-color:transparent;box-shadow:0 3px 0 rgba(0,0,0,.25),0 4px 10px rgba(0,0,0,.2);opacity:.95`;
    b.querySelector('svg').style.cssText = 'width:26px;height:26px;display:block';
    for (const ev of ['pointerdown', 'pointerup', 'touchstart', 'touchend', 'mousedown', 'mouseup']) b.addEventListener(ev, e => e.stopPropagation());
    b.addEventListener('click', e => { e.stopPropagation(); e.preventDefault(); b.blur(); if (confirm('Zurück zu allen Spielen?')) location.href = base; });
    document.body.appendChild(b);
    const meta = document.querySelector('meta[name="spiele-home"]'), fixed = {};
    if (meta) for (const part of meta.content.split(';')) { const i = part.indexOf(':'), k = part.slice(0, i).trim(), v = part.slice(i + 1).trim(); if (k && v) fixed[k] = k === 'below' || k === 'left-of' ? v : +v; }
    const probe = document.createElement('div'); // reads the safe-area insets (notch) in pixels
    probe.style.cssText = 'position:fixed;visibility:hidden;pointer-events:none;top:env(safe-area-inset-top,0px);right:env(safe-area-inset-right,0px);width:0;height:0';
    document.body.appendChild(probe);
    function place() {
      const st = getComputedStyle(probe), sTop = parseFloat(st.top) || 0, sRight = parseFloat(st.right) || 0;
      let g = null;
      if (fixed.below) { const el = document.querySelector(fixed.below), q = el && !el.hidden && el.getBoundingClientRect(); if (q && q.width && q.height) g = q; }
      if (fixed['left-of']) { const el = document.querySelector(fixed['left-of']), q = el && !el.hidden && el.getBoundingClientRect(); if (q && q.width && q.height) { b.style.top = Math.round(q.top) + 'px'; b.style.right = Math.round(innerWidth - q.left + 8) + 'px'; return; } }
      if (!g && !('top' in fixed)) g = groupRect();
      let top, right;
      if (g) { top = g.bottom + 8; right = innerWidth - g.right; }
      else { top = sTop + ('top' in fixed ? fixed.top : 12); right = sRight + ('right' in fixed ? fixed.right : 12); }
      b.style.top = Math.round(top) + 'px'; b.style.right = Math.round(right) + 'px';
    }
    place(); addEventListener('resize', place); addEventListener('orientationchange', () => setTimeout(place, 300));
    setInterval(place, 700); // the game's own buttons can appear, hide or move during play
  }
  window.__spieleHome = homeButton; // for testing
  const inGame = location.href.split(/[?#]/)[0] !== base && location.href.split(/[?#]/)[0] !== base + 'index.html';
  if (inGame) {
    if (document.readyState === 'loading') addEventListener('DOMContentLoaded', homeButton); else homeButton();
  }

  // ---------- install bar on the start page ----------
  const bar = document.getElementById('install');
  if (!bar) return;
  const HIDE = 'spiele-install-hidden', again = document.getElementById('install-again');
  let deferred = null;
  const hiddenRecently = () => Date.now() - (+store.get(HIDE) || 0) < 14 * 864e5;
  function show(kind) { // kind: 'button' (real install) or 'ios' (how-to)
    bar.dataset.kind = kind; bar.hidden = false; if (again) again.hidden = true;
  }
  function hide(remember) { bar.hidden = true; if (remember) store.set(HIDE, Date.now()); if (again && (deferred || isIOS) && !isApp()) again.hidden = false; }
  bar.querySelector('[data-close]').addEventListener('click', () => hide(true));
  bar.querySelector('[data-install]').addEventListener('click', async () => {
    if (!deferred) return;
    deferred.prompt(); const r = await deferred.userChoice.catch(() => null); deferred = null;
    hide(r && r.outcome !== 'accepted');
  });
  if (again) again.addEventListener('click', e => { e.preventDefault(); show(deferred ? 'button' : 'ios'); });
  if (isApp()) return;
  addEventListener('beforeinstallprompt', e => { e.preventDefault(); deferred = e; if (!hiddenRecently()) show('button'); else if (again) again.hidden = false; });
  addEventListener('appinstalled', () => { deferred = null; hide(false); if (again) again.hidden = true; });
  if (isIOS) { if (!hiddenRecently()) show('ios'); else if (again) again.hidden = false; }
  window.__spieleInstall = show; // for testing
})();
