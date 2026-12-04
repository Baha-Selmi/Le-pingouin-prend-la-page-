/* ===== world.js : lecture du DOM, rôles des balises, index spatial ===== */
(function () {
  'use strict';
  const P = window.PinguKPS;

  /* ---------- Ce que devient chaque élément HTML ---------- */
  P.ROLE_NAMES = {
    platform: 'plateforme', checkpoint: 'drapeau', ladder: 'échelle', spring: 'trampoline',
    ice: 'glace', portal: 'téléporteur', wall: 'mur', brick: 'brique',
    chest: 'coffre', switch: 'case bonus', lift: 'ascenseur', bridge: 'pont de glace', disk: 'sauvegarde',
    shield: 'bouclier', cloud: 'nuage rebondissant', laser: 'pont laser', conveyor: 'tapis roulant', popup: 'pop-up',
  };
  // Ordre = priorité : un élément prend le premier rôle qui lui correspond.
  const ROLE_DEFS = [
    ['portal', 'a[href^="#"]:not([href="#"])'],
    ['spring', 'button, input[type="submit"], input[type="button"], input[type="reset"], [role="button"]'],
    ['switch', 'input[type="checkbox"], input[type="radio"]'],
    ['lift', 'input[type="range"]'],
    ['ice', 'input, textarea, select'],
    ['ladder', 'ul, ol, menu'],
    ['wall', 'img, svg, video, canvas, iframe, picture, object, embed'],
    ['brick', 'td, th'],
    ['chest', 'details > summary'],
    ['shield', 'mark'],
    ['cloud', 'blockquote'],
    ['laser', 'hr'],
    ['checkpoint', 'h1, h2, h3'],
    ['platform', 'h4, h5, h6, p, pre, form, fieldset, figure, figcaption, label, legend, summary, dt, dd, caption, nav, header, footer, aside, article, section, address, details, progress, meter, output'],
  ];
  P.SOLID = new Set(['wall', 'brick']);
  // Les liens aussi : on se pose dessus, puis ↑ pour se téléporter.
  P.STANDABLE = new Set(['platform', 'checkpoint', 'ladder', 'spring', 'ice', 'portal', 'wall', 'brick', 'chest', 'lift', 'bridge', 'disk', 'cloud', 'laser', 'conveyor', 'popup']);
  P.PRIO = { spring: 4, cloud: 4, chest: 3, lift: 3, ice: 3, conveyor: 3, bridge: 2, popup: 2, laser: 2, checkpoint: 2, brick: 1, wall: 1 };
  P.LIFT_TRAVEL = 160;

  /* ---------- Styles calculés (mis en cache entre deux lectures « lourdes ») ---------- */
  let cache = new WeakMap();
  function info(el) {
    let i = cache.get(el);
    if (!i) {
      const cs = getComputedStyle(el);
      i = { pos: cs.position, hidden: cs.visibility === 'hidden' || cs.display === 'none' || cs.opacity === '0' };
      cache.set(el, i);
    }
    return i;
  }
  // Les éléments fixed/sticky bougent avec le défilement : on les ignore.
  function floats(el) {
    if (!el || el === document.body || el === document.documentElement || el === P.view.el) return false;
    const i = info(el);
    if (i.fl === undefined) i.fl = i.pos === 'fixed' || i.pos === 'sticky' || floats(el.parentElement);
    return i.fl;
  }
  P.isHidden = (el) => info(el).hidden;
  P.isFloating = floats;

  // Pages « tout en <div> » : une div qui contient du texte ou qui a un fond/une bordure devient une plateforme.
  function divInfo(el) {
    const i = info(el);
    if (i.txt === undefined) {
      let txt = false;
      for (const n of el.childNodes) if (n.nodeType === 3 && n.nodeValue.trim().length > 1) { txt = true; break; }
      const cs = getComputedStyle(el);
      const bg = cs.backgroundColor;
      const hasBg = (bg && bg !== 'transparent' && !/,\s*0\)$/.test(bg)) || cs.backgroundImage !== 'none';
      const hasBorder = parseFloat(cs.borderTopWidth) > 0 && !/none|hidden/.test(cs.borderTopStyle);
      i.txt = txt;
      i.deco = hasBg || hasBorder || cs.boxShadow !== 'none';
    }
    return i;
  }

  /* ---------- Index spatial : les objets sont rangés par bandes horizontales de 256 px ----------
     Chaque image, Pingu ne teste que les objets de sa bande au lieu de toute la page. */
  const CELL = 256;
  let stamp = 0;
  function indexItem(rows, it) {
    const top = it.role === 'lift' ? it.baseY - P.LIFT_TRAVEL : it.y;
    const bottom = (it.role === 'lift' ? it.baseY : it.y) + it.h;
    for (let r = Math.floor(top / CELL), r1 = Math.floor(bottom / CELL); r <= r1; r++) {
      let row = rows.get(r);
      if (!row) rows.set(r, (row = []));
      row.push(it);
    }
  }
  P.near = function (y0, y1) {
    const out = [], st = ++stamp, rows = P.world.rows;
    for (let r = Math.floor(y0 / CELL), r1 = Math.floor(y1 / CELL); r <= r1; r++) {
      const row = rows.get(r);
      if (!row) continue;
      for (const it of row) if (it._q !== st && !it.gone) { it._q = st; out.push(it); }
    }
    return out;
  };

  P.world = { items: [], byEl: new Map(), rows: new Map(), docW: innerWidth, docH: innerHeight };
  P.scanHooks = []; // objets ajoutés par le jeu lui-même (sauvegarde, ponts de glace…)

  // Ajoute un objet entre deux lectures du DOM.
  P.world.add = function (it) {
    const W = P.world;
    W.items.push(it);
    if (it.el) W.byEl.set(it.el, it);
    indexItem(W.rows, it);
  };

  P.scan = function (heavy) {
    if (heavy) cache = new WeakMap();
    const V = P.view, s = P.state;
    V.update();
    const root = V.root();
    const items = [], byEl = new Map(), skip = new Set();
    const broken = s.broken, lifts = s.lifts;

    function add(el, role) {
      if (byEl.has(el) || skip.has(el) || (broken && broken.has(el)) || (s.erased && s.erased.has(el))) return;
      if (el.closest('.pingu-ui, [data-pingu="none"]')) { skip.add(el); return; }
      const r = el.getBoundingClientRect();
      if (r.width < 6 || r.height < 1 || r.height < 4) return;
      if (info(el).hidden || floats(el)) return;
      const it = { el, role, x: V.wx(r.left), y: V.wy(r.top), w: r.width, h: r.height };
      if (role === 'lift') {
        let st = lifts && lifts.get(el);
        if (!st && lifts) lifts.set(el, (st = { phase: Math.random() * 6, off: 0 }));
        it.lift = st || { phase: 0, off: 0 };
        it.baseY = it.y - it.lift.off;
        it.dy = 0;
      }
      items.push(it);
      byEl.set(el, it);
      if (el.getAttribute('data-pingu-role') !== role) el.setAttribute('data-pingu-role', role);
    }

    // 1) rôles imposés par l'auteur : <div data-pingu="ladder">…
    root.querySelectorAll('[data-pingu]').forEach((el) => {
      const r = el.getAttribute('data-pingu');
      if (P.ROLE_NAMES[r] && r !== 'disk' && r !== 'bridge' && r !== 'popup') add(el, r);
    });
    // 2) rôles déduits de la balise
    for (const [role, sel] of ROLE_DEFS) root.querySelectorAll(sel).forEach((el) => add(el, role));
    // 3) <div> « feuilles » ou décorées
    root.querySelectorAll('div').forEach((el) => {
      if (byEl.has(el) || skip.has(el)) return;
      const r = el.getBoundingClientRect();
      if (r.width < 24 || r.height < 14) return;
      const i = divInfo(el);
      if (i.txt || (i.deco && r.height < V.vh * 1.2 && r.width < V.vw * 0.97)) add(el, 'platform');
    });

    const size = V.contentSize(), W = P.world;
    W.docW = size.w;
    W.docH = size.h;
    W.items = items;
    W.byEl = byEl;
    for (const hook of P.scanHooks) hook(items, byEl);
    W.rows = new Map();
    for (const it of items) indexItem(W.rows, it);
  };
})();
