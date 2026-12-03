/* ===== 10-game.js : histoire, démarrage / arrêt, boucle de jeu, caméra, rendu, visite guidée ===== */
(function () {
  'use strict';
  const P = window.PinguKPS;
  const STEP = 1 / 120; // physique à pas fixe : même comportement à 30, 60 ou 144 images/s
  let observer = null, scanTimer = 0, last = 0;

  function freshState() {
    return {
      running: false, starting: false, paused: false, dialogOpen: false, won: false,
      hp: P.cfg.maxHp, score: 0, deaths: 0, hits: 0, time: 0, restored: 0, totalWords: 0, wordsByPlayer: 0, warps: 0,
      enemies: [], frags: [], fish: [], snow: [], parts: [], pops: [], bullets: [], bridges: [], splits: [], history: [],
      broken: new WeakSet(), lifts: new Map(), saved: [],
      tips: {}, queue: [], sayT: 0, bw: 0, bh: 0, checkpoint: null, cpFlag: null, vision: false, xray: [], hint: null,
      scanT: 1.2, tipT: 0, hudT: 0, termCd: 0, laserOn: true, laserVis: true, laserOffT: 0, acc: 0,
      shield: P.cfg.shieldMax, shieldOn: false, shieldLock: false, fwEl: null, blockT: 0, blocked: 0,
      boss: null, bossT: 0, termFocus: false, chestCd: 0, switchEl: null, switchPrev: null, switchTouch: null,
      idleT: 0, surpriseT: 0, tour: null, bridgesMade: 0, tab: null, steal: true, htmlHadClass: false,
    };
  }
  const place = P.place;

  /* ---------- Histoire ---------- */
  function introHTML() {
    const n = P.cfg.fragments.length;
    let best = '';
    try { const b = parseFloat(localStorage.getItem('pingu-kps-best')); if (b > 0) best = P.fmt(b); } catch (e) { /* ignoré */ }
    return '<div class="pg-dlg-head">' + P.pinguHTML('is-idle pg-logo') +
      '<div><div class="pg-dlg-kicker">KPS · Kernel Panic Systems</div><h2>Le pingouin prend la page&nbsp;!</h2></div></div>' +
      '<div class="pg-dlg-body">' +
      '<p><b>Kernel panic&nbsp;!</b> Un bug a fait planter cette page. Des <b>mots corrompus</b> se sont échappés du texte et le <b>drapeau KPS</b> a été découpé en <b>' + n + ' fragments ⚑</b> cachés dans le DOM.</p>' +
      '<p><b>Pingu</b>, la mascotte de <b>Kernel Panic Systems</b>, sort de son blason avec le <b>bouclier KPS</b>. Aide-le à récupérer les fragments, à remettre les mots à leur place, à vaincre <b>kernel_panic.exe</b> puis à rebooter la page depuis le <b>terminal</b>.</p>' +
      '<p class="pg-dlg-note">Ici, chaque balise est un élément de jeu&nbsp;: <code>&lt;p&gt;</code> plateforme · <code>&lt;ul&gt;</code> échelle · <code>&lt;button&gt;</code> trampoline · <code>&lt;input&gt;</code> glace · <code>&lt;a href="#…"&gt;</code> portail · <code>&lt;img&gt;</code> mur · <code>&lt;td&gt;</code> brique · <code>&lt;hr&gt;</code> laser · <code>&lt;h2&gt;</code> checkpoint · <code>&lt;form&gt;</code> pare-feu · <code>&lt;details&gt;</code> coffre · <code>checkbox</code> interrupteur · <code>range</code> ascenseur.</p>' +
      '<div class="pg-dlg-keys">' +
      '<span><kbd>←</kbd> <kbd>→</kbd> / <kbd>Q</kbd> <kbd>D</kbd></span><span>se dandiner (ZQSD et WASD marchent aussi, la manette aussi)</span>' +
      '<span><kbd>Espace</kbd> ×2</span><span>sauter, puis battre des ailes</span>' +
      '<span><kbd>↑</kbd> / <kbd>↓</kbd></span><span>grimper, emprunter un lien · glisser sur le ventre, plonger</span>' +
      '<span><kbd>X</kbd> · <kbd>↑</kbd>+<kbd>X</kbd></span><span>boule de neige, droit devant ou vers le haut</span>' +
      '<span><kbd>C</kbd> (maintenir)</span><span>bouclier KPS : bloque tout, se recharge sur les <code>&lt;form&gt;</code></span>' +
      '<span><kbd>E</kbd> / <kbd>Entrée</kbd></span><span>ouvrir un coffre, emprunter un lien, taper au terminal</span>' +
      '<span>🖱 souris</span><span>surligner du texte crée un pont de glace</span>' +
      '<span><kbd>V</kbd> <kbd>R</kbd> <kbd>P</kbd> <kbd>M</kbd> <kbd>Échap</kbd></span><span>vision DOM · checkpoint · pause · muet · quitter</span>' +
      '</div>' + (best ? '<p class="pg-dlg-note">🏆 Record sur ce navigateur : <b>' + best + '</b></p>' : '') + '</div>';
  }

  function victoryHTML(record, best) {
    const s = P.state, who = P.cfg.player ? ', ' + P.esc(P.cfg.player) : '';
    const credits = P.cfg.credits ? '<p class="pg-dlg-note">Une création de <b>' + P.esc([].concat(P.cfg.credits).join(', ')) + '</b>.</p>' : '';
    return '<div class="pg-dlg-head">' + P.pinguHTML('is-dance pg-logo') +
      '<div><div class="pg-dlg-kicker">root@kps:~# reboot</div><h2>Système rebooté ✔</h2></div></div>' +
      '<div class="pg-dlg-body"><p>Bravo' + who + '&nbsp;! Pingu a vaincu <b>kernel_panic.exe</b>, reconstitué le drapeau, et chaque mot a retrouvé sa place. Pingu peut retourner dans son blason.</p>' +
      '<code class="pg-flagbox">' + P.esc(P.flagString(true)) + '</code>' +
      '<dl class="pg-stats">' +
      '<dt>Temps</dt><dd>' + P.fmt(s.time) + (record ? ' 🏆 nouveau record&nbsp;!' : ' (record&nbsp;: ' + P.fmt(best) + ')') + '</dd>' +
      '<dt>Fragments</dt><dd>' + s.splits.map((t) => P.fmt(t)).join(' · ') + '</dd>' +
      '<dt>Score</dt><dd>' + s.score + ' pts</dd>' +
      '<dt>Mots sauvés par Pingu</dt><dd>' + s.wordsByPlayer + ' / ' + s.totalWords + '</dd>' +
      '<dt>Coups bloqués (bouclier)</dt><dd>' + s.blocked + '</dd>' +
      '<dt>Liens · ponts de glace</dt><dd>' + s.warps + ' · ' + s.bridgesMade + '</dd>' +
      '<dt>Reboots de Pingu</dt><dd>' + s.deaths + '</dd></dl>' + credits +
      '<p class="pg-dlg-note">Pingu est la mascotte de KPS — Kernel Panic Systems (ESIEA Paris).</p></div>';
  }

  // Écran « Kernel panic » façon dmesg + secousse de la page.
  function panicIntro() {
    return new Promise((res) => {
      const de = document.documentElement;
      de.classList.add('pingu-panic');
      P.sfx('panic');
      const ov = P.$('div', 'pg-panic');
      P.root.appendChild(ov);
      const lines = [
        '[ 1337.000042] <span class="hl">Kernel panic - not syncing:</span> Attempted to kill the DOM!',
        '[ 1337.000043] CPU: 0 PID: 1 Comm: ' + P.esc((location.pathname.split('/').pop() || 'index.html').slice(0, 40)) + ' Tainted: G   D   W   KPS',
        '[ 1337.000044] Call Trace: &lt;html&gt; → &lt;body&gt; → &lt;p&gt; → <span class="hl">segfault</span>',
        '[ 1337.000045] Words corrupted: ' + P.cfg.enemies + ' · Flag fragments lost: ' + P.cfg.fragments.length,
        '[ 1337.000046] ---[ end Kernel panic - not syncing ]---',
        '[ 1337.000047] Lancement de <b>Pingu.exe</b>…',
      ];
      requestAnimationFrame(() => ov.classList.add('show'));
      let i = 0;
      const next = () => {
        if (i < lines.length) { ov.insertAdjacentHTML('beforeend', '<div>' + lines[i++] + '</div>'); setTimeout(next, 240); return; }
        setTimeout(() => {
          ov.classList.remove('show');
          de.classList.remove('pingu-panic');
          setTimeout(() => { ov.remove(); res(); }, 320);
        }, 700);
      };
      setTimeout(next, 250);
    });
  }

  function findSpawn() {
    const W = P.world, vh = P.view.vh;
    const ok = (it) => P.STANDABLE.has(it.role) && !['ladder', 'terminal', 'lift', 'bridge'].includes(it.role) && it.y >= 50 && it.y < vh * 1.5 && it.w >= 60;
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
    listen(true);
    P.tabStart();
    P.audio();
    if (!opts.quick) await panicIntro();
    if (P.state !== s || !s.starting) return;

    P.view.scrollTo(0, 0);
    P.scan(true);
    const explicit = 'stealWords' in P.userCfg || (opts.config && 'stealWords' in opts.config);
    s.steal = explicit ? P.cfg.stealWords !== false : !P.detectFramework();
    const holes = P.cfg.enemies > 0 ? P.corruptWords(P.cfg.enemies, s.steal) : [];
    const sp = findSpawn();
    P.player = P.createPlayer(sp.x, sp.y);
    s.checkpoint = { el: sp.el, fx: sp.fx, x: sp.x, y: sp.y };
    s.spawn = s.checkpoint;
    P.buildTerminal();
    P.scan(false);
    P.spawnFragments(sp.y + 100);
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
    if (opts.tour) { P.startTour(); return; }
    if (!opts.quick) {
      const v = await P.dialog(introHTML(), [{ label: 'C’est parti !', value: 'go' }, { label: 'Visite guidée (jury)', value: 'tour', ghost: true }], 'go');
      if (P.state !== s || !s.running) return;
      if (v === 'tour') { P.startTour(); return; }
    }
    P.say('À l’aide ! Les blocs de texte de la page sont mes plateformes. Trouvons les fragments ⚑', 3.4);
    P.tip('select', 'Astuce : <b>surligne du texte</b> à la souris, il devient un pont de glace 🧊', 4);
  };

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
    if (s.termFocus) P.termBlur();
    // La page retrouve exactement son état d'origine.
    P.unwrapHoles();
    P.restoreSaved();
    document.querySelectorAll('[data-pingu-role]').forEach((el) => el.removeAttribute('data-pingu-role'));
    document.querySelectorAll(P.OUR_CLASSES.map((c) => '.' + c).join(',')).forEach(P.unpoke);
    const de = document.documentElement;
    de.classList.remove('pingu-on', 'pingu-panic', 'pingu-reboot', 'pingu-laser-off');
    if (!s.htmlHadClass && !de.classList.length) de.removeAttribute('class');
    P.tabStop();
    if (P.root) P.root.remove();
    P.root = null; P.ui = null; P.player = null; P.term = null;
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
    if (s.termFocus) P.termBlur();
    P.clearInput();
    P.music.stop();
    P.sfx('win');
    s.enemies.forEach((e) => P.defeatEnemy(e, true)); // tous les mots rentrent à la maison
    if (pg.slide) P.setSlide(pg, false);
    pg.vx = 0;
    pg.el.classList.add('is-dance', 'pg-logo'); // Pingu retourne dans son blason, comme sur le logo
    const de = document.documentElement;
    de.classList.add('pingu-reboot');
    setTimeout(() => de.classList.remove('pingu-reboot'), 1300);
    P.say('Système rebooté ! Merci 🐧💙', 3);
    P.tabUpdate();
    let k = 0;
    const conf = setInterval(() => {
      if (P.state !== s || !s.running || ++k > 8) { clearInterval(conf); return; }
      P.burst(pg.x + pg.w / 2 + P.rand(-120, 120), pg.y - P.rand(0, 120), ['#3352a0', '#6c487d', '#e73333', '#ffd166', '#ffffff'], 14);
    }, 160);
    let best = NaN;
    try {
      best = parseFloat(localStorage.getItem('pingu-kps-best'));
      if (!(best > 0) || s.time < best) localStorage.setItem('pingu-kps-best', String(s.time));
    } catch (e) { /* ignoré */ }
    const record = !(best > 0) || s.time < best;
    const share = 'J’ai rebooté la page avec Pingu (KPS) en ' + P.fmt(s.time) + ' — ' + s.score + ' pts 🐧 ' + P.flagString(true);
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
    if (s.paused || s.dialogOpen || s.termFocus) { P.clearHits(); s.acc = 0; render(); return; }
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
    if (s.tour) { updateTour(dt); P.updateParts(dt); timers(dt); return; }
    s.time += dt;
    s.idleT += dt;
    if (s.surpriseT > 0) s.surpriseT -= dt;
    if (s.chestCd > 0) s.chestCd -= dt;
    s.scanT -= dt;
    if (s.scanT <= 0) { s.scanT = 1.2; P.scan(false); }
    s.laserOn = s.time % 2.6 < 1.5; // les lasers clignotent
    const lit = P.lasersActive();
    if (lit !== s.laserVis) { s.laserVis = lit; document.documentElement.classList.toggle('pingu-laser-off', !lit); }
    P.updateLifts(dt);
    if (P.input.hit.fire) P.fire(pg);
    P.updatePlayer(pg, dt);
    P.updateShield(pg, dt);
    P.updateSwitches(pg, dt);
    P.checkHazards(pg);
    P.updateEnemies(dt, pg);
    if (s.bossT > 0) { s.bossT -= dt; if (s.bossT <= 0) P.spawnBoss(); }
    P.updateBoss(dt, pg);
    P.updateSnow(dt);
    P.updateBridges(dt);
    P.updatePickups(pg);
    P.updateParts(dt);
    P.checkTerminal(pg, dt);
    if (P.world.items.some((it) => it.gone)) P.world.items = P.world.items.filter((it) => !it.gone);
    s.tipT -= dt;
    if (s.tipT <= 0) { s.tipT = 0.4; scanTips(); }
    timers(dt);
  }

  function timers(dt) {
    const s = P.state;
    if (s.sayT > 0) {
      s.sayT -= dt;
      if (s.sayT <= 0) { if (s.queue.length) P.say.apply(null, s.queue.shift()); else P.ui.bubble.classList.remove('show'); }
    }
    s.hudT -= dt;
    if (s.hudT <= 0) { s.hudT = 0.25; P.ui.time.textContent = P.fmt(s.time); P.updateStatus(); P.tabUpdate(); }
    const sv = Math.round(s.shield * 20) / 20;
    if (P.ui.shield.value !== sv) P.ui.shield.value = sv;
  }

  function scanTips() {
    const s = P.state, V = P.view;
    const inView = (o) => o.y + o.h > V.sy && o.y < V.sy + V.vh && o.x + o.w > V.sx && o.x < V.sx + V.vw;
    const seen = (role) => P.world.items.some((it) => it.role === role && inView(it));
    if (!s.tips.frag && s.frags.some((f) => !f.taken && !f.inChest && inView(f))) P.tip('frag', 'Un fragment du drapeau ⚑ ! Attrapons-le.', 2.4);
    if (!s.tips.enemy && s.enemies.some((e) => e.alive && inView(e))) P.tip('enemy', 'Un mot <b>corrompu</b> s’est échappé du texte ! Saute dessus, glisse dessus ou lance une boule de neige (<kbd>X</kbd>).', 4);
    if (!s.tips.hazard && seen('hazard')) P.tip('hazard', 'Attention : les <code>&lt;hr&gt;</code> et le texte <code>&lt;del&gt;</code> sont des lasers. Passe quand ils s’éteignent… ou lève le bouclier (<kbd>C</kbd>) !', 4);
    if (!s.tips.bricks && seen('brick')) P.tip('bricks', 'Un <code>&lt;table&gt;</code> ! Ses cellules sont des briques cassables.', 3);
    if (!s.tips.firewall && seen('firewall')) P.tip('firewall', 'Ce <code>&lt;form&gt;</code> est un <b>pare-feu</b> : posé dessus, mon bouclier KPS 🛡 se recharge (<kbd>C</kbd> pour l’activer).', 4);
    if (!s.tips.switch && seen('switch')) P.tip('switch', 'Une case à cocher ? C’est un <b>interrupteur</b> : touche-la pour couper les lasers ⏻', 3.4);
    if (!s.tips.chestSeen && seen('chest')) P.tip('chestSeen', 'Un <code>&lt;details&gt;</code> fermé… un <b>coffre</b> ! <kbd>E</kbd> dessus pour l’ouvrir.', 3.4);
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
    cl.toggle('has-shield', !!s.shieldOn);
    cl.toggle('is-surprised', s.surpriseT > 0 || (!pg.ground && !pg.climb && !pg.dive && pg.vy > 760));
    cl.toggle('is-sleep', s.idleT > 8 && !!pg.ground && !s.won && !s.tour && pg.anim === 'idle');
    u.shieldRow.classList.toggle('on', !!s.shieldOn);
    for (const e of s.enemies) if (e.alive) place(e.el, e.x + ox, e.y + oy);
    for (const f of s.frags) if (!f.taken) place(f.el, f.x + ox, f.y + oy);
    for (const f of s.fish) if (!f.taken) place(f.el, f.x + ox, f.y + oy);
    for (const b of s.snow) place(b.el, b.x + ox, b.y + oy);
    for (const p of s.parts) place(p.el, p.x + ox, p.y + oy);
    for (const p of s.pops) { place(p.el, p.x + ox, p.y + oy); p.el.style.opacity = Math.min(1, p.life / 0.5); }
    for (const b of s.bullets) place(b.el, b.x + ox, b.y + oy);
    for (const b of s.bridges) place(b.el, b.x + ox, b.y + oy);
    if (s.boss && !s.boss.dead) place(s.boss.el, s.boss.x + ox, s.boss.y + oy);
    if (P.term) place(P.term.el, P.term.x + ox, P.term.y + oy);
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
    if (h && !s.termFocus) {
      if (u.hint.textContent !== h.label) u.hint.textContent = h.label;
      u.hint.style.display = 'block';
      place(u.hint, h.x + ox, h.y + oy - 26);
    } else u.hint.style.display = 'none';
    renderArrows(ox, oy);
    if (s.vision) renderVision(ox, oy);
  }

  // Flèches au bord de l'écran vers les fragments hors champ (et vers le terminal / le boss).
  function renderArrows(ox, oy) {
    const s = P.state, V = P.view, W = innerWidth;
    const top = V.oy + 10, bottom = V.oy + V.vh - 72;
    for (const f of s.frags) {
      if (!f.arrow) { f.arrow = P.$('div', 'pg-arrow'); P.root.appendChild(f.arrow); }
      const off = !f.taken && (f.y + f.h < V.sy || f.y > V.sy + V.vh);
      f.arrow.style.display = off ? 'block' : 'none';
      if (!off) continue;
      const up = f.y < V.sy;
      f.arrow.textContent = (up ? '▲' : '▼') + ' ⚑' + (f.inChest ? ' (coffre)' : '');
      place(f.arrow, P.clamp(f.x + ox, 8, W - (up ? 300 : 110)), up ? top : bottom);
    }
    const t = P.term, ta = P.ui.termArrow;
    const goal = s.frags.length > 0 && s.frags.every((f) => f.taken);
    const offT = !!t && goal && t.y > V.sy + V.vh;
    ta.style.display = offT ? 'block' : 'none';
    if (offT) {
      const label = s.boss && !s.boss.dead ? '▼ kernel_panic.exe' : '▼ terminal';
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

  /* ---------- Visite guidée (pour le jury) : Pingu présente chaque détournement ---------- */
  const TOUR = [
    ['checkpoint', 'Les titres <code>&lt;h1&gt;</code>…<code>&lt;h3&gt;</code> sont des <b>checkpoints</b> : Pingu y sauvegarde sa progression.'],
    ['platform', 'Paragraphes, sections, <code>&lt;div&gt;</code> avec du texte… deviennent des <b>plateformes</b>, traversables par-dessous.'],
    ['ladder', 'Les listes <code>&lt;ul&gt;</code> / <code>&lt;ol&gt;</code> sont des <b>échelles</b> : chaque <code>&lt;li&gt;</code> est un barreau.'],
    ['portal', 'Les ancres <code>&lt;a href="#…"&gt;</code> sont des <b>portails</b> qui téléportent vers leur cible.'],
    ['spring', 'Les <code>&lt;button&gt;</code> sont des <b>trampolines</b> (le bouton s’écrase sous Pingu).'],
    ['ice', 'Les champs <code>&lt;input&gt;</code>, <code>&lt;textarea&gt;</code> et <code>&lt;select&gt;</code> sont de la <b>glace</b>.'],
    ['wall', 'Images et SVG sont des <b>murs</b> solides.'],
    ['brick', 'Les cellules <code>&lt;td&gt;</code> d’un tableau sont des <b>briques</b> : coup de tête, plongeon ou boule de neige.'],
    ['hazard', 'Les <code>&lt;hr&gt;</code> et le texte barré <code>&lt;del&gt;</code> sont des <b>lasers</b> clignotants.'],
    ['switch', 'Une case <code>&lt;input type="checkbox"&gt;</code> est un <b>interrupteur</b> : elle se coche pour de vrai et coupe les lasers.'],
    ['lift', 'Un curseur <code>&lt;input type="range"&gt;</code> est un <b>ascenseur</b> : il monte pour de vrai et sa valeur suit l’altitude.'],
    ['chest', 'Un <code>&lt;details&gt;</code> est un <b>coffre</b> : <kbd>E</kbd> l’ouvre (attribut <code>open</code>) et révèle un fragment.'],
    ['firewall', 'Un <code>&lt;form&gt;</code> est un <b>pare-feu</b> : il recharge le <b>bouclier KPS</b> (<kbd>C</kbd>), la protection de Pingu.'],
    ['enemy', 'Les <b>mots corrompus</b> sont de vrais mots arrachés au texte : battus, ils retournent dans leur phrase.'],
    ['terminal', 'Le <b>terminal</b> est un vrai <code>&lt;form&gt;</code> : on peut y taper des commandes (<code>help</code>), et Pingu y soumet le drapeau.'],
    ['select', 'Dernier secret : <b>surligne du texte</b> à la souris, il devient un pont de glace 🧊. À toi de jouer !'],
  ];

  P.startTour = function () {
    const s = P.state, W = P.world;
    const steps = [];
    for (const [key, text] of TOUR) {
      let target = null;
      if (key === 'enemy') { const e = s.enemies.find((x) => x.alive); if (e) target = { x: e.x, y: e.y + e.h, w: e.w, h: 0, ref: e }; }
      else if (key === 'terminal') target = P.term && P.term.item;
      else if (key === 'select') target = (s.spawn.el && W.byEl.get(s.spawn.el)) || null;
      else {
        // De préférence un élément avec de la place au-dessus (Pingu s'y pose) et pas collé au bord de la page.
        const all = W.items.filter((it) => it.role === key && !it.gone && it.w >= 12).sort((a, b) => a.y - b.y || a.x - b.x);
        target = all.find((it) => it.y >= P.cfg.h + 40) || all[0] || null;
      }
      if (target) steps.push({ key, text, target });
    }
    s.tour = { steps, i: -1, t: 0, focus: null };
    P.toggleVision(true);
    tourGo(0);
  };

  function tourGo(i) {
    const s = P.state, T = s.tour, pg = P.player;
    if (!T) return;
    if (i >= T.steps.length) { P.endTour(); return; }
    i = Math.max(0, i);
    T.i = i;
    T.t = 6;
    const st = T.steps[i], it = st.target;
    if (T.focus) { if (T.focus.classList.contains('pg-focus')) T.focus.classList.remove('pg-focus'); else P.unpoke(T.focus); }
    T.focus = null;
    const el = st.key === 'enemy' ? st.target.ref.el : it.el;
    if (el) {
      if (el.closest('.pingu-ui')) el.classList.add('pg-focus'); else P.addClass(el, 'pingu-focus');
      T.focus = el;
    }
    const tx = st.key === 'enemy' ? it.x - 46 : it.x + Math.min(16, Math.max(0, it.w - pg.w) / 2);
    Object.assign(pg, { x: P.clamp(tx, 0, P.world.docW - pg.w), y: Math.max(0, it.y - pg.h - 1), vx: 0, vy: 0, climb: null, ground: null, dive: false });
    if (pg.slide) P.setSlide(pg, false);
    P.setAnim(pg, 'idle');
    pg.el.classList.remove('is-unwarp');
    void pg.el.offsetWidth;
    pg.el.classList.add('is-unwarp');
    P.sfx('portal');
    P.say('<b>Visite ' + (i + 1) + '/' + T.steps.length + '</b> · ' + st.text + '<br><small>Espace / → : suivant · ← : précédent · Échap : jouer</small>', 99);
  }

  function updateTour(dt) {
    const s = P.state, T = s.tour, H = P.input.hit;
    T.t -= dt;
    if (H.left) tourGo(T.i - 1);
    else if (T.t <= 0 || H.jump || H.right || H.act) tourGo(T.i + 1);
  }

  P.endTour = function () {
    const s = P.state, T = s.tour;
    if (!T) return;
    if (T.focus) { T.focus.classList.remove('pg-focus'); P.unpoke(T.focus); }
    s.tour = null;
    P.toggleVision(false);
    s.checkpoint = s.spawn;
    P.respawn(false);
    P.player.el.classList.remove('is-unwarp');
    P.say('Fin de la visite ! À toi de jouer : trouve les ' + s.frags.length + ' fragments ⚑', 3.2);
  };

  P.ready = true;
})();
