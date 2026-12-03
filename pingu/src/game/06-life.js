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
