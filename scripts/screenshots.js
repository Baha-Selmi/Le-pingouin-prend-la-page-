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

    // 1. La page du projet, avant de jouer
    await page.goto(URL);
    await sleep(500);
    await page.screenshot({ path: out('page.png') });

    // 2. En jeu : mots corrompus, fragments, bulle de Pingu
    await page.evaluate(() => window.PinguKPS.start({ quick: true, config: { music: false } }));
    await page.waitForFunction(() => window.PinguKPS.state && window.PinguKPS.state.running);
    await page.evaluate(async () => {
      const P = window.PinguKPS, s = P.state;
      const it = P.world.items.find((i) => i.el.matches && i.el.matches('#histoire h2'));
      if (it) Object.assign(P.player, { x: it.x + 260, y: it.y - P.cfg.h - 2, vx: 0, vy: 0 });
      await new Promise((r) => setTimeout(r, 900));
      s.idleT = 0;
      P.say('Le texte de la page est mon terrain de jeu ! Les mots corrompus doivent retourner dans leurs phrases.', 9);
    });
    await page.keyboard.down('c'); // bouclier KPS levé
    await sleep(700);
    await page.screenshot({ path: out('jeu.png') });
    await page.keyboard.up('c');

    // 3. Vision DOM : la vraie nature de chaque balise
    await page.evaluate(() => { const P = window.PinguKPS; P.toggleVision(true); P.say('Vision DOM (V) : chaque balise a un rôle.', 9); });
    await sleep(500);
    await page.screenshot({ path: out('vision.png') });

    // 4. Le boss kernel_panic.exe et le terminal
    await page.evaluate(async () => {
      const P = window.PinguKPS, s = P.state;
      P.toggleVision(false);
      s.frags.forEach((f) => { f.inChest = false; Object.assign(P.player, { x: f.x, y: f.y, vx: 0, vy: 0 }); });
      for (let k = 0; k < 30 && !s.frags.every((f) => f.taken); k++) {
        const f = s.frags.find((x) => !x.taken);
        Object.assign(P.player, { x: f.x, y: f.y, vx: 0, vy: 0 });
        await new Promise((r) => setTimeout(r, 120));
      }
      for (let k = 0; k < 50 && !s.boss; k++) await new Promise((r) => setTimeout(r, 100));
      await new Promise((r) => setTimeout(r, 1800));
      const t = P.term;
      Object.assign(P.player, { x: Math.max(20, t.x - 220), y: t.y - 60, vx: 0, vy: 0 });
      s.hp = P.cfg.maxHp;
      P.player.invuln = 99;
      P.hitBoss(3);
    });
    await sleep(900);
    await page.screenshot({ path: out('boss.png') });
    console.log('✓ docs/page.png, docs/jeu.png, docs/vision.png, docs/boss.png');
  } finally {
    await browser.close();
    server.kill();
  }
})().catch((err) => { console.error(err); process.exit(1); });
