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

  // ---------- home button inside a game ----------
  function homeButton() {
    if (document.getElementById('spiele-home')) return;
    const b = document.createElement('button');
    b.id = 'spiele-home'; b.type = 'button'; b.setAttribute('aria-label', 'Zurück zu allen Spielen'); b.title = 'Alle Spiele';
    b.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 11.5 12 4l9 7.5M6 10v9.5h4.5V15h3v4.5H18V10" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>';
    b.style.cssText = 'position:fixed;z-index:2147483647;left:calc(env(safe-area-inset-left,0px) + 6px);top:50%;transform:translateY(-50%);width:44px;height:44px;padding:0;margin:0;border:2px solid rgba(255,255,255,.7);border-radius:50%;background:rgba(20,20,45,.55);color:#fff;display:grid;place-items:center;cursor:pointer;touch-action:manipulation;-webkit-tap-highlight-color:transparent;box-shadow:0 2px 6px rgba(0,0,0,.3)';
    b.querySelector('svg').style.cssText = 'width:24px;height:24px;display:block';
    for (const ev of ['pointerdown', 'pointerup', 'touchstart', 'touchend', 'mousedown']) b.addEventListener(ev, e => e.stopPropagation());
    b.addEventListener('click', e => { e.stopPropagation(); if (confirm('Zurück zu allen Spielen?')) location.href = base; });
    document.body.appendChild(b);
  }
  window.__spieleHome = homeButton; // for testing
  const inGame = location.href.split(/[?#]/)[0] !== base && location.href.split(/[?#]/)[0] !== base + 'index.html';
  if (inGame && isApp()) {
    if (document.body) homeButton(); else addEventListener('DOMContentLoaded', homeButton);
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
