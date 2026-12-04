/* ===== items.js : lettres, disquettes secrètes, poissons, boucliers, coffres, cases bonus, ascenseurs, ponts de glace ===== */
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

  /* ---------- Les lettres P I N G U, éparpillées dans la page ---------- */
  P.spawnLetters = function (minY) {
    const W = P.world, s = P.state, list = Array.from(P.cfg.letters);
    const plats = W.items.filter((it) => P.STANDABLE.has(it.role) && it.role !== 'disk' && it.role !== 'lift' && it.w >= 70 && it.y > minY && it.y < W.docH - 40);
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
      const el = P.$('div', 'pg-letter', '<b>' + P.esc(txt) + '</b>');
      P.root.appendChild(el);
      const f = { el, idx: i, txt, anchor: p ? p.it.el : null, fx: p ? p.fx : 0.5, w: el.offsetWidth || 60, h: el.offsetHeight || 24, taken: false };
      f.x = P.rand(40, Math.max(60, W.docW - 120)); f.y = W.docH - f.h - 30; // repli : au sol
      P.placeAnchored(f, 14);
      s.letters.push(f);
    });
    // Une lettre est cachée dans un coffre <details> fermé, s'il y en a un.
    const chest = W.items.find((it) => it.role === 'chest' && it.y > minY && it.el.parentElement && !it.el.parentElement.open);
    if (chest && s.letters.length) {
      const f = s.letters.slice().sort((a, b) => Math.abs(a.y - chest.y) - Math.abs(b.y - chest.y))[0];
      Object.assign(f, { chest: chest.el.parentElement, inChest: true, anchor: chest.el, fx: 0.5 });
      f.el.classList.add('in-chest');
      P.placeAnchored(f, 14);
    }
  };

  function collectLetter(f) {
    const s = P.state;
    f.taken = true;
    f.el.classList.add('got');
    setTimeout(() => f.el.remove(), 450);
    P.sfx('collect');
    P.addScore(100, f.x + f.w / 2, f.y);
    P.burst(f.x + f.w / 2, f.y + f.h / 2, ['#6ff0ff', '#ffffff', '#ff4fd8'], 10);
    s.splits.push(s.time);
    const got = s.letters.filter((x) => x.taken).length, n = s.letters.length;
    if (got === n) {
      if (P.cfg.boss && !s.demo) {
        s.bossT = 1.4;
        if (P.disk) P.disk.out.textContent = P.bossName() + ' bloque la sauvegarde !';
        P.say('<b>' + P.esc(P.cfg.letters) + '</b> ! Toutes les lettres sont là ! Mais… quelque chose bouge au fond de la page ⬇', 3.5);
      } else {
        P.say('<b>' + P.esc(P.cfg.letters) + '</b> ! Direction la <b>borne Nuage ☁</b> tout en bas ⬇', 4.5);
        if (P.disk) { P.disk.el.classList.add('ready'); P.disk.out.textContent = 'Prêt ! Viens ici, Pingu ☁'; }
      }
    } else P.say('Lettre <b>' + P.esc(f.txt) + '</b> trouvée ! ' + P.lettersString() + '', 2.4);
    P.updateHUD();
  }

  /* ---------- Disquettes rétro : un secret par page (500 points et une étoile) ----------
     Posée sur un élément marqué data-pingu-secret, sinon sur un bloc à l'écart. Presque invisible de loin. */
  const FLOPPY = P.pixelArt([
    'kkkkkkkkkkk.',
    'kppsssssppkk',
    'kppsKssssppk',
    'kppsKssssppk',
    'kppppppppppk',
    'kppppppppppk',
    'kpwwwwwwwwpk',
    'kpwccccccwpk',
    'kpwwwwwwwwpk',
    'kpwccccwwwpk',
    'kpwwwwwwwwpk',
    'kkkkkkkkkkkk',
  ], { k: '#0d0a2e', p: '#ff4fd8', s: '#c9d6ff', K: '#4b3fb3', w: '#eef0ff', c: '#4b3fb3' });
  const SECRET_TXT = [
    'Une disquette 3½ pouces : 1,44 Mo. En 2046, ça tient dans un pixel !',
    'Étiquette : « mon_site_2006.html ». Une vraie pièce de musée !',
    'Étiquette : « sauvegarde_finale.zip ». Pingu la garde précieusement.',
  ];
  P.spawnSecrets = function (minY) {
    const s = P.state, W = P.world, n = P.cfg.secrets | 0;
    if (n <= 0 || s.demo) return;
    const used = new Set(s.letters.map((f) => f.anchor).concat(s.fish.map((f) => f.anchor)));
    const marked = Array.from(P.view.root().querySelectorAll('[data-pingu-secret]')).map((el) => W.byEl.get(el)).filter(Boolean);
    const plats = P.shuffle(W.items.filter((it) => P.STANDABLE.has(it.role) && !['disk', 'lift', 'ladder', 'conveyor'].includes(it.role) && it.w >= 50 && it.y > minY && it.y < W.docH - 200 && !used.has(it.el)))
      .sort((a, b) => (b.x + b.w > W.docW * 0.7) - (a.x + a.w > W.docW * 0.7)); // de préférence tout à droite, loin du chemin
    for (const it of marked.concat(plats)) {
      if (s.secrets.length >= n) break;
      if (s.secrets.some((d) => d.anchor === it.el)) continue;
      const fx = P.freeSpot(it);
      if (fx < 0) continue;
      const el = P.$('div', 'pg-secret', '<span>' + FLOPPY + '</span>');
      P.root.appendChild(el);
      const d = { el, anchor: it.el, fx, w: 24, h: 24, x: 0, y: 0, taken: false };
      P.placeAnchored(d, 8);
      s.secrets.push(d);
    }
    P.updateHUD();
  };
  function takeSecret(d) {
    const s = P.state, L = P.cfg.level;
    d.taken = true;
    d.el.classList.add('got');
    setTimeout(() => d.el.remove(), 450);
    P.sfx('chest');
    P.addScore(500, d.x + d.w / 2, d.y);
    P.burst(d.x + d.w / 2, d.y + d.h / 2, ['#ffd84f', '#ff4fd8', '#ffffff'], 14);
    P.say('💾 <b>Disquette rétro trouvée !</b> ' + SECRET_TXT[(((L && L.n) || 1) - 1) % SECRET_TXT.length] + ' <b>+500</b>', 3.6);
    P.updateHUD();
  }

  /* ---------- Boucliers : le texte surligné <mark> rend Pingu invincible quelques secondes ---------- */
  P.updateShields = function (pg) {
    const s = P.state;
    if (pg.dead || pg.warp > 0 || s.demo) return;
    for (const it of P.near(pg.y - 8, pg.y + pg.h + 8)) {
      if (it.role !== 'shield' || s.shieldUsed.has(it.el) || !P.overlap(pg, it, -2)) continue;
      s.shieldUsed.add(it.el);
      P.addClass(it.el, 'pingu-used');
      pg.shield = 6;
      pg.el.classList.add('is-shield');
      pg.el.classList.remove('is-shield-end');
      s.stats.shields++;
      P.sfx('collect');
      P.burst(it.x + it.w / 2, it.y + it.h / 2, ['#ffd84f', '#fff27a'], 8);
      P.say('Bouclier <code>&lt;mark&gt;</code> ! Pingu est invincible pendant 6 secondes ✨', 2.4);
      return;
    }
  };

  /* ---------- Poissons : des points, et un cœur si Pingu est blessé ---------- */
  const FISH = P.pixelArt([
    '...####...#.',
    '.##cccc#.#t#',
    '#cKccccc#tt#',
    '#cccccccctt#',
    '#bbbbbbb#tt#',
    '.##bbbb#.#t#',
    '...####...#.',
  ], { '#': '#17134a', c: '#6ff0ff', b: '#c4fbff', K: '#0d0a2e', t: '#ff4fd8' });
  P.addFish = function (o) {
    const el = P.$('div', 'pg-fish', '<span>' + FISH + '</span>');
    P.root.appendChild(el);
    const f = Object.assign({ el, w: 24, h: 22, x: 0, y: 0, taken: false }, o);
    P.placeAnchored(f, 10);
    P.state.fish.push(f);
  };

  P.spawnFish = function (minY) {
    const used = new Set(P.state.letters.map((f) => f.anchor));
    const plats = P.shuffle(P.world.items.filter((it) => P.STANDABLE.has(it.role) && it.role !== 'disk' && it.role !== 'lift' && it.w >= 60 && it.y > minY + 150 && !used.has(it.el)));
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
    s.stats.fish++;
    P.addScore(10, f.x + f.w / 2, f.y);
    if (s.hp < P.cfg.maxHp) { s.hp++; P.say('Miam ! +1 ♥', 1.4); P.updateHUD(); }
    else P.tip('fish', 'Miam ! Les poissons 🐟 donnent des points et soignent Pingu.', 2);
  }

  P.updatePickups = function (pg) {
    if (pg.dead) return;
    for (const f of P.state.letters) {
      if (f.taken) continue;
      P.placeAnchored(f, 14);
      if (!f.inChest && !P.state.demo && P.overlap(pg, f, 2)) collectLetter(f);
    }
    for (const f of P.state.fish) {
      if (f.taken) continue;
      P.placeAnchored(f, 10);
      if (P.overlap(pg, f, 2)) eatFish(f);
    }
    for (const d of P.state.secrets) {
      if (d.taken) continue;
      P.placeAnchored(d, 8);
      d.el.classList.toggle('near', Math.abs(d.x - pg.x) < 260 && Math.abs(d.y - pg.y) < 200);
      if (P.overlap(pg, d, 2)) takeSecret(d);
    }
  };

  /* ---------- Coffres : <details> / <summary> ---------- */
  P.openChest = function (it) {
    const s = P.state, det = it.el.parentElement;
    if (!det || P.tag(det) !== 'details' || det.open) return;
    P.save(det, 'open');
    det.open = true;
    s.stats.chests++;
    P.sfx('chest');
    P.poke(it.el, 'pingu-boing');
    P.scan(false); // la page vient de changer de forme
    const hidden = s.letters.filter((f) => f.chest === det && f.inChest);
    if (!hidden.length) { P.say('Coffre <code>&lt;details&gt;</code> ouvert !', 1.8); return; }
    // La lettre se pose sur le premier bloc révélé à l'intérieur du coffre.
    const inside = P.world.items.filter((o) => o.el !== it.el && det.contains(o.el) && P.STANDABLE.has(o.role) && o.w >= 50).sort((a, b) => a.y - b.y)[0];
    hidden.forEach((f) => {
      f.inChest = false;
      f.el.classList.remove('in-chest');
      f.el.classList.add('pop');
      if (inside) { f.anchor = inside.el; const fx = P.freeSpot(inside); f.fx = fx >= 0 ? fx : 0.5; }
      P.placeAnchored(f, 14);
    });
    P.addScore(150, it.x + it.w / 2, it.y);
    P.say('Le coffre s’ouvre… une lettre était cachée dedans !', 2.6);
  };

  /* ---------- Cases bonus : <input type="checkbox"> et <input type="radio"> ----------
     Pingu coche la case pour de vrai (restaurée à la fin) et des poissons en jaillissent. */
  function radioGroup(el) {
    if (!el.name) return [el];
    const list = el.form ? el.form.elements[el.name] : document.getElementsByName(el.name);
    return list && list.length !== undefined ? Array.from(list) : [el];
  }
  function flipSwitch(it) {
    const s = P.state, el = it.el;
    s.switched.add(el);
    if (el.type === 'radio') radioGroup(el).forEach((r) => P.save(r, '.checked'));
    else P.save(el, '.checked');
    el.checked = el.type === 'radio' ? true : !el.checked;
    P.sfx('click');
    P.poke(el, 'pingu-boing');
    for (let i = 0; i < 3; i++) P.addFish({ fixed: true, x: it.x + it.w / 2 - 12 + (i - 1) * 34, y: it.y - 46 - (i % 2) * 18 });
    P.addScore(30, it.x + it.w / 2, it.y);
    P.say('Case cochée : pluie de poissons 🐟🐟🐟 !', 2);
  }
  P.updateSwitches = function (pg) {
    if (pg.dead || pg.warp > 0) return;
    for (const it of P.near(pg.y - 12, pg.y + pg.h + 12)) {
      if (it.role !== 'switch' || P.state.switched.has(it.el)) continue;
      if (P.overlap(pg, { x: it.x - 8, y: it.y - 10, w: it.w + 16, h: it.h + 14 })) { flipSwitch(it); return; }
    }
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
    s.stats.bridges++;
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
})();
