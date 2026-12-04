/* ===== enemies.js : mots échappés et les trois boss de la campagne (GLITCH, SPAM-BOT, NULL) ===== */
(function () {
  'use strict';
  const P = window.PinguKPS;

  /* ---------- Mots échappés : de vrais mots arrachés au texte de la page ---------- */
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
      if (pg.slide || pg.dive || pg.shield > 0) P.defeatEnemy(e);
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
    P.state.stats.stomps++;
    if (!silent) {
      P.addScore(100, e.x + e.w / 2, e.y);
      P.sfx('restore');
      P.burst(e.x + e.w / 2, e.y + e.h / 2, '#5dff9a', 8);
      P.tip('restore', e.hole ? 'Le mot retourne à sa place dans sa phrase !' : 'Mot remis à sa place !');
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

  /* ---------- Les trois boss de la campagne : GLITCH, SPAM-BOT et NULL ----------
     Quand les lettres sont trouvées, le boss pirate le <h1> de la page lettre par lettre et bloque la borne Nuage.
     Règle commune : il clignote AVANT chaque attaque (télégraphe) et n'est vulnérable qu'APRÈS avoir plongé,
     quand il reste étourdi au sol. Un saut sur la tête (ou un plongeon, une glissade) le touche alors.
     Sa vie est une vraie <progress>. Il accélère quand il est presque battu ; le mode Banquise le ralentit. */
  const VIRUS = P.pixelArt([
    '..p...p...p..',
    '...p..p..p...',
    '...ppppppp...',
    '..pmmmmmmmp..',
    'pppmWWmWWmppp',
    '..pmWKmKWmp..',
    '..pmmmmmmmp..',
    'pppmzzzzzmppp',
    '..pmmmmmmmp..',
    '...ppppppp...',
    '..p...p...p..',
  ], { p: '#ff4fd8', m: '#7a2dbd', W: '#ffffff', K: '#0d0a2e', z: '#6ff0ff' });
  const SPAMBOT = P.pixelArt([
    '..g.......g..',
    '..d.......d..',
    'ddddddddddddd',
    'dVlllllllllVd',
    'dlVlWKlWKlVld',
    'dllVlllllVlld',
    'dlllVlllVllld',
    'dllllVlVlllld',
    'dlllllVllllld',
    'ddddddddddddd',
    '.pp.......pp.',
  ], { g: '#5dff9a', d: '#4b3fb3', l: '#eef0ff', V: '#ff4fd8', W: '#6ff0ff', K: '#0d0a2e', p: '#ff4fd8' });
  const NULLFACE = P.pixelArt([
    '..kkkkkkkkk..',
    '.kVVVVVVVVVk.',
    'kVVVVVVVVVVVk',
    'kVVVcccccVVVk',
    'kVVcVVVVVcVVk',
    'kVVcVVWVVcVVk',
    'kVVcVVVVVcVVk',
    'kVVVcccccVVVk',
    'kVVVVVVVVVVVk',
    '.kVVVVVVVVVk.',
    '..k.k.k.k.k..',
  ], { k: '#6ff0ff', V: '#0d0a2e', c: '#ff4fd8', W: '#ffffff' });

  const BOSSES = {
    glitch: {
      name: 'GLITCH', label: 'GLITCH.VIRUS', hp: 3, face: VIRUS, every: [2, 1.6], speed: 170, spread: 0, swoopEvery: 3,
      intro: 'Alerte&nbsp;! <b>GLITCH</b>, le virus de 2046, a piraté le titre de la page&nbsp;! Quand il clignote, il attaque. Saute-lui sur la tête <b>après</b> son plongeon.',
      outro: '<b>GLITCH</b> est effacé&nbsp;! Le titre retourne à sa place.',
    },
    spam: {
      name: 'SPAM-BOT', label: 'SPAM.BOT', hp: 4, face: SPAMBOT, every: [2.1, 1.7], speed: 185, spread: 0.3, swoopEvery: 3, special: 'popup',
      intro: 'Alerte&nbsp;! <b>SPAM-BOT</b> inonde la galerie de <b>pop-ups</b>&nbsp;! Évite-les quand ils tombent… posés, ce sont de bonnes plateformes.',
      outro: '<b>SPAM-BOT</b> est désabonné pour toujours&nbsp;! Les pop-ups se ferment.',
    },
    null: {
      name: 'NULL', label: 'NULL.IA', hp: 5, face: NULLFACE, every: [1.9, 1.4], speed: 205, spread: 0.14, swoopEvery: 3, special: 'erase', phase2: true,
      intro: 'Le Noyau vacille… <b>NULL</b>, l’IA qui veut tout effacer, sort de l’ombre&nbsp;! Les blocs qui <b>clignotent</b> vont disparaître&nbsp;: saute ailleurs&nbsp;!',
      outro: '<b>NULL</b> est vaincue&nbsp;! Rien ne sera effacé&nbsp;: le Web de 2046 est sauf.',
    },
  };
  P.BOSSES = BOSSES;
  P.bossInfo = () => BOSSES[P.cfg.bossType] || BOSSES.glitch;
  P.bossName = () => P.bossInfo().name;
  // Banquise (5 cœurs) : boss ralenti. Tempête solaire (1 cœur) : un peu plus vif.
  const difficulty = () => (P.cfg.maxHp >= 5 ? 0.78 : P.cfg.maxHp <= 1 ? 1.12 : 1);

  P.spawnBoss = function () {
    const s = P.state, t = P.disk, K = P.bossInfo();
    if (!P.cfg.boss || s.boss || !t || s.won) return;
    let h1 = P.view.root().querySelector('h1');
    if (h1 && (h1.closest('.pingu-ui') || P.isHidden(h1))) h1 = null;
    let text = h1 ? h1.textContent.replace(/\s+/g, ' ').trim() : '';
    if (!text) text = 'Kernel panic';
    if (text.length > 16) { const cut = text.lastIndexOf(' ', 16); text = text.slice(0, cut > 5 ? cut : 14); }
    const letters = Array.from(text.toUpperCase());
    if (h1) P.addClass(h1, 'pingu-stolen');
    const hp = P.cfg.bossHp > 0 ? P.cfg.bossHp : K.hp;
    const el = P.$('div', 'pg-boss pg-boss-' + (BOSSES[P.cfg.bossType] ? P.cfg.bossType : 'glitch'),
      '<div class="pg-boss-bar"><span>' + K.label + '</span><progress max="' + hp + '" value="' + hp + '"></progress></div>' +
      '<span class="pg-boss-face">' + K.face + '</span>' +
      '<div class="pg-boss-word">' + letters.map((ch, i) => '<span style="--i:' + i + '">' + (ch === ' ' ? '&nbsp;' : P.esc(ch)) + '</span>').join('') + '</div>');
    P.root.appendChild(el);
    const target = P.$('div', 'pg-target', '▼');
    target.style.display = 'none';
    P.root.appendChild(target);
    const w = el.offsetWidth || 200, h = el.offsetHeight || 60;
    const b = s.boss = {
      el, target, kind: K, bar: el.querySelector('progress'), h1, letters: letters.filter((ch) => ch !== ' '),
      hp, max: hp, w, h, t: 0, mode: 'enter', modeT: 1.4, throwT: 2.2, throws: 0, hitT: 0, guardT: 0,
      dead: false, awake: false, x: 0, y: 0, homeX: 0, homeY: 0, swoopX: 0, swoopY: 0, tx: 0, ty: 0,
    };
    bossHome(b);
    b.x = b.homeX; b.y = b.homeY - 260;
    s.bullets = [];
    s.surpriseT = 1.6;
    P.sfx('boss');
    P.music.play('boss');
    P.say(K.intro, 5);
  };

  function bossHome(b) {
    const t = P.disk, W = P.world;
    b.homeX = P.clamp(t.x + t.w / 2 - b.w / 2, 10, Math.max(10, W.docW - b.w - 10));
    b.homeY = Math.max(20, t.y - 175);
  }

  // Lettres du titre volé, lancées vers Pingu (en éventail pour SPAM-BOT, par deux pour NULL).
  function shoot(b, pg, da, speed) {
    const s = P.state;
    const ch = b.letters[Math.floor(Math.random() * b.letters.length)] || '!';
    const el = P.$('div', 'pg-bullet');
    el.textContent = ch;
    P.root.appendChild(el);
    const x = b.x + b.w / 2 - 9, y = b.y + b.h - 10;
    const a = Math.atan2(pg.y + pg.h / 2 - y, pg.x + pg.w / 2 - x) + da;
    s.bullets.push({ el, x, y, w: 18, h: 22, vx: Math.cos(a) * speed, vy: Math.sin(a) * speed, life: 4 });
  }
  function attack(b, pg, sp) {
    const K = b.kind, v = (K.speed + (b.max - b.hp) * 25) * sp;
    P.sfx('throw');
    if (K.special === 'popup' && b.throws % 2 === 1) { dropPopups(b, pg); return; }
    if (K.special === 'erase') { eraseNear(pg); [-K.spread, K.spread].forEach((da) => shoot(b, pg, da, v)); return; }
    if (K.spread) [-K.spread, 0, K.spread].forEach((da) => shoot(b, pg, da, v));
    else shoot(b, pg, 0, v);
  }

  /* --- SPAM-BOT : des pop-ups tombent du ciel. En chute, ils font mal ; posés, ce sont des plateformes. --- */
  const POPUPS = ['Vous avez gagné&nbsp;! 🎁', 'Cookies&nbsp;? OUI / OUI', 'Abonnez-vous&nbsp;!', 'Offre 2046&nbsp;: −99&nbsp;%', 'Cliquez ici ✨', 'Votre Nuage est plein'];
  function dropPopups(b, pg) {
    const s = P.state, W = P.world;
    for (let i = 0; i < 2 && s.popups.length < 6; i++) {
      const el = P.$('div', 'pg-popup', '<span class="pg-popup-bar">pop-up<i>×</i></span><span class="pg-popup-txt">' + POPUPS[Math.floor(Math.random() * POPUPS.length)] + '</span>');
      P.root.appendChild(el);
      const w = el.offsetWidth || 130, h = el.offsetHeight || 50;
      const x = P.clamp(pg.x + pg.w / 2 - w / 2 + (i ? 1 : -1) * P.rand(60, 200), 4, Math.max(4, W.docW - w - 4));
      s.popups.push({ el, role: 'popup', x, y: b.y + b.h / 2, w, h, vy: 150, landed: false, life: 9, gone: false });
    }
    P.tip('popup', 'Un pop-up qui tombe fait mal… mais une fois posé, c’est une <b>plateforme</b>&nbsp;!', 3);
  }
  P.scanHooks.push((items, byEl) => {
    for (const p of P.state.popups || []) if (p.landed && !p.gone) { items.push(p); byEl.set(p.el, p); }
  });
  function updatePopups(dt, pg) {
    const s = P.state, W = P.world;
    if (!s.popups.length) return;
    s.popups = s.popups.filter((p) => {
      p.life -= dt;
      if (!p.landed) {
        const prev = p.y + p.h;
        p.y += p.vy * dt;
        p.vy = Math.min(420, p.vy + 300 * dt);
        if (!pg.dead && pg.warp <= 0 && P.overlap(pg, p, 4) && pg.y > p.y + p.h / 2) P.hurt(pg, p.x + p.w / 2);
        let land = p.y + p.h >= W.docH ? W.docH : null;
        for (const it of P.near(prev - 2, p.y + p.h + 4)) {
          if (it === p || it.gone || it.role === 'popup' || !P.STANDABLE.has(it.role)) continue;
          if (p.x + p.w <= it.x || p.x >= it.x + it.w) continue;
          if (prev <= it.y + 1 && p.y + p.h >= it.y && (land === null || it.y < land)) land = it.y;
        }
        if (land !== null) {
          p.y = land - p.h; p.landed = true;
          p.el.classList.add('landed');
          P.world.add(p);
          P.sfx('stomp');
        }
      } else if (pg.dive && P.overlap(pg, p, 2)) p.life = 0; // un plongeon ferme la fenêtre
      if (p.life < 1.4 && !p.fading) { p.fading = true; p.el.classList.add('fading'); }
      if (p.life > 0) return true;
      p.gone = true;
      P.burst(p.x + p.w / 2, p.y + p.h / 2, ['#eef0ff', '#ff4fd8'], 6);
      p.el.remove();
      return false;
    });
  }

  /* --- NULL : elle efface les blocs de la page. Le bloc visé clignote d'abord, puis disparaît quelques secondes. --- */
  const ERASABLE = ['platform', 'ice', 'spring', 'cloud', 'laser'];
  function eraseNear(pg) {
    const s = P.state;
    if (s.erasing.length >= 2) return;
    const busy = new Set(s.erasing.map((e) => e.el));
    const ok = (it) => ERASABLE.includes(it.role) && it.el && !busy.has(it.el) && !it.el.closest('.pingu-ui') &&
      it.w < 1000 && it.h < 180 && Math.abs(it.x + it.w / 2 - (pg.x + pg.w / 2)) < 520 && Math.abs(it.y - pg.y) < 360;
    const cands = P.world.items.filter(ok).sort((a, b) => Math.abs(a.y - pg.y - pg.h) - Math.abs(b.y - pg.y - pg.h));
    if (!cands.length) return;
    const it = cands[Math.floor(Math.random() * Math.min(3, cands.length))];
    s.erasing.push({ el: it.el, t: 0.9, back: 0, prev: '' });
    P.addClass(it.el, 'pingu-erasing');
  }
  function updateErasing(dt) {
    const s = P.state;
    if (!s.erasing.length) return;
    s.erasing = s.erasing.filter((e) => {
      if (e.t > 0) {
        e.t -= dt;
        if (e.t <= 0) { // disparition : le bloc n'existe plus pour le jeu
          P.save(e.el, 'style');
          e.prev = e.el.style.visibility;
          e.el.style.visibility = 'hidden';
          e.el.classList.remove('pingu-erasing');
          s.erased.add(e.el);
          e.back = 3.6;
          P.scan(false);
          P.sfx('deny');
        }
        return true;
      }
      e.back -= dt;
      if (e.back > 0) return true;
      restoreErased(e);
      P.scan(false);
      return false;
    });
  }
  function restoreErased(e) {
    const s = P.state;
    P.unpoke(e.el);
    if (s.erased.has(e.el)) { e.el.style.visibility = e.prev; s.erased.delete(e.el); P.poke(e.el, 'pingu-land'); }
  }

  P.hitBoss = function (n) {
    const b = P.state.boss;
    if (!b || b.dead || b.hitT > 0 || b.mode === 'enter') return false;
    const was = b.hp;
    b.hp = Math.max(0, b.hp - n);
    b.hitT = 0.8;
    b.bar.value = b.hp;
    b.mode = 'float'; // touché : il remonte
    b.target.style.display = 'none';
    P.sfx('bossHit');
    P.burst(b.x + b.w / 2, b.y + b.h / 2, ['#ff4fd8', '#6ff0ff', '#ffffff'], 8);
    P.addScore(50 * n, b.x + b.w / 2, b.y);
    if (b.hp <= 0) { P.defeatBoss(); return true; }
    if (b.kind.phase2 && b.hp <= b.max / 2 && was > b.max / 2) P.say('<b>' + b.kind.name + '</b> passe en phase 2&nbsp;: elle plonge plus souvent&nbsp;!', 2.4);
    else if (b.hp === 1) P.say('Encore 1 fois&nbsp;! Attention, il accélère&nbsp;!', 2);
    else P.say('Bien joué&nbsp;! Encore ' + b.hp + ' fois&nbsp;!', 1.8);
    return true;
  };

  P.defeatBoss = function () {
    const s = P.state, b = s.boss;
    if (!b || b.dead) return;
    b.dead = true;
    s.bullets.forEach((u) => u.el.remove());
    s.bullets = [];
    s.popups.forEach((p) => { p.gone = true; p.el.remove(); });
    s.popups = [];
    s.erasing.forEach(restoreErased);
    s.erasing = [];
    b.target.remove();
    P.scan(false);
    P.sfx('bossDie');
    P.music.play('page');
    P.addScore(1000, b.x + b.w / 2, b.y);
    P.burst(b.x + b.w / 2, b.y + b.h / 2, ['#6ff0ff', '#ff4fd8', '#5dff9a', '#ffd84f'], 26);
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
    if (P.disk) { P.disk.el.classList.add('ready'); P.disk.out.textContent = 'Prêt ! Viens ici, Pingu ☁'; }
    P.say(b.kind.outro + ' Vite, la <b>borne Nuage ☁</b> tout en bas ⬇', 4);
  };

  P.updateBoss = function (dt, pg) {
    const s = P.state, b = s.boss;
    updatePopups(dt, pg);
    updateErasing(dt);
    if (!b || b.dead) return;
    const W = P.world, K = b.kind;
    const phase2 = !!K.phase2 && b.hp <= b.max / 2;
    const sp = difficulty() * (b.hp <= 1 || phase2 ? 1.3 : 1); // presque battu : il accélère
    b.t += dt * sp;
    b.modeT -= dt * (b.mode === 'tired' ? 1 : sp);
    if (b.hitT > 0) b.hitT -= dt;
    if (b.guardT > 0) b.guardT -= dt;
    if (P.disk) bossHome(b);
    if (!b.awake && Math.abs(pg.y - b.homeY) < P.view.vh * 0.9) b.awake = true;
    const range = Math.min(240, W.docW / 3);
    let tx = b.homeX + Math.sin(b.t * 0.9) * range, ty = b.homeY + Math.sin(b.t * 1.7) * 26, k = dt * 3;
    let charge = false;
    if (b.mode === 'enter') { if (b.modeT <= 0) b.mode = 'float'; }
    else if (b.mode === 'aim') { // il clignote au-dessus de sa cible : il va plonger
      tx = b.x; ty = b.y; charge = true;
      if (b.modeT <= 0) { b.mode = 'swoop'; b.modeT = 1.2; P.sfx('flap'); }
    } else if (b.mode === 'swoop') { // il fonce au sol
      tx = b.swoopX; ty = b.swoopY; k = dt * 7 * sp;
      if (b.modeT <= 0 || Math.abs(b.y - b.swoopY) < 3) {
        b.mode = 'tired'; b.modeT = 1.7; b.target.style.display = 'none';
        P.burst(b.x + b.w / 2, b.y + b.h, '#cfe8ff', 6);
        P.tip('bossTired', '<b>' + K.name + '</b> est étourdi&nbsp;: <b>saute-lui sur la tête</b>, vite&nbsp;!', 2.4);
      }
    } else if (b.mode === 'tired') { // étourdi au sol : c'est LE moment de lui sauter dessus
      tx = b.x; ty = b.swoopY; k = dt * 4;
      if (b.modeT <= 0) b.mode = 'float';
    } else if (b.awake && !pg.dead) {
      b.throwT -= dt * sp;
      charge = b.throwT < 0.45; // télégraphe : il clignote avant de tirer
      if (b.throwT <= 0) {
        attack(b, pg, sp);
        b.throws++;
        b.throwT = b.hp < b.max ? K.every[1] : K.every[0];
        if (b.throws % (phase2 ? 2 : K.swoopEvery) === 0) {
          b.mode = 'aim'; b.modeT = 0.7;
          b.swoopX = P.clamp(pg.x + pg.w / 2 - b.w / 2, 0, W.docW - b.w);
          b.swoopY = pg.y + pg.h - b.h;
          b.tx = pg.x + pg.w / 2 - 10; b.ty = pg.y + pg.h - 24;
          b.target.style.display = 'block';
        }
      }
    }
    k = Math.min(1, k);
    tx = P.clamp(tx, 4, Math.max(4, W.docW - b.w - 4)); // il reste dans la page
    b.x += (tx - b.x) * k;
    b.y += (ty - b.y) * k;
    const vuln = b.mode === 'swoop' || b.mode === 'tired';
    const cl = b.el.classList;
    cl.toggle('is-hit', b.hitT > 0);
    cl.toggle('is-swoop', b.mode === 'swoop');
    cl.toggle('is-charge', charge);
    cl.toggle('is-tired', b.mode === 'tired');
    cl.toggle('is-guard', b.guardT > 0);
    cl.toggle('is-angry', b.hp <= 1 || phase2);

    // Contact avec Pingu
    if (!pg.dead && pg.warp <= 0 && b.mode !== 'enter' && P.overlap(pg, b, 6)) {
      const stomp = pg.vyPre > 0 && pg.prevBottom <= b.y + 16;
      if (stomp && vuln) {
        P.hitBoss(1);
        Object.assign(pg, { vy: -P.cfg.stompV * 1.1, ground: null, flaps: 1, jumpHeld: false });
        P.sfx('stomp');
      } else if (stomp) { // protégé : Pingu rebondit sans le toucher
        Object.assign(pg, { vy: -P.cfg.stompV, ground: null, flaps: 1, jumpHeld: false });
        b.guardT = 0.35;
        P.sfx('deny');
        P.tip('bossGuard', 'Il est protégé&nbsp;! Attends qu’il <b>plonge</b>, puis saute-lui dessus.', 2.6);
      } else if ((pg.slide || pg.dive) && vuln) {
        P.hitBoss(1);
        if (pg.slide) P.setSlide(pg, false);
        Object.assign(pg, { vx: (pg.x < b.x + b.w / 2 ? -1 : 1) * 300, vy: -420, dive: false, ground: null });
      } else if (b.mode !== 'tired') P.hurt(pg, b.x + b.w / 2);
    }

    // Lettres lancées
    s.bullets = s.bullets.filter((u) => {
      u.life -= dt; u.x += u.vx * dt; u.y += u.vy * dt;
      if (!pg.dead && pg.warp <= 0 && P.overlap(pg, u, 3)) {
        P.hurt(pg, u.x);
        u.life = 0;
      }
      if (u.life > 0) for (const it of P.near(u.y, u.y + u.h)) if (P.SOLID.has(it.role) && P.overlap(u, it)) { u.life = 0; break; }
      if (u.y > W.docH || u.y < -50 || u.x < -50 || u.x > W.docW + 50) u.life = 0;
      if (u.life > 0) return true;
      P.burst(u.x + 9, u.y + 11, '#ff4fd8', 4);
      u.el.remove();
      return false;
    });
  };
})();
