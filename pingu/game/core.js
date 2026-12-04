/* ===== core.js : configuration, utilitaires, sons et musique =====
   Modules chargés dans l'ordre par pingu/pingu.js : core, input, view, world, player, life, enemies, items, ui, game. */
(function () {
  'use strict';
  const P = window.PinguKPS;
  if (!P || !P.pinguHTML) throw new Error('Pingu : inclure pingu/pingu.js, qui charge ce fichier.');

  /* ---------- Configuration (surchargeable via window.PinguKPSConfig) ---------- */
  P.cfg = Object.assign({
    gravity: 2000, maxFall: 1150,
    walkAccel: 2400, walkMax: 250, airControl: 0.7,
    groundFriction: 2000, iceFriction: 160,
    jumpV: 720, flapV: 580, springV: 1180, stompV: 560, diveV: 950,
    climbV: 190, slideBoost: 140,
    w: 34, h: 44, slideH: 26,
    invuln: 1.5, maxHp: 3,
    enemies: 5, fish: 10,
    letters: 'PINGU',      // les lettres à retrouver dans la page
    stealWords: true,      // mots arrachés au texte (désactivé d'office si un framework JS est détecté)
    boss: true,            // un boss pirate le titre quand toutes les lettres sont trouvées
    bossType: 'glitch',    // 'glitch' (3 PV), 'spam' (SPAM-BOT, 4 PV) ou 'null' (NULL, 5 PV)
    bossHp: 0,             // 0 = selon le boss
    secrets: 1,            // disquettes rétro cachées dans la page
    level: null,           // { n, of, name, next, par… } : la page est un niveau d'une campagne
    bridges: true,         // texte surligné = pont de glace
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
    collect: () => { tone(880, 880, 0.08, 'square', 0.04); tone(1320, 1320, 0.16, 'square', 0.04, 0.08); },
    fish: () => { tone(660, 660, 0.07, 'triangle', 0.07); tone(990, 990, 0.12, 'triangle', 0.07, 0.07); },
    hurt: () => tone(220, 70, 0.3, 'sawtooth', 0.05),
    portal: () => tone(260, 1300, 0.3, 'sine', 0.08),
    brick: () => tone(160, 60, 0.09, 'square', 0.06),
    restore: () => { tone(523, 523, 0.07, 'triangle', 0.06); tone(784, 784, 0.12, 'triangle', 0.06, 0.07); },
    deny: () => { tone(150, 150, 0.12, 'square', 0.05); tone(110, 110, 0.18, 'square', 0.05, 0.13); },
    checkpoint: () => { tone(587, 587, 0.08, 'triangle', 0.06); tone(880, 880, 0.14, 'triangle', 0.06, 0.08); },
    bravo: () => [784, 988, 1175].forEach((f, i) => tone(f, f, 0.09, 'square', 0.04, i * 0.07)),
    chest: () => { tone(392, 392, 0.08, 'square', 0.04); tone(523, 523, 0.08, 'square', 0.04, 0.08); tone(784, 784, 0.16, 'square', 0.04, 0.16); },
    click: () => tone(1800, 1200, 0.04, 'square', 0.04),
    bridge: () => tone(1200, 2400, 0.18, 'sine', 0.05),
    save: () => tone(400, 1600, 0.05, 'square', 0.015),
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
