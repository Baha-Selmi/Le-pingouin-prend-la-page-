/* ===== ui.js : HUD, bulles, boîtes de dialogue, poste de sauvegarde, onglet du navigateur ===== */
(function () {
  'use strict';
  const P = window.PinguKPS;

  /* ---------- HUD et barre d'aide ---------- */
  const HELP = '<kbd>←</kbd><kbd>→</kbd> marcher · <kbd>Espace</kbd> sauter (×2 = voler) · <kbd>↑</kbd> grimper / téléporteur · ' +
    '<kbd>↓</kbd> glisser / plonger · 🖱 surligner = pont · <kbd>V</kbd> vision · <kbd>P</kbd> pause · <kbd>Échap</kbd> quitter';

  P.buildUI = function () {
    const root = P.$('div', 'pingu-ui pg-root');
    document.body.appendChild(root);
    P.root = root;
    const hud = P.$('div', 'pg-hud',
      '<div class="pg-hud-title"><span>🐧 PINGU</span><output class="pg-time">0:00</output></div>' +
      '<div class="pg-hud-row"><span class="pg-hearts"></span><span>⭐ <output class="pg-score">0</output></span></div>' +
      '<div class="pg-letters" aria-label="Lettres trouvées"></div>' +
      '<div class="pg-hud-row small"><span>mots remis</span><output class="pg-words">0/0</output></div>' +
      '<output class="pg-status"></output>' +
      '<div><button type="button" data-act="vision" aria-pressed="false">Vision (V)</button>' +
      '<button type="button" data-act="mute" aria-pressed="' + P.muted + '">Son (M)</button>' +
      '<button type="button" data-act="quit">Quitter</button></div>');
    hud.addEventListener('click', (e) => {
      const b = e.target.closest('button');
      if (!b) return;
      b.blur();
      const a = b.dataset.act;
      if (a === 'vision') P.toggleVision(); else if (a === 'mute') P.toggleMute(); else if (a === 'quit') P.stop();
    });
    root.appendChild(hud);
    root.appendChild(P.$('div', 'pg-help', HELP));
    const bubble = P.$('div', 'pg-bubble'), hint = P.$('div', 'pg-hint'), diskArrow = P.$('div', 'pg-arrow disk');
    bubble.setAttribute('role', 'status');
    bubble.setAttribute('aria-live', 'polite');
    root.append(bubble, hint, diskArrow);
    P.ui = {
      hud, bubble, hint, diskArrow,
      hearts: hud.querySelector('.pg-hearts'), letters: hud.querySelector('.pg-letters'),
      score: hud.querySelector('.pg-score'), words: hud.querySelector('.pg-words'), time: hud.querySelector('.pg-time'),
      status: hud.querySelector('.pg-status'),
    };
    if (window.matchMedia && matchMedia('(pointer: coarse)').matches) buildTouch(root);
  };

  function buildTouch(root) {
    const tc = P.$('div', 'pg-touch',
      '<div><button data-k="left" aria-label="Gauche">◀</button><button data-k="right" aria-label="Droite">▶</button><button data-k="down" aria-label="Bas">▼</button></div>' +
      '<div><button data-k="up" aria-label="Haut">▲</button><button data-k="jump" aria-label="Sauter">⤒</button></div>');
    tc.querySelectorAll('button').forEach((b) => {
      const k = b.dataset.k;
      b.addEventListener('pointerdown', (e) => { e.preventDefault(); P.audio(); P.press(k); P.state.idleT = 0; });
      ['pointerup', 'pointercancel', 'pointerleave'].forEach((t) => b.addEventListener(t, () => P.release(k)));
      b.addEventListener('contextmenu', (e) => e.preventDefault());
    });
    root.appendChild(tc);
  }

  P.lettersString = () => P.state.letters.map((f) => (f.taken ? f.txt : '_')).join(' ');

  P.updateHUD = function () {
    const s = P.state, u = P.ui;
    if (!u) return;
    u.hearts.textContent = '♥'.repeat(Math.max(0, s.hp)) + '♡'.repeat(Math.max(0, P.cfg.maxHp - s.hp));
    u.letters.innerHTML = s.letters.map((f) => '<span' + (f.taken ? ' class="got">' + P.esc(f.txt) : '>?') + '</span>').join('');
    u.score.textContent = s.score;
    u.words.textContent = s.restored + '/' + s.totalWords;
  };
  P.updateStatus = function () {
    const s = P.state, u = P.ui;
    if (!u) return;
    let txt = '';
    if (s.demo) txt = '🎓 DÉMO · étape ' + (s.demo.i + 1) + '/' + s.demo.steps.length;
    else if (s.boss && !s.boss.dead) txt = '🐛 BUG 2000 ' + '♥'.repeat(s.boss.hp);
    if (u.status.textContent !== txt) u.status.textContent = txt;
  };

  /* ---------- Bulles et astuces ---------- */
  P.say = function (html, dur) {
    const s = P.state, b = P.ui && P.ui.bubble;
    if (!b) return;
    b.innerHTML = html;
    b.classList.add('show');
    s.sayT = dur || 2.6;
    s.bw = b.offsetWidth;
    s.bh = b.offsetHeight;
  };
  // Une astuce ne s'affiche qu'une fois par partie (et jamais pendant la démo, qui a ses propres bulles).
  P.tip = function (key, html, dur) {
    const s = P.state;
    if (!s.tips || s.tips[key] || s.demo) return;
    s.tips[key] = true;
    if (s.sayT <= 0) P.say(html, dur || 3.4);
    else if (s.queue.length < 3) s.queue.push([html, dur || 3.4]);
  };

  P.toggleVision = function (force) {
    const s = P.state;
    if (!s.running || !P.ui) return;
    s.vision = typeof force === 'boolean' ? force : !s.vision;
    P.ui.hud.querySelector('[data-act="vision"]').setAttribute('aria-pressed', String(s.vision));
    if (!s.vision) { s.xray.forEach((x) => x.remove()); s.xray = []; }
    else if (typeof force !== 'boolean') P.say('Vision DOM : chaque balise montre son rôle dans le jeu.', 2.4);
  };
  P.toggleMute = function () {
    P.muted = !P.muted;
    try { localStorage.setItem('pingu-kps-muted', P.muted ? '1' : '0'); } catch (e) { /* ignoré */ }
    const b = P.ui && P.ui.hud.querySelector('[data-act="mute"]');
    if (b) b.setAttribute('aria-pressed', String(P.muted));
  };
  P.togglePause = function () {
    const s = P.state;
    if (!s.running || s.won || !P.root || s.dialogOpen) return;
    s.paused = !s.paused;
    P.root.classList.toggle('pg-paused', s.paused);
    P.clearInput();
  };

  /* ---------- Boîtes de dialogue : de vrais <dialog> ---------- */
  P.dialog = function (html, buttons, escValue) {
    return new Promise((resolve) => {
      const s = P.state;
      const d = P.$('dialog', 'pg-dialog', html + '<div class="pg-dlg-foot"></div>');
      const foot = d.querySelector('.pg-dlg-foot');
      buttons.forEach((b) => {
        const btn = P.$('button', 'pg-btn' + (b.ghost ? ' ghost' : ''), P.esc(b.label));
        btn.type = 'button';
        btn.addEventListener('click', () => {
          if (b.action) b.action(btn);
          if (!b.keep) d.close(b.value);
        });
        foot.appendChild(btn);
      });
      d.addEventListener('close', () => {
        s.dialogOpen = false;
        const v = d.returnValue || escValue;
        d.remove();
        P.clearInput();
        resolve(v);
      }, { once: true });
      (P.root || document.body).appendChild(d);
      s.dialogOpen = true;
      P.clearInput();
      if (typeof d.showModal === 'function') d.showModal(); else d.setAttribute('open', '');
      const first = foot.querySelector('button');
      if (first) first.focus();
    });
  };

  /* ---------- Poste de sauvegarde : un vrai <form>, tout en bas de la page ----------
     Avec les 5 lettres (et le Bug de l'an 2000 battu), Pingu y sauvegarde la page sur disquette :
     la <progress> se remplit, puis le formulaire est soumis pour de bon. */
  P.buildDisk = function () {
    const f = P.$('form', 'pg-disk');
    f.noValidate = true;
    f.setAttribute('aria-label', 'Sauvegarde de la page');
    f.innerHTML = '<div class="pg-disk-bar"><span>💾 SAUVEGARDE.EXE</span><i>×</i></div>' +
      '<div class="pg-disk-body"><span class="pg-disk-icon">💾</span><div><b>Sauvegarder la page</b>' +
      '<progress max="100" value="0"></progress><output></output></div></div>';
    f.addEventListener('submit', (e) => { e.preventDefault(); if (P.disk.busy) P.win(); });
    P.root.appendChild(f);
    P.disk = { el: f, bar: f.querySelector('progress'), out: f.querySelector('output'), x: 0, y: 0, w: 260, h: 110, busy: false };
    P.disk.item = { el: f, role: 'disk', x: 0, y: 0, w: 0, h: 0 };
    P.disk.out.textContent = 'Il faut les lettres ' + P.cfg.letters;
  };

  // Après chaque lecture du DOM : le poste est (re)posé tout en bas à droite de la page.
  P.scanHooks.push((items, byEl) => {
    const t = P.disk, W = P.world;
    if (!t) return;
    t.w = t.el.offsetWidth || 260;
    t.h = t.el.offsetHeight || 110;
    t.x = P.clamp(W.docW - t.w - 24, 8, Math.max(8, W.docW - t.w - 8));
    t.y = W.docH - t.h - 4;
    Object.assign(t.item, { x: t.x, y: t.y, w: t.w, h: t.h });
    items.push(t.item);
    byEl.set(t.el, t.item);
  });

  P.atDisk = function (pg) {
    const t = P.disk;
    return !!t && P.overlap(pg, { x: t.x - 8, y: t.y - 10, w: t.w + 16, h: t.h + 18 });
  };
  P.canSave = function () {
    const s = P.state;
    return s.letters.length > 0 && s.letters.every((f) => f.taken) && (!P.cfg.boss || (!!s.boss && s.boss.dead));
  };

  P.checkDisk = function (pg, dt) {
    const t = P.disk, s = P.state;
    if (!t || t.busy || s.won || pg.dead || s.demo) return;
    s.diskCd -= dt;
    if (!P.atDisk(pg)) return;
    if (P.canSave()) { startSave(); return; }
    if (s.diskCd > 0) return;
    s.diskCd = 2.5;
    const missing = s.letters.filter((f) => !f.taken).length;
    const why = missing ? 'Il manque ' + missing + ' lettre' + (missing > 1 ? 's' : '') + ' : ' + P.lettersString() : 'Le Bug de l’an 2000 bloque la sauvegarde !';
    t.out.textContent = why;
    t.el.classList.remove('deny');
    void t.el.offsetWidth;
    t.el.classList.add('deny');
    P.sfx('deny');
    P.say(why, 2.2);
  };

  function startSave() {
    const t = P.disk, s = P.state;
    t.busy = true;
    t.el.classList.add('saving');
    let v = 0;
    const timer = setInterval(() => {
      if (P.state !== s || !s.running) { clearInterval(timer); return; }
      v = Math.min(100, v + 4);
      t.bar.value = v;
      t.out.textContent = v < 100 ? 'Sauvegarde sur disquette… ' + v + ' %' : 'Page sauvegardée ✔';
      if (v % 12 === 0) P.sfx('save');
      if (v < 100) return;
      clearInterval(timer);
      t.el.classList.add('ok');
      if (t.el.requestSubmit) t.el.requestSubmit(); else P.win();
    }, 60);
  }

  /* ---------- Onglet du navigateur : titre et favicon détournés pendant la partie ---------- */
  function faviconSVG() {
    const p = P.paths;
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="2 2 134 174"><defs><linearGradient id="g" gradientUnits="userSpaceOnUse" x1="63.9" y1="44.8" x2="114.7" y2="80.4">' + p.STOPS + '</linearGradient></defs>' +
      '<g fill="none" stroke="url(#g)" stroke-width="9" stroke-linecap="round" stroke-linejoin="round">' +
      '<path fill="#fff" stroke="none" d="' + p.SHIELD + ' Z"/><path d="' + p.SHIELD + '"/>' +
      '<path fill="#fff" stroke="none" d="' + p.SIDES + ' ' + p.BOTTOM + ' Z"/><path d="' + p.SIDES + '"/>' +
      '<path d="M47.5 148.5 C47.5 127 52 99 69 99 C86 99 90.5 127 90.5 148.5"/><path d="M48.5 46.5 Q54.5 40 60.5 46.5 M77.5 46.5 Q83.5 40 89.5 46.5"/>' +
      '<path fill="url(#g)" stroke="none" d="M54.5 67 L69 58.5 L83.5 67 Z M57 70 L81 70 L69 80 Z"/></g></svg>';
  }
  P.tabStart = function () {
    const s = P.state;
    if (P.cfg.tabTitle === false || !document.head) return;
    s.tab = { title: document.title, icons: [] };
    document.querySelectorAll('link[rel~="icon"]').forEach((l) => s.tab.icons.push([l, l.parentNode, l.nextSibling]));
    s.tab.icons.forEach(([l]) => l.remove());
    const link = document.createElement('link');
    link.rel = 'icon';
    link.type = 'image/svg+xml';
    link.href = 'data:image/svg+xml,' + encodeURIComponent(faviconSVG());
    link.setAttribute('data-pingu', 'favicon');
    document.head.appendChild(link);
    s.tab.link = link;
  };
  P.tabUpdate = function () {
    const s = P.state;
    if (!s.tab) return;
    const t = s.won ? '✔ Page sauvegardée · Pingu'
      : (s.boss && !s.boss.dead ? '🐛 Bug 2000 ' + '♥'.repeat(s.boss.hp) : '🐧 ' + s.letters.map((f) => (f.taken ? f.txt : '_')).join('')) + ' · Pingu';
    if (document.title !== t) document.title = t;
  };
  P.tabStop = function () {
    const tab = P.state.tab;
    if (!tab) return;
    tab.link.remove();
    for (let i = tab.icons.length - 1; i >= 0; i--) {
      const [l, parent, next] = tab.icons[i];
      try { parent.insertBefore(l, next && next.parentNode === parent ? next : null); } catch (e) { parent.appendChild(l); }
    }
    document.title = tab.title;
    P.state.tab = null;
  };
})();
