#!/usr/bin/env node
/*
 * Dessine les images pixel art de la page (aucun logiciel de dessin, tout est généré) :
 *   assets/ville-2046.svg   la ville néon de 2046 au crépuscule (fond de l'accueil)
 *   assets/pingu-2046.svg   Pingu en pixels, le même dessin que dans le jeu (favicon, accueil)
 *   node scripts/art-2046.js
 * Le hasard est « graine fixe » : le dessin est identique à chaque génération.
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

/* ---------- La ville ---------- */
const W = 480, H = 200;
let seed = 2046;
const rnd = () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const ri = (a, b) => a + Math.floor(rnd() * (b - a + 1));
const pick = (a) => a[Math.floor(rnd() * a.length)];

// Calques : chaque couleur est un seul <path> fait de rectangles « M x y h w v h h-w z ».
const layers = [];
let cur = null;
function layer() { cur = new Map(); layers.push(cur); }
function rect(x, y, w, h, c) {
  x = Math.round(x); y = Math.round(y);
  if (w <= 0 || h <= 0) return;
  if (!cur.has(c)) cur.set(c, []);
  cur.get(c).push('M' + x + ' ' + y + 'h' + w + 'v' + h + 'h-' + w + 'z');
}

// 1. Ciel du crépuscule : bandes pervenche, plus claires vers l'horizon, raccordées par un tramage d'un pixel.
layer();
const SKY = ['#7c89ec', '#8794ef', '#93a0f3', '#9eabf6', '#aab5f9', '#b6bffc', '#c2c9ff'];
const band = 150 / SKY.length;
SKY.forEach((c, i) => rect(0, Math.round(i * band), W, Math.ceil(band) + (i === SKY.length - 1 ? 60 : 0), c));
for (let i = 1; i < SKY.length; i++) {
  const y = Math.round(i * band);
  for (let x = 0; x < W; x += 2) { rect(x + ((y / 1) % 2), y - 1, 1, 1, SKY[i]); rect(x + 1 - ((y / 1) % 2), y, 1, 1, SKY[i - 1]); }
}
// étoiles
for (let i = 0; i < 46; i++) rect(ri(0, W - 1), ri(0, 60), 1, 1, pick(['#ffffff', '#dff9ff', '#c9b8ff']));

// 2. La grande lune cyan
layer();
const MX = 372, MY = 50, MR = 27;
for (let dy = -MR; dy <= MR; dy++) {
  const hw = Math.floor(Math.sqrt(MR * MR - dy * dy));
  rect(MX - hw, MY + dy, hw * 2 + 1, 1, '#8ff3ff');
  if (dy < -MR + 8 || hw < 10) continue;
  rect(MX - hw, MY + dy, 3, 1, '#c8fbff'); // liseré éclairé à gauche
}
[[-10, -8, 6], [8, 4, 8], [-4, 12, 4], [12, -12, 3], [-15, 8, 3]].forEach(([dx, dy, r]) => {
  for (let k = -r; k <= r; k++) { const w = Math.floor(Math.sqrt(r * r - k * k)); rect(MX + dx - w, MY + dy + k, w * 2 + 1, 1, '#6fdcf0'); }
});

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
    // fenêtres
    const [ww, wh, gx, gy] = opts.win;
    for (let wy = top + 4; wy + wh < H - 3; wy += gy) {
      for (let wx = x + 3; wx + ww <= x + w - 3; wx += gx) {
        const r = rnd();
        let c = opts.dark;
        if (r < opts.lit[0]) c = opts.litC[0]; else if (r < opts.lit[1]) c = opts.litC[1]; else if (r < opts.lit[2]) c = opts.litC[2];
        if (c) rect(wx, wy, ww, wh, c);
      }
    }
    // enseignes néon : une bande magenta (comme sur l'image de référence), parfois verte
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

const svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + W + ' ' + H + '" width="' + W * 3 + '" height="' + H * 3 + '" preserveAspectRatio="xMidYMax slice" shape-rendering="crispEdges">\n' +
  '<title>Ville néon de 2046, en pixel art</title>\n' +
  layers.map((l) => Array.from(l, ([c, d]) => '<path fill="' + c + '" d="' + d.join('') + '"/>').join('\n')).join('\n') + '\n</svg>\n';

fs.writeFileSync(out('ville-2046.svg'), svg);
fs.writeFileSync(out('pingu-2046.svg'), pinguSVG() + '\n');
console.log('✓ assets/ville-2046.svg (' + Math.round(svg.length / 1024) + ' Ko), assets/pingu-2046.svg');
