/* ===== enemies.js : mots échappés et boss final, GLITCH, le virus de 2046 ===== */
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
      if (pg.slide || pg.dive) P.defeatEnemy(e);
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

  /* ---------- Boss final : GLITCH, le virus de 2046 ----------
     Quand les 5 lettres sont trouvées, il pirate le <h1> de la page lettre par lettre, bloque la borne Nuage
     et lance ses lettres sur Pingu. 3 sauts sur la tête le battent. Sa vie est une vraie <progress>. */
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
  P.spawnBoss = function () {
    const s = P.state, t = P.disk;
    if (!P.cfg.boss || s.boss || !t || s.won) return;
    let h1 = P.view.root().querySelector('h1');
    if (h1 && (h1.closest('.pingu-ui') || P.isHidden(h1))) h1 = null;
    let text = h1 ? h1.textContent.replace(/\s+/g, ' ').trim() : '';
    if (!text) text = 'Kernel panic';
    if (text.length > 16) { const cut = text.lastIndexOf(' ', 16); text = text.slice(0, cut > 5 ? cut : 14); }
    const letters = Array.from(text.toUpperCase());
    if (h1) P.addClass(h1, 'pingu-stolen');
    const el = P.$('div', 'pg-boss',
      '<div class="pg-boss-bar"><span>GLITCH.VIRUS</span><progress max="' + P.cfg.bossHp + '" value="' + P.cfg.bossHp + '"></progress></div>' +
      '<span class="pg-boss-face">' + VIRUS + '</span>' +
      '<div class="pg-boss-word">' + letters.map((ch, i) => '<span style="--i:' + i + '">' + (ch === ' ' ? '&nbsp;' : P.esc(ch)) + '</span>').join('') + '</div>');
    P.root.appendChild(el);
    const w = el.offsetWidth || 200, h = el.offsetHeight || 60;
    const b = s.boss = {
      el, bar: el.querySelector('progress'), h1, letters: letters.filter((ch) => ch !== ' '),
      hp: P.cfg.bossHp, max: P.cfg.bossHp, w, h, t: 0, mode: 'enter', modeT: 1.4, throwT: 2.2, throws: 0, hitT: 0,
      dead: false, awake: false, x: 0, y: 0, homeX: 0, homeY: 0,
    };
    bossHome(b);
    b.x = b.homeX; b.y = b.homeY - 260;
    s.bullets = [];
    s.surpriseT = 1.6;
    P.sfx('boss');
    P.music.play('boss');
    P.say('Alerte ! <b>GLITCH</b>, le virus de 2046, a piraté le titre de la page ! Saute-lui sur la tête quand il plonge.', 4.5);
  };

  function bossHome(b) {
    const t = P.disk, W = P.world;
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
    const v = 170 + (b.max - b.hp) * 30;
    s.bullets.push({ el, x, y, w: 18, h: 22, vx: (dx / d) * v, vy: (dy / d) * v, life: 4 });
    P.sfx('throw');
  }

  P.hitBoss = function (n) {
    const b = P.state.boss;
    if (!b || b.dead || b.hitT > 0 || b.mode === 'enter') return false;
    b.hp = Math.max(0, b.hp - n);
    b.hitT = 0.8;
    b.bar.value = b.hp;
    P.sfx('bossHit');
    P.burst(b.x + b.w / 2, b.y + b.h / 2, ['#ff4fd8', '#6ff0ff', '#ffffff'], 8);
    P.addScore(50 * n, b.x + b.w / 2, b.y);
    if (b.hp > 0) P.say('Bien joué ! Encore ' + b.hp + ' fois !', 1.8);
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
    P.say('<b>GLITCH</b> est effacé ! Le titre retourne à sa place. Vite, la <b>borne Nuage ☁</b> tout en bas ⬇', 4);
  };

  P.updateBoss = function (dt, pg) {
    const s = P.state, b = s.boss;
    if (!b || b.dead) return;
    const W = P.world;
    b.t += dt;
    b.modeT -= dt;
    if (b.hitT > 0) b.hitT -= dt;
    if (P.disk) bossHome(b);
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
        b.throwT = b.hp < b.max ? 1.5 : 2;
        if (b.throws % 3 === 0) {
          b.mode = 'swoop'; b.modeT = 2.4;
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
        P.hitBoss(1);
        Object.assign(pg, { vy: -P.cfg.stompV * 1.1, ground: null, flaps: 1, jumpHeld: false });
        P.sfx('stomp');
      } else if (pg.slide || pg.dive) {
        P.hitBoss(1);
        if (pg.slide) P.setSlide(pg, false);
        Object.assign(pg, { vx: (pg.x < b.x + b.w / 2 ? -1 : 1) * 300, vy: -420, dive: false, ground: null });
      } else P.hurt(pg, b.x + b.w / 2);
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
