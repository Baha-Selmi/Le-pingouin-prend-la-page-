#!/usr/bin/env node
/*
 * Dessine les images pixel art du site (aucun logiciel de dessin, tout est généré) :
 *   assets/ville-2046.svg   niveau 1 : la ville néon de 2046 au crépuscule
 *   assets/nuage-2046.svg   niveau 2 : la galerie du Nuage, des îles flottantes au-dessus d'une mer de nuages
 *   assets/noyau-2046.svg   niveau 3 : le Noyau, au lever du soleil (soleil rayé, grille en perspective)
 *   assets/pingu-2046.svg   Pingu en pixels, le même dessin que dans le jeu (favicon, accueil)
 *   node scripts/art-2046.js
 * Mêmes couleurs partout (indigo, violet, cyan, lavande, magenta, or). Le hasard est « graine fixe » :
 * le dessin est identique à chaque génération.
 */
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const root = path.join(__dirname, '..');
const out = (f) => path.join(root, 'assets', f);

/* ---------- Pingu : on reprend le dessin du chargeur (pingu/pingu.js) ---------- */
function pinguSVG() {
  const win = { addEventListener() {} };
  const doc = { currentScript: null, readyState: 'loading', addEventListener() {}, querySelector() { return null; } };
  vm.runInNewContext(fs.readFileSync(path.join(root, 'pingu', 'pingu.js'), 'utf8'), { window: win, document: doc, location: { search: '', hash: '' }, console });
  return win.PinguKPS.iconSVG.replace(/viewBox="[^"]*"/, 'viewBox="0 0 17 22" width="170" height="220"');
}

/* ---------- Outils de dessin ---------- */
const W = 480, H = 200;
let seed = 2046;
const rnd = () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const ri = (a, b) => a + Math.floor(rnd() * (b - a + 1));
const pick = (a) => a[Math.floor(rnd() * a.length)];

// Calques : chaque couleur est un seul <path> fait de rectangles « M x y h w v h h-w z ».
let layers = [];
let cur = null;
function begin(s) { layers = []; cur = null; seed = s; }
function layer() { cur = new Map(); layers.push(cur); }
function rect(x, y, w, h, c) {
  x = Math.round(x); y = Math.round(y);
  if (w <= 0 || h <= 0) return;
  if (!cur.has(c)) cur.set(c, []);
  cur.get(c).push('M' + x + ' ' + y + 'h' + w + 'v' + h + 'h-' + w + 'z');
}
function disc(cx, cy, r, c, keep) { // disque plein, ligne par ligne ; keep(dy) choisit les lignes
  for (let dy = -r; dy <= r; dy++) {
    if (keep && !keep(dy)) continue;
    const hw = Math.floor(Math.sqrt(r * r - dy * dy));
    rect(cx - hw, cy + dy, hw * 2 + 1, 1, typeof c === 'function' ? c(dy) : c);
  }
}
function line(x0, y0, x1, y1, c) { // trait d'un pixel ; les pixels voisins d'une même ligne sont fusionnés
  const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)) | 0;
  let run = null;
  const flush = () => { if (run) rect(run.x, run.y, run.w, 1, c); run = null; };
  for (let i = 0; i <= n; i++) {
    const x = Math.round(x0 + ((x1 - x0) * i) / n), y = Math.round(y0 + ((y1 - y0) * i) / n);
    if (run && run.y === y && x === run.x + run.w) run.w++;
    else if (run && run.y === y && x === run.x - 1) { run.x--; run.w++; }
    else if (!(run && run.y === y && x >= run.x && x < run.x + run.w)) { flush(); run = { x, y, w: 1 }; }
  }
  flush();
}
// Ciel en bandes, raccordées par un tramage d'un pixel (comme sur la ville)
function skyBands(colors, height, extra) {
  layer();
  const band = height / colors.length;
  colors.forEach((c, i) => rect(0, Math.round(i * band), W, Math.ceil(band) + (i === colors.length - 1 ? extra : 0), c));
  for (let i = 1; i < colors.length; i++) {
    const y = Math.round(i * band);
    for (let x = 0; x < W; x += 2) { rect(x + (y % 2), y - 1, 1, 1, colors[i]); rect(x + 1 - (y % 2), y, 1, 1, colors[i - 1]); }
  }
}
function stars(n, y0, y1, colors) {
  for (let i = 0; i < n; i++) rect(ri(0, W - 1), ri(y0, y1), 1, 1, pick(colors));
}
function svgOf(title) {
  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + W + ' ' + H + '" width="' + W * 3 + '" height="' + H * 3 + '" preserveAspectRatio="xMidYMax slice" shape-rendering="crispEdges">\n' +
    '<title>' + title + '</title>\n' +
    layers.map((l) => Array.from(l, ([c, d]) => '<path fill="' + c + '" d="' + d.join('') + '"/>').join('\n')).join('\n') + '\n</svg>\n';
}

/* =====================================================================
   Niveau 1 · Néo-Paris : la ville néon au crépuscule
   ===================================================================== */
function drawCity() {
  begin(2046);
  // 1. Ciel du crépuscule : bandes pervenche, plus claires vers l'horizon
  skyBands(['#7c89ec', '#8794ef', '#93a0f3', '#9eabf6', '#aab5f9', '#b6bffc', '#c2c9ff'], 150, 60);
  stars(46, 0, 60, ['#ffffff', '#dff9ff', '#c9b8ff']);

  // 2. La grande lune cyan
  layer();
  const MX = 372, MY = 50, MR = 27;
  for (let dy = -MR; dy <= MR; dy++) {
    const hw = Math.floor(Math.sqrt(MR * MR - dy * dy));
    rect(MX - hw, MY + dy, hw * 2 + 1, 1, '#8ff3ff');
    if (dy < -MR + 8 || hw < 10) continue;
    rect(MX - hw, MY + dy, 3, 1, '#c8fbff'); // liseré éclairé à gauche
  }
  [[-10, -8, 6], [8, 4, 8], [-4, 12, 4], [12, -12, 3], [-15, 8, 3]].forEach(([dx, dy, r]) => disc(MX + dx, MY + dy, r, '#6fdcf0'));

  // 3. Nuages cyan en « pilules » empilées
  layer();
  function cloud(x, y, w) {
    rect(x + 6, y, w - 18, 2, '#c6f8ff');
    rect(x + 2, y + 2, w - 6, 3, '#9eeefc');
    rect(x, y + 5, w, 3, '#76e2f5');
    rect(x + 4, y + 8, w - 10, 2, '#5fcde8');
  }
  cloud(20, 18, 70); cloud(130, 34, 46); cloud(300, 22, 54); cloud(338, 64, 90); cloud(220, 76, 40); cloud(-10, 70, 60); cloud(430, 30, 60);
  for (let i = 0; i < 6; i++) rect(ri(0, W - 80), ri(90, 112), ri(30, 90), 1, '#b6f3ff'); // traînées fines

  // 4. Les trois plans de bâtiments
  function skyline(opts) {
    // trois sous-calques : les façades, puis les fenêtres, puis les néons (sinon une façade masquerait des fenêtres)
    layer(); const bodies = cur; layer(); const wins = cur; layer(); const neons = cur;
    const into = (m, f) => { const keep = cur; cur = m; f(); cur = keep; };
    let x = opts.start;
    while (x < W) {
      const w = ri(opts.w[0], opts.w[1]);
      const h = ri(opts.h[0], opts.h[1]) + (rnd() < opts.towerP ? ri(20, 40) : 0);
      const top = H - h, body = pick(opts.colors);
      into(bodies, () => {
        rect(x, top, w, h, body);
        if (opts.roof && rnd() < 0.5) rect(x + 2, top - 3, w - 4, 3, body);
      });
      if (opts.antenna && rnd() < 0.4) {
        const ax = x + ri(3, w - 4), ah = ri(6, 14);
        into(bodies, () => rect(ax, top - ah, 1, ah, body));
        into(neons, () => rect(ax - (rnd() < 0.5 ? 0 : 1), top - ah - 1, 2, 2, pick(['#ff4f6d', '#5dff9a', '#ff4fd8'])));
      }
      cur = wins;
      const [ww, wh, gx, gy] = opts.win;
      for (let wy = top + 4; wy + wh < H - 3; wy += gy) {
        for (let wx = x + 3; wx + ww <= x + w - 3; wx += gx) {
          const r = rnd();
          let c = opts.dark;
          if (r < opts.lit[0]) c = opts.litC[0]; else if (r < opts.lit[1]) c = opts.litC[1]; else if (r < opts.lit[2]) c = opts.litC[2];
          if (c) rect(wx, wy, ww, wh, c);
        }
      }
      // enseignes néon : une bande magenta, parfois verte
      cur = neons;
      if (opts.neon && rnd() < opts.neon) {
        const ny = top + ri(6, Math.max(7, h - 20));
        const nc = rnd() < 0.75 ? '#ff4fd8' : '#5dff9a';
        rect(x, ny, w, 3, nc);
        if (rnd() < 0.5) rect(x + 2, ny + 3, w - 4, 1, nc === '#ff4fd8' ? '#b836c9' : '#2bd47a');
      }
      x += w + ri(opts.gap[0], opts.gap[1]);
    }
  }
  skyline({ start: -6, w: [18, 34], h: [62, 112], towerP: 0.2, colors: ['#8d93e8', '#8389e2'], win: [2, 2, 5, 6], lit: [0.12, 0.16, 0.16], litC: ['#b4beff', '#c9b8ff', null], dark: null, gap: [-4, 2], antenna: true, roof: true });
  skyline({ start: -10, w: [22, 40], h: [46, 92], towerP: 0.25, colors: ['#5a52c6', '#5049ba', '#6259cf'], win: [2, 3, 5, 6], lit: [0.22, 0.34, 0.38], litC: ['#a9b6ff', '#c9b8ff', '#6ff0ff'], dark: '#4740a8', gap: [0, 3], antenna: true, roof: true, neon: 0.25 });
  skyline({ start: -14, w: [26, 50], h: [26, 70], towerP: 0.3, colors: ['#2f2a85', '#352f91', '#2a2578', '#3a3399'], win: [3, 3, 6, 7], lit: [0.34, 0.5, 0.56], litC: ['#6ff0ff', '#c9b8ff', '#ffd84f'], dark: '#211c60', gap: [1, 5], antenna: true, roof: false, neon: 0.55 });

  // 5. Le sol : une rue sombre et sa ligne néon
  layer();
  rect(0, H - 6, W, 6, '#1d1846');
  for (let x = 0; x < W; x += 12) rect(x, H - 3, 6, 1, '#ff4fd8');
  return svgOf('Niveau 1 · Néo-Paris : la ville néon de 2046, en pixel art');
}

/* =====================================================================
   Niveau 2 · La galerie du Nuage : îles flottantes, musée, mer de nuages
   ===================================================================== */
function drawCloudGallery() {
  begin(2006); // le musée commence en 2006
  // 1. Ciel de nuit, plus clair vers la mer de nuages
  skyBands(['#17134a', '#1f1a5e', '#2a2370', '#352c86', '#41369c', '#4b3fb3', '#6253c4'], 150, 60);
  stars(110, 0, 110, ['#ffffff', '#dff9ff', '#c9b8ff', '#6ff0ff']);
  layer();
  [[40, 20], [205, 12], [300, 40], [452, 16], [150, 64]].forEach(([x, y]) => { // grandes étoiles en croix
    rect(x - 2, y, 5, 1, '#ffffff'); rect(x, y - 2, 1, 5, '#ffffff'); rect(x, y, 1, 1, '#6ff0ff');
  });

  // 2. Une planète lavande et son anneau magenta
  layer();
  const PX = 78, PY = 44, PR = 20;
  rect(PX - 38, PY + 2, 77, 2, '#b836c9'); // anneau, derrière
  disc(PX, PY, PR, (dy) => (dy < -12 ? '#e4dcff' : dy < 6 ? '#c9b8ff' : '#a594f0'));
  disc(PX + 7, PY - 6, 4, '#a594f0'); disc(PX - 8, PY + 8, 3, '#8f7fe0');
  rect(PX - 30, PY + 4, 61, 2, '#ff4fd8'); // anneau, devant
  rect(PX - 22, PY + 6, 45, 1, '#b836c9');

  // 3. Faisceaux de données : des colonnes de pixels qui montent de la mer de nuages
  layer();
  [146, 232, 318, 404, 456].forEach((x, i) => {
    for (let y = 30 + i * 9; y < 168; y += 4) rect(x, y, 1, 2, y % 12 === 2 ? '#c4fbff' : '#6ff0ff');
  });

  // 4. Îles flottantes (dessous en pointe) ; la plus grande porte le musée
  function island(cx, top, w, depth) {
    for (let k = 0; k < depth; k++) {
      const hw = Math.round((w / 2) * (1 - k / depth) ** 0.8);
      if (hw < 1) break;
      rect(cx - hw, top + 3 + k, hw * 2, 1, k % 5 === 4 ? '#1f1a5e' : '#2a2370');
    }
    rect(cx - w / 2, top, w, 3, '#6a5bd0'); // le plateau
    rect(cx - w / 2 + 2, top, w - 4, 1, '#8a7fe6');
    for (let i = 0; i < w / 10; i++) rect(cx - w / 2 + ri(2, w - 4), top + 4 + ri(0, depth / 2), 1, 1, '#6ff0ff'); // cristaux
  }
  layer();
  island(250, 96, 120, 40);
  island(392, 70, 64, 24);
  island(130, 112, 50, 18);
  island(452, 120, 34, 12);
  // le musée des réussites : fronton, colonnes, socle, néon magenta
  layer();
  const MX = 250, MY = 96;
  for (let k = 0; k < 12; k++) rect(MX - 2 - k * 3, MY - 44 + k, 5 + k * 6, 1, k === 0 ? '#ffd84f' : '#e4dcff'); // fronton
  rect(MX - 38, MY - 32, 77, 3, '#c9b8ff');
  for (let i = 0; i < 6; i++) { rect(MX - 34 + i * 13, MY - 29, 4, 25, '#eef0ff'); rect(MX - 31 + i * 13, MY - 29, 1, 25, '#c9b8ff'); }
  rect(MX - 40, MY - 4, 81, 4, '#c9b8ff');
  rect(MX - 26, MY - 40, 53, 1, '#ff4fd8'); // néon du fronton
  rect(MX - 6, MY - 18, 13, 14, '#17134a'); // la porte, ouverte sur la nuit
  rect(MX - 4, MY - 16, 9, 1, '#6ff0ff');
  // petites tours néon sur les autres îles
  [[392, 70, 3], [130, 112, 2]].forEach(([cx, top, n]) => {
    for (let i = 0; i < n; i++) {
      const x = cx - n * 7 + i * 14, h = ri(10, 22);
      rect(x, top - h, 9, h, '#2a2370');
      for (let y = top - h + 3; y < top - 2; y += 4) rect(x + 2 + (y % 3), y, 2, 2, pick(['#6ff0ff', '#c9b8ff', '#ffd84f']));
      rect(x, top - h, 9, 1, '#ff4fd8');
    }
  });

  // 5. La mer de nuages : trois rangées de bosses, de la plus lointaine à la plus proche
  function bumps(base, rMin, rMax, colTop, colBody, colShade) {
    layer();
    rect(0, base, W, H - base, colBody);
    let x = -10;
    while (x < W + 10) {
      const r = ri(rMin, rMax);
      disc(x + r, base, r, (dy) => (dy < -r + 2 ? colTop : dy > r - 3 ? colShade : colBody), (dy) => dy <= 0);
      x += r * 2 - ri(2, 6);
    }
  }
  bumps(160, 6, 12, '#b6a8f5', '#8f7fe0', '#7a6bd4');
  bumps(174, 8, 15, '#d9d0ff', '#b6a8f5', '#9d8fe8');
  bumps(188, 10, 18, '#ffffff', '#e4dcff', '#c9b8ff');
  layer();
  for (let i = 0; i < 18; i++) rect(ri(0, W - 30), ri(176, 198), ri(8, 30), 1, pick(['#9eeefc', '#c4fbff'])); // reflets cyan
  return svgOf('Niveau 2 · La galerie du Nuage : un musée sur une île flottante, en pixel art');
}

/* =====================================================================
   Niveau 3 · Le Noyau : aube de 2046, soleil rayé, grille en perspective
   ===================================================================== */
function drawCore() {
  begin(801); // 8 h 01 : la fin de la Nuit de l'Info
  const HZ = 132; // l'horizon
  // 1. Ciel de l'aube : du violet de la nuit au magenta, puis à l'or
  skyBands(['#17134a', '#2a2370', '#4b3fb3', '#7a3fc0', '#b13fc9', '#e04fd0', '#ff6fb0', '#ff9a8a'], HZ, 0);
  stars(30, 0, 34, ['#ffffff', '#c9b8ff']);

  // 2. Le grand soleil rayé : de l'or au rose, des fentes de plus en plus larges vers le bas
  layer();
  const SX = 240, SY = 96, SR = 52;
  const gaps = (dy) => { // fentes horizontales dans la moitié basse
    if (dy < 6) return false;
    const k = Math.floor((dy - 6) / 8), r = (dy - 6) % 8;
    return r < Math.min(1 + k, 5);
  };
  disc(SX, SY, SR, (dy) => (dy < -36 ? '#fff3a0' : dy < -18 ? '#ffd84f' : dy < 0 ? '#ffb84f' : dy < 18 ? '#ff8f6a' : '#ff5fa8'), (dy) => SY + dy < HZ && !gaps(dy));

  // 3. Montagnes de pixels à l'horizon
  layer();
  let x = 0;
  while (x < W) {
    const w = ri(26, 60), h = ri(8, 22);
    for (let k = 0; k < h; k++) rect(x + (k * w) / (2 * h), HZ - k - 1, w - (k * w) / h, 1, '#3a2f95');
    x += w - ri(6, 14);
  }
  // 4. Le Noyau : une tour devant le soleil, son cœur cyan, et deux tours plus petites
  layer();
  const tower = (cx, top, w, glow) => {
    rect(cx - w / 2, top, w, HZ - top, '#17134a');
    rect(cx - w / 2 - 2, top + 6, w + 4, 2, '#17134a');
    rect(cx - 1, top - 10, 2, 10, '#17134a');
    for (let y = top + 12; y < HZ - 6; y += 7) rect(cx - w / 2 + 2, y, w - 4, 1, glow);
  };
  tower(240, 44, 18, '#2bd4e8');
  tower(196, 86, 10, '#b836c9');
  tower(286, 80, 10, '#b836c9');
  layer();
  disc(240, 70, 5, '#6ff0ff'); disc(240, 70, 2, '#ffffff'); // le cœur du Noyau
  rect(239, 33, 2, 2, '#ff4fd8'); rect(195, 75, 2, 2, '#5dff9a'); rect(285, 69, 2, 2, '#5dff9a');

  // 5. Le sol : une grille magenta en perspective, de plus en plus serrée vers l'horizon
  layer();
  rect(0, HZ, W, H - HZ, '#1d1846');
  layer();
  rect(0, HZ, W, 1, '#ffd84f');
  rect(0, HZ + 1, W, 1, '#ff4fd8');
  for (let k = 1; k <= 11; k++) {
    const y = HZ + Math.round((H - HZ) * (k / 11) ** 2);
    if (y < H) rect(0, y, W, 1, k < 5 ? '#b836c9' : '#ff4fd8');
  }
  for (let i = -9; i <= 9; i++) line(SX + i * 3, HZ + 3, SX + i * 56, H, Math.abs(i) > 5 ? '#b836c9' : '#ff4fd8');
  // reflets du soleil sur la grille
  layer();
  for (let k = 0; k < 7; k++) rect(SX - 40 + k * 4, HZ + 4 + k * 3, 80 - k * 8, 1, k < 3 ? '#ffd84f' : '#ff8f6a');
  return svgOf('Niveau 3 · Le Noyau : le lever du soleil sur 2046, en pixel art');
}

const files = [['ville-2046.svg', drawCity()], ['nuage-2046.svg', drawCloudGallery()], ['noyau-2046.svg', drawCore()]];
for (const [f, svg] of files) fs.writeFileSync(out(f), svg);
fs.writeFileSync(out('pingu-2046.svg'), pinguSVG() + '\n');
console.log('✓ ' + files.map(([f, svg]) => 'assets/' + f + ' (' + Math.round(svg.length / 1024) + ' Ko)').join(', ') + ', assets/pingu-2046.svg');
