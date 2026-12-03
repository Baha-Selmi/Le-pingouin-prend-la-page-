#!/usr/bin/env node
/*
 * Assemble les sources du jeu :
 *   pingu/src/loader.js     → pingu/pingu-loader.js
 *   pingu/src/game/*.js     → pingu/pingu.js   (dans l'ordre des noms de fichiers)
 *
 *   node scripts/build.js           construit
 *   node scripts/build.js --check   vérifie que les fichiers construits sont à jour (utilisé par la CI)
 *
 * Aucune dépendance : lecture/écriture en UTF-8, vérification de la syntaxe avec le moteur de Node.
 */
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const root = path.join(__dirname, '..');
const src = path.join(root, 'pingu', 'src');
const read = (f) => fs.readFileSync(f, 'utf8').replace(/\r\n/g, '\n');

const gameDir = path.join(src, 'game');
const parts = fs.readdirSync(gameDir).filter((f) => f.endsWith('.js')).sort();
const outputs = {
  'pingu/pingu-loader.js': read(path.join(src, 'loader.js')),
  'pingu/pingu.js': parts.map((f) => read(path.join(gameDir, f)).trimEnd() + '\n').join('\n'),
};

let failed = false;
for (const [rel, code] of Object.entries(outputs)) {
  try {
    new vm.Script(code, { filename: rel }); // erreur de syntaxe = échec du build
  } catch (err) {
    console.error('✗ ' + rel + ' : ' + err.message);
    process.exit(1);
  }
  const file = path.join(root, rel);
  if (process.argv.includes('--check')) {
    const current = fs.existsSync(file) ? read(file) : '';
    if (current !== code) { console.error('✗ ' + rel + ' n’est pas à jour : lancez « npm run build ».'); failed = true; }
    else console.log('✓ ' + rel + ' à jour');
  } else {
    fs.writeFileSync(file, code, 'utf8');
    console.log('✓ ' + rel + ' (' + (Buffer.byteLength(code) / 1024).toFixed(1) + ' Ko)');
  }
}
if (failed) process.exit(1);
