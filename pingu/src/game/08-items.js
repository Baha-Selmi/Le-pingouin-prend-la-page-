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
