/*!
 * Pingu prend la page — le jeu · v1.0.0
 * Défi KPS (Kernel Panic Systems, ESIEA Paris) · Nuit de l'Info 2026 · Licence MIT
 * Fichier généré par scripts/build.js à partir de pingu/src/game/*.js : ne pas modifier à la main.
 */
/* ===== 01-core.js : configuration, utilitaires, sons et musique ===== */
(function () {
  'use strict';
  const P = window.PinguKPS;
  if (!P || !P.pinguHTML) throw new Error('Pingu : inclure pingu/pingu-loader.js, qui charge ce fichier.');

  /* ---------- Configuration (surchargeable via window.PinguKPSConfig) ---------- */
  P.cfg = Object.assign({
    gravity: 2000, maxFall: 1150,
    walkAccel: 2400, walkMax: 250, airControl: 0.7,
    groundFriction: 2000, iceFriction: 160,
    jumpV: 720, flapV: 580, springV: 1180, stompV: 560, diveV: 950,
    climbV: 190, slideBoost: 140,
    w: 34, h: 44, slideH: 26,
    invuln: 1.3, maxHp: 3,
    shieldMax: 3, shieldRegen: 0.25, firewallRegen: 2, // bouclier KPS : secondes d'énergie, recharge lente / sur un <form>
    enemies: 6, fish: 3,
    fragments: ['p1ngu', '_pr3nd', '_l4', '_p4g3', '_!'],
    stealWords: true,      // mots arrachés au texte (désactivé d'office si un framework JS est détecté)
    boss: true, bossHp: 12,
    bridges: true,         // texte surligné = pont de glace
    lasersOffTime: 8,      // durée d'un interrupteur (<input type="checkbox">)
    tabTitle: true,        // titre d'onglet et favicon détournés pendant la partie
    scroller: '',          // sélecteur du conteneur qui défile, si ce n'est pas la fenêtre
    player: '',            // pseudo affiché à la victoire
  }, P.cfg);

  /* ---------- Utilitaires ---------- */
  P.$ = function (tag, cls, html) {
    const el = document.createElement(tag);
    if (cls) el.className = cls;
    if (html != null) el.innerHTML = html;
    return el;
  };
  P.rand = (a, b) => a + Math.random() * (b - a);
  P.clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  P.overlap = (a, b, m) => {
    m = m || 0;
    return a.x < b.x + b.w - m && a.x + a.w > b.x + m && a.y < b.y + b.h - m && a.y + a.h > b.y + m;
  };
  P.esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  P.shuffle = (a) => {
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  };
  P.tag = (el) => (el && el.tagName ? el.tagName.toLowerCase() : 'form');
  P.fmt = (t) => Math.floor(t / 60) + ':' + String(Math.floor(t % 60)).padStart(2, '0');
  // Les objets du jeu sont posés dans un calque fixe : coordonnées écran.
  P.place = (el, x, y) => { el.style.transform = 'translate3d(' + Math.round(x) + 'px,' + Math.round(y) + 'px,0)'; };

  /* ---------- Sauvegarde / restauration de la page hôte ----------
     Tout ce que le jeu modifie sur un élément de la page (attribut ou propriété) est noté ici
     une seule fois, puis remis exactement en place à la fin de la partie. */
  P.save = function (el, key) {
    const s = P.state;
    if (!s.saved) s.saved = [];
    if (s.saved.some((r) => r[0] === el && r[1] === key)) return;
    s.saved.push([el, key, key[0] === '.' ? el[key.slice(1)] : el.getAttribute(key)]);
  };
  P.restoreSaved = function () {
    const list = P.state.saved || [];
    for (let i = list.length - 1; i >= 0; i--) {
      const [el, key, v] = list[i];
      if (key[0] === '.') el[key.slice(1)] = v;
      else if (v === null) el.removeAttribute(key);
      else el.setAttribute(key, v);
    }
    P.state.saved = [];
  };

  /* ---------- Sons 8-bit (WebAudio, aucun fichier) ---------- */
  let actx = null;
  P.muted = false;
  try { P.muted = localStorage.getItem('pingu-kps-muted') === '1'; } catch (e) { /* stockage indisponible */ }
  P.audio = function () {
    try {
      if (!actx) actx = new (window.AudioContext || window.webkitAudioContext)();
      if (actx.state === 'suspended') actx.resume();
    } catch (e) { actx = null; }
    return actx;
  };
  function tone(f0, f1, dur, type, vol, delay, dest) {
    const t0 = actx.currentTime + (delay || 0);
    const o = actx.createOscillator(), g = actx.createGain();
    o.type = type || 'square';
    o.frequency.setValueAtTime(f0, t0);
    if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, t0 + dur);
    g.gain.setValueAtTime(vol || 0.05, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g); g.connect(dest || actx.destination);
    o.start(t0); o.stop(t0 + dur + 0.02);
  }
  const SFX = {
    jump: () => tone(380, 640, 0.11, 'square', 0.035),
    flap: () => tone(560, 840, 0.08, 'triangle', 0.06),
    spring: () => tone(180, 900, 0.22, 'sine', 0.09),
    stomp: () => tone(320, 110, 0.12, 'square', 0.05),
    shoot: () => tone(900, 520, 0.07, 'triangle', 0.05),
    collect: () => { tone(880, 880, 0.08, 'square', 0.04); tone(1320, 1320, 0.16, 'square', 0.04, 0.08); },
    fish: () => { tone(660, 660, 0.07, 'triangle', 0.07); tone(990, 990, 0.12, 'triangle', 0.07, 0.07); },
    hurt: () => tone(220, 70, 0.3, 'sawtooth', 0.05),
    portal: () => tone(260, 1300, 0.3, 'sine', 0.08),
    brick: () => tone(160, 60, 0.09, 'square', 0.06),
    restore: () => { tone(523, 523, 0.07, 'triangle', 0.06); tone(784, 784, 0.12, 'triangle', 0.06, 0.07); },
    deny: () => { tone(150, 150, 0.12, 'square', 0.05); tone(110, 110, 0.18, 'square', 0.05, 0.13); },
    checkpoint: () => { tone(587, 587, 0.08, 'triangle', 0.06); tone(880, 880, 0.14, 'triangle', 0.06, 0.08); },
    shield: () => { tone(300, 900, 0.16, 'sine', 0.06); tone(600, 1200, 0.12, 'triangle', 0.03, 0.05); },
    charge: () => tone(500, 1000, 0.1, 'sine', 0.04),
    block: () => tone(1400, 700, 0.09, 'triangle', 0.05),
    chest: () => { tone(392, 392, 0.08, 'square', 0.04); tone(523, 523, 0.08, 'square', 0.04, 0.08); tone(784, 784, 0.16, 'square', 0.04, 0.16); },
    click: () => tone(1800, 1200, 0.04, 'square', 0.04),
    bridge: () => tone(1200, 2400, 0.18, 'sine', 0.05),
    key: () => tone(1500, 1500, 0.02, 'square', 0.015),
    boss: () => { tone(110, 55, 0.6, 'sawtooth', 0.07); tone(220, 110, 0.6, 'square', 0.03, 0.15); },
    bossHit: () => tone(700, 200, 0.14, 'square', 0.06),
    bossDie: () => [880, 660, 523, 392, 262].forEach((f, i) => tone(f, f / 2, 0.18, 'square', 0.05, i * 0.09)),
    throw: () => tone(500, 260, 0.1, 'sawtooth', 0.03),
    win: () => [523, 659, 784, 1047, 784, 1047].forEach((f, i) => tone(f, f, 0.16, 'square', 0.045, i * 0.11)),
    panic: () => { tone(90, 40, 0.8, 'sawtooth', 0.06); tone(1200, 300, 0.25, 'square', 0.03, 0.1); },
  };
  P.sfx = function (name) {
    if (P.muted || !SFX[name] || !P.audio()) return;
    try { SFX[name](); } catch (e) { /* audio indisponible : on joue en silence */ }
  };

  /* ---------- Musique chiptune (composée pour le jeu, jouée en WebAudio) ---------- */
  const SONGS = {
    // pas = double-croche ; 0 = silence ; valeurs = notes MIDI
    page: {
      bpm: 138,
      lead: [72, 0, 76, 0, 79, 0, 76, 0, 74, 0, 77, 0, 81, 0, 77, 0, 72, 0, 76, 0, 79, 0, 84, 0, 83, 0, 79, 0, 74, 0, 0, 0,
        72, 0, 76, 79, 81, 0, 79, 0, 77, 0, 76, 0, 74, 0, 71, 0, 72, 0, 74, 0, 76, 0, 79, 0, 77, 76, 74, 0, 72, 0, 0, 0],
      bass: [48, 0, 0, 0, 55, 0, 0, 0, 50, 0, 0, 0, 57, 0, 0, 0, 48, 0, 0, 0, 55, 0, 0, 0, 55, 0, 0, 0, 50, 0, 0, 0,
        45, 0, 0, 0, 52, 0, 0, 0, 41, 0, 0, 0, 48, 0, 0, 0, 43, 0, 0, 0, 50, 0, 0, 0, 43, 0, 47, 0, 48, 0, 0, 0],
    },
    boss: {
      bpm: 168,
      lead: [69, 0, 72, 69, 76, 0, 72, 0, 74, 0, 71, 0, 68, 0, 71, 0, 69, 0, 72, 69, 77, 0, 76, 0, 74, 72, 71, 0, 68, 0, 64, 0],
      bass: [45, 0, 45, 0, 45, 0, 45, 0, 40, 0, 40, 0, 40, 0, 40, 0, 41, 0, 41, 0, 41, 0, 41, 0, 40, 0, 40, 0, 44, 0, 44, 0],
    },
  };
  const hz = (n) => 440 * Math.pow(2, (n - 69) / 12);
  const music = { song: null, step: 0, next: 0, timer: 0, gain: null };
  P.music = {
    play(name) {
      if (P.cfg.music === false || music.song === SONGS[name] || !P.audio()) return;
      this.stop();
      music.song = SONGS[name];
      music.step = 0;
      music.gain = actx.createGain();
      music.gain.gain.value = 1;
      music.gain.connect(actx.destination);
      music.next = actx.currentTime + 0.05;
      music.timer = setInterval(tick, 40);
    },
    stop() {
      clearInterval(music.timer);
      if (music.gain) { try { music.gain.gain.setValueAtTime(0, actx.currentTime); music.gain.disconnect(); } catch (e) { /* déjà coupé */ } }
      music.song = null; music.gain = null;
    },
  };
  function tick() {
    const song = music.song;
    if (!song || !actx) return;
    const stepDur = 60 / song.bpm / 4;
    while (music.next < actx.currentTime + 0.12) {
      const st = P.state;
      if (!P.muted && st.running && !st.paused) {
        const n = song.lead[music.step % song.lead.length], b = song.bass[music.step % song.bass.length];
        const d = music.next - actx.currentTime;
        if (n) tone(hz(n), hz(n), stepDur * 1.6, 'square', 0.016, d, music.gain);
        if (b) tone(hz(b), hz(b), stepDur * 3, 'triangle', 0.045, d, music.gain);
      }
      music.next += stepDur;
      music.step++;
    }
  }
})();

/* ===== 02-input.js : clavier et manette ===== */
(function () {
  'use strict';
  const P = window.PinguKPS;

  // e.code = position physique de la touche : ZQSD en AZERTY et WASD en QWERTY marchent sans réglage.
  const KEYMAP = {
    ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right',
    ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down',
    Space: 'jump', KeyK: 'jump', KeyX: 'fire', KeyJ: 'fire', KeyE: 'act', Enter: 'act',
    KeyC: 'shield', KeyL: 'shield',
  };
  P.input = { held: Object.create(null), hit: Object.create(null) };
  P.press = (a) => { if (!P.input.held[a]) P.input.hit[a] = true; P.input.held[a] = true; };
  P.release = (a) => { P.input.held[a] = false; };
  P.clearHits = () => { P.input.hit = Object.create(null); };
  P.clearInput = () => { P.input.held = Object.create(null); P.clearHits(); };

  P.onKeyDown = function (e) {
    const s = P.state;
    if (!s.running || s.dialogOpen || e.ctrlKey || e.metaKey || e.altKey) return;
    P.audio();
    if (s.termFocus) { // le clavier écrit dans le terminal
      if (e.key === 'Escape') { e.preventDefault(); P.termBlur(); }
      return;
    }
    s.idleT = 0;
    if (e.key === 'Escape') {
      e.preventDefault();
      if (s.tour) P.endTour(); else P.stop();
      return;
    }
    const a = KEYMAP[e.code];
    if (a) { e.preventDefault(); e.stopPropagation(); if (!e.repeat) P.press(a); return; }
    if (e.repeat) return;
    const k = (e.key || '').toLowerCase();
    if (k === 'v') P.toggleVision();
    else if (k === 'm') P.toggleMute();
    else if (k === 'p') P.togglePause();
    else if (k === 'r' && P.player && !P.player.dead && !s.tour) P.respawn(false);
  };
  P.onKeyUp = function (e) {
    if (P.state.termFocus) return;
    const a = KEYMAP[e.code];
    if (!a) return;
    P.release(a);
    if (P.state.running) e.preventDefault();
  };

  /* ---------- Manette (Gamepad API, disposition « standard ») ----------
     stick / croix : bouger · A : sauter · X ou B : boule de neige · Y : action
     LB / RB / gâchettes : bouclier · Start : pause · Select : vision DOM */
  const prev = Object.create(null);
  P.pollGamepad = function () {
    if (!navigator.getGamepads) return;
    let gp = null;
    for (const p of navigator.getGamepads()) if (p && p.connected) { gp = p; break; }
    if (!gp) return;
    const b = (i) => !!(gp.buttons[i] && (gp.buttons[i].pressed || gp.buttons[i].value > 0.5));
    const ax = gp.axes[0] || 0, ay = gp.axes[1] || 0;
    const want = {
      left: ax < -0.4 || b(14), right: ax > 0.4 || b(15), up: ay < -0.55 || b(12), down: ay > 0.55 || b(13),
      jump: b(0), fire: b(2) || b(1), act: b(3), shield: b(4) || b(5) || b(6) || b(7),
      pause: b(9), vision: b(8),
    };
    for (const a in want) {
      if (want[a] === !!prev[a]) continue;
      prev[a] = want[a];
      if (a === 'pause') { if (want[a]) P.togglePause(); continue; }
      if (a === 'vision') { if (want[a]) P.toggleVision(); continue; }
      if (want[a]) { P.press(a); P.state.idleT = 0; } else P.release(a);
    }
  };
  P.onGamepad = function () { if (P.state.running) P.say('Manette détectée 🎮 A : sauter · X : neige · RB : bouclier', 3); };
})();

/* ===== 03-view.js : la « caméra » = ce qui défile (la fenêtre ou un conteneur) =====
   Beaucoup de pages modernes ne font pas défiler la fenêtre mais une <div> en overflow: auto.
   Toutes les coordonnées du jeu sont exprimées dans le repère du contenu qui défile. */
(function () {
  'use strict';
  const P = window.PinguKPS;

  const V = (P.view = {
    el: null, sx: 0, sy: 0, vw: innerWidth, vh: innerHeight, ox: 0, oy: 0,

    // Trouve ce qui défile vraiment : la fenêtre, ou le plus grand conteneur défilant.
    detect() {
      this.el = null;
      const sel = P.cfg.scroller;
      if (sel) {
        const e = document.querySelector(sel);
        if (e) { this.el = e; this.update(); return; }
      }
      const de = document.documentElement, b = document.body, vh = innerHeight;
      if (Math.max(de.scrollHeight, b.scrollHeight) <= vh + 40) {
        let best = null, area = 0;
        for (const e of b.querySelectorAll('*')) {
          if (e.classList.contains('pingu-ui') || e.clientHeight < vh * 0.4 || e.scrollHeight <= e.clientHeight + 40) continue;
          const oy = getComputedStyle(e).overflowY;
          if (oy !== 'auto' && oy !== 'scroll') continue;
          const a = e.clientWidth * e.clientHeight;
          if (a > area) { area = a; best = e; }
        }
        this.el = best;
      }
      this.update();
    },

    // À appeler à chaque image : position du défilement et du conteneur à l'écran.
    update() {
      const e = this.el;
      if (!e) {
        this.sx = scrollX; this.sy = scrollY; this.vw = innerWidth; this.vh = innerHeight; this.ox = 0; this.oy = 0;
      } else {
        const r = e.getBoundingClientRect();
        this.ox = r.left + e.clientLeft; this.oy = r.top + e.clientTop;
        this.sx = e.scrollLeft; this.sy = e.scrollTop; this.vw = e.clientWidth; this.vh = e.clientHeight;
      }
    },

    root() { return this.el || document.body; },
    // écran (clientX/Y) → monde
    wx(cx) { return cx - this.ox + this.sx; },
    wy(cy) { return cy - this.oy + this.sy; },
    // monde → écran
    cx(x) { return x - this.sx + this.ox; },
    cy(y) { return y - this.sy + this.oy; },

    contentSize() {
      const e = this.el;
      if (e) return { w: Math.max(e.scrollWidth, e.clientWidth), h: Math.max(e.scrollHeight, e.clientHeight) };
      const de = document.documentElement, b = document.body;
      return { w: Math.max(de.scrollWidth, b ? b.scrollWidth : 0, innerWidth), h: Math.max(de.scrollHeight, b ? b.scrollHeight : 0, innerHeight) };
    },

    scrollTo(x, y) {
      const t = this.el || window;
      try { t.scrollTo({ left: x, top: y, behavior: 'instant' }); } catch (err) { t.scrollTo(x, y); }
      if (this.el) { this.sx = this.el.scrollLeft; this.sy = this.el.scrollTop; } else { this.sx = scrollX; this.sy = scrollY; }
    },
  });

  V.update();
})();

/* ===== 04-world.js : lecture du DOM, rôles des balises, index spatial ===== */
(function () {
  'use strict';
  const P = window.PinguKPS;

  /* ---------- Ce que devient chaque élément HTML ---------- */
  P.ROLE_NAMES = {
    platform: 'plateforme', checkpoint: 'checkpoint', ladder: 'échelle', spring: 'trampoline',
    ice: 'glace', portal: 'portail', wall: 'mur', brick: 'brique', hazard: 'laser', firewall: 'pare-feu',
    chest: 'coffre', switch: 'interrupteur', lift: 'ascenseur', bridge: 'pont de glace', terminal: 'terminal',
  };
  // Ordre = priorité : un élément prend le premier rôle qui lui correspond.
  const ROLE_DEFS = [
    ['hazard', 'hr, del'],
    ['portal', 'a[href^="#"]:not([href="#"])'],
    ['spring', 'button, input[type="submit"], input[type="button"], input[type="reset"], [role="button"]'],
    ['switch', 'input[type="checkbox"], input[type="radio"]'],
    ['lift', 'input[type="range"]'],
    ['ice', 'input, textarea, select'],
    ['ladder', 'ul, ol, menu'],
    ['wall', 'img, svg, video, canvas, iframe, picture, object, embed'],
    ['brick', 'td, th'],
    ['chest', 'details > summary'],
    ['checkpoint', 'h1, h2, h3'],
    ['firewall', 'form, fieldset'],
    ['platform', 'h4, h5, h6, p, pre, blockquote, figure, figcaption, label, legend, summary, dt, dd, caption, nav, header, footer, aside, article, section, address, details, progress, meter, output'],
  ];
  P.SOLID = new Set(['wall', 'brick']);
  P.STANDABLE = new Set(['platform', 'firewall', 'checkpoint', 'ladder', 'spring', 'ice', 'wall', 'brick', 'chest', 'lift', 'bridge', 'terminal']);
  P.PRIO = { spring: 4, chest: 3, lift: 3, ice: 3, bridge: 2, checkpoint: 2, brick: 1, wall: 1 };
  P.LIFT_TRAVEL = 160;

  /* ---------- Styles calculés (mis en cache entre deux lectures « lourdes ») ---------- */
  let cache = new WeakMap();
  function info(el) {
    let i = cache.get(el);
    if (!i) {
      const cs = getComputedStyle(el);
      i = { pos: cs.position, hidden: cs.visibility === 'hidden' || cs.display === 'none' || cs.opacity === '0' };
      cache.set(el, i);
    }
    return i;
  }
  // Les éléments fixed/sticky bougent avec le défilement : on les ignore.
  function floats(el) {
    if (!el || el === document.body || el === document.documentElement || el === P.view.el) return false;
    const i = info(el);
    if (i.fl === undefined) i.fl = i.pos === 'fixed' || i.pos === 'sticky' || floats(el.parentElement);
    return i.fl;
  }
  P.isHidden = (el) => info(el).hidden;
  P.isFloating = floats;

  // Pages « tout en <div> » : une div qui contient du texte ou qui a un fond/une bordure devient une plateforme.
  function divInfo(el) {
    const i = info(el);
    if (i.txt === undefined) {
      let txt = false;
      for (const n of el.childNodes) if (n.nodeType === 3 && n.nodeValue.trim().length > 1) { txt = true; break; }
      const cs = getComputedStyle(el);
      const bg = cs.backgroundColor;
      const hasBg = (bg && bg !== 'transparent' && !/,\s*0\)$/.test(bg)) || cs.backgroundImage !== 'none';
      const hasBorder = parseFloat(cs.borderTopWidth) > 0 && !/none|hidden/.test(cs.borderTopStyle);
      i.txt = txt;
      i.deco = hasBg || hasBorder || cs.boxShadow !== 'none';
    }
    return i;
  }

  /* ---------- Index spatial : les objets sont rangés par bandes horizontales de 256 px ----------
     Chaque image, Pingu ne teste que les objets de sa bande au lieu de toute la page. */
  const CELL = 256;
  let stamp = 0;
  function indexItem(rows, it) {
    const top = it.role === 'lift' ? it.baseY - P.LIFT_TRAVEL : it.y;
    const bottom = (it.role === 'lift' ? it.baseY : it.y) + it.h;
    for (let r = Math.floor(top / CELL), r1 = Math.floor(bottom / CELL); r <= r1; r++) {
      let row = rows.get(r);
      if (!row) rows.set(r, (row = []));
      row.push(it);
    }
  }
  P.near = function (y0, y1) {
    const out = [], st = ++stamp, rows = P.world.rows;
    for (let r = Math.floor(y0 / CELL), r1 = Math.floor(y1 / CELL); r <= r1; r++) {
      const row = rows.get(r);
      if (!row) continue;
      for (const it of row) if (it._q !== st && !it.gone) { it._q = st; out.push(it); }
    }
    return out;
  };

  P.world = { items: [], byEl: new Map(), rows: new Map(), docW: innerWidth, docH: innerHeight };
  P.scanHooks = []; // objets ajoutés par le jeu lui-même (terminal, ponts de glace…)

  // Ajoute un objet entre deux lectures du DOM.
  P.world.add = function (it) {
    const W = P.world;
    W.items.push(it);
    if (it.el) W.byEl.set(it.el, it);
    indexItem(W.rows, it);
  };

  P.scan = function (heavy) {
    if (heavy) cache = new WeakMap();
    const V = P.view, s = P.state;
    V.update();
    const root = V.root();
    const items = [], byEl = new Map(), skip = new Set();
    const broken = s.broken, lifts = s.lifts;

    function add(el, role) {
      if (byEl.has(el) || skip.has(el) || (broken && broken.has(el))) return;
      if (el.closest('.pingu-ui, [data-pingu="none"]')) { skip.add(el); return; }
      const r = el.getBoundingClientRect();
      if (r.width < 6 || r.height < 1 || (r.height < 4 && role !== 'hazard')) return;
      if (info(el).hidden || floats(el)) return;
      const it = { el, role, x: V.wx(r.left), y: V.wy(r.top), w: r.width, h: r.height };
      if (role === 'lift') {
        let st = lifts && lifts.get(el);
        if (!st && lifts) lifts.set(el, (st = { phase: Math.random() * 6, off: 0 }));
        it.lift = st || { phase: 0, off: 0 };
        it.baseY = it.y - it.lift.off;
        it.dy = 0;
      }
      items.push(it);
      byEl.set(el, it);
      if (el.getAttribute('data-pingu-role') !== role) el.setAttribute('data-pingu-role', role);
    }

    // 1) rôles imposés par l'auteur : <div data-pingu="ladder">…
    root.querySelectorAll('[data-pingu]').forEach((el) => {
      const r = el.getAttribute('data-pingu');
      if (P.ROLE_NAMES[r] && r !== 'terminal' && r !== 'bridge') add(el, r);
    });
    // 2) rôles déduits de la balise
    for (const [role, sel] of ROLE_DEFS) root.querySelectorAll(sel).forEach((el) => add(el, role));
    // 3) <div> « feuilles » ou décorées
    root.querySelectorAll('div').forEach((el) => {
      if (byEl.has(el) || skip.has(el)) return;
      const r = el.getBoundingClientRect();
      if (r.width < 24 || r.height < 14) return;
      const i = divInfo(el);
      if (i.txt || (i.deco && r.height < V.vh * 1.2 && r.width < V.vw * 0.97)) add(el, 'platform');
    });

    const size = V.contentSize(), W = P.world;
    W.docW = size.w;
    W.docH = size.h;
    W.items = items;
    W.byEl = byEl;
    for (const hook of P.scanHooks) hook(items, byEl);
    W.rows = new Map();
    for (const it of items) indexItem(W.rows, it);
  };
})();

/* ===== 05-player.js : Pingu et sa physique ===== */
(function () {
  'use strict';
  const P = window.PinguKPS;
  const FLOOR = { role: 'floor', el: null, x: 0, y: 0, w: 0, h: 0 };

  P.createPlayer = function (x, y) {
    const el = P.makePinguEl('is-idle');
    P.root.appendChild(el);
    return {
      el, x, y, w: P.cfg.w, h: P.cfg.h, vx: 0, vy: 0, face: 1, ground: null, climb: null,
      slide: false, dive: false, flaps: 1, coyote: 0, buffer: 0, jumpHeld: false, flapT: 0,
      invuln: 0, dropT: 0, dropEl: null, warp: 0, warped: false, warpTarget: null, dead: 0,
      prevBottom: y + P.cfg.h, vyPre: 0, fireCd: 0, anim: 'idle',
    };
  };

  P.setAnim = function (pg, a) {
    if (pg.anim === a) return;
    pg.el.classList.remove('is-' + pg.anim);
    pg.el.classList.add('is-' + a);
    pg.anim = a;
  };

  P.setSlide = function (pg, on) {
    if (pg.slide === on) return;
    const c = P.cfg, d = c.h - c.slideH;
    pg.slide = on;
    if (on) {
      pg.h = c.slideH; pg.y += d; pg.vx += Math.sign(pg.vx) * c.slideBoost;
      P.tip('slide', 'Glissade sur le ventre ! Les mots corrompus n’y résistent pas.');
    } else { pg.h = c.h; pg.y -= d; }
  };

  function findLadder(pg) {
    const cx = pg.x + pg.w / 2;
    for (const it of P.near(pg.y - 8, pg.y + pg.h + 8)) {
      if (it.role !== 'ladder') continue;
      if (cx < it.x - 2 || cx > it.x + it.w + 2) continue;
      if (pg.y + pg.h > it.y + 3 && pg.y < it.y + it.h - 6) return it;
    }
    return null;
  }

  P.portalTarget = function (a) {
    let id = '';
    try { id = decodeURIComponent((a.getAttribute('href') || '').slice(1)); } catch (e) { return null; }
    if (!id) return null;
    const t = document.getElementById(id) || document.getElementsByName(id)[0] || (id === 'top' ? P.view.root() : null);
    return t && !t.closest('.pingu-ui') ? t : null;
  };

  function findPortal(pg) {
    for (const it of P.near(pg.y - 8, pg.y + pg.h + 8)) {
      if (it.role !== 'portal') continue;
      if (pg.x < it.x + it.w + 4 && pg.x + pg.w > it.x - 4 && pg.y < it.y + it.h + 4 && pg.y + pg.h > it.y - 6 && P.portalTarget(it.el)) return it;
    }
    return null;
  }

  function findChest(pg) {
    if (pg.ground && pg.ground.role === 'chest') return pg.ground;
    for (const it of P.near(pg.y - 10, pg.y + pg.h + 10)) {
      if (it.role === 'chest' && P.overlap(pg, { x: it.x - 6, y: it.y - 10, w: it.w + 12, h: it.h + 16 })) return it;
    }
    return null;
  }

  P.atTerminal = function (pg) {
    const t = P.term;
    return !!t && P.overlap(pg, { x: t.x - 8, y: t.y - 10, w: t.w + 16, h: t.h + 18 });
  };

  P.startWarp = function (pg, it) {
    const t = P.portalTarget(it.el);
    if (!t) return false;
    if (pg.slide) P.setSlide(pg, false);
    Object.assign(pg, { warp: 0.45, warped: false, warpTarget: t, dive: false, climb: null });
    pg.el.classList.add('is-warp');
    P.sfx('portal');
    P.poke(it.el, 'pingu-boing');
    P.say('Lien emprunté → <code>' + P.esc(it.el.getAttribute('href')) + '</code>', 1.8);
    P.state.warps++;
    return true;
  };

  P.startClimb = function (pg, it) {
    if (pg.slide) P.setSlide(pg, false);
    Object.assign(pg, { climb: it, vx: 0, vy: 0, dive: false, ground: null });
  };

  function better(it, land, landY) {
    if (it.y < landY - 0.5) return true;
    return !!land && Math.abs(it.y - landY) <= 0.5 && (P.PRIO[it.role] || 0) > (P.PRIO[land.role] || 0);
  }

  /* ---------- Physique (appelée à pas fixe, 120 fois par seconde) ---------- */
  P.updatePlayer = function (pg, dt) {
    const c = P.cfg, I = P.input.held, H = P.input.hit, W = P.world, s = P.state, V = P.view;
    pg.fireCd = Math.max(0, pg.fireCd - dt);
    if (pg.invuln > 0) { pg.invuln -= dt; if (pg.invuln <= 0) pg.el.classList.remove('is-hurt'); }
    if (pg.dropT > 0) { pg.dropT -= dt; if (pg.dropT <= 0) pg.dropEl = null; }
    s.hint = null;

    if (pg.dead > 0) { // chute « game over » puis reboot au checkpoint
      pg.dead -= dt;
      pg.vy = Math.min(c.maxFall, pg.vy + c.gravity * dt);
      pg.y += pg.vy * dt;
      if (pg.dead <= 0) P.respawn(true);
      return;
    }
    if (pg.warp > 0) { // téléportation par un lien
      pg.warp -= dt;
      if (!pg.warped && pg.warp <= 0.22) {
        const r = pg.warpTarget.getBoundingClientRect();
        pg.x = P.clamp(V.wx(r.left) + Math.min(24, r.width / 3), 0, W.docW - pg.w);
        pg.y = Math.max(0, V.wy(r.top) - pg.h - 2);
        Object.assign(pg, { vx: 0, vy: 0, ground: null, climb: null, warped: true });
        pg.el.classList.remove('is-warp');
        pg.el.classList.add('is-unwarp');
      }
      if (pg.warp <= 0) { pg.warp = 0; pg.warped = false; pg.el.classList.remove('is-unwarp'); }
      return;
    }

    // Un ascenseur (<input type="range">) emporte Pingu avec lui.
    if (pg.ground && pg.ground.role === 'lift') {
      const it = W.byEl.get(pg.ground.el);
      if (it) { pg.ground = it; pg.y += it.dy; }
    }

    const dir = (I.right ? 1 : 0) - (I.left ? 1 : 0);
    const ladder = findLadder(pg);
    const portal = findPortal(pg);
    // ↑ emprunte le lien, sauf sur une échelle (↑ grimpe) : là, c'est E / Entrée.
    const portalUp = !!portal && !pg.climb && (pg.ground || !ladder);
    if (portal) {
      s.hint = { x: portal.x, y: portal.y, label: (portalUp ? '↑' : 'E') + ' ' + portal.el.getAttribute('href') };
      P.tip('portal', 'Un lien <code>&lt;a href="#…"&gt;</code> ! <kbd>↑</kbd> (ou <kbd>E</kbd>) pour l’emprunter comme un portail.');
    }
    if (ladder) P.tip('ladder', 'Une liste <code>&lt;' + P.tag(ladder.el) + '&gt;</code> ? Parfait, ça fera une échelle : <kbd>↑</kbd> / <kbd>↓</kbd> pour grimper.');
    if (portal && (H.act || (H.up && portalUp)) && P.startWarp(pg, portal)) return;

    // E / Entrée : ouvrir un coffre <details>, utiliser le terminal.
    if (!portal) {
      const chest = findChest(pg);
      if (chest) {
        const det = chest.el.parentElement;
        s.hint = { x: chest.x, y: chest.y, label: 'E ' + (det && det.open ? 'fermer' : 'ouvrir') + ' <details>' };
        if (H.act) P.toggleChest(chest);
      } else if (P.atTerminal(pg) && !s.won) {
        s.hint = { x: P.term.x, y: P.term.y, label: 'E taper une commande' };
        if (H.act) { P.termFocus(); return; }
      }
    }

    let wantJump = !!H.jump;
    if (H.up) {
      if (!pg.climb && ladder) P.startClimb(pg, ladder);
      else if (!ladder) wantJump = true;
    }
    if (H.down && !pg.climb && !(I.jump || H.jump)) {
      if (pg.ground && pg.ground.role === 'ladder') { P.startClimb(pg, pg.ground); pg.y += 6; }
      else if (!pg.ground && ladder) P.startClimb(pg, ladder);
      else if (!pg.ground && !pg.dive) {
        pg.dive = true; pg.vy = Math.max(pg.vy, c.diveV);
        P.sfx('flap');
        P.tip('dive', 'Plongeon ! <kbd>↓</kbd> en l’air casse les briques <code>&lt;td&gt;</code>, ouvre les coffres et écrase les bugs.');
      }
    }

    // --- Échelle ---
    if (pg.climb) {
      const li = W.byEl.get(pg.climb.el);
      if (!li) pg.climb = null;
      else {
        pg.climb = li;
        pg.flaps = 1;
        if (wantJump) {
          pg.climb = null; pg.vy = -c.jumpV * 0.8; pg.jumpHeld = true; wantJump = false;
          P.sfx('jump');
        } else {
          pg.vx = dir * 130;
          pg.vy = (I.up ? -c.climbV : 0) + (I.down ? c.climbV : 0);
          if (dir) pg.face = dir;
          pg.x = P.clamp(pg.x + pg.vx * dt, li.x - pg.w / 2, li.x + li.w - pg.w / 2);
          pg.y += pg.vy * dt;
          if (pg.y + pg.h <= li.y + 1) { pg.y = li.y - pg.h; pg.climb = null; pg.ground = li; pg.vy = 0; }
          else if (pg.y + pg.h / 2 > li.y + li.h) pg.climb = null;
          else { P.setAnim(pg, pg.vx || pg.vy ? 'climb' : 'hang'); return; }
        }
      }
    }

    // --- Déplacement horizontal (glace = <input>, glissade = ↓ en courant) ---
    const onIce = !!pg.ground && (pg.ground.role === 'ice' || pg.ground.role === 'bridge');
    if (I.down && pg.ground && !pg.slide && Math.abs(pg.vx) > 70) P.setSlide(pg, true);
    else if (pg.slide && (!I.down || Math.abs(pg.vx) < 25)) P.setSlide(pg, false);
    const fr = pg.slide ? (onIce ? 30 : 240) : (onIce ? c.iceFriction : c.groundFriction);
    const maxV = pg.slide ? (onIce ? 600 : 440) : (onIce ? 340 : c.walkMax);
    if (dir && !pg.slide) {
      let acc = pg.ground ? c.walkAccel * (onIce ? 0.3 : 1) : c.walkAccel * c.airControl;
      if (pg.ground && !onIce && Math.sign(pg.vx) === -dir) acc += fr;
      pg.vx += dir * acc * dt;
      pg.face = dir;
    } else if (pg.ground) {
      const d = fr * dt;
      pg.vx = Math.abs(pg.vx) <= d ? 0 : pg.vx - Math.sign(pg.vx) * d;
    } else if (!dir) pg.vx *= Math.max(0, 1 - dt * 1.2);
    pg.vx = P.clamp(pg.vx, -maxV, maxV);

    // --- Saut, battement d'ailes, traversée de plateforme (↓ + saut) ---
    if (pg.ground) { pg.coyote = 0.09; pg.flaps = 1; } else pg.coyote = Math.max(0, pg.coyote - dt);
    pg.buffer = wantJump ? 0.12 : Math.max(0, pg.buffer - dt);
    if (pg.buffer > 0) {
      const g = pg.ground;
      if (I.down && g && g.el && !P.SOLID.has(g.role) && g.role !== 'terminal') {
        Object.assign(pg, { dropEl: g.el, dropT: 0.3, ground: null, buffer: 0, coyote: 0 });
        pg.y += 2;
        if (pg.slide) P.setSlide(pg, false);
      } else if (pg.coyote > 0) {
        if (pg.slide) P.setSlide(pg, false);
        Object.assign(pg, { vy: -c.jumpV, ground: null, coyote: 0, buffer: 0, jumpHeld: true });
        P.sfx('jump');
      } else if (wantJump && pg.flaps > 0) {
        Object.assign(pg, { vy: Math.min(pg.vy, -c.flapV), flaps: pg.flaps - 1, buffer: 0, flapT: 0.35, jumpHeld: true, dive: false });
        P.sfx('flap');
        P.tip('flap', 'Battement d’ailes ! Un pingouin qui vole… presque.');
      }
    }
    if (pg.jumpHeld && !I.jump && !I.up) { pg.jumpHeld = false; if (pg.vy < -240) pg.vy *= 0.55; }
    if (pg.flapT > 0) pg.flapT -= dt;
    pg.vy = Math.min(pg.dive ? c.maxFall * 1.1 : c.maxFall, pg.vy + c.gravity * dt);

    // --- Axe X : murs (<img>, <svg>…) et briques (<td>) sont solides ---
    pg.x += pg.vx * dt;
    for (const it of P.near(pg.y - 12, pg.y + pg.h + 12)) {
      if (it.gone || !P.SOLID.has(it.role) || !P.overlap(pg, it)) continue;
      const foot = pg.y + pg.h - it.y;
      if (pg.ground && foot > 0 && foot <= 10) { pg.y = it.y - pg.h; continue; } // petite marche
      if ((pg.slide || pg.dive) && it.role === 'brick') { P.breakBrick(it); continue; }
      // encastré plutôt par le haut ou le bas : c'est l'axe Y qui s'en charge
      const pl = pg.x + pg.w - it.x, pr = it.x + it.w - pg.x;
      if (Math.min(foot, it.y + it.h - pg.y) < Math.min(pl, pr)) continue;
      if (pg.vx > 0 || (pg.vx === 0 && pg.x + pg.w / 2 < it.x + it.w / 2)) pg.x = it.x - pg.w;
      else pg.x = it.x + it.w;
      pg.vx = 0;
    }
    if (pg.x < 0) { pg.x = 0; pg.vx = 0; } else if (pg.x + pg.w > W.docW) { pg.x = W.docW - pg.w; pg.vx = 0; }

    // --- Axe Y : plateformes traversables par le dessous, solides par le dessus ---
    const prevTop = pg.y, prevBottom = pg.y + pg.h;
    pg.prevBottom = prevBottom;
    pg.vyPre = pg.vy;
    pg.y += pg.vy * dt;
    let land = null, landY = Infinity;
    const L = pg.x + 4, R = pg.x + pg.w - 4;
    for (const it of P.near(Math.min(prevTop, pg.y) - 4, Math.max(prevBottom, pg.y + pg.h) + 12)) {
      const role = it.role;
      if (it.gone || !P.STANDABLE.has(role)) continue;
      if (R <= it.x || L >= it.x + it.w) continue;
      if (P.SOLID.has(role)) {
        if (pg.y + pg.h <= it.y || pg.y >= it.y + it.h) continue;
        if (pg.vy >= 0 && prevBottom <= it.y + 10) {
          if (pg.dive && role === 'brick') { P.breakBrick(it); continue; }
          if (better(it, land, landY)) { land = it; landY = it.y; }
        } else if (pg.vy < 0 && prevTop >= it.y + it.h - 12) {
          pg.y = it.y + it.h; pg.vy = 0;
          P.bump(it);
        } else if (pg.y + pg.h - it.y < it.y + it.h - pg.y) { // encastré (page modifiée, téléportation…) : on ressort par le plus court
          if (better(it, land, landY)) { land = it; landY = it.y; }
        } else { pg.y = it.y + it.h; if (pg.vy < 0) pg.vy = 0; }
      } else {
        if (pg.vy < 0 || pg.dropEl === it.el) continue;
        const top0 = it.dy ? Math.max(it.y, it.y - it.dy) : it.y; // un ascenseur qui monte « rattrape » Pingu
        if (prevBottom <= top0 + 1 && pg.y + pg.h >= it.y && better(it, land, landY)) { land = it; landY = it.y; }
      }
    }
    FLOOR.y = W.docH;
    if (pg.y + pg.h >= W.docH && W.docH < landY) { land = FLOOR; landY = W.docH; }

    const was = pg.ground;
    pg.ground = null;
    if (land) {
      const impact = pg.vy;
      pg.y = landY - pg.h;
      pg.vy = 0;
      pg.ground = land;
      const fresh = !was || was.el !== land.el || was.role !== land.role;
      if (land.role === 'spring' && impact > 150 && !I.down) {
        Object.assign(pg, { vy: -(pg.dive ? c.springV * 1.2 : c.springV), ground: null, flaps: 1, jumpHeld: false });
        P.sfx('spring');
        P.poke(land.el, 'pingu-boing');
        P.tip('spring', 'Boing ! Les <code>&lt;' + P.tag(land.el) + '&gt;</code> sont des trampolines.');
      } else if (fresh) {
        if (impact > 380 && land.el) P.poke(land.el, 'pingu-land');
        const tag = '<code>&lt;' + P.tag(land.el) + '&gt;</code>';
        if (land.role === 'checkpoint') P.setCheckpoint(land, pg);
        else if (land.role === 'ice') P.tip('ice', 'Wiii ! Un ' + tag + ', c’est glissant comme la banquise. Essaie <kbd>↓</kbd> en courant !');
        else if (land.role === 'wall') P.tip('wall', 'Un ' + tag + ' : solide comme un iceberg.');
        else if (land.role === 'lift') P.tip('lift', 'Un <code>&lt;input type="range"&gt;</code> : c’est un ascenseur ! Sa valeur suit l’altitude.');
        else if (land.role === 'chest') {
          if (pg.dive) P.toggleChest(land);
          else P.tip('chest', 'Un coffre <code>&lt;details&gt;</code> ! <kbd>E</kbd> ou un plongeon pour l’ouvrir… pour de vrai.');
        }
        if (pg.dive) { P.burst(pg.x + pg.w / 2, pg.y + pg.h, '#cfe8ff', 6); P.sfx('stomp'); }
      }
      pg.dive = false;
    }
    if (pg.y < 0) { pg.y = 0; if (pg.vy < 0) pg.vy = 0; }

    let a = 'idle';
    if (pg.slide) a = 'slide';
    else if (pg.dive) a = 'dive';
    else if (!pg.ground) a = pg.flapT > 0 ? 'flap' : (pg.vy < 0 ? 'jump' : 'fall');
    else if (Math.abs(pg.vx) > 25) a = 'walk';
    P.setAnim(pg, a);
  };
})();

/* ===== 06-life.js : dégâts, checkpoints, lasers, bouclier KPS, effets, briques ===== */
(function () {
  'use strict';
  const P = window.PinguKPS;

  /* ---------- Dégâts, mort, checkpoints ---------- */
  P.hurt = function (pg, srcX) {
    const s = P.state;
    if (pg.invuln > 0 || pg.dead || pg.warp > 0 || s.won || s.tour) return;
    if (s.shieldOn) { P.shieldBlock(pg); return; }
    s.hp--;
    s.hits++;
    P.sfx('hurt');
    pg.invuln = P.cfg.invuln;
    pg.el.classList.add('is-hurt');
    if (pg.slide) P.setSlide(pg, false);
    const d = pg.x + pg.w / 2 < srcX ? -1 : 1;
    Object.assign(pg, { vx: d * 280, vy: -440, ground: null, climb: null, dive: false });
    P.updateHUD();
    if (s.hp <= 0) P.die(pg);
    else P.say(['Aïe !', 'Ouille, un bug !', 'Ça pique !', 'Erreur 418 : je suis un pingouin !'][Math.floor(Math.random() * 4)], 1.4);
  };

  P.die = function (pg) {
    if (pg.slide) P.setSlide(pg, false);
    Object.assign(pg, { dead: 1.3, vy: -520, vx: 0, climb: null, dive: false });
    P.state.deaths++;
    pg.el.classList.add('is-dead');
    P.burst(pg.x + pg.w / 2, pg.y + pg.h / 2, '#ff2d55', 10);
    P.say('<b>Segmentation fault</b> (core dumped)… 💥', 2);
  };

  P.respawn = function (fromDeath) {
    const pg = P.player, s = P.state, cp = s.checkpoint;
    if (pg.slide) P.setSlide(pg, false);
    let x = cp.x, y = cp.y;
    const it = cp.el && P.world.byEl.get(cp.el);
    if (it) { x = P.clamp(it.x + cp.fx, it.x, it.x + Math.max(0, it.w - pg.w)); y = it.y - pg.h - 1; }
    Object.assign(pg, { x, y, vx: 0, vy: 0, climb: null, ground: null, dead: 0, warp: 0, dive: false, flaps: 1 });
    pg.el.classList.remove('is-dead', 'is-warp', 'is-unwarp');
    if (fromDeath) {
      s.hp = P.cfg.maxHp;
      pg.invuln = 1.5;
      pg.el.classList.add('is-hurt');
      P.say('Reboot de Pingu… retour au dernier checkpoint.', 2);
    }
    P.updateHUD();
  };

  P.setCheckpoint = function (it, pg) {
    const s = P.state;
    if (s.checkpoint && s.checkpoint.el === it.el) return;
    s.checkpoint = { el: it.el, fx: P.clamp(pg.x - it.x, 0, Math.max(0, it.w - pg.w)), x: pg.x, y: it.y - pg.h - 1 };
    if (!s.cpFlag) { s.cpFlag = P.$('div', 'pg-cp'); P.root.appendChild(s.cpFlag); }
    P.sfx('checkpoint');
    P.tip('checkpoint', 'Checkpoint ! Les titres <code>&lt;' + P.tag(it.el) + '&gt;</code> sauvegardent ma progression (<kbd>R</kbd> pour y revenir).');
  };

  // Les <hr> et <del> sont des lasers qui clignotent (sauf si un interrupteur les a coupés).
  P.lasersActive = () => P.state.laserOn && !(P.state.laserOffT > 0);
  P.checkHazards = function (pg) {
    if (!P.lasersActive() || pg.invuln > 0 || pg.dead || pg.warp > 0) return;
    for (const it of P.near(pg.y - 6, pg.y + pg.h + 6)) {
      if (it.role !== 'hazard') continue;
      if (P.overlap(pg, { x: it.x, y: it.y - 3, w: it.w, h: it.h + 6 }, 2)) {
        P.hurt(pg, pg.x + pg.w / 2 + (pg.vx >= 0 ? 10 : -10));
        return;
      }
    }
  };

  /* ---------- Bouclier KPS (C) : la protection du jeu, rechargée par les <form> « pare-feu » ---------- */
  P.updateShield = function (pg, dt) {
    const s = P.state, c = P.cfg;
    if (s.blockT > 0) s.blockT -= dt;
    let fw = null;
    if (!pg.dead && pg.warp <= 0) {
      for (const it of P.near(pg.y - 8, pg.y + pg.h + 8)) {
        if (it.role !== 'firewall') continue;
        if (P.overlap(pg, { x: it.x, y: it.y - 6, w: it.w, h: it.h + 6 })) { fw = it; break; }
      }
    }
    const fwEl = fw ? fw.el : null;
    if (fwEl !== s.fwEl) {
      if (s.fwEl) P.unpoke(s.fwEl);
      if (fwEl) {
        P.addClass(fwEl, 'pingu-charging');
        if (s.shield < c.shieldMax - 0.05) P.sfx('charge');
        P.tip('firewall', 'Un <code>&lt;' + P.tag(fwEl) + '&gt;</code>, c’est un <b>pare-feu</b> : il recharge mon bouclier KPS 🛡 (<kbd>C</kbd>).', 3.6);
      }
      s.fwEl = fwEl;
    }
    if (!P.input.held.shield) s.shieldLock = false;
    const on = !!P.input.held.shield && !pg.dead && pg.warp <= 0 && !s.won && !s.shieldLock && s.shield > 0;
    if (on && !s.shieldOn) {
      P.sfx('shield');
      P.tip('shield', 'Bouclier KPS levé ! Bugs, lettres et lasers rebondissent dessus. Il se vide vite : recharge-le sur un <code>&lt;form&gt;</code>.', 3.6);
    }
    s.shieldOn = on;
    if (on) {
      s.shield = Math.max(0, s.shield - dt);
      if (s.shield <= 0) { s.shieldOn = false; s.shieldLock = true; P.say('Bouclier à plat ! Vite, un <code>&lt;form&gt;</code> pour le recharger.', 2.2); }
    } else {
      s.shield = Math.min(c.shieldMax, s.shield + dt * (fw ? c.firewallRegen : c.shieldRegen));
    }
  };
  P.shieldBlock = function (pg) {
    const s = P.state;
    if (s.blockT > 0) return;
    s.blockT = 0.25;
    s.blocked++;
    P.sfx('block');
    P.burst(pg.x + pg.w / 2, pg.y + pg.h / 2, ['#3352a0', '#6c487d', '#e73333'], 6);
  };

  /* ---------- Classes posées sur les éléments de la page (toujours retirées ensuite) ---------- */
  const OURS = ['pingu-land', 'pingu-boing', 'pingu-charging', 'pingu-stolen', 'pingu-focus'];
  P.OUR_CLASSES = OURS;
  P.addClass = function (el, cls) {
    if (!el || !el.classList) return;
    if (!el.hasAttribute('class')) el.__pgNoClass = true;
    el.classList.add(cls);
  };
  P.unpoke = function (el) {
    if (!el || !el.classList) return;
    el.classList.remove.apply(el.classList, OURS);
    if (el.__pgNoClass && !el.classList.length) { el.removeAttribute('class'); el.__pgNoClass = false; }
  };
  const pokeT = new WeakMap();
  P.poke = function (el, cls) {
    if (!el || !el.classList) return;
    el.classList.remove(cls);
    void el.offsetWidth; // relance l'animation CSS
    P.addClass(el, cls);
    clearTimeout(pokeT.get(el));
    pokeT.set(el, setTimeout(() => { el.classList.remove(cls); if (el.__pgNoClass && !el.classList.length) el.removeAttribute('class'); }, 450));
  };

  /* ---------- Particules et score ---------- */
  P.burst = function (x, y, color, n) {
    const s = P.state;
    for (let i = 0; i < n && s.parts.length < 140; i++) {
      const el = P.$('div', 'pg-part');
      el.style.background = Array.isArray(color) ? color[i % color.length] : color;
      P.root.appendChild(el);
      const a = Math.random() * Math.PI * 2, v = P.rand(80, 280);
      s.parts.push({ el, x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 140, life: P.rand(0.4, 0.9) });
    }
  };

  P.addScore = function (n, x, y) {
    const s = P.state;
    s.score += n;
    if (x != null) {
      const el = P.$('div', 'pg-pop', '+' + n);
      P.root.appendChild(el);
      s.pops.push({ el, x: x - 14, y: y - 12, life: 0.9 });
    }
    P.updateHUD();
  };

  P.updateParts = function (dt) {
    const s = P.state;
    s.parts = s.parts.filter((p) => {
      p.life -= dt; p.vy += 900 * dt; p.x += p.vx * dt; p.y += p.vy * dt;
      if (p.life > 0) return true;
      p.el.remove();
      return false;
    });
    s.pops = s.pops.filter((p) => {
      p.life -= dt; p.y -= 45 * dt;
      if (p.life > 0) return true;
      p.el.remove();
      return false;
    });
  };

  /* ---------- Briques (<td>, <th>) ---------- */
  P.breakBrick = function (it) {
    if (it.gone) return;
    it.gone = true;
    const el = it.el, s = P.state;
    s.broken.add(el);
    P.save(el, 'style');
    el.style.visibility = 'hidden';
    P.world.byEl.delete(el);
    let col = getComputedStyle(el).backgroundColor;
    if (!col || col === 'transparent' || /,\s*0\)$/.test(col)) col = '#f4a261';
    P.burst(it.x + it.w / 2, it.y + it.h / 2, [col, '#f4a261', '#ffffff'], 9);
    P.sfx('brick');
    P.addScore(20, it.x + it.w / 2, it.y);
    if (Math.random() < 0.18) P.addFish({ fixed: true, x: it.x + it.w / 2 - 12, y: it.y + it.h / 2 - 11 });
    P.tip('brick', 'Crac ! Les cellules <code>&lt;td&gt;</code> sont des briques : coup de tête, plongeon ou boule de neige.');
  };

  P.bump = function (it) {
    if (it.role === 'brick') P.breakBrick(it);
    else { P.poke(it.el, 'pingu-land'); P.sfx('stomp'); }
  };
})();

/* ===== 07-enemies.js : mots corrompus et boss final « kernel_panic.exe » ===== */
(function () {
  'use strict';
  const P = window.PinguKPS;

  /* ---------- Mots corrompus : de vrais mots arrachés au texte de la page ---------- */
  const WORD_RE = /[A-Za-zÀ-ÖØ-öø-ÿ]{5,14}/g;
  const NO_STEAL = '.pingu-ui, script, style, noscript, textarea, select, option, button, code, pre, kbd, samp, a, label, svg, del, summary, h1, [contenteditable], [data-pingu="none"], [data-pingu-words="off"]';

  // Les pages React / Vue / Angular… gèrent leur DOM elles-mêmes : on n'y découpe pas le texte.
  P.detectFramework = function () {
    if (document.querySelector('[data-reactroot], #__next, #___gatsby, [ng-version], [data-v-app], [data-svelte-h], astro-island')) return true;
    for (const el of document.body.children) {
      if (el.__vue_app__ || el.__vue__) return true;
      if (Object.keys(el).some((k) => k.startsWith('__react'))) return true;
    }
    return false;
  };

  // steal = true : le mot quitte vraiment sa phrase (un trou rayé reste à sa place).
  // steal = false : le mot est seulement copié (« fantôme »), la page n'est pas touchée.
  P.corruptWords = function (n, steal) {
    const cands = [];
    const tw = document.createTreeWalker(P.view.root(), NodeFilter.SHOW_TEXT);
    let node;
    while ((node = tw.nextNode()) && cands.length < 800) {
      if (!/[A-Za-zÀ-ÖØ-öø-ÿ]{5}/.test(node.nodeValue)) continue;
      const p = node.parentElement;
      if (!p || p.closest(NO_STEAL)) continue;
      const r = p.getBoundingClientRect();
      if (!r.width || !r.height || P.isHidden(p) || P.isFloating(p)) continue;
      cands.push(node);
    }
    const holes = [];
    for (const tn of P.shuffle(cands)) {
      if (holes.length >= n) break;
      const words = Array.from(tn.nodeValue.matchAll(WORD_RE));
      if (!words.length) continue;
      const m = words[Math.floor(Math.random() * words.length)];
      if (!steal) { holes.push({ span: null, word: m[0], parent: tn.parentElement }); continue; }
      const mid = tn.splitText(m.index);
      mid.splitText(m[0].length);
      const span = document.createElement('span');
      span.className = 'pingu-hole';
      mid.parentNode.insertBefore(span, mid);
      span.appendChild(mid);
      holes.push({ span, word: m[0], parent: span.parentElement });
    }
    return holes;
  };

  P.unwrapHoles = function () {
    P.view.root().querySelectorAll('span.pingu-hole').forEach((sp) => {
      const par = sp.parentNode;
      if (!par) return;
      while (sp.firstChild) par.insertBefore(sp.firstChild, sp);
      par.removeChild(sp);
      par.normalize();
    });
  };

  P.spawnEnemies = function (holes, minY) {
    const W = P.world, s = P.state;
    const ok = (it) => (it.role === 'platform' || it.role === 'checkpoint' || it.role === 'wall') && it.w >= 150 && it.h < P.view.vh * 2;
    let plats = W.items.filter((it) => ok(it) && it.y > minY);
    if (!plats.length) plats = W.items.filter((it) => ok(it) && it.y > minY - 160); // page courte : on se contente de ce qu'il y a
    plats.sort((a, b) => a.y - b.y || b.w - a.w);
    // une seule plateforme par « étage » (évite <section> et <h2> superposés)
    plats = plats.filter((it, i) => !plats.slice(0, i).some((o) => Math.abs(o.y - it.y) < 6 && o.x < it.x + it.w && it.x < o.x + o.w));
    holes.forEach((h, i) => {
      const plat = plats[Math.floor(((i + 0.5) * plats.length) / holes.length)];
      if (!plat) { if (h.span) h.span.classList.add('pingu-restored'); return; }
      const el = P.$('div', 'pg-enemy');
      const word = P.$('span', 'pg-enemy-word');
      word.textContent = h.word;
      const cs = getComputedStyle(h.parent);
      word.style.fontFamily = cs.fontFamily;
      word.style.fontSize = P.clamp(parseFloat(cs.fontSize) || 16, 13, 22) + 'px';
      el.append(word, P.$('span', 'pg-enemy-legs'));
      P.root.appendChild(el);
      const w = el.offsetWidth || 60, hh = el.offsetHeight || 28;
      s.enemies.push({
        el, hole: h.span, word: h.word, anchor: plat.el, w, h: hh, alive: true,
        ex: P.rand(0, Math.max(0, plat.w - w)), dir: Math.random() < 0.5 ? -1 : 1, speed: P.rand(40, 80),
        x: plat.x, y: plat.y - hh,
      });
    });
  };

  P.updateEnemies = function (dt, pg) {
    const W = P.world, s = P.state;
    for (const e of s.enemies) {
      if (!e.alive) continue;
      const it = W.byEl.get(e.anchor);
      if (it) {
        const maxEx = Math.max(0, it.w - e.w);
        e.ex += e.dir * e.speed * dt;
        if (e.ex <= 0) { e.ex = 0; e.dir = 1; } else if (e.ex >= maxEx) { e.ex = maxEx; e.dir = -1; }
        e.x = it.x + e.ex;
        e.y = it.y - e.h;
      }
      if (pg.dead || pg.warp > 0 || !P.overlap(pg, e, 3)) continue;
      if (pg.slide || pg.dive) P.defeatEnemy(e);
      else if (s.shieldOn) { P.defeatEnemy(e); P.shieldBlock(pg); }
      else if (pg.vyPre > 0 && pg.prevBottom <= e.y + 12) {
        P.defeatEnemy(e);
        Object.assign(pg, { vy: -P.cfg.stompV, ground: null, flaps: 1, jumpHeld: false });
        P.sfx('stomp');
      } else P.hurt(pg, e.x + e.w / 2);
    }
  };

  // Le mot vaincu redevient sain et vole jusqu'à son trou dans le texte.
  P.defeatEnemy = function (e, silent) {
    if (!e.alive) return;
    e.alive = false;
    P.state.restored++;
    if (!silent) {
      P.addScore(100, e.x + e.w / 2, e.y);
      P.sfx('restore');
      P.burst(e.x + e.w / 2, e.y + e.h / 2, '#2ec27e', 8);
      P.tip('restore', e.hole ? 'Mot restauré ! Il retourne à sa place dans le texte.' : 'Mot restauré !');
    }
    const el = e.el;
    el.classList.add('is-fixing');
    if (e.hole) {
      const r = e.hole.getBoundingClientRect();
      requestAnimationFrame(() => {
        el.style.transform = 'translate(' + (r.left - 5) + 'px,' + (r.top - 1) + 'px) scale(.92)';
        el.style.opacity = '0.15';
      });
      setTimeout(() => { el.remove(); e.hole.classList.add('pingu-restored'); }, 750);
    } else {
      requestAnimationFrame(() => { el.style.transform += ' translateY(-60px)'; el.style.opacity = '0'; });
      setTimeout(() => el.remove(), 750);
    }
    P.updateHUD();
  };

  /* ---------- Boss final : kernel_panic.exe ----------
     Quand le drapeau est complet, le noyau se réveille : il vole le <h1> de la page lettre par lettre,
     garde le terminal et lance ses lettres sur Pingu. Sa vie est une vraie <progress>. */
  P.spawnBoss = function () {
    const s = P.state, t = P.term;
    if (!P.cfg.boss || s.boss || !t || s.won) return;
    let h1 = P.view.root().querySelector('h1');
    if (h1 && (h1.closest('.pingu-ui') || P.isHidden(h1))) h1 = null;
    let text = h1 ? h1.textContent.replace(/\s+/g, ' ').trim() : '';
    if (!text) text = 'Kernel panic';
    if (text.length > 16) { const cut = text.lastIndexOf(' ', 16); text = text.slice(0, cut > 5 ? cut : 14); }
    const letters = Array.from(text.toUpperCase());
    if (h1) P.addClass(h1, 'pingu-stolen');
    const el = P.$('div', 'pg-boss',
      '<div class="pg-boss-bar"><span>kernel_panic.exe</span><progress max="' + P.cfg.bossHp + '" value="' + P.cfg.bossHp + '"></progress></div>' +
      '<div class="pg-boss-word">' + letters.map((ch, i) => '<span style="--i:' + i + '">' + (ch === ' ' ? '&nbsp;' : P.esc(ch)) + '</span>').join('') + '</div>');
    P.root.appendChild(el);
    const w = el.offsetWidth || 200, h = el.offsetHeight || 60;
    const b = s.boss = {
      el, bar: el.querySelector('progress'), h1, letters: letters.filter((ch) => ch !== ' '),
      hp: P.cfg.bossHp, max: P.cfg.bossHp, w, h, t: 0, mode: 'enter', modeT: 1.4, throwT: 1.6, throws: 0, hitT: 0,
      dead: false, awake: false, x: 0, y: 0, homeX: 0, homeY: 0,
    };
    bossHome(b);
    b.x = b.homeX; b.y = b.homeY - 260;
    s.bullets = [];
    s.surpriseT = 1.6;
    P.sfx('boss');
    P.music.play('boss');
    P.say('Le noyau se réveille… <b>kernel_panic.exe</b> a volé le titre de la page et garde le terminal !', 4);
  };

  function bossHome(b) {
    const t = P.term, W = P.world;
    b.homeX = P.clamp(t.x + t.w / 2 - b.w / 2, 10, Math.max(10, W.docW - b.w - 10));
    b.homeY = Math.max(20, t.y - 175);
  }

  function throwLetter(b, pg) {
    const s = P.state;
    const ch = b.letters[Math.floor(Math.random() * b.letters.length)] || '!';
    const el = P.$('div', 'pg-bullet');
    el.textContent = ch;
    P.root.appendChild(el);
    const x = b.x + b.w / 2 - 9, y = b.y + b.h - 10;
    const dx = pg.x + pg.w / 2 - x, dy = pg.y + pg.h / 2 - y, d = Math.hypot(dx, dy) || 1;
    const v = 230 + (b.max - b.hp) * 12;
    s.bullets.push({ el, x, y, w: 18, h: 22, vx: (dx / d) * v, vy: (dy / d) * v, life: 4 });
    P.sfx('throw');
  }

  P.hitBoss = function (n) {
    const b = P.state.boss;
    if (!b || b.dead || b.hitT > 0 || b.mode === 'enter') return false;
    b.hp = Math.max(0, b.hp - n);
    b.hitT = 0.35;
    b.bar.value = b.hp;
    P.sfx('bossHit');
    P.burst(b.x + b.w / 2, b.y + b.h / 2, ['#e73333', '#6c487d', '#ffffff'], 8);
    P.addScore(50 * n, b.x + b.w / 2, b.y);
    P.tip('bossHit', 'Ça marche ! Boules de neige (<kbd>↑</kbd> + <kbd>X</kbd> pour viser haut), plongeon ou bouclier.', 3);
    if (b.hp <= 0) P.defeatBoss();
    return true;
  };

  P.defeatBoss = function () {
    const s = P.state, b = s.boss;
    if (!b || b.dead) return;
    b.dead = true;
    s.bullets.forEach((u) => u.el.remove());
    s.bullets = [];
    P.sfx('bossDie');
    P.music.play('page');
    P.addScore(1000, b.x + b.w / 2, b.y);
    P.burst(b.x + b.w / 2, b.y + b.h / 2, ['#3352a0', '#6c487d', '#e73333', '#ffd166'], 26);
    // Les lettres rentrent dans le <h1> d'où elles viennent.
    const spans = Array.from(b.el.querySelectorAll('.pg-boss-word span'));
    const hr = b.h1 ? b.h1.getBoundingClientRect() : null;
    b.el.classList.add('is-dead');
    spans.forEach((sp, i) => {
      const r = sp.getBoundingClientRect();
      const tx = hr ? hr.left + ((i + 0.5) / spans.length) * Math.min(hr.width, 700) : r.left;
      const ty = hr ? hr.top + hr.height / 2 : r.top - 200;
      sp.style.transition = 'transform .9s cubic-bezier(.5,-.3,.3,1.2) ' + i * 0.03 + 's, opacity .9s ' + i * 0.03 + 's';
      sp.style.transform = 'translate(' + (tx - r.left) + 'px,' + (ty - r.top) + 'px) scale(.6)';
      sp.style.opacity = '0';
    });
    setTimeout(() => {
      b.el.remove();
      if (b.h1) { P.unpoke(b.h1); P.poke(b.h1, 'pingu-land'); }
    }, 1100);
    if (P.term) P.term.el.classList.add('ready');
    P.say('<b>kernel_panic.exe</b> terminé ! Le titre est rendu à la page. Au <b>terminal</b> ⬇', 4);
  };

  P.updateBoss = function (dt, pg) {
    const s = P.state, b = s.boss;
    if (!b || b.dead) return;
    const W = P.world;
    b.t += dt;
    b.modeT -= dt;
    if (b.hitT > 0) b.hitT -= dt;
    if (P.term) bossHome(b);
    if (!b.awake && Math.abs(pg.y - b.homeY) < P.view.vh * 0.9) b.awake = true;
    const range = Math.min(240, W.docW / 3);
    let tx = b.homeX + Math.sin(b.t * 0.9) * range, ty = b.homeY + Math.sin(b.t * 1.7) * 26, k = dt * 3;
    if (b.mode === 'enter') { if (b.modeT <= 0) b.mode = 'float'; }
    else if (b.mode === 'swoop') { // il fonce au sol : c'est le moment de lui sauter dessus
      tx = b.swoopX; ty = b.swoopY; k = dt * 5;
      if (b.modeT <= 0) b.mode = 'float';
    } else if (b.awake && !pg.dead) {
      b.throwT -= dt;
      if (b.throwT <= 0) {
        throwLetter(b, pg);
        b.throws++;
        b.throwT = b.hp <= b.max / 2 ? 0.9 : 1.4;
        if (b.throws % 4 === 0) {
          b.mode = 'swoop'; b.modeT = 1.9;
          b.swoopX = P.clamp(pg.x + pg.w / 2 - b.w / 2, 0, W.docW - b.w);
          b.swoopY = pg.y + pg.h - b.h;
        }
      }
    }
    k = Math.min(1, k);
    tx = P.clamp(tx, 4, Math.max(4, W.docW - b.w - 4)); // il reste dans la page
    b.x += (tx - b.x) * k;
    b.y += (ty - b.y) * k;
    b.el.classList.toggle('is-hit', b.hitT > 0);
    b.el.classList.toggle('is-swoop', b.mode === 'swoop');

    // Contact avec Pingu
    if (!pg.dead && pg.warp <= 0 && b.mode !== 'enter' && P.overlap(pg, b, 6)) {
      if (pg.vyPre > 0 && pg.prevBottom <= b.y + 16) {
        P.hitBoss(2);
        Object.assign(pg, { vy: -P.cfg.stompV * 1.1, ground: null, flaps: 1, jumpHeld: false });
        P.sfx('stomp');
      } else if (pg.slide || pg.dive) {
        P.hitBoss(2);
        if (pg.slide) P.setSlide(pg, false);
        Object.assign(pg, { vx: (pg.x < b.x + b.w / 2 ? -1 : 1) * 300, vy: -420, dive: false, ground: null });
      } else if (s.shieldOn) {
        P.hitBoss(1);
        P.shieldBlock(pg);
        Object.assign(pg, { vx: (pg.x < b.x + b.w / 2 ? -1 : 1) * 320, vy: -300, ground: null });
      } else P.hurt(pg, b.x + b.w / 2);
    }

    // Lettres lancées
    s.bullets = s.bullets.filter((u) => {
      u.life -= dt; u.x += u.vx * dt; u.y += u.vy * dt;
      if (!pg.dead && pg.warp <= 0 && P.overlap(pg, u, 3)) {
        if (s.shieldOn) P.shieldBlock(pg); else P.hurt(pg, u.x);
        u.life = 0;
      }
      if (u.life > 0) for (const it of P.near(u.y, u.y + u.h)) if (P.SOLID.has(it.role) && P.overlap(u, it)) { u.life = 0; break; }
      if (u.y > W.docH || u.y < -50 || u.x < -50 || u.x > W.docW + 50) u.life = 0;
      if (u.life > 0) return true;
      P.burst(u.x + 9, u.y + 11, '#e73333', 4);
      u.el.remove();
      return false;
    });
  };
})();

/* ===== 08-items.js : fragments, poissons, boules de neige, coffres, interrupteurs, ascenseurs, ponts ===== */
(function () {
  'use strict';
  const P = window.PinguKPS;

  /* ---------- Placement ---------- */
  // Cherche un endroit où Pingu tient debout sur la plateforme sans être dans un mur.
  P.freeSpot = function (it) {
    for (let k = 0; k < 6; k++) {
      const fx = P.rand(0.12, 0.88);
      const box = { x: it.x + fx * it.w - 17, y: it.y - 46, w: 34, h: 44 };
      if (box.x < 0 || box.y < 0) continue;
      if (!P.near(box.y, box.y + box.h).some((o) => P.SOLID.has(o.role) && o !== it && P.overlap(box, o))) return fx;
    }
    return -1;
  };

  P.placeAnchored = function (o, dy) {
    if (o.fixed) return;
    const it = o.anchor && P.world.byEl.get(o.anchor);
    if (it) { o.x = it.x + o.fx * it.w - o.w / 2; o.y = it.y - o.h - dy; }
  };

  /* ---------- Fragments du drapeau ---------- */
  P.spawnFragments = function (minY) {
    const W = P.world, s = P.state, list = P.cfg.fragments;
    const plats = W.items.filter((it) => P.STANDABLE.has(it.role) && it.role !== 'terminal' && it.role !== 'lift' && it.w >= 70 && it.y > minY && it.y < W.docH - 40);
    const y1 = W.docH - 120, picked = [];
    for (let i = 0; i < list.length; i++) {
      const target = minY + ((y1 - minY) * (i + 0.5)) / list.length;
      // les 4 plateformes « libres » (pas coincées dans un mur ou un tableau) les plus proches de la cible
      const near = [];
      const sorted = plats.filter((p) => !picked.some((q) => q.it === p)).sort((a, b) => Math.abs(a.y - target) - Math.abs(b.y - target));
      for (const it of sorted) {
        const fx = P.freeSpot(it);
        if (fx >= 0) near.push({ it, fx });
        if (near.length >= 4) break;
      }
      if (near.length) picked.push(near[Math.floor(Math.random() * near.length)]);
    }
    picked.sort((a, b) => a.it.y - b.it.y);
    list.forEach((txt, i) => {
      const p = picked[i];
      const el = P.$('div', 'pg-frag', '<kbd class="pg-frag-in">⚑ ' + P.esc(txt) + '</kbd>');
      P.root.appendChild(el);
      const f = { el, idx: i, txt, anchor: p ? p.it.el : null, fx: p ? p.fx : 0.5, w: el.offsetWidth || 60, h: el.offsetHeight || 24, taken: false };
      f.x = P.rand(40, Math.max(60, W.docW - 120)); f.y = W.docH - f.h - 30; // repli : au sol
      P.placeAnchored(f, 14);
      s.frags.push(f);
    });
    // Un fragment est caché dans un coffre <details> fermé, s'il y en a un.
    const chest = W.items.find((it) => it.role === 'chest' && it.y > minY && it.el.parentElement && !it.el.parentElement.open);
    if (chest && s.frags.length) {
      const f = s.frags.slice().sort((a, b) => Math.abs(a.y - chest.y) - Math.abs(b.y - chest.y))[0];
      Object.assign(f, { chest: chest.el.parentElement, inChest: true, anchor: chest.el, fx: 0.5 });
      f.el.classList.add('in-chest');
      P.placeAnchored(f, 14);
    }
  };

  function collectFrag(f) {
    const s = P.state;
    f.taken = true;
    f.el.classList.add('got');
    setTimeout(() => f.el.remove(), 450);
    P.sfx('collect');
    P.addScore(250, f.x + f.w / 2, f.y);
    s.splits.push(s.time);
    const got = s.frags.filter((x) => x.taken).length, n = s.frags.length;
    if (got === n) {
      if (P.cfg.boss) {
        s.bossT = 1.4;
        P.say('Drapeau complet ! <code>' + P.esc(P.flagString(true)) + '</code><br>Hmm… le noyau gronde au fond de la page ⬇', 3.5);
      } else {
        P.say('Drapeau complet ! <code>' + P.esc(P.flagString(true)) + '</code><br>Direction le <b>terminal</b> tout en bas ⬇', 4.5);
        if (P.term) P.term.el.classList.add('ready');
      }
    } else P.say('Fragment ' + got + '/' + n + ' : <code>' + P.esc(f.txt) + '</code>', 2.4);
    P.updateHUD();
  }

  /* ---------- Poissons (soins) ---------- */
  P.addFish = function (o) {
    const el = P.$('div', 'pg-fish', '<span>🐟</span>');
    P.root.appendChild(el);
    const f = Object.assign({ el, w: 24, h: 22, x: 0, y: 0, taken: false }, o);
    P.placeAnchored(f, 10);
    P.state.fish.push(f);
  };

  P.spawnFish = function (minY) {
    const used = new Set(P.state.frags.map((f) => f.anchor));
    const plats = P.shuffle(P.world.items.filter((it) => P.STANDABLE.has(it.role) && it.role !== 'terminal' && it.role !== 'lift' && it.w >= 60 && it.y > minY + 150 && !used.has(it.el)));
    let n = 0;
    for (const p of plats) {
      if (n >= P.cfg.fish) break;
      const fx = P.freeSpot(p);
      if (fx < 0) continue;
      P.addFish({ anchor: p.el, fx });
      n++;
    }
  };

  function eatFish(f) {
    f.taken = true;
    f.el.classList.add('got');
    setTimeout(() => f.el.remove(), 450);
    P.sfx('fish');
    const s = P.state;
    if (s.hp < P.cfg.maxHp) { s.hp++; P.say('Miam ! Intégrité +1 🐟', 1.6); P.updateHUD(); }
    else { P.addScore(50, f.x + f.w / 2, f.y); P.say('Miam ! 🐟', 1.2); }
  }

  P.updatePickups = function (pg) {
    if (pg.dead) return;
    for (const f of P.state.frags) {
      if (f.taken) continue;
      P.placeAnchored(f, 14);
      if (!f.inChest && P.overlap(pg, f, 2)) collectFrag(f);
    }
    for (const f of P.state.fish) {
      if (f.taken) continue;
      P.placeAnchored(f, 10);
      if (P.overlap(pg, f, 2)) eatFish(f);
    }
  };

  /* ---------- Coffres : <details> / <summary> ---------- */
  P.toggleChest = function (it) {
    const s = P.state, det = it.el.parentElement;
    if (!det || P.tag(det) !== 'details' || s.chestCd > 0) return;
    s.chestCd = 0.5;
    P.save(det, 'open');
    det.open = !det.open;
    P.sfx('chest');
    P.poke(it.el, 'pingu-boing');
    P.scan(false); // la page vient de changer de forme
    if (!det.open) return;
    const hidden = s.frags.filter((f) => f.chest === det && f.inChest);
    if (!hidden.length) { P.say('Coffre <code>&lt;details&gt;</code> ouvert !', 1.8); return; }
    // Le fragment se pose sur le premier bloc révélé à l'intérieur du coffre.
    const inside = P.world.items.filter((o) => o.el !== it.el && det.contains(o.el) && P.STANDABLE.has(o.role) && o.w >= 50).sort((a, b) => a.y - b.y)[0];
    hidden.forEach((f) => {
      f.inChest = false;
      f.el.classList.remove('in-chest');
      f.el.classList.add('pop');
      if (inside) { f.anchor = inside.el; const fx = P.freeSpot(inside); f.fx = fx >= 0 ? fx : 0.5; }
      P.placeAnchored(f, 14);
    });
    P.addScore(150, it.x + it.w / 2, it.y);
    P.say('Le coffre s’ouvre… un fragment ⚑ était caché dedans !', 2.6);
  };

  /* ---------- Interrupteurs : <input type="checkbox"> et <input type="radio"> ---------- */
  function radioGroup(el) {
    if (!el.name) return [el];
    const list = el.form ? el.form.elements[el.name] : document.getElementsByName(el.name);
    return list && list.length !== undefined ? Array.from(list) : [el];
  }
  function flipSwitch(el) {
    const s = P.state;
    if (s.switchEl) endSwitch(true);
    P.save(el, '.checked');
    let prev = null;
    if (el.type === 'radio') {
      prev = radioGroup(el).find((r) => r.checked && r !== el) || null;
      if (prev) P.save(prev, '.checked');
    }
    s.switchPrev = { el, was: el.checked, prev };
    el.checked = el.type === 'radio' ? true : !el.checked;
    s.switchEl = el;
    s.laserOffT = P.cfg.lasersOffTime;
    P.sfx('click');
    P.poke(el, 'pingu-boing');
    P.say('Interrupteur <code>&lt;input type="' + el.type + '"&gt;</code> : lasers coupés pendant ' + P.cfg.lasersOffTime + ' s ⏻', 2.6);
  }
  function endSwitch(silent) {
    const s = P.state, sp = s.switchPrev;
    if (sp) { if (sp.prev) sp.prev.checked = true; else sp.el.checked = sp.was; }
    s.switchEl = null; s.switchPrev = null; s.laserOffT = 0;
    if (!silent) { P.sfx('click'); P.say('Lasers réactivés !', 1.4); }
  }
  P.updateSwitches = function (pg, dt) {
    const s = P.state;
    if (s.laserOffT > 0) { s.laserOffT -= dt; if (s.laserOffT <= 0) endSwitch(false); }
    let touched = null;
    if (!pg.dead && pg.warp <= 0) {
      for (const it of P.near(pg.y - 12, pg.y + pg.h + 12)) {
        if (it.role === 'switch' && P.overlap(pg, { x: it.x - 8, y: it.y - 10, w: it.w + 16, h: it.h + 14 })) { touched = it.el; break; }
      }
    }
    if (touched && touched !== s.switchTouch && touched !== s.switchEl) flipSwitch(touched);
    s.switchTouch = touched;
  };

  /* ---------- Ascenseurs : <input type="range"> ----------
     L'élément monte et descend pour de vrai (propriété CSS translate) et sa valeur suit l'altitude. */
  P.scanHooks.push((items) => { P.world.lifts = items.filter((it) => it.role === 'lift'); });
  P.updateLifts = function (dt) {
    for (const it of P.world.lifts || []) {
      const st = it.lift, el = it.el;
      st.phase += dt * 0.85;
      const off = -P.LIFT_TRAVEL * (0.5 - 0.5 * Math.cos(st.phase));
      it.dy = off - st.off;
      st.off = off;
      it.y = it.baseY + off;
      P.save(el, 'style');
      P.save(el, '.value');
      el.style.translate = '0 ' + off.toFixed(1) + 'px';
      const min = parseFloat(el.min) || 0, max = isNaN(parseFloat(el.max)) ? 100 : parseFloat(el.max);
      const v = min + (max - min) * (-off / P.LIFT_TRAVEL);
      if (st.v == null || Math.abs(v - st.v) >= (max - min) / 50) { el.value = String(v); st.v = v; }
    }
  };

  /* ---------- Ponts de glace : le texte surligné à la souris devient une plateforme ---------- */
  P.scanHooks.push((items, byEl) => {
    for (const b of P.state.bridges || []) if (!b.gone) { items.push(b); byEl.set(b.el, b); }
  });
  P.onSelection = function () {
    const s = P.state;
    if (!s.running || s.paused || s.dialogOpen || s.won || P.cfg.bridges === false) return;
    const sel = window.getSelection();
    if (!sel || sel.isCollapsed || !sel.rangeCount) return;
    const range = sel.getRangeAt(0);
    const anc = range.commonAncestorContainer;
    const ancEl = anc.nodeType === 1 ? anc : anc.parentElement;
    if (!ancEl || ancEl.closest('.pingu-ui') || !P.view.root().contains(ancEl)) return;
    const V = P.view;
    V.update();
    const lines = [];
    for (const r of range.getClientRects()) {
      if (r.width < 10 || r.height < 6) continue;
      const x = V.wx(r.left), y = V.wy(r.bottom);
      const l = lines.find((o) => Math.abs(o.y - y) < 5);
      if (l) { const x2 = Math.max(l.x + l.w, x + r.width); l.x = Math.min(l.x, x); l.w = x2 - l.x; }
      else lines.push({ x, y, w: r.width });
    }
    sel.removeAllRanges();
    if (!lines.length) return;
    for (const l of lines.slice(0, 3)) {
      while (s.bridges.length >= 6) { const old = s.bridges.shift(); old.gone = true; old.el.remove(); }
      const el = P.$('div', 'pg-bridge');
      el.style.width = Math.min(l.w, 600) + 'px';
      P.root.appendChild(el);
      const b = { el, role: 'bridge', x: l.x, y: l.y - 4, w: Math.min(l.w, 600), h: 9, life: 7 };
      s.bridges.push(b);
      P.world.add(b);
    }
    s.bridgesMade++;
    P.sfx('bridge');
    P.tip('bridge', 'Texte surligné = <b>pont de glace</b> 🧊 ! Il fond au bout de quelques secondes.', 3);
  };
  P.updateBridges = function (dt) {
    const s = P.state;
    s.bridges = s.bridges.filter((b) => {
      b.life -= dt;
      if (b.life < 1.5 && !b.fading) { b.fading = true; b.el.classList.add('fading'); }
      if (b.life > 0) return true;
      b.gone = true;
      b.el.remove();
      return false;
    });
  };

  /* ---------- Boules de neige (X ; ↑ + X pour viser haut) ---------- */
  P.fire = function (pg) {
    const s = P.state;
    if (pg.fireCd > 0 || pg.climb || pg.dead || pg.warp > 0 || s.snow.length >= 3) return;
    pg.fireCd = 0.28;
    const up = !!P.input.held.up;
    const el = P.$('div', 'pg-snow');
    P.root.appendChild(el);
    s.snow.push({
      el, x: pg.x + pg.w / 2 + pg.face * 14 - 5, y: pg.y + 14, w: 10, h: 10,
      vx: pg.face * (up ? 330 : 640) + pg.vx * 0.3, vy: up ? -720 : -150, life: 1.3,
    });
    P.sfx('shoot');
  };

  P.updateSnow = function (dt) {
    const s = P.state, W = P.world;
    s.snow = s.snow.filter((b) => {
      b.life -= dt; b.vy += 700 * dt; b.x += b.vx * dt; b.y += b.vy * dt;
      for (const e of s.enemies) if (e.alive && P.overlap(b, e)) { P.defeatEnemy(e); b.life = 0; break; }
      if (b.life > 0 && s.boss && !s.boss.dead && P.overlap(b, s.boss)) { P.hitBoss(1); b.life = 0; }
      if (b.life > 0) {
        for (const u of s.bullets) if (u.life > 0 && P.overlap(b, u)) { u.life = 0.0001; b.life = 0; P.addScore(10, u.x, u.y); break; }
      }
      if (b.life > 0) {
        for (const it of P.near(b.y, b.y + b.h)) {
          if (!P.SOLID.has(it.role) || !P.overlap(b, it)) continue;
          if (it.role === 'brick') P.breakBrick(it);
          b.life = 0;
          break;
        }
      }
      if (b.y > W.docH || b.x < -20 || b.x > W.docW + 20) b.life = 0;
      if (b.life > 0) return true;
      P.burst(b.x + 5, b.y + 5, '#e8f4ff', 5);
      b.el.remove();
      return false;
    });
  };
})();

/* ===== 09-ui.js : HUD, bulles, boîtes de dialogue, terminal interactif, onglet du navigateur ===== */
(function () {
  'use strict';
  const P = window.PinguKPS;

  /* ---------- HUD (des <output> et un <meter>) ---------- */
  const HELP = '<kbd>←</kbd><kbd>→</kbd> bouger · <kbd>Espace</kbd> sauter ×2 · <kbd>↑</kbd> échelle / lien · <kbd>↓</kbd> glisser / plonger · ' +
    '<kbd>X</kbd> neige (<kbd>↑</kbd>+<kbd>X</kbd> haut) · <kbd>C</kbd> bouclier · <kbd>E</kbd> action · 🖱 surligner = pont · <kbd>V</kbd> vision · <kbd>P</kbd> pause';

  P.buildUI = function () {
    const root = P.$('div', 'pingu-ui pg-root');
    document.body.appendChild(root);
    P.root = root;
    const c = P.cfg;
    const hud = P.$('div', 'pg-hud',
      '<div class="pg-hud-title"><span>🐧 Pingu.exe</span><output class="pg-time">0:00</output></div>' +
      '<div>Intégrité <span class="pg-hearts"></span></div>' +
      '<div class="pg-shield-row">Bouclier <meter class="pg-shield-m" min="0" max="' + c.shieldMax + '" low="1" high="' + (c.shieldMax * 0.8) + '" optimum="' + c.shieldMax + '" value="' + c.shieldMax + '"></meter> <kbd>C</kbd></div>' +
      '<output class="pg-flag"></output>' +
      '<div><output class="pg-score">0</output> pts · mots <output class="pg-words">0/0</output></div>' +
      '<output class="pg-status"></output>' +
      '<div><button type="button" data-act="vision" aria-pressed="false">Vision (V)</button>' +
      '<button type="button" data-act="mute" aria-pressed="' + P.muted + '">Muet (M)</button>' +
      '<button type="button" data-act="quit">Quitter (Échap)</button></div>');
    hud.addEventListener('click', (e) => {
      const b = e.target.closest('button');
      if (!b) return;
      b.blur();
      const a = b.dataset.act;
      if (a === 'vision') P.toggleVision(); else if (a === 'mute') P.toggleMute(); else if (a === 'quit') P.stop();
    });
    root.appendChild(hud);
    root.appendChild(P.$('div', 'pg-help', HELP));
    const bubble = P.$('div', 'pg-bubble'), hint = P.$('div', 'pg-hint'), termArrow = P.$('div', 'pg-arrow term', '▼ terminal');
    bubble.setAttribute('role', 'status');
    bubble.setAttribute('aria-live', 'polite');
    root.append(bubble, hint, termArrow);
    P.ui = {
      hud, bubble, hint, termArrow,
      hearts: hud.querySelector('.pg-hearts'), flag: hud.querySelector('.pg-flag'),
      score: hud.querySelector('.pg-score'), words: hud.querySelector('.pg-words'), time: hud.querySelector('.pg-time'),
      shield: hud.querySelector('.pg-shield-m'), shieldRow: hud.querySelector('.pg-shield-row'), status: hud.querySelector('.pg-status'),
    };
    if (window.matchMedia && matchMedia('(pointer: coarse)').matches) buildTouch(root);
  };

  function buildTouch(root) {
    const tc = P.$('div', 'pg-touch',
      '<div><button data-k="left" aria-label="Gauche">◀</button><button data-k="right" aria-label="Droite">▶</button><button data-k="down" aria-label="Bas">▼</button></div>' +
      '<div><button data-k="shield" aria-label="Bouclier KPS">🛡</button><button data-k="fire" aria-label="Boule de neige">❄</button>' +
      '<button data-k="act" aria-label="Action">E</button><button data-k="up" aria-label="Haut">▲</button><button data-k="jump" aria-label="Sauter">⤒</button></div>');
    tc.querySelectorAll('button').forEach((b) => {
      const k = b.dataset.k;
      b.addEventListener('pointerdown', (e) => { e.preventDefault(); P.audio(); P.press(k); P.state.idleT = 0; });
      ['pointerup', 'pointercancel', 'pointerleave'].forEach((t) => b.addEventListener(t, () => P.release(k)));
      b.addEventListener('contextmenu', (e) => e.preventDefault());
    });
    root.appendChild(tc);
  }

  P.updateHUD = function () {
    const s = P.state, u = P.ui;
    if (!u) return;
    u.hearts.textContent = '♥'.repeat(Math.max(0, s.hp)) + '♡'.repeat(Math.max(0, P.cfg.maxHp - s.hp));
    u.flag.textContent = P.flagString(false);
    u.score.textContent = s.score;
    u.words.textContent = s.restored + '/' + s.totalWords;
  };
  P.updateStatus = function () {
    const s = P.state, u = P.ui;
    if (!u) return;
    let txt = '';
    if (s.laserOffT > 0) txt = '⏻ lasers coupés · ' + Math.ceil(s.laserOffT) + ' s';
    else if (s.boss && !s.boss.dead) txt = '☠ kernel_panic.exe · ' + s.boss.hp + '/' + s.boss.max;
    if (u.status.textContent !== txt) u.status.textContent = txt;
  };

  P.flagString = function (full) {
    return 'KPS{' + P.state.frags.map((f) => (full || f.taken ? f.txt : '·'.repeat(f.txt.length))).join('') + '}';
  };

  /* ---------- Bulles et astuces ---------- */
  P.say = function (html, dur) {
    const s = P.state, b = P.ui && P.ui.bubble;
    if (!b) return;
    b.innerHTML = html;
    b.classList.add('show');
    s.sayT = dur || 2.6;
    s.bw = b.offsetWidth;
    s.bh = b.offsetHeight;
  };
  // Une astuce ne s'affiche qu'une fois par partie.
  P.tip = function (key, html, dur) {
    const s = P.state;
    if (!s.tips || s.tips[key] || s.tour) return;
    s.tips[key] = true;
    if (s.sayT <= 0) P.say(html, dur || 3.4);
    else if (s.queue.length < 3) s.queue.push([html, dur || 3.4]);
  };

  P.toggleVision = function (force) {
    const s = P.state;
    if (!s.running || !P.ui) return;
    s.vision = typeof force === 'boolean' ? force : !s.vision;
    P.ui.hud.querySelector('[data-act="vision"]').setAttribute('aria-pressed', String(s.vision));
    if (!s.vision) { s.xray.forEach((x) => x.remove()); s.xray = []; }
    else if (typeof force !== 'boolean') P.say('Vision DOM : chaque balise révèle son rôle dans le jeu.', 2.4);
  };
  P.toggleMute = function () {
    P.muted = !P.muted;
    try { localStorage.setItem('pingu-kps-muted', P.muted ? '1' : '0'); } catch (e) { /* ignoré */ }
    const b = P.ui && P.ui.hud.querySelector('[data-act="mute"]');
    if (b) b.setAttribute('aria-pressed', String(P.muted));
  };
  P.togglePause = function () {
    const s = P.state;
    if (!s.running || s.won || !P.root || s.dialogOpen) return;
    s.paused = !s.paused;
    P.root.classList.toggle('pg-paused', s.paused);
    P.clearInput();
  };

  /* ---------- Boîtes de dialogue : de vrais <dialog> ---------- */
  P.dialog = function (html, buttons, escValue) {
    return new Promise((resolve) => {
      const s = P.state;
      const d = P.$('dialog', 'pg-dialog', html + '<div class="pg-dlg-foot"></div>');
      const foot = d.querySelector('.pg-dlg-foot');
      buttons.forEach((b) => {
        const btn = P.$('button', 'pg-btn' + (b.ghost ? ' ghost' : ''), P.esc(b.label));
        btn.type = 'button';
        btn.addEventListener('click', () => {
          if (b.action) b.action(btn);
          if (!b.keep) d.close(b.value);
        });
        foot.appendChild(btn);
      });
      d.addEventListener('close', () => {
        s.dialogOpen = false;
        const v = d.returnValue || escValue;
        d.remove();
        P.clearInput();
        resolve(v);
      }, { once: true });
      (P.root || document.body).appendChild(d);
      s.dialogOpen = true;
      P.clearInput();
      if (typeof d.showModal === 'function') d.showModal(); else d.setAttribute('open', '');
      const first = foot.querySelector('button');
      if (first) first.focus();
    });
  };

  /* ---------- Terminal final : un vrai <form>, dans lequel on peut taper ---------- */
  P.buildTerminal = function () {
    const f = P.$('form', 'pg-terminal');
    f.noValidate = true;
    f.setAttribute('autocomplete', 'off');
    f.setAttribute('aria-label', 'Terminal de reboot');
    f.innerHTML = '<div class="pg-term-bar"><i></i><i></i><i></i><span>pingu@kps:~</span></div>' +
      '<div class="pg-term-body"><pre class="pg-term-log"></pre>' +
      '<label><span>$</span><input name="cmd" readonly tabindex="-1" autocomplete="off" spellcheck="false" aria-label="Commande" placeholder="E : taper une commande"></label>' +
      '<button type="submit" tabindex="-1" aria-label="Exécuter">⏎</button>' +
      '<output>En attente des ' + P.cfg.fragments.length + ' fragments…</output></div>';
    f.addEventListener('submit', onSubmit);
    const input = f.querySelector('input');
    input.addEventListener('focus', () => { if (!P.state.termFocus && !P.term.auto) P.termFocus(); });
    input.addEventListener('blur', () => { if (P.state.termFocus) P.termBlur(); });
    P.root.appendChild(f);
    P.term = { el: f, input, log: f.querySelector('.pg-term-log'), out: f.querySelector('output'), x: 0, y: 0, w: 300, h: 150, busy: false, auto: false };
    P.term.item = { el: f, role: 'terminal', x: 0, y: 0, w: 0, h: 0 };
    termLog('KPS rescue shell — tape <b>help</b>');
  };

  // Après chaque lecture du DOM : le terminal est (re)posé tout en bas à droite de la page.
  P.scanHooks.push((items, byEl) => {
    const t = P.term, W = P.world;
    if (!t) return;
    t.w = t.el.offsetWidth || 300;
    t.h = t.el.offsetHeight || 150;
    t.x = P.clamp(W.docW - t.w - 24, 8, Math.max(8, W.docW - t.w - 8));
    t.y = W.docH - t.h - 4;
    Object.assign(t.item, { x: t.x, y: t.y, w: t.w, h: t.h });
    items.push(t.item);
    byEl.set(t.el, t.item);
  });

  function termLog(html) {
    const t = P.term;
    t.log.insertAdjacentHTML('beforeend', '<div>' + html + '</div>');
    while (t.log.childElementCount > 40) t.log.firstElementChild.remove();
    t.log.scrollTop = t.log.scrollHeight;
  }

  P.termFocus = function () {
    const s = P.state, t = P.term;
    if (!t || s.won || t.auto) return;
    s.termFocus = true;
    P.clearInput();
    t.input.readOnly = false;
    t.input.tabIndex = 0;
    t.input.placeholder = 'help, ls, cat flag.txt…  (Échap : retour au jeu)';
    t.el.classList.add('focus');
    try { t.input.focus({ preventScroll: true }); } catch (e) { t.input.focus(); }
    P.tip('term', 'Le terminal est un vrai <code>&lt;form&gt;</code> : tape <b>help</b> puis Entrée. <kbd>Échap</kbd> pour revenir au jeu.', 3.5);
  };
  P.termBlur = function () {
    const s = P.state, t = P.term;
    s.termFocus = false;
    if (!t) return;
    t.input.readOnly = true;
    t.input.tabIndex = -1;
    t.input.placeholder = 'E : taper une commande';
    t.el.classList.remove('focus');
    if (document.activeElement === t.input) t.input.blur();
    P.clearInput();
  };

  P.canReboot = function () {
    const s = P.state;
    return s.frags.length > 0 && s.frags.every((f) => f.taken) && (!P.cfg.boss || (!!s.boss && s.boss.dead));
  };
  function denyReason() {
    const s = P.state, got = s.frags.filter((f) => f.taken).length, n = s.frags.length;
    if (got < n) return 'ACCESS DENIED — fragments : ' + got + '/' + n;
    return 'ACCESS DENIED — kernel_panic.exe tourne encore';
  }

  P.checkTerminal = function (pg, dt) {
    const t = P.term, s = P.state;
    if (!t || t.busy || s.won || pg.dead) return;
    s.termCd -= dt;
    if (!P.atTerminal(pg)) return;
    if (P.canReboot()) { P.typeFlag(); return; }
    if (s.termCd > 0) return;
    s.termCd = 2.5;
    deny();
    const got = s.frags.filter((f) => f.taken).length, n = s.frags.length;
    P.say(got < n ? 'Il me manque ' + (n - got) + ' fragment' + (n - got > 1 ? 's' : '') + ' du drapeau…' : 'Le terminal est verrouillé tant que <b>kernel_panic.exe</b> tourne !', 2.2);
  };
  function deny() {
    const t = P.term;
    t.el.classList.remove('deny');
    void t.el.offsetWidth;
    t.el.classList.add('deny');
    t.out.textContent = denyReason();
    P.sfx('deny');
  }

  // Pingu tape lui-même la commande de reboot, puis soumet le <form>.
  P.typeFlag = function () {
    const t = P.term, s = P.state;
    if (!t || t.busy) return;
    t.busy = true;
    t.auto = true;
    if (s.termFocus) P.termBlur();
    const cmd = 'sudo reboot --flag ' + P.flagString(true);
    let i = 0;
    t.out.textContent = 'Vérification du drapeau…';
    const step = () => {
      if (P.state !== s || !s.running) return;
      t.input.value = cmd.slice(0, ++i);
      if (i % 2) P.sfx('key');
      if (i < cmd.length) { setTimeout(step, 32); return; }
      setTimeout(() => {
        if (P.state !== s || !s.running) return;
        t.el.classList.remove('ready');
        t.el.classList.add('ok');
        t.out.textContent = 'ACCESS GRANTED ✔ reboot en cours…';
        if (t.el.requestSubmit) t.el.requestSubmit(); else P.win();
      }, 350);
    };
    step();
  };

  function onSubmit(e) {
    e.preventDefault();
    const t = P.term, s = P.state;
    if (t.auto) { P.win(); return; }
    const cmd = t.input.value.trim();
    t.input.value = '';
    if (!cmd) return;
    s.history.push(cmd);
    termLog('<span class="pg-prompt">$</span> ' + P.esc(cmd));
    run(cmd);
  }

  const FILES = {
    'kernel.log': 'Kernel panic - not syncing: Attempted to kill the DOM!',
    'README.kps': 'KPS — Kernel Panic Systems, association étudiante de l’ESIEA Paris. Mascotte officielle : Pingu 🐧',
    'pingu.png': 'cat: pingu.png: c’est un pingouin, pas un chat.',
  };
  function run(cmd) {
    const s = P.state, out = termLog;
    const parts = cmd.split(/\s+/), name = parts[0].toLowerCase(), arg = parts.slice(1).join(' ');
    const got = s.frags.filter((f) => f.taken).length;
    if (/^sudo\s+rm\s/.test(cmd) || cmd === 'rm -rf /') {
      out('Bien essayé 😏 Pingu protège ce système.');
      P.say('Hé ! On ne <code>rm -rf</code> pas ma page !', 2);
      return;
    }
    if (/^(sudo\s+)?reboot\b/.test(cmd)) {
      if (P.canReboot()) { out('Flag accepté. Reboot…'); P.typeFlag(); }
      else { out(P.esc(denyReason())); deny(); }
      return;
    }
    switch (name) {
      case 'help': out('help · ls · cat &lt;fichier&gt; · whoami · uname -a · neofetch · history · pingusay &lt;texte&gt; · kps · sudo reboot --flag · clear · exit'); break;
      case 'ls': out('flag.txt  kernel.log  README.kps  pingu.png'); break;
      case 'cat':
        if (arg === 'flag.txt') out(P.esc(P.flagString(false)) + (got < s.frags.length ? '  (' + got + '/' + s.frags.length + ')' : ''));
        else if (FILES[arg]) out(P.esc(FILES[arg]));
        else out('cat: ' + P.esc(arg || '?') + ': aucun fichier ou dossier de ce type');
        break;
      case 'whoami': out('pingu'); break;
      case 'uname': out('Linux kps 6.6.6-pingu #1 SMP PREEMPT_DYNAMIC x86_64 GNU/Linux'); break;
      case 'neofetch':
        out('<span class="pg-neo">  ◠ ◠ </span> <b>pingu@kps</b>');
        out('<span class="pg-neo">   ◆  </span> OS : PinguOS (édition DOM)');
        out('<span class="pg-neo"> ( ⌒ )</span> Uptime : ' + P.fmt(s.time) + ' · Fragments : ' + got + '/' + s.frags.length + ' · Mots : ' + s.restored + '/' + s.totalWords);
        break;
      case 'history': out(s.history.map((h, i) => (i + 1) + '  ' + P.esc(h)).join('<br>')); break;
      case 'pingusay': case 'cowsay': P.say(P.esc(arg || 'Coin ? Non, je suis un pingouin.'), 2.6); out('🐧 ' + P.esc(arg || '…')); break;
      case 'kps': out('Kernel Panic Systems · ESIEA Paris · défi « Le pingouin prend la page ! » · Nuit de l’Info 2026'); break;
      case 'clear': P.term.log.textContent = ''; break;
      case 'exit': case 'logout': P.termBlur(); break;
      case 'sudo': out('[sudo] mot de passe pour pingu : ************ … Pingu ne donne pas son mot de passe 🙅'); break;
      default: out(P.esc(name) + ' : commande introuvable (tape <b>help</b>)');
    }
  }

  /* ---------- Onglet du navigateur : titre et favicon détournés pendant la partie ---------- */
  function faviconSVG() {
    const p = P.paths;
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="2 2 134 174"><defs><linearGradient id="g" gradientUnits="userSpaceOnUse" x1="63.9" y1="44.8" x2="114.7" y2="80.4">' + p.STOPS + '</linearGradient></defs>' +
      '<g fill="none" stroke="url(#g)" stroke-width="9" stroke-linecap="round" stroke-linejoin="round">' +
      '<path fill="#fff" stroke="none" d="' + p.SHIELD + ' Z"/><path d="' + p.SHIELD + '"/>' +
      '<path fill="#fff" stroke="none" d="' + p.SIDES + ' ' + p.BOTTOM + ' Z"/><path d="' + p.SIDES + '"/>' +
      '<path d="M47.5 148.5 C47.5 127 52 99 69 99 C86 99 90.5 127 90.5 148.5"/><path d="M48.5 46.5 Q54.5 40 60.5 46.5 M77.5 46.5 Q83.5 40 89.5 46.5"/>' +
      '<path fill="url(#g)" stroke="none" d="M54.5 67 L69 58.5 L83.5 67 Z M57 70 L81 70 L69 80 Z"/></g></svg>';
  }
  P.tabStart = function () {
    const s = P.state;
    if (P.cfg.tabTitle === false || !document.head) return;
    s.tab = { title: document.title, icons: [] };
    document.querySelectorAll('link[rel~="icon"]').forEach((l) => s.tab.icons.push([l, l.parentNode, l.nextSibling]));
    s.tab.icons.forEach(([l]) => l.remove());
    const link = document.createElement('link');
    link.rel = 'icon';
    link.type = 'image/svg+xml';
    link.href = 'data:image/svg+xml,' + encodeURIComponent(faviconSVG());
    link.setAttribute('data-pingu', 'favicon');
    document.head.appendChild(link);
    s.tab.link = link;
  };
  P.tabUpdate = function () {
    const s = P.state;
    if (!s.tab) return;
    const got = s.frags.filter((f) => f.taken).length;
    const t = s.won ? '✔ Page rebootée · Pingu' : (s.boss && !s.boss.dead ? '☠ kernel_panic.exe ' + s.boss.hp + '/' + s.boss.max : '💥 Kernel panic · ⚑ ' + got + '/' + s.frags.length) + ' · Pingu';
    if (document.title !== t) document.title = t;
  };
  P.tabStop = function () {
    const tab = P.state.tab;
    if (!tab) return;
    tab.link.remove();
    for (let i = tab.icons.length - 1; i >= 0; i--) {
      const [l, parent, next] = tab.icons[i];
      try { parent.insertBefore(l, next && next.parentNode === parent ? next : null); } catch (e) { parent.appendChild(l); }
    }
    document.title = tab.title;
    P.state.tab = null;
  };
})();

/* ===== 10-game.js : histoire, démarrage / arrêt, boucle de jeu, caméra, rendu, visite guidée ===== */
(function () {
  'use strict';
  const P = window.PinguKPS;
  const STEP = 1 / 120; // physique à pas fixe : même comportement à 30, 60 ou 144 images/s
  let observer = null, scanTimer = 0, last = 0;

  function freshState() {
    return {
      running: false, starting: false, paused: false, dialogOpen: false, won: false,
      hp: P.cfg.maxHp, score: 0, deaths: 0, hits: 0, time: 0, restored: 0, totalWords: 0, wordsByPlayer: 0, warps: 0,
      enemies: [], frags: [], fish: [], snow: [], parts: [], pops: [], bullets: [], bridges: [], splits: [], history: [],
      broken: new WeakSet(), lifts: new Map(), saved: [],
      tips: {}, queue: [], sayT: 0, bw: 0, bh: 0, checkpoint: null, cpFlag: null, vision: false, xray: [], hint: null,
      scanT: 1.2, tipT: 0, hudT: 0, termCd: 0, laserOn: true, laserVis: true, laserOffT: 0, acc: 0,
      shield: P.cfg.shieldMax, shieldOn: false, shieldLock: false, fwEl: null, blockT: 0, blocked: 0,
      boss: null, bossT: 0, termFocus: false, chestCd: 0, switchEl: null, switchPrev: null, switchTouch: null,
      idleT: 0, surpriseT: 0, tour: null, bridgesMade: 0, tab: null, steal: true, htmlHadClass: false,
    };
  }
  const place = P.place;

  /* ---------- Histoire ---------- */
  function introHTML() {
    const n = P.cfg.fragments.length;
    let best = '';
    try { const b = parseFloat(localStorage.getItem('pingu-kps-best')); if (b > 0) best = P.fmt(b); } catch (e) { /* ignoré */ }
    return '<div class="pg-dlg-head">' + P.pinguHTML('is-idle pg-logo') +
      '<div><div class="pg-dlg-kicker">KPS · Kernel Panic Systems</div><h2>Le pingouin prend la page&nbsp;!</h2></div></div>' +
      '<div class="pg-dlg-body">' +
      '<p><b>Kernel panic&nbsp;!</b> Un bug a fait planter cette page. Des <b>mots corrompus</b> se sont échappés du texte et le <b>drapeau KPS</b> a été découpé en <b>' + n + ' fragments ⚑</b> cachés dans le DOM.</p>' +
      '<p><b>Pingu</b>, la mascotte de <b>Kernel Panic Systems</b>, sort de son blason avec le <b>bouclier KPS</b>. Aide-le à récupérer les fragments, à remettre les mots à leur place, à vaincre <b>kernel_panic.exe</b> puis à rebooter la page depuis le <b>terminal</b>.</p>' +
      '<p class="pg-dlg-note">Ici, chaque balise est un élément de jeu&nbsp;: <code>&lt;p&gt;</code> plateforme · <code>&lt;ul&gt;</code> échelle · <code>&lt;button&gt;</code> trampoline · <code>&lt;input&gt;</code> glace · <code>&lt;a href="#…"&gt;</code> portail · <code>&lt;img&gt;</code> mur · <code>&lt;td&gt;</code> brique · <code>&lt;hr&gt;</code> laser · <code>&lt;h2&gt;</code> checkpoint · <code>&lt;form&gt;</code> pare-feu · <code>&lt;details&gt;</code> coffre · <code>checkbox</code> interrupteur · <code>range</code> ascenseur.</p>' +
      '<div class="pg-dlg-keys">' +
      '<span><kbd>←</kbd> <kbd>→</kbd> / <kbd>Q</kbd> <kbd>D</kbd></span><span>se dandiner (ZQSD et WASD marchent aussi, la manette aussi)</span>' +
      '<span><kbd>Espace</kbd> ×2</span><span>sauter, puis battre des ailes</span>' +
      '<span><kbd>↑</kbd> / <kbd>↓</kbd></span><span>grimper, emprunter un lien · glisser sur le ventre, plonger</span>' +
      '<span><kbd>X</kbd> · <kbd>↑</kbd>+<kbd>X</kbd></span><span>boule de neige, droit devant ou vers le haut</span>' +
      '<span><kbd>C</kbd> (maintenir)</span><span>bouclier KPS : bloque tout, se recharge sur les <code>&lt;form&gt;</code></span>' +
      '<span><kbd>E</kbd> / <kbd>Entrée</kbd></span><span>ouvrir un coffre, emprunter un lien, taper au terminal</span>' +
      '<span>🖱 souris</span><span>surligner du texte crée un pont de glace</span>' +
      '<span><kbd>V</kbd> <kbd>R</kbd> <kbd>P</kbd> <kbd>M</kbd> <kbd>Échap</kbd></span><span>vision DOM · checkpoint · pause · muet · quitter</span>' +
      '</div>' + (best ? '<p class="pg-dlg-note">🏆 Record sur ce navigateur : <b>' + best + '</b></p>' : '') + '</div>';
  }

  function victoryHTML(record, best) {
    const s = P.state, who = P.cfg.player ? ', ' + P.esc(P.cfg.player) : '';
    const credits = P.cfg.credits ? '<p class="pg-dlg-note">Une création de <b>' + P.esc([].concat(P.cfg.credits).join(', ')) + '</b>.</p>' : '';
    return '<div class="pg-dlg-head">' + P.pinguHTML('is-dance pg-logo') +
      '<div><div class="pg-dlg-kicker">root@kps:~# reboot</div><h2>Système rebooté ✔</h2></div></div>' +
      '<div class="pg-dlg-body"><p>Bravo' + who + '&nbsp;! Pingu a vaincu <b>kernel_panic.exe</b>, reconstitué le drapeau, et chaque mot a retrouvé sa place. Pingu peut retourner dans son blason.</p>' +
      '<code class="pg-flagbox">' + P.esc(P.flagString(true)) + '</code>' +
      '<dl class="pg-stats">' +
      '<dt>Temps</dt><dd>' + P.fmt(s.time) + (record ? ' 🏆 nouveau record&nbsp;!' : ' (record&nbsp;: ' + P.fmt(best) + ')') + '</dd>' +
      '<dt>Fragments</dt><dd>' + s.splits.map((t) => P.fmt(t)).join(' · ') + '</dd>' +
      '<dt>Score</dt><dd>' + s.score + ' pts</dd>' +
      '<dt>Mots sauvés par Pingu</dt><dd>' + s.wordsByPlayer + ' / ' + s.totalWords + '</dd>' +
      '<dt>Coups bloqués (bouclier)</dt><dd>' + s.blocked + '</dd>' +
      '<dt>Liens · ponts de glace</dt><dd>' + s.warps + ' · ' + s.bridgesMade + '</dd>' +
      '<dt>Reboots de Pingu</dt><dd>' + s.deaths + '</dd></dl>' + credits +
      '<p class="pg-dlg-note">Pingu est la mascotte de KPS — Kernel Panic Systems (ESIEA Paris).</p></div>';
  }

  // Écran « Kernel panic » façon dmesg + secousse de la page.
  function panicIntro() {
    return new Promise((res) => {
      const de = document.documentElement;
      de.classList.add('pingu-panic');
      P.sfx('panic');
      const ov = P.$('div', 'pg-panic');
      P.root.appendChild(ov);
      const lines = [
        '[ 1337.000042] <span class="hl">Kernel panic - not syncing:</span> Attempted to kill the DOM!',
        '[ 1337.000043] CPU: 0 PID: 1 Comm: ' + P.esc((location.pathname.split('/').pop() || 'index.html').slice(0, 40)) + ' Tainted: G   D   W   KPS',
        '[ 1337.000044] Call Trace: &lt;html&gt; → &lt;body&gt; → &lt;p&gt; → <span class="hl">segfault</span>',
        '[ 1337.000045] Words corrupted: ' + P.cfg.enemies + ' · Flag fragments lost: ' + P.cfg.fragments.length,
        '[ 1337.000046] ---[ end Kernel panic - not syncing ]---',
        '[ 1337.000047] Lancement de <b>Pingu.exe</b>…',
      ];
      requestAnimationFrame(() => ov.classList.add('show'));
      let i = 0;
      const next = () => {
        if (i < lines.length) { ov.insertAdjacentHTML('beforeend', '<div>' + lines[i++] + '</div>'); setTimeout(next, 240); return; }
        setTimeout(() => {
          ov.classList.remove('show');
          de.classList.remove('pingu-panic');
          setTimeout(() => { ov.remove(); res(); }, 320);
        }, 700);
      };
      setTimeout(next, 250);
    });
  }

  function findSpawn() {
    const W = P.world, vh = P.view.vh;
    const ok = (it) => P.STANDABLE.has(it.role) && !['ladder', 'terminal', 'lift', 'bridge'].includes(it.role) && it.y >= 50 && it.y < vh * 1.5 && it.w >= 60;
    let c = W.items.filter((it) => ok(it) && P.tag(it.el) === 'h1');
    if (!c.length) c = W.items.filter(ok);
    c.sort((a, b) => a.y - b.y || a.x - b.x);
    for (const it of c) {
      const fx = P.freeSpot(it);
      if (fx < 0) continue;
      const x = it.x + fx * it.w - P.cfg.w / 2;
      return { el: it.el, x, y: it.y - P.cfg.h - 1, fx: x - it.x };
    }
    return { el: null, x: 40, y: 10, fx: 0 };
  }

  /* ---------- Démarrage / arrêt ---------- */
  function scheduleScan() {
    clearTimeout(scanTimer);
    scanTimer = setTimeout(() => { if (P.state.running) P.scan(true); }, 250);
  }
  function onMutations(muts) {
    for (const m of muts) {
      const t = m.target.nodeType === 1 ? m.target : m.target.parentElement;
      if (t && t.closest('.pingu-ui')) continue;
      const nodes = Array.from(m.addedNodes).concat(Array.from(m.removedNodes));
      if (nodes.length && nodes.every((n) => n.nodeType === 1 && n.classList.contains('pingu-ui'))) continue;
      scheduleScan();
      return;
    }
  }
  const onPointerUp = () => setTimeout(P.onSelection, 0);
  const onVisibility = () => { const s = P.state; if (document.hidden && s.running && !s.paused && !s.won) P.togglePause(); };
  const onBlur = () => P.clearInput();
  function listen(on) {
    const f = on ? 'addEventListener' : 'removeEventListener';
    window[f]('keydown', P.onKeyDown, true);
    window[f]('keyup', P.onKeyUp, true);
    window[f]('blur', onBlur);
    window[f]('resize', scheduleScan);
    window[f]('gamepadconnected', P.onGamepad);
    document[f]('pointerup', onPointerUp);
    document[f]('visibilitychange', onVisibility);
  }

  P.start = async function (opts) {
    opts = opts || {};
    if (P.state.running || P.state.starting) return;
    if (opts.config) Object.assign(P.cfg, opts.config);
    const s = (P.state = freshState());
    s.starting = true;
    if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
    if (P.launcher) P.launcher.classList.add('hidden');
    const de = document.documentElement;
    s.htmlHadClass = de.hasAttribute('class');
    de.classList.add('pingu-on');
    P.view.detect();
    P.buildUI();
    listen(true);
    P.tabStart();
    P.audio();
    if (!opts.quick) await panicIntro();
    if (P.state !== s || !s.starting) return;

    P.view.scrollTo(0, 0);
    P.scan(true);
    const explicit = 'stealWords' in P.userCfg || (opts.config && 'stealWords' in opts.config);
    s.steal = explicit ? P.cfg.stealWords !== false : !P.detectFramework();
    const holes = P.cfg.enemies > 0 ? P.corruptWords(P.cfg.enemies, s.steal) : [];
    const sp = findSpawn();
    P.player = P.createPlayer(sp.x, sp.y);
    s.checkpoint = { el: sp.el, fx: sp.fx, x: sp.x, y: sp.y };
    s.spawn = s.checkpoint;
    P.buildTerminal();
    P.scan(false);
    P.spawnFragments(sp.y + 100);
    P.spawnFish(sp.y);
    P.spawnEnemies(holes, sp.y + 160);
    s.totalWords = s.enemies.length;

    observer = new MutationObserver(onMutations);
    observer.observe(document.body, { childList: true, subtree: true, characterData: true });
    s.running = true;
    s.starting = false;
    P.updateHUD();
    last = performance.now();
    s.raf = requestAnimationFrame(loop);
    P.music.play('page');
    if (opts.tour) { P.startTour(); return; }
    if (!opts.quick) {
      const v = await P.dialog(introHTML(), [{ label: 'C’est parti !', value: 'go' }, { label: 'Visite guidée (jury)', value: 'tour', ghost: true }], 'go');
      if (P.state !== s || !s.running) return;
      if (v === 'tour') { P.startTour(); return; }
    }
    P.say('À l’aide ! Les blocs de texte de la page sont mes plateformes. Trouvons les fragments ⚑', 3.4);
    P.tip('select', 'Astuce : <b>surligne du texte</b> à la souris, il devient un pont de glace 🧊', 4);
  };

  P.stop = function () {
    const s = P.state;
    if (!s.running && !s.starting) return;
    s.running = false;
    s.starting = false;
    cancelAnimationFrame(s.raf);
    clearTimeout(scanTimer);
    listen(false);
    if (observer) { observer.disconnect(); observer = null; }
    P.music.stop();
    if (s.termFocus) P.termBlur();
    // La page retrouve exactement son état d'origine.
    P.unwrapHoles();
    P.restoreSaved();
    document.querySelectorAll('[data-pingu-role]').forEach((el) => el.removeAttribute('data-pingu-role'));
    document.querySelectorAll(P.OUR_CLASSES.map((c) => '.' + c).join(',')).forEach(P.unpoke);
    const de = document.documentElement;
    de.classList.remove('pingu-on', 'pingu-panic', 'pingu-reboot', 'pingu-laser-off');
    if (!s.htmlHadClass && !de.classList.length) de.removeAttribute('class');
    P.tabStop();
    if (P.root) P.root.remove();
    P.root = null; P.ui = null; P.player = null; P.term = null;
    P.world.items = []; P.world.rows = new Map(); P.world.byEl = new Map(); P.world.lifts = [];
    P.clearInput();
    if (P.launcher) P.launcher.classList.remove('hidden');
  };

  P.restart = function () { P.stop(); setTimeout(() => P.start({ quick: true }), 60); };

  P.win = function () {
    const s = P.state, pg = P.player;
    if (s.won || !s.running) return;
    s.won = true;
    s.wordsByPlayer = s.restored;
    if (s.termFocus) P.termBlur();
    P.clearInput();
    P.music.stop();
    P.sfx('win');
    s.enemies.forEach((e) => P.defeatEnemy(e, true)); // tous les mots rentrent à la maison
    if (pg.slide) P.setSlide(pg, false);
    pg.vx = 0;
    pg.el.classList.add('is-dance', 'pg-logo'); // Pingu retourne dans son blason, comme sur le logo
    const de = document.documentElement;
    de.classList.add('pingu-reboot');
    setTimeout(() => de.classList.remove('pingu-reboot'), 1300);
    P.say('Système rebooté ! Merci 🐧💙', 3);
    P.tabUpdate();
    let k = 0;
    const conf = setInterval(() => {
      if (P.state !== s || !s.running || ++k > 8) { clearInterval(conf); return; }
      P.burst(pg.x + pg.w / 2 + P.rand(-120, 120), pg.y - P.rand(0, 120), ['#3352a0', '#6c487d', '#e73333', '#ffd166', '#ffffff'], 14);
    }, 160);
    let best = NaN;
    try {
      best = parseFloat(localStorage.getItem('pingu-kps-best'));
      if (!(best > 0) || s.time < best) localStorage.setItem('pingu-kps-best', String(s.time));
    } catch (e) { /* ignoré */ }
    const record = !(best > 0) || s.time < best;
    const share = 'J’ai rebooté la page avec Pingu (KPS) en ' + P.fmt(s.time) + ' — ' + s.score + ' pts 🐧 ' + P.flagString(true);
    setTimeout(async () => {
      if (P.state !== s || !s.running) return;
      const v = await P.dialog(victoryHTML(record, best), [
        { label: 'Rejouer', value: 'again' },
        { label: 'Copier mon score', ghost: true, keep: true, action: (btn) => {
          const done = (ok) => { btn.textContent = ok ? 'Copié ✔' : 'Copie impossible'; };
          if (navigator.clipboard) navigator.clipboard.writeText(share).then(() => done(true), () => done(false)); else done(false);
        } },
        { label: 'Retour à la page', value: 'close', ghost: true },
      ], 'close');
      if (v === 'again') P.restart(); else P.stop();
    }, 1700);
  };

  /* ---------- Boucle de jeu ---------- */
  function loop(t) {
    const s = P.state;
    if (!s.running) return;
    s.raf = requestAnimationFrame(loop);
    const frame = Math.min(0.1, Math.max(0, (t - last) / 1000));
    last = t;
    P.pollGamepad();
    P.view.update();
    if (s.paused || s.dialogOpen || s.termFocus) { P.clearHits(); s.acc = 0; render(); return; }
    s.acc += frame;
    let n = 0;
    while (s.acc >= STEP && n < 12) {
      update(STEP);
      s.acc -= STEP;
      if (++n === 1) P.clearHits();
      if (!s.running) return;
    }
    if (n >= 12) s.acc = 0;
    if (P.player && !P.player.dead && !s.won) camera(frame);
    render();
  }

  function update(dt) {
    const s = P.state, pg = P.player;
    if (s.won) { P.updateParts(dt); return; }
    if (s.tour) { updateTour(dt); P.updateParts(dt); timers(dt); return; }
    s.time += dt;
    s.idleT += dt;
    if (s.surpriseT > 0) s.surpriseT -= dt;
    if (s.chestCd > 0) s.chestCd -= dt;
    s.scanT -= dt;
    if (s.scanT <= 0) { s.scanT = 1.2; P.scan(false); }
    s.laserOn = s.time % 2.6 < 1.5; // les lasers clignotent
    const lit = P.lasersActive();
    if (lit !== s.laserVis) { s.laserVis = lit; document.documentElement.classList.toggle('pingu-laser-off', !lit); }
    P.updateLifts(dt);
    if (P.input.hit.fire) P.fire(pg);
    P.updatePlayer(pg, dt);
    P.updateShield(pg, dt);
    P.updateSwitches(pg, dt);
    P.checkHazards(pg);
    P.updateEnemies(dt, pg);
    if (s.bossT > 0) { s.bossT -= dt; if (s.bossT <= 0) P.spawnBoss(); }
    P.updateBoss(dt, pg);
    P.updateSnow(dt);
    P.updateBridges(dt);
    P.updatePickups(pg);
    P.updateParts(dt);
    P.checkTerminal(pg, dt);
    if (P.world.items.some((it) => it.gone)) P.world.items = P.world.items.filter((it) => !it.gone);
    s.tipT -= dt;
    if (s.tipT <= 0) { s.tipT = 0.4; scanTips(); }
    timers(dt);
  }

  function timers(dt) {
    const s = P.state;
    if (s.sayT > 0) {
      s.sayT -= dt;
      if (s.sayT <= 0) { if (s.queue.length) P.say.apply(null, s.queue.shift()); else P.ui.bubble.classList.remove('show'); }
    }
    s.hudT -= dt;
    if (s.hudT <= 0) { s.hudT = 0.25; P.ui.time.textContent = P.fmt(s.time); P.updateStatus(); P.tabUpdate(); }
    const sv = Math.round(s.shield * 20) / 20;
    if (P.ui.shield.value !== sv) P.ui.shield.value = sv;
  }

  function scanTips() {
    const s = P.state, V = P.view;
    const inView = (o) => o.y + o.h > V.sy && o.y < V.sy + V.vh && o.x + o.w > V.sx && o.x < V.sx + V.vw;
    const seen = (role) => P.world.items.some((it) => it.role === role && inView(it));
    if (!s.tips.frag && s.frags.some((f) => !f.taken && !f.inChest && inView(f))) P.tip('frag', 'Un fragment du drapeau ⚑ ! Attrapons-le.', 2.4);
    if (!s.tips.enemy && s.enemies.some((e) => e.alive && inView(e))) P.tip('enemy', 'Un mot <b>corrompu</b> s’est échappé du texte ! Saute dessus, glisse dessus ou lance une boule de neige (<kbd>X</kbd>).', 4);
    if (!s.tips.hazard && seen('hazard')) P.tip('hazard', 'Attention : les <code>&lt;hr&gt;</code> et le texte <code>&lt;del&gt;</code> sont des lasers. Passe quand ils s’éteignent… ou lève le bouclier (<kbd>C</kbd>) !', 4);
    if (!s.tips.bricks && seen('brick')) P.tip('bricks', 'Un <code>&lt;table&gt;</code> ! Ses cellules sont des briques cassables.', 3);
    if (!s.tips.firewall && seen('firewall')) P.tip('firewall', 'Ce <code>&lt;form&gt;</code> est un <b>pare-feu</b> : posé dessus, mon bouclier KPS 🛡 se recharge (<kbd>C</kbd> pour l’activer).', 4);
    if (!s.tips.switch && seen('switch')) P.tip('switch', 'Une case à cocher ? C’est un <b>interrupteur</b> : touche-la pour couper les lasers ⏻', 3.4);
    if (!s.tips.chestSeen && seen('chest')) P.tip('chestSeen', 'Un <code>&lt;details&gt;</code> fermé… un <b>coffre</b> ! <kbd>E</kbd> dessus pour l’ouvrir.', 3.4);
  }

  // La caméra, c'est… le défilement de la page (ou du conteneur).
  function camera(dt) {
    const pg = P.player, V = P.view, vw = V.vw, vh = V.vh;
    const cx = pg.x + pg.w / 2, cy = pg.y + pg.h / 2;
    let tx = V.sx, ty = V.sy;
    if (cy - ty < vh * 0.38) ty = cy - vh * 0.38; else if (cy - ty > vh * 0.6) ty = cy - vh * 0.6;
    if (cx - tx < vw * 0.3) tx = cx - vw * 0.3; else if (cx - tx > vw * 0.7) tx = cx - vw * 0.7;
    const k = Math.min(1, dt * 7);
    const nx = V.sx + (tx - V.sx) * k, ny = V.sy + (ty - V.sy) * k;
    if (Math.abs(nx - V.sx) >= 0.5 || Math.abs(ny - V.sy) >= 0.5) V.scrollTo(nx, ny);
  }

  function render() {
    const s = P.state, pg = P.player, u = P.ui, V = P.view;
    if (!pg || !u) return;
    const ox = V.ox - V.sx, oy = V.oy - V.sy, W = innerWidth;
    place(pg.el, pg.x + ox, (pg.slide ? pg.y - (P.cfg.h - P.cfg.slideH) : pg.y) + oy);
    const cl = pg.el.classList;
    cl.toggle('face-left', pg.face < 0);
    cl.toggle('has-shield', !!s.shieldOn);
    cl.toggle('is-surprised', s.surpriseT > 0 || (!pg.ground && !pg.climb && !pg.dive && pg.vy > 760));
    cl.toggle('is-sleep', s.idleT > 8 && !!pg.ground && !s.won && !s.tour && pg.anim === 'idle');
    u.shieldRow.classList.toggle('on', !!s.shieldOn);
    for (const e of s.enemies) if (e.alive) place(e.el, e.x + ox, e.y + oy);
    for (const f of s.frags) if (!f.taken) place(f.el, f.x + ox, f.y + oy);
    for (const f of s.fish) if (!f.taken) place(f.el, f.x + ox, f.y + oy);
    for (const b of s.snow) place(b.el, b.x + ox, b.y + oy);
    for (const p of s.parts) place(p.el, p.x + ox, p.y + oy);
    for (const p of s.pops) { place(p.el, p.x + ox, p.y + oy); p.el.style.opacity = Math.min(1, p.life / 0.5); }
    for (const b of s.bullets) place(b.el, b.x + ox, b.y + oy);
    for (const b of s.bridges) place(b.el, b.x + ox, b.y + oy);
    if (s.boss && !s.boss.dead) place(s.boss.el, s.boss.x + ox, s.boss.y + oy);
    if (P.term) place(P.term.el, P.term.x + ox, P.term.y + oy);
    if (s.cpFlag && s.checkpoint) {
      const it = P.world.byEl.get(s.checkpoint.el);
      if (it) place(s.cpFlag, it.x + s.checkpoint.fx + pg.w + 2 + ox, it.y - 26 + oy);
    }
    if (u.bubble.classList.contains('show')) {
      const px = pg.x + ox, py = pg.y + oy, bw = s.bw || 200, bh = s.bh || 40;
      const bx = P.clamp(px - 24, 8, W - bw - 8);
      let by = py - bh - 14, below = false;
      if (by < 8) { by = py + pg.h + 14; below = true; }
      u.bubble.classList.toggle('below', below);
      u.bubble.style.setProperty('--tail', P.clamp(px + pg.w / 2 - bx - 6, 10, bw - 22) + 'px');
      place(u.bubble, bx, by);
    }
    const h = s.hint;
    if (h && !s.termFocus) {
      if (u.hint.textContent !== h.label) u.hint.textContent = h.label;
      u.hint.style.display = 'block';
      place(u.hint, h.x + ox, h.y + oy - 26);
    } else u.hint.style.display = 'none';
    renderArrows(ox, oy);
    if (s.vision) renderVision(ox, oy);
  }

  // Flèches au bord de l'écran vers les fragments hors champ (et vers le terminal / le boss).
  function renderArrows(ox, oy) {
    const s = P.state, V = P.view, W = innerWidth;
    const top = V.oy + 10, bottom = V.oy + V.vh - 72;
    for (const f of s.frags) {
      if (!f.arrow) { f.arrow = P.$('div', 'pg-arrow'); P.root.appendChild(f.arrow); }
      const off = !f.taken && (f.y + f.h < V.sy || f.y > V.sy + V.vh);
      f.arrow.style.display = off ? 'block' : 'none';
      if (!off) continue;
      const up = f.y < V.sy;
      f.arrow.textContent = (up ? '▲' : '▼') + ' ⚑' + (f.inChest ? ' (coffre)' : '');
      place(f.arrow, P.clamp(f.x + ox, 8, W - (up ? 300 : 110)), up ? top : bottom);
    }
    const t = P.term, ta = P.ui.termArrow;
    const goal = s.frags.length > 0 && s.frags.every((f) => f.taken);
    const offT = !!t && goal && t.y > V.sy + V.vh;
    ta.style.display = offT ? 'block' : 'none';
    if (offT) {
      const label = s.boss && !s.boss.dead ? '▼ kernel_panic.exe' : '▼ terminal';
      if (ta.textContent !== label) ta.textContent = label;
      place(ta, P.clamp(t.x + t.w / 2 + ox - 60, 8, W - 170), bottom);
    }
  }

  // Vision DOM : affiche la « vraie nature » de chaque balise.
  function renderVision(ox, oy) {
    const s = P.state, V = P.view;
    let k = 0;
    for (const it of P.world.items) {
      if (k >= 300) break;
      if (it.gone || it.y + it.h < V.sy - 40 || it.y > V.sy + V.vh + 40 || it.x > V.sx + V.vw || it.x + it.w < V.sx) continue;
      let el = s.xray[k];
      if (!el) { el = P.$('div', 'pg-xray'); P.root.insertBefore(el, P.root.firstChild); s.xray.push(el); }
      const label = (it.role === 'bridge' ? 'texte surligné' : '<' + P.tag(it.el) + (it.el.type && it.role !== 'ice' && it.role !== 'spring' ? ' type=' + it.el.type : '') + '>') + ' ' + P.ROLE_NAMES[it.role];
      if (el.dataset.role !== it.role) el.dataset.role = it.role;
      if (el.dataset.label !== label) el.dataset.label = label;
      el.style.display = 'block';
      el.style.width = it.w + 'px';
      el.style.height = it.h + 'px';
      place(el, it.x + ox, it.y + oy);
      k++;
    }
    for (let i = k; i < s.xray.length; i++) s.xray[i].style.display = 'none';
  }

  /* ---------- Visite guidée (pour le jury) : Pingu présente chaque détournement ---------- */
  const TOUR = [
    ['checkpoint', 'Les titres <code>&lt;h1&gt;</code>…<code>&lt;h3&gt;</code> sont des <b>checkpoints</b> : Pingu y sauvegarde sa progression.'],
    ['platform', 'Paragraphes, sections, <code>&lt;div&gt;</code> avec du texte… deviennent des <b>plateformes</b>, traversables par-dessous.'],
    ['ladder', 'Les listes <code>&lt;ul&gt;</code> / <code>&lt;ol&gt;</code> sont des <b>échelles</b> : chaque <code>&lt;li&gt;</code> est un barreau.'],
    ['portal', 'Les ancres <code>&lt;a href="#…"&gt;</code> sont des <b>portails</b> qui téléportent vers leur cible.'],
    ['spring', 'Les <code>&lt;button&gt;</code> sont des <b>trampolines</b> (le bouton s’écrase sous Pingu).'],
    ['ice', 'Les champs <code>&lt;input&gt;</code>, <code>&lt;textarea&gt;</code> et <code>&lt;select&gt;</code> sont de la <b>glace</b>.'],
    ['wall', 'Images et SVG sont des <b>murs</b> solides.'],
    ['brick', 'Les cellules <code>&lt;td&gt;</code> d’un tableau sont des <b>briques</b> : coup de tête, plongeon ou boule de neige.'],
    ['hazard', 'Les <code>&lt;hr&gt;</code> et le texte barré <code>&lt;del&gt;</code> sont des <b>lasers</b> clignotants.'],
    ['switch', 'Une case <code>&lt;input type="checkbox"&gt;</code> est un <b>interrupteur</b> : elle se coche pour de vrai et coupe les lasers.'],
    ['lift', 'Un curseur <code>&lt;input type="range"&gt;</code> est un <b>ascenseur</b> : il monte pour de vrai et sa valeur suit l’altitude.'],
    ['chest', 'Un <code>&lt;details&gt;</code> est un <b>coffre</b> : <kbd>E</kbd> l’ouvre (attribut <code>open</code>) et révèle un fragment.'],
    ['firewall', 'Un <code>&lt;form&gt;</code> est un <b>pare-feu</b> : il recharge le <b>bouclier KPS</b> (<kbd>C</kbd>), la protection de Pingu.'],
    ['enemy', 'Les <b>mots corrompus</b> sont de vrais mots arrachés au texte : battus, ils retournent dans leur phrase.'],
    ['terminal', 'Le <b>terminal</b> est un vrai <code>&lt;form&gt;</code> : on peut y taper des commandes (<code>help</code>), et Pingu y soumet le drapeau.'],
    ['select', 'Dernier secret : <b>surligne du texte</b> à la souris, il devient un pont de glace 🧊. À toi de jouer !'],
  ];

  P.startTour = function () {
    const s = P.state, W = P.world;
    const steps = [];
    for (const [key, text] of TOUR) {
      let target = null;
      if (key === 'enemy') { const e = s.enemies.find((x) => x.alive); if (e) target = { x: e.x, y: e.y + e.h, w: e.w, h: 0, ref: e }; }
      else if (key === 'terminal') target = P.term && P.term.item;
      else if (key === 'select') target = (s.spawn.el && W.byEl.get(s.spawn.el)) || null;
      else {
        // De préférence un élément avec de la place au-dessus (Pingu s'y pose) et pas collé au bord de la page.
        const all = W.items.filter((it) => it.role === key && !it.gone && it.w >= 12).sort((a, b) => a.y - b.y || a.x - b.x);
        target = all.find((it) => it.y >= P.cfg.h + 40) || all[0] || null;
      }
      if (target) steps.push({ key, text, target });
    }
    s.tour = { steps, i: -1, t: 0, focus: null };
    P.toggleVision(true);
    tourGo(0);
  };

  function tourGo(i) {
    const s = P.state, T = s.tour, pg = P.player;
    if (!T) return;
    if (i >= T.steps.length) { P.endTour(); return; }
    i = Math.max(0, i);
    T.i = i;
    T.t = 6;
    const st = T.steps[i], it = st.target;
    if (T.focus) { if (T.focus.classList.contains('pg-focus')) T.focus.classList.remove('pg-focus'); else P.unpoke(T.focus); }
    T.focus = null;
    const el = st.key === 'enemy' ? st.target.ref.el : it.el;
    if (el) {
      if (el.closest('.pingu-ui')) el.classList.add('pg-focus'); else P.addClass(el, 'pingu-focus');
      T.focus = el;
    }
    const tx = st.key === 'enemy' ? it.x - 46 : it.x + Math.min(16, Math.max(0, it.w - pg.w) / 2);
    Object.assign(pg, { x: P.clamp(tx, 0, P.world.docW - pg.w), y: Math.max(0, it.y - pg.h - 1), vx: 0, vy: 0, climb: null, ground: null, dive: false });
    if (pg.slide) P.setSlide(pg, false);
    P.setAnim(pg, 'idle');
    pg.el.classList.remove('is-unwarp');
    void pg.el.offsetWidth;
    pg.el.classList.add('is-unwarp');
    P.sfx('portal');
    P.say('<b>Visite ' + (i + 1) + '/' + T.steps.length + '</b> · ' + st.text + '<br><small>Espace / → : suivant · ← : précédent · Échap : jouer</small>', 99);
  }

  function updateTour(dt) {
    const s = P.state, T = s.tour, H = P.input.hit;
    T.t -= dt;
    if (H.left) tourGo(T.i - 1);
    else if (T.t <= 0 || H.jump || H.right || H.act) tourGo(T.i + 1);
  }

  P.endTour = function () {
    const s = P.state, T = s.tour;
    if (!T) return;
    if (T.focus) { T.focus.classList.remove('pg-focus'); P.unpoke(T.focus); }
    s.tour = null;
    P.toggleVision(false);
    s.checkpoint = s.spawn;
    P.respawn(false);
    P.player.el.classList.remove('is-unwarp');
    P.say('Fin de la visite ! À toi de jouer : trouve les ' + s.frags.length + ' fragments ⚑', 3.2);
  };

  P.ready = true;
})();
