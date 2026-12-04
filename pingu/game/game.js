/* ===== game.js : histoire, démarrage / arrêt, boucle de jeu, caméra, rendu, démo pas à pas ===== */
(function () {
  'use strict';
  const P = window.PinguKPS;
  const STEP = 1 / 120; // physique à pas fixe : même comportement à 30, 60 ou 144 images/s
  let observer = null, scanTimer = 0, last = 0;

  const freshStats = () => ({ walked: 0, jumps: 0, flaps: 0, springs: 0, climbs: 0, iceT: 0, bricks: 0, stomps: 0, fish: 0, chests: 0, bridges: 0 });
  function freshState() {
    return {
      running: false, starting: false, paused: false, dialogOpen: false, won: false,
      hp: P.cfg.maxHp, score: 0, deaths: 0, hits: 0, time: 0, restored: 0, totalWords: 0, wordsByPlayer: 0, warps: 0,
      enemies: [], letters: [], fish: [], parts: [], pops: [], bullets: [], bridges: [], splits: [],
      broken: new WeakSet(), switched: new WeakSet(), lifts: new Map(), saved: [], stats: freshStats(),
      tips: {}, queue: [], sayT: 0, bw: 0, bh: 0, checkpoint: null, spawn: null, cpFlag: null, vision: false, xray: [], hint: null,
      scanT: 1.2, tipT: 0, hudT: 0, diskCd: 0, acc: 0, boss: null, bossT: 0,
      idleT: 0, surpriseT: 0, demo: null, bridgesMade: 0, tab: null, steal: true, htmlHadClass: false,
    };
  }
  const place = P.place;
  const store = (k, v) => { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch (e) { /* ignoré */ } return null; };

  /* ---------- Histoire ---------- */
  function introHTML(demoDone) {
    const b = parseFloat(store('pingu-kps-best'));
    return '<div class="pg-dlg-head">' + P.pinguHTML('is-idle pg-logo') +
      '<div><div class="pg-dlg-kicker">KPS · PINGU-OS v20.46 · an 2046</div><h2>Le pingouin prend la page&nbsp;!</h2></div></div>' +
      '<div class="pg-dlg-body">' +
      '<p><b>2046.</b> Les pages du Web flottent dans le Nuage, au-dessus de la ville néon. Cette nuit, <b>GLITCH</b> 👾, un virus pixelisé, s’est glissé dans celle-ci&nbsp;: les lettres <b>P·I·N·G·U</b> se sont dispersées et des <b>mots</b> se sont échappés de leurs phrases.</p>' +
      '<p><b>Pingu</b>, la mascotte de KPS, chausse ses bottes à réaction pour tout réparer. Ici, <b>la page entière est le niveau</b>&nbsp;: les textes sont des plateformes, les boutons des trampolines, les listes des échelles…</p>' +
      '<ol class="pg-goals"><li>🔤 Trouve les 5 lettres <b>P I N G U</b></li><li>👾 Saute 3 fois sur <b>GLITCH</b>, le virus</li><li>☁ <b>Sauvegarde la page</b> dans le Nuage, tout en bas</li></ol>' +
      '<p class="pg-dlg-note">Pas de game over&nbsp;: si Pingu a la tête qui tourne, il repart du dernier drapeau. ' +
      (demoDone ? '' : '<b>Première fois&nbsp;? Fais la démo, elle prend 2 minutes.</b>') + '</p>' +
      '<div class="pg-dlg-keys"><span><kbd>←</kbd> <kbd>→</kbd></span><span>marcher</span><span><kbd>Espace</kbd> ×2</span><span>sauter, puis turbo des bottes à réaction</span>' +
      '<span><kbd>↑</kbd> <kbd>↓</kbd></span><span>grimper · glisser / plonger</span><span><kbd>P</kbd> <kbd>V</kbd> <kbd>Échap</kbd></span><span>pause · vision DOM · quitter</span></div>' +
      (b > 0 ? '<p class="pg-dlg-note">🏆 Record sur ce navigateur&nbsp;: <b>' + P.fmt(b) + '</b></p>' : '') + '</div>';
  }

  function victoryHTML(record, best) {
    const s = P.state, st = s.stats, who = P.cfg.player ? ', ' + P.esc(P.cfg.player) : '';
    const credits = P.cfg.credits ? '<p class="pg-dlg-note">Une création de <b>' + P.esc([].concat(P.cfg.credits).join(', ')) + '</b>.</p>' : '';
    return '<div class="pg-dlg-head">' + P.pinguHTML('is-dance pg-logo') +
      '<div><div class="pg-dlg-kicker">PINGU-OS › synchro page.html … OK</div><h2>Page sauvegardée ☁</h2></div></div>' +
      '<div class="pg-dlg-body"><p>Bravo' + who + '&nbsp;! GLITCH est effacé, chaque mot a retrouvé sa phrase et la page est à l’abri dans le Nuage. Pingu peut ranger ses bottes à réaction.</p>' +
      '<p class="pg-word">' + Array.from(P.cfg.letters).map((c) => '<b>' + P.esc(c) + '</b>').join('') + '</p>' +
      '<dl class="pg-stats">' +
      '<dt>Temps</dt><dd>' + P.fmt(s.time) + (record ? ' 🏆 nouveau record&nbsp;!' : ' (record&nbsp;: ' + P.fmt(best) + ')') + '</dd>' +
      '<dt>Score</dt><dd>' + s.score + ' ⭐</dd>' +
      '<dt>Mots remis à leur place</dt><dd>' + s.wordsByPlayer + ' / ' + s.totalWords + '</dd>' +
      '<dt>Poissons · briques</dt><dd>' + st.fish + ' 🐟 · ' + st.bricks + ' 🧱</dd>' +
      '<dt>Téléporteurs · ponts</dt><dd>' + s.warps + ' · ' + s.bridgesMade + '</dd>' +
      '<dt>Têtes qui tournent</dt><dd>' + s.deaths + '</dd></dl>' + credits +
      '<p class="pg-dlg-note">Pingu est la mascotte de KPS — Kernel Panic Systems.</p></div>';
  }

  // Écran de démarrage PINGU-OS + la page tremble : le virus GLITCH attaque.
  function bootIntro() {
    return new Promise((res) => {
      const de = document.documentElement;
      de.classList.add('pingu-shake');
      P.sfx('panic');
      const ov = P.$('div', 'pg-boot');
      P.root.appendChild(ov);
      const tags = P.view.root().getElementsByTagName('*').length;
      const lines = [
        '<b>PINGU-OS v20.46</b> · KPS Kernel Panic Systems',
        'Connexion au Nuage ......... <span class="ok">OK</span>',
        'Lecture de la page ......... ' + tags + ' balises',
        '<span class="hl">ALERTE : VIRUS GLITCH DÉTECTÉ</span>',
        'Lettres perdues : P I N G U · mots échappés : ' + P.cfg.enemies,
        'Bottes à réaction de Pingu .. <span class="ok">100 %</span>',
      ];
      requestAnimationFrame(() => ov.classList.add('show'));
      let i = 0;
      const next = () => {
        if (i < lines.length) { ov.insertAdjacentHTML('beforeend', '<div>' + lines[i++] + '</div>'); setTimeout(next, 260); return; }
        setTimeout(() => {
          ov.classList.remove('show');
          de.classList.remove('pingu-shake');
          setTimeout(() => { ov.remove(); res(); }, 320);
        }, 650);
      };
      setTimeout(next, 250);
    });
  }

  function findSpawn() {
    const W = P.world, vh = P.view.vh;
    const ok = (it) => P.STANDABLE.has(it.role) && !['ladder', 'disk', 'lift', 'bridge'].includes(it.role) && it.y >= 50 && it.y < vh * 1.5 && it.w >= 60;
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
    P.root.addEventListener('click', (e) => { if (e.target.closest('[data-demo="next"]')) P.nextDemoStep(); });
    listen(true);
    P.tabStart();
    P.audio();
    if (!opts.quick) await bootIntro();
    if (P.state !== s || !s.starting) return;

    P.view.scrollTo(0, 0);
    P.scan(true);
    const explicit = 'stealWords' in P.userCfg || (opts.config && 'stealWords' in opts.config);
    s.steal = explicit ? P.cfg.stealWords !== false : !P.detectFramework();
    const holes = P.cfg.enemies > 0 ? P.corruptWords(P.cfg.enemies, s.steal) : [];
    const sp = findSpawn();
    P.player = P.createPlayer(sp.x, sp.y);
    s.checkpoint = s.spawn = { el: sp.el, fx: sp.fx, x: sp.x, y: sp.y };
    P.buildDisk();
    P.scan(false);
    P.spawnLetters(sp.y + 100);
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
    if (opts.demo) { P.startDemo(); return; }
    if (!opts.quick) {
      const demoDone = store('pingu-kps-demo') === '1';
      const demoBtn = { label: demoDone ? 'Revoir la démo' : 'Démo pas à pas', value: 'demo', ghost: demoDone };
      const playBtn = { label: 'Jouer !', value: 'go', ghost: !demoDone };
      const v = await P.dialog(introHTML(demoDone), demoDone ? [playBtn, demoBtn] : [demoBtn, playBtn], 'go');
      if (P.state !== s || !s.running) return;
      if (v === 'demo') { P.startDemo(); return; }
    }
    letsGo();
  };

  function letsGo() {
    P.say('C’est parti ! Trouve les lettres <b>P I N G U</b> 🔤 cachées dans la page.', 3.4);
    P.tip('select', 'Astuce : <b>surligne du texte</b> à la souris, il devient un pont de glace 🧊', 4);
  }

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
    // La page retrouve exactement son état d'origine.
    P.unwrapHoles();
    P.restoreSaved();
    document.querySelectorAll('[data-pingu-role]').forEach((el) => el.removeAttribute('data-pingu-role'));
    document.querySelectorAll(P.OUR_CLASSES.map((c) => '.' + c).join(',')).forEach(P.unpoke);
    const de = document.documentElement;
    de.classList.remove('pingu-on', 'pingu-shake', 'pingu-saved');
    if (!s.htmlHadClass && !de.classList.length) de.removeAttribute('class');
    P.tabStop();
    if (P.root) P.root.remove();
    P.root = null; P.ui = null; P.player = null; P.disk = null;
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
    P.clearInput();
    P.music.stop();
    P.sfx('win');
    s.enemies.forEach((e) => P.defeatEnemy(e, true)); // tous les mots rentrent à la maison
    if (pg.slide) P.setSlide(pg, false);
    pg.vx = 0;
    pg.el.classList.add('is-dance', 'pg-logo'); // Pingu danse, face au joueur
    const de = document.documentElement;
    de.classList.add('pingu-saved');
    setTimeout(() => de.classList.remove('pingu-saved'), 1300);
    P.say('Page sauvegardée dans le Nuage ! Merci 🐧💙', 3);
    P.tabUpdate();
    let k = 0;
    const conf = setInterval(() => {
      if (P.state !== s || !s.running || ++k > 8) { clearInterval(conf); return; }
      P.burst(pg.x + pg.w / 2 + P.rand(-120, 120), pg.y - P.rand(0, 120), ['#6ff0ff', '#ff4fd8', '#5dff9a', '#ffd84f', '#ffffff'], 14);
    }, 160);
    const best = parseFloat(store('pingu-kps-best'));
    const record = !(best > 0) || s.time < best;
    if (record) store('pingu-kps-best', String(s.time));
    const share = 'An 2046 : j’ai sauvé la page du virus GLITCH avec Pingu (KPS) en ' + P.fmt(s.time) + ' — ' + s.score + ' ★ 🐧☁';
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
    if (s.paused || s.dialogOpen) { P.clearHits(); s.acc = 0; render(); return; }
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
    if (!s.demo) {
      s.time += dt;
      if (s.bossT > 0) { s.bossT -= dt; if (s.bossT <= 0) P.spawnBoss(); }
    }
    s.idleT += dt;
    if (s.surpriseT > 0) s.surpriseT -= dt;
    s.scanT -= dt;
    if (s.scanT <= 0) { s.scanT = 1.2; P.scan(false); }
    P.updateLifts(dt);
    P.updatePlayer(pg, dt);
    P.updateSwitches(pg);
    P.updateEnemies(dt, pg);
    P.updateBoss(dt, pg);
    P.updateBridges(dt);
    P.updatePickups(pg);
    P.updateParts(dt);
    P.checkDisk(pg, dt);
    if (P.world.items.some((it) => it.gone)) P.world.items = P.world.items.filter((it) => !it.gone);
    if (s.demo) updateDemo(dt);
    else {
      s.tipT -= dt;
      if (s.tipT <= 0) { s.tipT = 0.4; scanTips(); }
    }
    timers(dt);
  }

  function timers(dt) {
    const s = P.state;
    if (s.sayT > 0) {
      s.sayT -= dt;
      if (s.sayT <= 0) {
        if (s.queue.length) P.say.apply(null, s.queue.shift());
        else if (s.demo && s.demo.okT <= 0) P.say(s.demo.html, 999); // la consigne de la démo revient toujours
        else P.ui.bubble.classList.remove('show');
      }
    }
    s.hudT -= dt;
    if (s.hudT <= 0) { s.hudT = 0.25; P.ui.time.textContent = P.fmt(s.time); P.updateStatus(); P.tabUpdate(); }
  }

  function scanTips() {
    const s = P.state, V = P.view;
    const inView = (o) => o.y + o.h > V.sy && o.y < V.sy + V.vh && o.x + o.w > V.sx && o.x < V.sx + V.vw;
    const seen = (role) => P.world.items.some((it) => it.role === role && inView(it));
    if (!s.tips.letter && s.letters.some((f) => !f.taken && !f.inChest && inView(f))) P.tip('letter', 'Une lettre ! Attrape-la : il en faut 5 pour sauvegarder la page.', 2.6);
    if (!s.tips.enemy && s.enemies.some((e) => e.alive && inView(e))) P.tip('enemy', 'Un <b>mot échappé</b> ! Saute-lui dessus pour le renvoyer dans sa phrase.', 3.4);
    if (!s.tips.bricks && seen('brick')) P.tip('bricks', 'Un <code>&lt;table&gt;</code> ! Ses cases sont des briques : plonge dessus (<kbd>↓</kbd> en l’air).', 3.4);
    if (!s.tips.switch && seen('switch')) P.tip('switch', 'Une case à cocher = <b>case bonus</b> : touche-la, il pleut des poissons 🐟', 3.4);
    if (!s.tips.chestSeen && seen('chest')) P.tip('chestSeen', 'Un <code>&lt;details&gt;</code> fermé… c’est un <b>coffre</b> ! Saute dessus.', 3.4);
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
    cl.toggle('is-surprised', s.surpriseT > 0 || (!pg.ground && !pg.climb && !pg.dive && pg.vy > 760));
    cl.toggle('is-sleep', s.idleT > 8 && !!pg.ground && !s.won && !s.demo && pg.anim === 'idle');
    for (const e of s.enemies) if (e.alive) place(e.el, e.x + ox, e.y + oy);
    for (const f of s.letters) if (!f.taken) place(f.el, f.x + ox, f.y + oy);
    for (const f of s.fish) if (!f.taken) place(f.el, f.x + ox, f.y + oy);
    for (const p of s.parts) place(p.el, p.x + ox, p.y + oy);
    for (const p of s.pops) { place(p.el, p.x + ox, p.y + oy); p.el.style.opacity = Math.min(1, p.life / 0.5); }
    for (const b of s.bullets) place(b.el, b.x + ox, b.y + oy);
    for (const b of s.bridges) place(b.el, b.x + ox, b.y + oy);
    if (s.boss && !s.boss.dead) place(s.boss.el, s.boss.x + ox, s.boss.y + oy);
    if (P.disk) place(P.disk.el, P.disk.x + ox, P.disk.y + oy);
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
    if (h) {
      if (u.hint.textContent !== h.label) u.hint.textContent = h.label;
      u.hint.style.display = 'block';
      place(u.hint, h.x + ox, h.y + oy - 26);
    } else u.hint.style.display = 'none';
    renderArrows(ox, oy);
    if (s.vision) renderVision(ox, oy);
  }

  // Flèches au bord de l'écran vers les lettres hors champ (et vers le boss / la borne Nuage).
  function renderArrows(ox, oy) {
    const s = P.state, V = P.view, W = innerWidth;
    const top = V.oy + 10, bottom = V.oy + V.vh - 72;
    for (const f of s.letters) {
      if (!f.arrow) { f.arrow = P.$('div', 'pg-arrow'); P.root.appendChild(f.arrow); }
      const off = !s.demo && !f.taken && (f.y + f.h < V.sy || f.y > V.sy + V.vh);
      f.arrow.style.display = off ? 'block' : 'none';
      if (!off) continue;
      const up = f.y < V.sy;
      f.arrow.textContent = (up ? '▲ ' : '▼ ') + f.txt + (f.inChest ? ' (coffre)' : '');
      place(f.arrow, P.clamp(f.x + ox, 8, W - (up ? 300 : 110)), up ? top : bottom);
    }
    const t = P.disk, ta = P.ui.diskArrow;
    const goal = s.letters.length > 0 && s.letters.every((f) => f.taken);
    const offT = !!t && goal && t.y > V.sy + V.vh;
    ta.style.display = offT ? 'block' : 'none';
    if (offT) {
      const label = s.boss && !s.boss.dead ? '▼ virus GLITCH' : '▼ borne Nuage';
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

  /* ---------- Démo pas à pas : Pingu apprend chaque geste au joueur, qui le fait lui-même ----------
     Chaque étape place Pingu près d'une vraie balise de la page, l'entoure, et attend que le joueur réussisse.
     Une étape dont la balise n'existe pas sur la page est sautée ; Entrée (ou le bouton) passe une étape. */
  const DEMO = [
    { text: 'Salut, moi c’est Pingu&nbsp;! 🐧 Le <b>texte de la page</b> est mon sol. Marche avec <kbd>←</kbd> <kbd>→</kbd>.', done: (d) => d('walked') > 160 },
    { text: '<kbd>Espace</kbd> pour sauter… puis <b>encore <kbd>Espace</kbd> en l’air</b> pour allumer tes bottes à réaction&nbsp;!', done: (d) => d('flaps') > 0 || d('jumps') > 1 },
    { role: 'spring', text: 'Les <code>&lt;button&gt;</code> sont des <b>trampolines</b>&nbsp;! Saute et retombe dessus.', done: (d) => d('springs') > 0 },
    { role: 'ladder', text: 'Les listes <code>&lt;ul&gt;</code> sont des <b>échelles</b>&nbsp;: <kbd>↑</kbd> pour grimper tout en haut.', done: (d, T, pg) => d('climbs') > 0 || pg.y + pg.h <= T.target.y + 4 },
    { role: 'ice', text: 'Les champs <code>&lt;input&gt;</code> sont de la <b>glace</b>&nbsp;: cours dessus, wiii&nbsp;!', done: (d) => d('iceT') > 0.6 },
    { role: 'portal', text: 'Les <b>liens</b> sont des téléporteurs&nbsp;: tiens-toi dessus et appuie sur <kbd>↑</kbd>.', done: (d) => d('warps') > 0 },
    { role: 'brick', text: 'Les cases d’un <code>&lt;table&gt;</code> sont des <b>briques</b>&nbsp;: saute pour en casser une d’un coup de tête&nbsp;! (ou plonge dessus avec <kbd>↓</kbd> en l’air)', done: (d) => d('bricks') > 0 },
    { role: 'enemy', text: 'Oh&nbsp;! Un <b>mot s’est échappé</b> de sa phrase. Saute-lui sur la tête&nbsp;: il retourne à sa place.', done: (d) => d('stomps') > 0 },
    { role: 'fish', text: 'Un <b>poisson 🐟</b>&nbsp;! Attrape-le&nbsp;: il donne des points et un cœur ♥.', done: (d) => d('fish') > 0 },
    { role: 'bridge', text: 'Super-pouvoir&nbsp;: <b>surligne du texte à la souris</b>, il devient un pont de glace 🧊&nbsp;!', done: (d) => d('bridges') > 0 },
    { role: 'goal', text: 'Tu sais tout&nbsp;! Ta mission&nbsp;: trouve les lettres <b>P I N G U</b> 🔤, saute 3 fois sur <b>GLITCH</b> 👾, puis <b>sauvegarde la page dans le Nuage ☁</b> tout en bas.' },
  ];

  function demoTarget(role) {
    const s = P.state;
    if (!role || role === 'fish' || role === 'bridge' || role === 'goal') return {};
    if (role === 'brick') {
      // Une brique avec un sol juste dessous : Pingu la casse d'un coup de tête, sans rien d'autre sur le chemin.
      const c = P.cfg, bricks = P.world.items.filter((b) => b.role === 'brick' && !b.gone).sort((a, b) => b.y + b.h - a.y - a.h);
      for (const b of bricks) {
        const bot = b.y + b.h, x = b.x + (b.w - c.w) / 2;
        const floor = P.near(bot + c.h + 4, bot + c.h + 110).find((f) => P.STANDABLE.has(f.role) && !P.SOLID.has(f.role) &&
          f.y >= bot + c.h + 4 && f.y <= bot + c.h + 110 && x >= f.x && x + c.w <= f.x + f.w);
        if (floor) return { target: b, el: b.el, floor, x };
      }
    }
    if (role === 'enemy') {
      const e = s.enemies.filter((x) => x.alive).sort((a, b) => a.y - b.y)[0];
      return e ? { enemy: e, el: e.el } : null;
    }
    const all = P.world.items.filter((it) => it.role === role && !it.gone && it.w >= 12 && (role !== 'portal' || P.portalTarget(it.el)))
      .sort((a, b) => a.y - b.y || a.x - b.x);
    const it = all.find((x) => x.y >= P.cfg.h + 40) || all[0];
    return it ? { target: it, el: it.el } : null;
  }

  P.startDemo = function () {
    const s = P.state;
    s.demo = { steps: DEMO.filter((st) => demoTarget(st.role)), i: -1, okT: 0, base: null, target: null, focus: null, html: '' };
    P.root.classList.add('pg-demo'); // les lettres attendent la vraie partie
    demoGo(0);
  };
  P.nextDemoStep = function () { const T = P.state.demo; if (T) demoGo(T.i + 1); };

  const statsNow = (s) => Object.assign({ warps: s.warps }, s.stats);
  function setFocus(T, el) {
    if (T.focus) { T.focus.classList.remove('pg-focus'); P.unpoke(T.focus); }
    T.focus = el || null;
    if (el) { if (el.closest('.pingu-ui')) el.classList.add('pg-focus'); else P.addClass(el, 'pingu-focus'); }
  }
  function moveTo(pg, x, y) {
    if (pg.slide) P.setSlide(pg, false);
    Object.assign(pg, { x: P.clamp(x, 0, P.world.docW - pg.w), y: Math.max(0, y), vx: 0, vy: 0, climb: null, ground: null, dive: false });
    pg.el.classList.remove('is-unwarp');
    void pg.el.offsetWidth;
    pg.el.classList.add('is-unwarp');
    P.sfx('portal');
  }

  function demoGo(i) {
    const s = P.state, T = s.demo, pg = P.player;
    if (!T) return;
    if (i >= T.steps.length) { P.endDemo(); return; }
    T.i = i;
    T.okT = 0;
    const st = T.steps[i], tg = demoTarget(st.role) || {};
    T.target = tg.target || null;
    setFocus(T, tg.el || (st.role === 'goal' ? P.ui.letters : null));
    const it = tg.target;
    if (tg.enemy) {
      const e = tg.enemy, left = e.x - 110 > 0;
      moveTo(pg, left ? e.x - 110 : e.x + e.w + 80, e.y + e.h - pg.h - 2);
      pg.face = left ? 1 : -1;
    } else if (tg.floor) moveTo(pg, tg.x, tg.floor.y - pg.h - 1);
    else if (it && st.role === 'ladder') {
      moveTo(pg, it.x + Math.min(20, it.w / 2) - pg.w / 2 + 6, it.y + it.h - pg.h - 6);
      P.startClimb(pg, it);
    } else if (it) moveTo(pg, it.x + Math.max(0, Math.min(16, (it.w - pg.w) / 2)), it.y - pg.h - 1);
    else if (st.role === 'fish') {
      const g = pg.ground && pg.ground.el && P.world.byEl.get(pg.ground.el), dx = 110 * (pg.face < 0 ? -1 : 1);
      if (g) P.addFish({ anchor: g.el, fx: P.clamp((pg.x + pg.w / 2 + dx - g.x) / g.w, 0.05, 0.95) });
      else P.addFish({ x: pg.x + dx, y: pg.y + pg.h - 24 });
    }
    T.base = statsNow(s);
    P.updateStatus();
    const last = i === T.steps.length - 1;
    T.html = '<b>Démo ' + (i + 1) + '/' + T.steps.length + '</b> · ' + st.text +
      '<br><button type="button" class="pg-skip" data-demo="next">' + (last ? 'Jouer ! ⏎' : 'Passer ⏎') + '</button>';
    P.say(T.html, 999);
  }

  function updateDemo(dt) {
    const s = P.state, T = s.demo, st = T.steps[T.i], pg = P.player;
    if (T.okT > 0) { T.okT -= dt; if (T.okT <= 0) demoGo(T.i + 1); return; }
    if (!st.done) return;
    const now = statsNow(s);
    if (!st.done((k) => now[k] - T.base[k], T, pg)) return;
    T.okT = 1.2;
    P.sfx('bravo');
    P.burst(pg.x + pg.w / 2, pg.y, ['#6ff0ff', '#ffffff', '#5dff9a'], 12);
    P.say('<b>Bravo&nbsp;!</b> ✔', 1.2);
  }

  P.endDemo = function () {
    const s = P.state, T = s.demo;
    if (!T) return;
    setFocus(T, null);
    s.demo = null;
    P.root.classList.remove('pg-demo');
    store('pingu-kps-demo', '1');
    Object.assign(s, { time: 0, score: 0, hp: P.cfg.maxHp, checkpoint: s.spawn, queue: [], sayT: 0 });
    P.respawn(false);
    P.player.el.classList.remove('is-unwarp');
    if (P.cfg.boss && !s.boss && s.letters.length && s.letters.every((f) => f.taken)) s.bossT = 1.4;
    P.updateHUD();
    P.updateStatus();
    letsGo();
  };

  P.ready = true;
})();
