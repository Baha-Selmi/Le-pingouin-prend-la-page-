/* ===== life.js : dégâts, checkpoints, effets, briques ===== */
(function () {
  'use strict';
  const P = window.PinguKPS;

  /* ---------- Dégâts, mort, checkpoints ---------- */
  P.hurt = function (pg, srcX) {
    const s = P.state;
    if (pg.invuln > 0 || pg.shield > 0 || pg.dead || pg.warp > 0 || s.won || s.demo) return;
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
    else P.say(['Aïe !', 'Ouille !', 'Ça pique !', 'Hé, doucement !'][Math.floor(Math.random() * 4)], 1.4);
  };

  P.die = function (pg) {
    if (pg.slide) P.setSlide(pg, false);
    Object.assign(pg, { dead: 1.3, vy: -520, vx: 0, climb: null, dive: false });
    P.state.deaths++;
    pg.el.classList.add('is-dead');
    P.burst(pg.x + pg.w / 2, pg.y + pg.h / 2, '#ff2d55', 10);
    P.say('Pingu a la tête qui tourne… 💫', 1.6);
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
      P.say('Hop, on repart du dernier drapeau ! ♥♥♥', 2);
    }
    P.updateHUD();
  };

  P.setCheckpoint = function (it, pg) {
    const s = P.state;
    if (s.checkpoint && s.checkpoint.el === it.el) return;
    s.checkpoint = { el: it.el, fx: P.clamp(pg.x - it.x, 0, Math.max(0, it.w - pg.w)), x: pg.x, y: it.y - pg.h - 1 };
    if (!s.cpFlag) { s.cpFlag = P.$('div', 'pg-cp'); P.root.appendChild(s.cpFlag); }
    P.sfx('checkpoint');
    P.tip('checkpoint', 'Drapeau ! Les titres <code>&lt;' + P.tag(it.el) + '&gt;</code> gardent ma progression.');
  };

  /* ---------- Classes posées sur les éléments de la page (toujours retirées ensuite) ---------- */
  const OURS = ['pingu-land', 'pingu-boing', 'pingu-stolen', 'pingu-focus', 'pingu-used', 'pingu-erasing'];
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
    s.stats.bricks++;
    P.addScore(20, it.x + it.w / 2, it.y);
    if (Math.random() < 0.35) P.addFish({ fixed: true, x: it.x + it.w / 2 - 12, y: it.y + it.h / 2 - 11 });
    P.tip('brick', 'Crac ! Les cases <code>&lt;td&gt;</code> d’un tableau sont des briques : coup de tête ou plongeon.');
  };

  P.bump = function (it) {
    if (it.role === 'brick') P.breakBrick(it);
    else { P.poke(it.el, 'pingu-land'); P.sfx('stomp'); }
  };
})();
