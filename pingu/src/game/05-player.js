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
