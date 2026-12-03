/* ===== 09-ui.js : HUD, bulles, boîtes de dialogue, terminal interactif, onglet du navigateur ===== */
(function () {
  'use strict';
  const P = window.PinguKPS;

  /* ---------- HUD (des <output> et un <meter>) ---------- */
  const HELP = '<kbd>←</kbd><kbd>→</kbd> bouger · <kbd>Espace</kbd> sauter ×2 · <kbd>↑</kbd> échelle / lien · <kbd>↓</kbd> glisser / plonger · ' +
    '<kbd>X</kbd> neige (<kbd>↑</kbd>+<kbd>X</kbd> haut) · <kbd>C</kbd> bouclier · <kbd>E</kbd> action · 🖱 surligner = pont · <kbd>V</kbd> vision · <kbd>P</kbd> pause';

  P.buildUI = function () {
    const root = P.$('div', 'pingu-ui pg-root');
    document.body.appendChild(root);
    P.root = root;
    const c = P.cfg;
    const hud = P.$('div', 'pg-hud',
      '<div class="pg-hud-title"><span>🐧 Pingu.exe</span><output class="pg-time">0:00</output></div>' +
      '<div>Intégrité <span class="pg-hearts"></span></div>' +
      '<div class="pg-shield-row">Bouclier <meter class="pg-shield-m" min="0" max="' + c.shieldMax + '" low="1" high="' + (c.shieldMax * 0.8) + '" optimum="' + c.shieldMax + '" value="' + c.shieldMax + '"></meter> <kbd>C</kbd></div>' +
      '<output class="pg-flag"></output>' +
      '<div><output class="pg-score">0</output> pts · mots <output class="pg-words">0/0</output></div>' +
      '<output class="pg-status"></output>' +
      '<div><button type="button" data-act="vision" aria-pressed="false">Vision (V)</button>' +
      '<button type="button" data-act="mute" aria-pressed="' + P.muted + '">Muet (M)</button>' +
      '<button type="button" data-act="quit">Quitter (Échap)</button></div>');
    hud.addEventListener('click', (e) => {
      const b = e.target.closest('button');
      if (!b) return;
      b.blur();
      const a = b.dataset.act;
      if (a === 'vision') P.toggleVision(); else if (a === 'mute') P.toggleMute(); else if (a === 'quit') P.stop();
    });
    root.appendChild(hud);
    root.appendChild(P.$('div', 'pg-help', HELP));
    const bubble = P.$('div', 'pg-bubble'), hint = P.$('div', 'pg-hint'), termArrow = P.$('div', 'pg-arrow term', '▼ terminal');
    bubble.setAttribute('role', 'status');
    bubble.setAttribute('aria-live', 'polite');
    root.append(bubble, hint, termArrow);
    P.ui = {
      hud, bubble, hint, termArrow,
      hearts: hud.querySelector('.pg-hearts'), flag: hud.querySelector('.pg-flag'),
      score: hud.querySelector('.pg-score'), words: hud.querySelector('.pg-words'), time: hud.querySelector('.pg-time'),
      shield: hud.querySelector('.pg-shield-m'), shieldRow: hud.querySelector('.pg-shield-row'), status: hud.querySelector('.pg-status'),
    };
    if (window.matchMedia && matchMedia('(pointer: coarse)').matches) buildTouch(root);
  };

  function buildTouch(root) {
    const tc = P.$('div', 'pg-touch',
      '<div><button data-k="left" aria-label="Gauche">◀</button><button data-k="right" aria-label="Droite">▶</button><button data-k="down" aria-label="Bas">▼</button></div>' +
      '<div><button data-k="shield" aria-label="Bouclier KPS">🛡</button><button data-k="fire" aria-label="Boule de neige">❄</button>' +
      '<button data-k="act" aria-label="Action">E</button><button data-k="up" aria-label="Haut">▲</button><button data-k="jump" aria-label="Sauter">⤒</button></div>');
    tc.querySelectorAll('button').forEach((b) => {
      const k = b.dataset.k;
      b.addEventListener('pointerdown', (e) => { e.preventDefault(); P.audio(); P.press(k); P.state.idleT = 0; });
      ['pointerup', 'pointercancel', 'pointerleave'].forEach((t) => b.addEventListener(t, () => P.release(k)));
      b.addEventListener('contextmenu', (e) => e.preventDefault());
    });
    root.appendChild(tc);
  }

  P.updateHUD = function () {
    const s = P.state, u = P.ui;
    if (!u) return;
    u.hearts.textContent = '♥'.repeat(Math.max(0, s.hp)) + '♡'.repeat(Math.max(0, P.cfg.maxHp - s.hp));
    u.flag.textContent = P.flagString(false);
    u.score.textContent = s.score;
    u.words.textContent = s.restored + '/' + s.totalWords;
  };
  P.updateStatus = function () {
    const s = P.state, u = P.ui;
    if (!u) return;
    let txt = '';
    if (s.laserOffT > 0) txt = '⏻ lasers coupés · ' + Math.ceil(s.laserOffT) + ' s';
    else if (s.boss && !s.boss.dead) txt = '☠ kernel_panic.exe · ' + s.boss.hp + '/' + s.boss.max;
    if (u.status.textContent !== txt) u.status.textContent = txt;
  };

  P.flagString = function (full) {
    return 'KPS{' + P.state.frags.map((f) => (full || f.taken ? f.txt : '·'.repeat(f.txt.length))).join('') + '}';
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
  // Une astuce ne s'affiche qu'une fois par partie.
  P.tip = function (key, html, dur) {
    const s = P.state;
    if (!s.tips || s.tips[key] || s.tour) return;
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
    else if (typeof force !== 'boolean') P.say('Vision DOM : chaque balise révèle son rôle dans le jeu.', 2.4);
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

  /* ---------- Terminal final : un vrai <form>, dans lequel on peut taper ---------- */
  P.buildTerminal = function () {
    const f = P.$('form', 'pg-terminal');
    f.noValidate = true;
    f.setAttribute('autocomplete', 'off');
    f.setAttribute('aria-label', 'Terminal de reboot');
    f.innerHTML = '<div class="pg-term-bar"><i></i><i></i><i></i><span>pingu@kps:~</span></div>' +
      '<div class="pg-term-body"><pre class="pg-term-log"></pre>' +
      '<label><span>$</span><input name="cmd" readonly tabindex="-1" autocomplete="off" spellcheck="false" aria-label="Commande" placeholder="E : taper une commande"></label>' +
      '<button type="submit" tabindex="-1" aria-label="Exécuter">⏎</button>' +
      '<output>En attente des ' + P.cfg.fragments.length + ' fragments…</output></div>';
    f.addEventListener('submit', onSubmit);
    const input = f.querySelector('input');
    input.addEventListener('focus', () => { if (!P.state.termFocus && !P.term.auto) P.termFocus(); });
    input.addEventListener('blur', () => { if (P.state.termFocus) P.termBlur(); });
    P.root.appendChild(f);
    P.term = { el: f, input, log: f.querySelector('.pg-term-log'), out: f.querySelector('output'), x: 0, y: 0, w: 300, h: 150, busy: false, auto: false };
    P.term.item = { el: f, role: 'terminal', x: 0, y: 0, w: 0, h: 0 };
    termLog('KPS rescue shell — tape <b>help</b>');
  };

  // Après chaque lecture du DOM : le terminal est (re)posé tout en bas à droite de la page.
  P.scanHooks.push((items, byEl) => {
    const t = P.term, W = P.world;
    if (!t) return;
    t.w = t.el.offsetWidth || 300;
    t.h = t.el.offsetHeight || 150;
    t.x = P.clamp(W.docW - t.w - 24, 8, Math.max(8, W.docW - t.w - 8));
    t.y = W.docH - t.h - 4;
    Object.assign(t.item, { x: t.x, y: t.y, w: t.w, h: t.h });
    items.push(t.item);
    byEl.set(t.el, t.item);
  });

  function termLog(html) {
    const t = P.term;
    t.log.insertAdjacentHTML('beforeend', '<div>' + html + '</div>');
    while (t.log.childElementCount > 40) t.log.firstElementChild.remove();
    t.log.scrollTop = t.log.scrollHeight;
  }

  P.termFocus = function () {
    const s = P.state, t = P.term;
    if (!t || s.won || t.auto) return;
    s.termFocus = true;
    P.clearInput();
    t.input.readOnly = false;
    t.input.tabIndex = 0;
    t.input.placeholder = 'help, ls, cat flag.txt…  (Échap : retour au jeu)';
    t.el.classList.add('focus');
    try { t.input.focus({ preventScroll: true }); } catch (e) { t.input.focus(); }
    P.tip('term', 'Le terminal est un vrai <code>&lt;form&gt;</code> : tape <b>help</b> puis Entrée. <kbd>Échap</kbd> pour revenir au jeu.', 3.5);
  };
  P.termBlur = function () {
    const s = P.state, t = P.term;
    s.termFocus = false;
    if (!t) return;
    t.input.readOnly = true;
    t.input.tabIndex = -1;
    t.input.placeholder = 'E : taper une commande';
    t.el.classList.remove('focus');
    if (document.activeElement === t.input) t.input.blur();
    P.clearInput();
  };

  P.canReboot = function () {
    const s = P.state;
    return s.frags.length > 0 && s.frags.every((f) => f.taken) && (!P.cfg.boss || (!!s.boss && s.boss.dead));
  };
  function denyReason() {
    const s = P.state, got = s.frags.filter((f) => f.taken).length, n = s.frags.length;
    if (got < n) return 'ACCESS DENIED — fragments : ' + got + '/' + n;
    return 'ACCESS DENIED — kernel_panic.exe tourne encore';
  }

  P.checkTerminal = function (pg, dt) {
    const t = P.term, s = P.state;
    if (!t || t.busy || s.won || pg.dead) return;
    s.termCd -= dt;
    if (!P.atTerminal(pg)) return;
    if (P.canReboot()) { P.typeFlag(); return; }
    if (s.termCd > 0) return;
    s.termCd = 2.5;
    deny();
    const got = s.frags.filter((f) => f.taken).length, n = s.frags.length;
    P.say(got < n ? 'Il me manque ' + (n - got) + ' fragment' + (n - got > 1 ? 's' : '') + ' du drapeau…' : 'Le terminal est verrouillé tant que <b>kernel_panic.exe</b> tourne !', 2.2);
  };
  function deny() {
    const t = P.term;
    t.el.classList.remove('deny');
    void t.el.offsetWidth;
    t.el.classList.add('deny');
    t.out.textContent = denyReason();
    P.sfx('deny');
  }

  // Pingu tape lui-même la commande de reboot, puis soumet le <form>.
  P.typeFlag = function () {
    const t = P.term, s = P.state;
    if (!t || t.busy) return;
    t.busy = true;
    t.auto = true;
    if (s.termFocus) P.termBlur();
    const cmd = 'sudo reboot --flag ' + P.flagString(true);
    let i = 0;
    t.out.textContent = 'Vérification du drapeau…';
    const step = () => {
      if (P.state !== s || !s.running) return;
      t.input.value = cmd.slice(0, ++i);
      if (i % 2) P.sfx('key');
      if (i < cmd.length) { setTimeout(step, 32); return; }
      setTimeout(() => {
        if (P.state !== s || !s.running) return;
        t.el.classList.remove('ready');
        t.el.classList.add('ok');
        t.out.textContent = 'ACCESS GRANTED ✔ reboot en cours…';
        if (t.el.requestSubmit) t.el.requestSubmit(); else P.win();
      }, 350);
    };
    step();
  };

  function onSubmit(e) {
    e.preventDefault();
    const t = P.term, s = P.state;
    if (t.auto) { P.win(); return; }
    const cmd = t.input.value.trim();
    t.input.value = '';
    if (!cmd) return;
    s.history.push(cmd);
    termLog('<span class="pg-prompt">$</span> ' + P.esc(cmd));
    run(cmd);
  }

  const FILES = {
    'kernel.log': 'Kernel panic - not syncing: Attempted to kill the DOM!',
    'README.kps': 'KPS — Kernel Panic Systems, association étudiante de l’ESIEA Paris. Mascotte officielle : Pingu 🐧',
    'pingu.png': 'cat: pingu.png: c’est un pingouin, pas un chat.',
  };
  function run(cmd) {
    const s = P.state, out = termLog;
    const parts = cmd.split(/\s+/), name = parts[0].toLowerCase(), arg = parts.slice(1).join(' ');
    const got = s.frags.filter((f) => f.taken).length;
    if (/^sudo\s+rm\s/.test(cmd) || cmd === 'rm -rf /') {
      out('Bien essayé 😏 Pingu protège ce système.');
      P.say('Hé ! On ne <code>rm -rf</code> pas ma page !', 2);
      return;
    }
    if (/^(sudo\s+)?reboot\b/.test(cmd)) {
      if (P.canReboot()) { out('Flag accepté. Reboot…'); P.typeFlag(); }
      else { out(P.esc(denyReason())); deny(); }
      return;
    }
    switch (name) {
      case 'help': out('help · ls · cat &lt;fichier&gt; · whoami · uname -a · neofetch · history · pingusay &lt;texte&gt; · kps · sudo reboot --flag · clear · exit'); break;
      case 'ls': out('flag.txt  kernel.log  README.kps  pingu.png'); break;
      case 'cat':
        if (arg === 'flag.txt') out(P.esc(P.flagString(false)) + (got < s.frags.length ? '  (' + got + '/' + s.frags.length + ')' : ''));
        else if (FILES[arg]) out(P.esc(FILES[arg]));
        else out('cat: ' + P.esc(arg || '?') + ': aucun fichier ou dossier de ce type');
        break;
      case 'whoami': out('pingu'); break;
      case 'uname': out('Linux kps 6.6.6-pingu #1 SMP PREEMPT_DYNAMIC x86_64 GNU/Linux'); break;
      case 'neofetch':
        out('<span class="pg-neo">  ◠ ◠ </span> <b>pingu@kps</b>');
        out('<span class="pg-neo">   ◆  </span> OS : PinguOS (édition DOM)');
        out('<span class="pg-neo"> ( ⌒ )</span> Uptime : ' + P.fmt(s.time) + ' · Fragments : ' + got + '/' + s.frags.length + ' · Mots : ' + s.restored + '/' + s.totalWords);
        break;
      case 'history': out(s.history.map((h, i) => (i + 1) + '  ' + P.esc(h)).join('<br>')); break;
      case 'pingusay': case 'cowsay': P.say(P.esc(arg || 'Coin ? Non, je suis un pingouin.'), 2.6); out('🐧 ' + P.esc(arg || '…')); break;
      case 'kps': out('Kernel Panic Systems · ESIEA Paris · défi « Le pingouin prend la page ! » · Nuit de l’Info 2026'); break;
      case 'clear': P.term.log.textContent = ''; break;
      case 'exit': case 'logout': P.termBlur(); break;
      case 'sudo': out('[sudo] mot de passe pour pingu : ************ … Pingu ne donne pas son mot de passe 🙅'); break;
      default: out(P.esc(name) + ' : commande introuvable (tape <b>help</b>)');
    }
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
    const got = s.frags.filter((f) => f.taken).length;
    const t = s.won ? '✔ Page rebootée · Pingu' : (s.boss && !s.boss.dead ? '☠ kernel_panic.exe ' + s.boss.hp + '/' + s.boss.max : '💥 Kernel panic · ⚑ ' + got + '/' + s.frags.length) + ' · Pingu';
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
