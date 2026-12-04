/*!
 * Pingu prend la page — v3.0.0 (2046)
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
  P.version = '4.0.0';
  P.userCfg = Object.assign({}, window.PinguKPSConfig || {});
  P.cfg = Object.assign({ launcher: true, launcherTip: true, music: true, credits: '', base: '' }, P.userCfg);
  P.base = P.cfg.base || (me && me.src ? me.src.split(/[?#]/)[0].replace(/[^/]*$/, '') : 'pingu/');
  P.state = P.state || { running: false, starting: false };

  /* ---------- Pingu en pixel art (2046), d'après le logo KPS ----------
     Grille de 17 × 22 pixels, affichée à 2 px par pixel (34 × 44). Le trait reprend le dégradé
     diagonal du logo (bleu → violet → rouge) en 5 teintes ; ventre en arche, ailerons, yeux « ∩ ∩ », bec en losange.
     Légende : # trait · W blanc · s reflet néon · < > ailerons · f g bottes à réaction. */
  const SPRITE = [
    '......#####......',
    '....##WWWWW##....',
    '...#WWWWWWWWW#...',
    '..#WWWWWWWWWWW#..',
    '..#WWWWWWWWWWW#..',
    '..#WWWWWWWWWWs#..',
    '..#WWWWWWWWWWs#..',
    '..#WWWWWWWWWWs#..',
    '.#WWWWWWWWWWWWs#.',
    '.#WWWWWWWWWWWWs#.',
    '.#WW<WWWWWWW>Ws#.',
    '#WWW<WWWWWWW>WWs#',
    '#WWW<WWWWWWW>WWs#',
    '#WWW<WW###WW>WWs#',
    '#WWW<W#WWW#W>WWs#',
    '#WW<W#WWWWW#W>Ws#',
    '#WW<W#WWWWW#W>Ws#',
    '.#W<W#WWWWW#W>s#.',
    '.#<WW#WWWWW#WW>#.',
    '..##W#WWWWW#W##..',
    '....#########....',
    '....fff...ggg....',
  ];
  const DOTS = (s) => s.split(' ').map((p) => p.split(',').map(Number)); // « x,y x,y … »
  const PARTS = {
    'pg-eyes pg-eyes-happy': DOTS('5,4 6,4 7,4 5,5 7,5 9,4 10,4 11,4 9,5 11,5'),
    'pg-eyes pg-eyes-x': DOTS('5,3 7,3 6,4 5,5 7,5 9,3 11,3 10,4 9,5 11,5'),
    'pg-eyes pg-eyes-o': DOTS('6,3 5,4 7,4 6,5 10,3 9,4 11,4 10,5'),
  };
  const BEAK = { '#7a4a8c': DOTS('7,7 8,7 9,7 6,8 7,8 8,8 9,8 10,8'), '#e73333': DOTS('7,9 8,9 9,9 8,10') };
  const JET = { '#7af7ff': DOTS('4,22 5,22 6,22 10,22 11,22 12,22 5,23 11,23'), '#ff4fd8': DOTS('5,24 11,24') };
  const COLORS = { W: '#fff', s: '#c9d6ff', f: '#ffc24f', g: '#ffc24f' }; // pattes : bottes à réaction dorées
  // Couleur du trait au pixel (x, y) : le dégradé du logo (de (63.9, 44.8) à (114.7, 80.4)), arrondi en 5 teintes.
  const STOPS = [[0, [0x33, 0x52, 0xa0]], [0.387, [0x6c, 0x48, 0x7d]], [1, [0xe7, 0x33, 0x33]]];
  function ink(x, y) {
    const X = 12 + (x + 0.5) * 114 / 17, Y = 9 + (y + 0.5) * 148 / 22;
    const t = Math.round(Math.min(1, Math.max(0, ((X - 63.9) * 50.8 + (Y - 44.8) * 35.6) / 3848)) * 4) / 4;
    const [a, b] = t <= STOPS[1][0] ? [STOPS[0], STOPS[1]] : [STOPS[1], STOPS[2]], k = (t - a[0]) / (b[0] - a[0]);
    return '#' + a[1].map((v, i) => Math.round(v + (b[1][i] - v) * k).toString(16).padStart(2, '0')).join('');
  }
  // Pixels { couleur: [[x, y]…] } → un <path> par couleur, les pixels voisins d'une ligne fusionnés.
  function paths(byColor, cls) {
    let out = '';
    for (const [fill, pts] of Object.entries(byColor)) {
      const set = new Set(pts.map(([x, y]) => x + ',' + y));
      let d = '';
      for (const [x, y] of pts) {
        if (set.has((x - 1) + ',' + y)) continue; // pas le début d'une suite
        let w = 1;
        while (set.has((x + w) + ',' + y)) w++;
        d += 'M' + x + ' ' + y + 'h' + w + 'v1h-' + w + 'z';
      }
      out += '<path fill="' + fill + '" d="' + d + '"/>';
    }
    return cls ? '<g class="' + cls + '">' + out + '</g>' : out;
  }
  function layer(test, color) {
    const by = {};
    SPRITE.forEach((row, y) => [...row].forEach((ch, x) => {
      const c = test(ch);
      if (c) (by[c === true ? color(ch, x, y) : c] = by[c === true ? color(ch, x, y) : c] || []).push([x, y]);
    }));
    return by;
  }
  // Petit dessin en pixels : lignes de caractères + palette { caractère: couleur }.
  P.pixelArt = function (rows, colors, attrs) {
    const by = {};
    rows.forEach((row, y) => [...row].forEach((ch, x) => { const c = colors[ch]; if (c) (by[c] = by[c] || []).push([x, y]); }));
    return '<svg viewBox="0 0 ' + rows[0].length + ' ' + rows.length + '" shape-rendering="crispEdges" aria-hidden="true" focusable="false"' + (attrs || '') + '>' + paths(by) + '</svg>';
  };
  const inked = (pts) => pts.reduce((by, [x, y]) => { (by[ink(x, y)] = by[ink(x, y)] || []).push([x, y]); return by; }, {});
  const BODY = '<g class="pg-body">' + paths(layer((ch) => (ch === '#' || ch === 's' ? true : '<>W'.includes(ch) ? COLORS.W : ''), (ch, x, y) => (ch === '#' ? ink(x, y) : COLORS.s))) + '</g>';
  const inkAt = (ch, x, y) => ink(x, y);
  const FLIPPERS = paths(layer((ch) => (ch === '<' ? true : ''), inkAt), 'pg-fl l') + paths(layer((ch) => (ch === '>' ? true : ''), inkAt), 'pg-fl r');
  const FEET = paths(layer((ch) => (ch === 'f' ? COLORS.f : ''), null), 'pg-foot l') + paths(layer((ch) => (ch === 'g' ? COLORS.g : ''), null), 'pg-foot r');
  const EYES = Object.entries(PARTS).map(([cls, pts]) => paths(inked(pts), cls));
  const SVG = '<svg viewBox="0 0 17 22" shape-rendering="crispEdges" aria-hidden="true" focusable="false">' +
    '<g class="pg-jet">' + paths(JET) + '</g>' + BODY + FLIPPERS +
    '<g class="pg-face">' + EYES.join('') + paths(BEAK, 'pg-beak') + '</g>' + FEET + '</svg>';
  // Version autonome (sans CSS) pour le favicon et les images : yeux « ∩ ∩ » seulement.
  P.iconSVG = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="-2.5 -1 22 24" shape-rendering="crispEdges">' + BODY + FLIPPERS + EYES[0] + paths(BEAK) + FEET + '</svg>';

  P.pinguHTML = function (extra) {
    return '<div class="pg-pingu ' + (extra || '') + '"><span class="pg-flip"><span class="pg-bob">' + SVG + '</span></span></div>';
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

  /* ---------- Fondu en pixels entre deux pages (passage au niveau suivant) ----------
     cover = true : des pixels recouvrent l'écran en diagonale, puis done() ; cover = false : ils se retirent.
     Styles en ligne : l'effet marche même avant le chargement de pingu.css. */
  P.wipe = function (cover, done, label) {
    const end = () => { if (done) done(); };
    if (!document.body || (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches)) return end();
    const COLS = 16, ROWS = 10, STEP = 24;
    const ov = document.createElement('div');
    ov.className = 'pingu-ui pg-wipe';
    ov.setAttribute('aria-hidden', 'true');
    ov.style.cssText = 'position:fixed;inset:0;z-index:2147483646;overflow:hidden;display:grid;grid-template-columns:repeat(' + COLS + ',1fr);grid-template-rows:repeat(' + ROWS + ',1fr);pointer-events:' + (cover ? 'auto' : 'none');
    const cells = [];
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        const i = document.createElement('i');
        const neon = (c * 7 + r * 13) % 23 === 0; // quelques pixels néon dans la nuit
        const bg = neon ? ((c + r) % 2 ? '#ff4fd8' : '#6ff0ff') : ((c + r) % 2 ? '#0d0a2e' : '#17134a');
        i.style.cssText = 'display:block;margin:-1px;background:' + bg + ';transform:scale(' + (cover ? 0 : 1) + ');transition:transform 150ms steps(3) ' + (c + r) * STEP + 'ms';
        cells.push(i);
        ov.appendChild(i);
      }
    }
    if (cover && label) {
      const box = document.createElement('div');
      box.style.cssText = 'position:fixed;left:50%;top:50%;transform:translate(-50%,-50%);z-index:1;display:flex;flex-direction:column;align-items:center;gap:22px;color:#6ff0ff;font:20px/1.4 "Pingu Pixel",monospace;text-align:center;opacity:0;transition:opacity 120ms steps(2) 380ms';
      box.innerHTML = '<div style="transform:scale(2);margin:22px">' + P.pinguHTML('is-flap pg-logo') + '</div><div></div>';
      box.lastChild.textContent = label + '…';
      ov.appendChild(box);
      cells.push(box);
    }
    document.body.appendChild(ov);
    // Retour arrière (cache du navigateur) : on ne laisse pas l'écran couvert.
    window.addEventListener('pageshow', () => ov.remove(), { once: true });
    void ov.offsetWidth;
    requestAnimationFrame(() => cells.forEach((i) => { if (i.tagName === 'I') i.style.transform = 'scale(' + (cover ? 1 : 0) + ')'; else i.style.opacity = '1'; }));
    setTimeout(() => { if (!cover) ov.remove(); end(); }, (COLS + ROWS - 2) * STEP + 220 + (cover && label ? 380 : 0));
  };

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
    // ?pingu=suite : on arrive du niveau précédent. Les navigateurs qui gèrent les transitions de page entre documents
    // (@view-transition) animent déjà l'arrivée ; pour les autres, les pixels se retirent.
    const suite = /[?&#]pingu=suite\b/i.test(q);
    if (suite && !('onpagereveal' in window)) P.wipe(false);
    if (auto) setTimeout(() => P.start({ demo: /[?&#]pingu=demo\b/i.test(q), suite }), suite ? 150 : 300);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
