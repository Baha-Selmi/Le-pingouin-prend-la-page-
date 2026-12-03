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
