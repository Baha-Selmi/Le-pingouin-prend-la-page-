#!/usr/bin/env node
/*
 * Fabrique la police « Pingu Pixel » (pingu/pixel-2046.ttf) à partir des dessins ci-dessous.
 *   node scripts/pixel-font.js
 * Un caractère = une grille de pixels de 5 × 7 (« # » allumé, « . » éteint, « / » change de ligne).
 * Les lignes 8 et 9 descendent sous la ligne de base (virgule, cédille…). Les minuscules réutilisent les majuscules.
 * Un pixel = 100 unités : la police est nette à 10, 20, 30, 40 px…
 */
'use strict';
const fs = require('fs');
const path = require('path');

const U = 100;
const GLYPHS = {
  A: '.###./#...#/#...#/#####/#...#/#...#/#...#', B: '####./#...#/#...#/####./#...#/#...#/####.',
  C: '.###./#...#/#..../#..../#..../#...#/.###.', D: '####./#...#/#...#/#...#/#...#/#...#/####.',
  E: '#####/#..../#..../####./#..../#..../#####', F: '#####/#..../#..../####./#..../#..../#....',
  G: '.###./#...#/#..../#.###/#...#/#...#/.####', H: '#...#/#...#/#...#/#####/#...#/#...#/#...#',
  I: '###/.#./.#./.#./.#./.#./###', J: '..###/...#./...#./...#./#..#./#..#./.##..',
  K: '#...#/#..#./#.#../##.../#.#../#..#./#...#', L: '#..../#..../#..../#..../#..../#..../#####',
  M: '#...#/##.##/#.#.#/#.#.#/#...#/#...#/#...#', N: '#...#/##..#/#.#.#/#..##/#...#/#...#/#...#',
  O: '.###./#...#/#...#/#...#/#...#/#...#/.###.', P: '####./#...#/#...#/####./#..../#..../#....',
  Q: '.###./#...#/#...#/#...#/#.#.#/#..#./.##.#', R: '####./#...#/#...#/####./#.#../#..#./#...#',
  S: '.####/#..../#..../.###./....#/....#/####.', T: '#####/..#../..#../..#../..#../..#../..#..',
  U: '#...#/#...#/#...#/#...#/#...#/#...#/.###.', V: '#...#/#...#/#...#/#...#/#...#/.#.#./..#..',
  W: '#...#/#...#/#...#/#.#.#/#.#.#/#.#.#/.#.#.', X: '#...#/#...#/.#.#./..#../.#.#./#...#/#...#',
  Y: '#...#/#...#/.#.#./..#../..#../..#../..#..', Z: '#####/....#/...#./..#../.#.../#..../#####',
  'Œ': '.####/#.#../#.#../#.###/#.#../#.#../.####',
  0: '.###./#...#/#..##/#.#.#/##..#/#...#/.###.', 1: '..#../.##../..#../..#../..#../..#../.###.',
  2: '.###./#...#/....#/...#./..#../.#.../#####', 3: '####./....#/....#/.###./....#/....#/####.',
  4: '...#./..##./.#.#./#..#./#####/...#./...#.', 5: '#####/#..../####./....#/....#/#...#/.###.',
  6: '.###./#..../#..../####./#...#/#...#/.###.', 7: '#####/....#/...#./..#../.#.../.#.../.#...',
  8: '.###./#...#/#...#/.###./#...#/#...#/.###.', 9: '.###./#...#/#...#/.####/....#/....#/.###.',
  '!': '#/#/#/#/#/./#', '?': '.###./#...#/....#/...#./..#../...../..#..',
  '.': '././././././#', ',': '././././././#/#', ':': './#/./././#/.', ';': './#/./././#/#',
  "'": '#/#/././././.', '"': '#.#/#.#/.../.../.../.../...',
  '«': '...../..#.#/.#.#./#.#../.#.#./..#.#/.....', '»': '...../#.#../.#.#./..#.#/.#.#./#.#../.....',
  '-': '.../.../.../###/.../.../...', '–': '..../..../..../####/..../..../....', '—': '...../...../...../#####/...../...../.....',
  '(': '.#/#./#./#./#./#./.#', ')': '#./.#/.#/.#/.#/.#/#.', '[': '##/#./#./#./#./#./##', ']': '##/.#/.#/.#/.#/.#/##',
  '/': '....#/...#./...#./..#../.#.../.#.../#....', '+': '...../..#../..#../#####/..#../..#../.....',
  '=': '..../..../####/..../####/..../....', '<': '.../..#/.#./#../.#./..#/...', '>': '.../#../.#./..#/.#./#../...',
  '%': '##..#/##.#./...#./..#../.#.../.#.##/#..##', '&': '.##../#..#./#.#../.#.../#.#.#/#..#./.##.#',
  '#': '.#.#./.#.#./#####/.#.#./#####/.#.#./.#.#.', '@': '.###./#...#/#.###/#.#.#/#.###/#..../.###.',
  '*': '...../#.#.#/.###./#####/.###./#.#.#/.....', '_': '...../...../...../...../...../...../...../#####',
  '…': '...../...../...../...../...../...../#.#.#', '·': './././#/./././.', '°': '###/#.#/###/.../.../.../...',
  '€': '..###/.#.../####./.#.../####./.#.../..###', '$': '..#../.####/#.#../.###./..#.#/####./..#..', '|': '#/#/#/#/#/#/#',
  '♥': '...../##.##/#####/#####/.###./..#../.....', '♡': '...../##.##/#.#.#/#...#/.#.#./..#../.....',
  '★': '...../..#../#####/.###./.#.#./#...#/.....', '▲': '...../...../..#../.###./#####/...../.....',
  '▼': '...../...../#####/.###./..#../...../.....', '◀': '.../..#/.##/###/.##/..#/...', '▶': '.../#../##./###/##./#../...',
  '←': '...../..#../.#.../#####/.#.../..#../.....', '→': '...../..#../...#./#####/...#./..#../.....',
  '↑': '..#../.###./#.#.#/..#../..#../..#../..#..', '↓': '..#../..#../..#../..#../#.#.#/.###./..#..',
  '✔': '...../....#/...#./#.#../.#.../...../.....', '×': '...../#...#/.#.#./..#../.#.#./#...#/.....',
  '☁': '....../..##../.####./######/######/....../......',
};
GLYPHS['’'] = GLYPHS['‘'] = GLYPHS["'"];
GLYPHS['✓'] = GLYPHS['✔'];

// Accents posés au-dessus des majuscules (2 lignes + 1 ligne d'espace), cédille en dessous.
const ACC = { acute: ['...#.', '..#..'], grave: ['.#...', '..#..'], circ: ['..#..', '.#.#.'], uml: ['.....', '.#.#.'] };
const ACC3 = { acute: ['..#', '.#.'], grave: ['#..', '.#.'], circ: ['.#.', '#.#'], uml: ['...', '#.#'] };
const COMPOSE = {
  'À': 'A grave', 'Â': 'A circ', 'Ä': 'A uml', 'É': 'E acute', 'È': 'E grave', 'Ê': 'E circ', 'Ë': 'E uml',
  'Î': 'I circ', 'Ï': 'I uml', 'Ô': 'O circ', 'Ö': 'O uml', 'Ù': 'U grave', 'Û': 'U circ', 'Ü': 'U uml', 'Ÿ': 'Y uml',
};

// Chaque glyphe : { top, rows } ; « top » = ligne de la première rangée (0 = haut des majuscules).
const bitmaps = new Map([[' ', { top: 0, rows: [], width: 3 }]]);
for (const [ch, s] of Object.entries(GLYPHS)) bitmaps.set(ch, { top: 0, rows: s.split('/') });
for (const [ch, spec] of Object.entries(COMPOSE)) {
  const [base, acc] = spec.split(' '), b = bitmaps.get(base);
  const a = (b.rows[0].length === 3 ? ACC3 : ACC)[acc];
  bitmaps.set(ch, { top: -3, rows: a.concat([b.rows[0].replace(/#/g, '.')], b.rows) });
}
bitmaps.set('Ç', { top: 0, rows: bitmaps.get('C').rows.concat(['..#..', '.##..']) });

// Les minuscules (accentuées comprises) utilisent le dessin des majuscules.
const cmap = new Map();
const chars = Array.from(bitmaps.keys());
chars.forEach((ch) => {
  cmap.set(ch.codePointAt(0), ch);
  const lo = ch.toLowerCase();
  if (lo !== ch && lo.length === 1 && !bitmaps.has(lo)) cmap.set(lo.codePointAt(0), ch);
});

// Pixels → rectangles : on fusionne les pixels voisins d'une ligne, puis les lignes identiques.
function rects(g) {
  const out = [];
  let open = [];
  g.rows.forEach((row, i) => {
    const runs = [];
    for (let x = 0; x < row.length;) {
      if (row[x] !== '#') { x++; continue; }
      let e = x;
      while (e < row.length && row[e] === '#') e++;
      runs.push([x, e]);
      x = e;
    }
    const next = [];
    for (const [x0, x1] of runs) {
      const r = open.find((o) => o.x0 === x0 && o.x1 === x1);
      if (r) { r.r1 = i; next.push(r); } else { const n = { x0, x1, r0: i, r1: i }; out.push(n); next.push(n); }
    }
    open = next;
  });
  return out.map((r) => {
    const yTop = (7 - (g.top + r.r0)) * U, yBot = (6 - (g.top + r.r1)) * U;
    return [r.x0 * U, yBot, r.x1 * U, yTop];
  });
}

/* ---------- Écriture du fichier TrueType ---------- */
class Buf {
  constructor() { this.b = []; }
  u8(v) { this.b.push(v & 255); return this; }
  u16(v) { return this.u8(v >> 8).u8(v); }
  i16(v) { return this.u16(v < 0 ? v + 65536 : v); }
  u32(v) { return this.u16(Math.floor(v / 65536) & 65535).u16(v & 65535); }
  tag(s) { for (const c of s) this.u8(c.charCodeAt(0)); return this; }
  bytes(a) { for (const v of a) this.u8(v); return this; }
  pad() { while (this.b.length % 4) this.u8(0); return this; }
  get length() { return this.b.length; }
  buf() { return Buffer.from(this.b); }
}
const checksum = (buf) => {
  let s = 0;
  for (let i = 0; i < buf.length; i += 4) s = (s + ((buf[i] << 24) | (buf[i + 1] << 16) | (buf[i + 2] << 8) | buf[i + 3] || 0) >>> 0) >>> 0;
  return s;
};

const order = ['.notdef'].concat(chars);
const glyf = new Buf(), loca = [], hmtx = new Buf();
let maxPoints = 0, maxContours = 0, advMax = 0, xMaxAll = 0, yMinAll = 0, yMaxAll = 0;
for (const name of order) {
  const g = name === '.notdef' ? { top: 0, rows: ['#####', '#...#', '#...#', '#...#', '#...#', '#...#', '#####'] } : bitmaps.get(name);
  const width = g.width || Math.max(...g.rows.map((r) => r.length));
  const adv = (width + 1) * U, rs = rects(g);
  advMax = Math.max(advMax, adv);
  loca.push(glyf.length);
  if (!rs.length) { hmtx.u16(adv).i16(0); continue; }
  const xMin = Math.min(...rs.map((r) => r[0])), yMin = Math.min(...rs.map((r) => r[1]));
  const xMax = Math.max(...rs.map((r) => r[2])), yMax = Math.max(...rs.map((r) => r[3]));
  xMaxAll = Math.max(xMaxAll, xMax); yMinAll = Math.min(yMinAll, yMin); yMaxAll = Math.max(yMaxAll, yMax);
  maxPoints = Math.max(maxPoints, rs.length * 4); maxContours = Math.max(maxContours, rs.length);
  glyf.i16(rs.length).i16(xMin).i16(yMin).i16(xMax).i16(yMax);
  rs.forEach((r, i) => glyf.u16(i * 4 + 3));
  glyf.u16(0); // pas d'instructions
  const pts = [];
  for (const [x0, y0, x1, y1] of rs) pts.push([x0, y0], [x0, y1], [x1, y1], [x1, y0]); // sens horaire
  pts.forEach(() => glyf.u8(1));
  let px = 0, py = 0;
  pts.forEach(([x]) => { glyf.i16(x - px); px = x; });
  pts.forEach(([, y]) => { glyf.i16(y - py); py = y; });
  glyf.pad();
  hmtx.u16(adv).i16(xMin);
}
loca.push(glyf.length);
const n = order.length;

const head = new Buf().u32(0x00010000).u32(0x00010000).u32(0).u32(0x5f0f3cf5).u16(0x000b).u16(1000)
  .u32(0).u32(0xe3b2c000).u32(0).u32(0xe3b2c000) // créée / modifiée : 2026
  .i16(0).i16(yMinAll).i16(xMaxAll).i16(yMaxAll).u16(0).u16(7).i16(2).i16(1).i16(0);
const hhea = new Buf().u32(0x00010000).i16(1000).i16(-200).i16(0).u16(advMax).i16(0).i16(0).i16(xMaxAll)
  .i16(1).i16(0).i16(0).i16(0).i16(0).i16(0).i16(0).i16(0).u16(n);
const maxp = new Buf().u32(0x00010000).u16(n).u16(maxPoints).u16(maxContours).u16(0).u16(0).u16(2).u16(0).u16(0).u16(0).u16(0).u16(0).u16(0).u16(0).u16(0);
const codes = Array.from(cmap.keys()).sort((a, b) => a - b).filter((c) => c <= 0xffff);
const os2 = new Buf().u16(4).i16(600).u16(400).u16(5).u16(0)
  .i16(650).i16(600).i16(0).i16(75).i16(650).i16(600).i16(0).i16(350).i16(100).i16(300).i16(0)
  .bytes([0, 0, 0, 0, 0, 0, 0, 0, 0, 0]).u32(3).u32(0).u32(0).u32(0).tag('KPS ').u16(0x40)
  .u16(codes[0]).u16(Math.min(0xffff, codes[codes.length - 1]))
  .i16(1000).i16(-200).i16(0).u16(1000).u16(200).u32(1).u32(0).i16(700).i16(700).u16(0).u16(32).u16(1);
const post = new Buf().u32(0x00030000).u32(0).i16(-100).i16(100).u32(0).u32(0).u32(0).u32(0).u32(0);

// cmap format 4 : des segments de codes consécutifs dont les glyphes se suivent aussi.
const gid = (c) => order.indexOf(cmap.get(c));
const segs = [];
for (const c of codes) {
  const last = segs[segs.length - 1];
  if (last && c === last.end + 1 && gid(c) - c === last.delta) last.end = c;
  else segs.push({ start: c, end: c, delta: gid(c) - c });
}
segs.push({ start: 0xffff, end: 0xffff, delta: 1 });
const sc = segs.length, sr = 2 * 2 ** Math.floor(Math.log2(sc));
const sub = new Buf().u16(4).u16(16 + sc * 8).u16(0).u16(sc * 2).u16(sr).u16(Math.floor(Math.log2(sc))).u16(sc * 2 - sr);
segs.forEach((s) => sub.u16(s.end));
sub.u16(0);
segs.forEach((s) => sub.u16(s.start));
segs.forEach((s) => sub.u16((s.delta + 65536) % 65536));
segs.forEach(() => sub.u16(0));
const cmapT = new Buf().u16(0).u16(1).u16(3).u16(1).u32(12).bytes(sub.b);

const NAMES = { 1: 'Pingu Pixel', 2: 'Regular', 3: 'KPS: Pingu Pixel 2046', 4: 'Pingu Pixel', 5: 'Version 1.000', 6: 'PinguPixel-Regular' };
const strs = Object.entries(NAMES).map(([id, s]) => [Number(id), Buffer.from(s, 'utf16le').swap16()]);
const nameT = new Buf().u16(0).u16(strs.length).u16(6 + strs.length * 12);
let off = 0;
strs.forEach(([id, b]) => { nameT.u16(3).u16(1).u16(0x409).u16(id).u16(b.length).u16(off); off += b.length; });
strs.forEach(([, b]) => nameT.bytes(b));

const locaT = new Buf();
loca.forEach((o) => locaT.u32(o));

const tables = { 'OS/2': os2, cmap: cmapT, glyf, head, hhea, hmtx, loca: locaT, maxp, name: nameT, post };
const tags = Object.keys(tables).sort();
const nt = tags.length, esr = 16 * 2 ** Math.floor(Math.log2(nt));
const font = new Buf().u32(0x00010000).u16(nt).u16(esr).u16(Math.floor(Math.log2(nt))).u16(nt * 16 - esr);
let pos = 12 + nt * 16, headAt = 0;
const bodies = tags.map((t) => { const b = tables[t].buf(); return { t, b, pos: (pos = Math.ceil(pos / 4) * 4, (pos += b.length) - b.length) }; });
bodies.forEach(({ t, b, pos: p }) => { if (t === 'head') headAt = p; font.tag(t).u32(checksum(b)).u32(p).u32(b.length); });
bodies.forEach(({ b }) => { font.pad().bytes(b); });
font.pad();
const out = font.buf();
out.writeUInt32BE((0xb1b0afba - checksum(out) + 2 ** 32) % 2 ** 32, headAt + 8);

const file = path.join(__dirname, '..', 'pingu', 'pixel-2046.ttf');
fs.writeFileSync(file, out);
console.log('✓ ' + path.relative(process.cwd(), file) + ' : ' + n + ' glyphes, ' + cmap.size + ' caractères, ' + out.length + ' octets');
