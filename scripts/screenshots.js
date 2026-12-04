#!/usr/bin/env node
/*
 * Régénère les captures d'écran du README (docs/*.png) avec Playwright.
 *   npm run screenshots                     (navigateur Playwright)
 *   PW_CHANNEL=msedge npm run screenshots   (Microsoft Edge déjà installé)
 */
'use strict';
const path = require('path');
const { spawn } = require('child_process');
const { chromium } = require('@playwright/test');

const root = path.join(__dirname, '..');
const PORT = Number(process.env.PORT) || 8766;
const URL = 'http://localhost:' + PORT + '/';
const out = (f) => path.join(root, 'docs', f);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

(async () => {
  const server = spawn(process.execPath, [path.join(__dirname, 'serve.js')], { env: { ...process.env, PORT: String(PORT) }, stdio: 'ignore' });
  await sleep(600);
  const browser = await chromium.launch({ channel: process.env.PW_CHANNEL || undefined });
  try {
    const page = await browser.newPage({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 });
    await page.addInitScript(() => { try { localStorage.setItem('pingu-kps-tip', '1'); } catch (e) { /* ignoré */ } });

    // 1. La page du projet (Néo-Paris, 2046), avant de jouer
    await page.goto(URL);
    await sleep(500);
    await page.screenshot({ path: out('page.png') });

    // 2. La démo pas à pas : étape « trampoline », la balise à essayer est entourée
    await page.goto(URL + '?pingu=demo');
    await page.waitForFunction(() => window.PinguKPS.state && window.PinguKPS.state.demo, null, { timeout: 15000 });
    await page.evaluate(() => { const P = window.PinguKPS; P.cfg.music = false; P.nextDemoStep(); P.nextDemoStep(); });
    await sleep(900);
    await page.screenshot({ path: out('demo.png') });

    // 3. En jeu : lettres, mots échappés, vision DOM
    await page.evaluate(async () => {
      const P = window.PinguKPS, s = P.state;
      P.endDemo();
      const f = s.letters.find((x) => !x.inChest && x.y > 600);
      if (f) Object.assign(P.player, { x: f.x - 160, y: f.y - 20, vx: 0, vy: 0 });
      await new Promise((r) => setTimeout(r, 1200));
      P.toggleVision(true);
      P.say('Une lettre ! Il m’en faut 5 pour sauvegarder la page dans le Nuage ☁', 9);
    });
    await sleep(500);
    await page.screenshot({ path: out('jeu.png') });

    // 4. GLITCH, le virus de 2046, et la borne Nuage
    await page.evaluate(async () => {
      const P = window.PinguKPS, s = P.state, wait = (ms) => new Promise((r) => setTimeout(r, ms));
      P.toggleVision(false);
      for (const f of s.letters) {
        f.inChest = false;
        for (let k = 0; k < 10 && !f.taken; k++) { Object.assign(P.player, { x: f.x, y: f.y, vx: 0, vy: 0 }); await wait(120); }
      }
      for (let k = 0; k < 50 && !s.boss; k++) await wait(100);
      await wait(1800);
      const t = P.disk;
      Object.assign(P.player, { x: Math.max(20, t.x - 260), y: t.y - 60, vx: 0, vy: 0 });
      P.player.invuln = 99;
      P.hitBoss(1);
    });
    await sleep(900);
    await page.screenshot({ path: out('boss.png') });

    // 5 et 6. Les niveaux 2 et 3 : même design, autre décor
    await page.goto(URL + 'galerie.html');
    await sleep(500);
    await page.screenshot({ path: out('galerie.png') });
    await page.goto(URL + 'noyau.html');
    await sleep(500);
    await page.screenshot({ path: out('noyau.png') });

    // 7. SPAM-BOT et ses pop-ups (niveau 2)
    await page.goto(URL + 'galerie.html');
    await page.evaluate(() => window.PinguKPS.start({ quick: true, config: { music: false } }));
    await page.waitForFunction(() => window.PinguKPS.state && window.PinguKPS.state.running);
    await page.evaluate(async () => {
      const P = window.PinguKPS, s = P.state, wait = (ms) => new Promise((r) => setTimeout(r, ms));
      s.letters.forEach((f) => { f.inChest = false; });
      for (const f of s.letters) for (let k = 0; k < 10 && !f.taken; k++) { Object.assign(P.player, { x: f.x, y: f.y, vx: 0, vy: 0 }); await wait(120); }
      for (let k = 0; k < 50 && !s.boss; k++) await wait(100);
      for (let k = 0; k < 90 && !s.popups.some((p) => p.landed); k++) { Object.assign(P.player, { x: P.disk.x - 280, y: P.disk.y - 50, vx: 0, vy: 0, invuln: 99 }); await wait(100); }
    });
    await sleep(300);
    await page.screenshot({ path: out('spam.png') });

    // 8. L'écran de fin de campagne (niveau 3 gagné)
    await page.goto(URL + 'noyau.html');
    await page.evaluate(() => window.PinguKPS.start({ quick: true, config: { music: false } }));
    await page.waitForFunction(() => window.PinguKPS.state && window.PinguKPS.state.running);
    await page.evaluate(async () => {
      const P = window.PinguKPS, s = P.state, wait = (ms) => new Promise((r) => setTimeout(r, ms));
      s.letters.forEach((f) => { f.inChest = false; });
      for (const f of s.letters) for (let k = 0; k < 10 && !f.taken; k++) { Object.assign(P.player, { x: f.x, y: f.y, vx: 0, vy: 0 }); await wait(120); }
      for (let k = 0; k < 50 && !s.boss; k++) await wait(100);
      for (let k = 0; k < 40 && s.boss && !s.boss.dead; k++) { P.hitBoss(1); await wait(400); }
      for (let k = 0; k < 60 && !s.won; k++) { Object.assign(P.player, { x: P.disk.x + 40, y: P.disk.y - P.cfg.h - 2, vx: 0, vy: 0 }); await wait(150); }
    });
    await page.waitForSelector('.pg-finale', { timeout: 10000 });
    await sleep(2600);
    await page.screenshot({ path: out('finale.png') });
    console.log('✓ docs/page.png, demo.png, jeu.png, boss.png, galerie.png, noyau.png, spam.png, finale.png');
  } finally {
    await browser.close();
    server.kill();
  }
})().catch((err) => { console.error(err); process.exit(1); });
