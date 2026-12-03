/*!
 * Pingu prend la page — v2.0.0
 * Défi KPS (Kernel Panic Systems, ESIEA Paris) · Nuit de l'Info 2026 · Licence MIT
 *
 * Seule ligne à ajouter dans une page :
 *   <script src="pingu/pingu.js" defer></script>
 *
 * Ce fichier affiche Pingu en bas de la page et installe les déclencheurs.
 * Le jeu (pingu/game/*.js) n'est téléchargé qu'au moment où l'on joue.
 */
(function () {
  'use strict';
  if (window.PinguKPS && window.PinguKPS.loaderReady) return; // fichier inclus deux fois : on ignore

  const P = (window.PinguKPS = window.PinguKPS || {});
  const me = document.currentScript;
  P.loaderReady = true;
  P.version = '2.0.0';
  P.userCfg = Object.assign({}, window.PinguKPSConfig || {});
  P.cfg = Object.assign({ launcher: true, launcherTip: true, music: true, credits: '', base: '' }, P.userCfg);
  P.base = P.cfg.base || (me && me.src ? me.src.split(/[?#]/)[0].replace(/[^/]*$/, '') : 'pingu/');
  P.state = P.state || { running: false, starting: false };

  /* ---------- Pingu, d'après le logo KPS ----------
     Mêmes coordonnées que le logo officiel : un seul dégradé bleu → violet → rouge en diagonale
     pour les traits, les yeux et le bec ; corps blanc ; ventre en arche ; ailerons ; blason. */
  const STOPS = '<stop offset="0" stop-color="#3352a0"/><stop offset=".387" stop-color="#6c487d"/><stop offset="1" stop-color="#e73333"/>';
  const SHIELD = 'M34 52 L6 61.5 C6 90 15 112 32 131 L69 172.5 L106 131 C123 112 132 90 132 61.5 L104 52';
  const SIDES = 'M32 134 C21 122 19 104 25 86 C30 72 34 62 34 52 C34 22 48 7 69 7 C90 7 104 22 104 52 C104 62 108 72 113 86 C119 104 117 122 106 134';
  const BOTTOM = 'C99 146 85 152 69 152 C53 152 39 146 32 134';
  P.paths = { STOPS, SHIELD, SIDES, BOTTOM };
  let uid = 0;

  P.pinguHTML = function (extra) {
    const id = 'pgk' + (++uid) + Math.random().toString(36).slice(2, 6); // un dégradé par dessin
    const g = 'url(#' + id + ')';
    return '<div class="pg-pingu ' + (extra || '') + '"><span class="pg-flip"><span class="pg-bob">' +
      '<svg viewBox="12 9 114 148" aria-hidden="true" focusable="false" stroke="' + g + '">' +
      '<defs><linearGradient id="' + id + '" gradientUnits="userSpaceOnUse" x1="63.9" y1="44.8" x2="114.7" y2="80.4">' + STOPS + '</linearGradient></defs>' +
      '<g class="pg-shield"><path class="pg-shield-fill" d="' + SHIELD + ' Z"/><path class="pg-line pg-shield-line" d="' + SHIELD + '"/></g>' +
      '<path class="pg-body" d="' + SIDES + ' ' + BOTTOM + ' Z"/>' +
      '<g class="pg-fl l"><path class="pg-line" d="M42 81 C43 100 40 118 32 132"/></g>' +
      '<g class="pg-fl r"><path class="pg-line" d="M96 81 C95 100 98 118 106 132"/></g>' +
      '<path class="pg-line" d="' + SIDES + '"/>' +
      '<path class="pg-line pg-bottom" d="M106 134 ' + BOTTOM + '"/>' +
      '<path class="pg-line" d="M47.5 148.5 C47.5 127 52 99 69 99 C86 99 90.5 127 90.5 148.5"/>' +
      '<g class="pg-face">' +
      '<g class="pg-eyes pg-eyes-happy"><path d="M48.5 46.5 Q54.5 40 60.5 46.5"/><path d="M77.5 46.5 Q83.5 40 89.5 46.5"/></g>' +
      '<g class="pg-eyes pg-eyes-x"><path d="M50.5 40.5 L58.5 48.5 M58.5 40.5 L50.5 48.5"/><path d="M79.5 40.5 L87.5 48.5 M87.5 40.5 L79.5 48.5"/></g>' +
      '<g class="pg-eyes pg-eyes-o" fill="' + g + '"><circle cx="54.5" cy="44.5" r="4.2"/><circle cx="83.5" cy="44.5" r="4.2"/></g>' +
      '<path class="pg-beak" fill="' + g + '" d="M54.5 67 L69 58.5 L83.5 67 Z M57 70 L81 70 L69 80 Z"/></g>' +
      '<ellipse class="pg-foot l" cx="55" cy="152" rx="10" ry="4.5"/><ellipse class="pg-foot r" cx="83" cy="152" rx="10" ry="4.5"/>' +
      '</svg></span></span></div>';
  };
  P.makePinguEl = function (extra) {
    const t = document.createElement('div');
    t.innerHTML = P.pinguHTML(extra);
    return t.firstChild;
  };

  /* ---------- Chargement paresseux du jeu ---------- */
  function addCSS(file) {
    const href = P.base + file;
    const old = document.querySelector('link[data-pingu="' + file + '"]');
    if (old) return old.__pinguReady || Promise.resolve();
    const l = document.createElement('link');
    l.rel = 'stylesheet';
    l.href = href;
    l.setAttribute('data-pingu', file);
    l.__pinguReady = new Promise((res) => { l.onload = res; l.onerror = res; }); // le jeu reste jouable même sans CSS
    document.head.appendChild(l);
    return l.__pinguReady;
  }
  // Modules du jeu, exécutés dans cet ordre (async = false garde l'ordre d'insertion).
  const MODULES = ['core', 'input', 'view', 'world', 'player', 'life', 'enemies', 'items', 'ui', 'game'];
  function addJS(file) {
    return new Promise((res, rej) => {
      const s = document.createElement('script');
      s.src = P.base + file;
      s.async = false;
      s.setAttribute('data-pingu', file);
      s.onload = res;
      s.onerror = () => rej(new Error('Pingu : impossible de charger ' + s.src));
      document.head.appendChild(s);
    });
  }
  let loading = null;
  P.load = function () {
    if (P.ready) return Promise.resolve();
    if (!loading) {
      loading = Promise.all([addCSS('pingu.css')].concat(MODULES.map((m) => addJS('game/' + m + '.js')))).then(() => {
        if (!P.ready) throw new Error('Pingu : le jeu ne s’est pas initialisé');
      });
      loading.catch(() => { loading = null; });
    }
    return loading;
  };

  // Avant le chargement, start() télécharge le jeu puis le lance ; game.js remplace ensuite ces fonctions.
  const lazyStart = function (opts) {
    if (P.state.running || P.state.starting) return Promise.resolve();
    if (P.launcher) P.launcher.classList.add('loading');
    return P.load().then(() => {
      if (P.launcher) P.launcher.classList.remove('loading');
      if (P.start === lazyStart) throw new Error('Pingu : jeu introuvable');
      return P.start(opts);
    }).catch((err) => {
      if (P.launcher) P.launcher.classList.remove('loading');
      console.error(err);
      showTip('Oups, le jeu n’a pas pu se charger. Vérifie que le dossier <code>pingu/</code> est bien en ligne.', 6000);
    });
  };
  P.start = lazyStart;
  P.stop = P.stop || function () {};

  /* ---------- Lanceur : Pingu qui dépasse en bas à droite ---------- */
  let tipEl = null, tipTimer = 0;
  function showTip(html, ms) {
    if (!tipEl) return;
    tipEl.innerHTML = html;
    tipEl.classList.add('show');
    clearTimeout(tipTimer);
    tipTimer = setTimeout(() => tipEl.classList.remove('show'), ms || 5000);
  }
  function bestTime() {
    try {
      const b = parseFloat(localStorage.getItem('pingu-kps-best'));
      return b > 0 ? Math.floor(b / 60) + ':' + String(Math.floor(b % 60)).padStart(2, '0') : '';
    } catch (e) { return ''; }
  }
  function tipText() {
    const b = bestTime();
    return 'Coucou, c’est Pingu, de KPS&nbsp;! On joue dans la page&nbsp;? 🐧' + (b ? '<br><small>Record à battre : ' + b + '</small>' : '');
  }

  function buildLauncher() {
    if (P.launcher || P.cfg.launcher === false || !document.body) return;
    addCSS('pingu.css');
    const wrap = document.createElement('div');
    wrap.className = 'pingu-ui pg-launch';
    tipEl = document.createElement('div');
    tipEl.className = 'pg-launch-tip';
    tipEl.setAttribute('role', 'status');
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'pg-launcher';
    btn.title = 'Jouer avec Pingu';
    btn.setAttribute('aria-label', 'Jouer avec Pingu, la mascotte de KPS');
    btn.appendChild(P.makePinguEl('is-idle pg-logo'));
    wrap.append(tipEl, btn);
    document.body.appendChild(wrap);
    btn.addEventListener('click', () => P.start());
    btn.addEventListener('mouseenter', () => { tipEl.innerHTML = tipText(); tipEl.classList.add('show'); clearTimeout(tipTimer); });
    btn.addEventListener('mouseleave', () => tipEl.classList.remove('show'));
    P.launcher = wrap;
    // La bulle ne s'invite qu'une fois par visiteur, pour ne pas gêner la page du défi principal.
    let seen = false;
    try { seen = localStorage.getItem('pingu-kps-tip') === '1'; localStorage.setItem('pingu-kps-tip', '1'); } catch (e) { /* stockage indisponible */ }
    if (P.cfg.launcherTip !== false && !seen) setTimeout(() => { if (!P.state.running) showTip(tipText(), 6000); }, 1500);
  }

  /* ---------- Déclencheurs : code Konami, data-pingu-start, ?pingu, ?pingu=demo ---------- */
  const KONAMI = ['ArrowUp', 'ArrowUp', 'ArrowDown', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ArrowLeft', 'ArrowRight', 'b', 'a'];
  let kIdx = 0;
  window.addEventListener('keydown', (e) => {
    if (P.state.running || P.state.starting) return;
    const k = e.key && e.key.length === 1 ? e.key.toLowerCase() : e.key;
    if (k === KONAMI[kIdx]) kIdx++;
    else kIdx = k === 'ArrowUp' ? (kIdx === 2 ? 2 : 1) : 0;
    if (kIdx === KONAMI.length) { kIdx = 0; P.start(); }
  });

  document.addEventListener('click', (e) => {
    const t = e.target.closest && e.target.closest('[data-pingu-start]');
    if (!t || (P.state.running || P.state.starting)) return;
    e.preventDefault();
    P.start({ demo: t.getAttribute('data-pingu-start') === 'demo' });
  });

  function hello() {
    if (P.cfg.console === false || !window.console) return;
    console.log('%c  ◠ ◠  %c Pingu (KPS) habite cette page.\n%c   ◆   %c PinguKPS.start() pour jouer, ou le code Konami ↑↑↓↓←→←→BA.',
      'color:#3352a0;font:700 14px monospace', 'color:#6c487d;font:600 12px sans-serif',
      'color:#6c487d;font:700 14px monospace', 'color:#e73333;font:600 12px sans-serif');
  }

  function init() {
    buildLauncher();
    hello();
    const q = location.search + location.hash;
    const auto = (me && me.hasAttribute('data-autostart')) || /[?&#]pingu\b/i.test(q);
    if (auto) setTimeout(() => P.start({ demo: /[?&#]pingu=demo\b/i.test(q) }), 300);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
