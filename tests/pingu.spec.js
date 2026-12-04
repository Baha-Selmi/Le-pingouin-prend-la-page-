// Tests de bout en bout : le jeu se lance, la démo s'apprend, la partie se gagne, et la page est rendue exactement comme avant.
const { test, expect } = require('@playwright/test');

// Les erreurs JavaScript de la page font échouer le test.
const pageErrors = new WeakMap();
test.beforeEach(async ({ page }) => {
  const list = [];
  pageErrors.set(page, list);
  page.on('pageerror', (err) => list.push(err.message));
});
test.afterEach(async ({ page }) => {
  expect(pageErrors.get(page), 'erreurs JavaScript dans la page').toEqual([]);
});

// Photo de la page hors interface du jeu (le lanceur a son propre état d'affichage).
async function snapshot(page) {
  return page.evaluate(() => {
    const b = document.body.cloneNode(true);
    b.querySelectorAll('.pg-launch').forEach((e) => e.remove());
    const form = document.getElementById('reglages');
    return {
      body: b.innerHTML,
      title: document.title,
      icons: Array.from(document.querySelectorAll('link[rel~="icon"]'), (l) => l.outerHTML).join('|'),
      htmlClass: document.documentElement.getAttribute('class'),
      props: Array.from(document.querySelectorAll('input, details'), (e) =>
        e.tagName === 'DETAILS' ? 'open=' + e.open : e.name + '=' + (e.type === 'checkbox' || e.type === 'radio' ? e.checked : e.value) + ':' + (e.getAttribute('style') || '')).join('|'),
      form: form ? new URLSearchParams(new FormData(form)).toString() : '',
    };
  });
}

async function startQuick(page, opts = {}) {
  await page.evaluate((o) => window.PinguKPS.start(Object.assign({ quick: true }, o)), opts);
  await page.waitForFunction(() => window.PinguKPS.state && window.PinguKPS.state.running);
}

// Joue la partie « en accéléré » : Pingu est téléporté sur chaque objectif, le jeu fait le reste.
async function playToVictory(page) {
  return page.evaluate(async () => {
    const P = window.PinguKPS, s = P.state;
    const wait = (ms) => new Promise((r) => setTimeout(r, ms));
    const put = (x, y) => Object.assign(P.player, { x, y, vx: 0, vy: 0 });
    for (const f of s.letters) {
      if (f.inChest) P.openChest(P.world.items.find((i) => i.role === 'chest' && i.el.parentElement === f.chest));
      for (let k = 0; k < 10 && !f.taken; k++) { put(f.x, f.y); await wait(120); }
    }
    const lettersOk = s.letters.every((f) => f.taken);
    for (let k = 0; k < 60 && !s.boss; k++) await wait(100);
    const bossSpawned = !!s.boss;
    for (let k = 0; k < 40 && s.boss && !s.boss.dead; k++) { P.hitBoss(1); await wait(400); }
    for (let k = 0; k < 60 && !s.won; k++) { put(P.disk.x + 40, P.disk.y - P.cfg.h - 2); await wait(150); }
    return { lettersOk, bossSpawned, bossDead: !!(s.boss && s.boss.dead), won: s.won, saved: P.disk.bar.value };
  });
}

test('le chargeur est léger : le jeu n’est téléchargé qu’au lancement', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('.pg-launcher')).toBeVisible();
  expect(await page.locator('script[src*="pingu/game/"]').count()).toBe(0);
  expect(await page.evaluate(() => !!window.PinguKPS.ready)).toBe(false);

  await page.locator('.pg-launcher').click();
  const dialog = page.locator('dialog.pg-dialog');
  await expect(dialog).toBeVisible({ timeout: 15_000 });
  await expect(dialog).toContainText('P I N G U');
  expect(await page.locator('script[src*="pingu/game/"]').count()).toBe(10);
  // Première visite : la démo est proposée en premier.
  await expect(dialog.locator('.pg-btn').first()).toHaveText('Démo pas à pas');
  await dialog.getByRole('button', { name: 'Jouer !' }).click();
  await expect(dialog).toHaveCount(0);
  expect(await page.evaluate(() => window.PinguKPS.state.running)).toBe(true);
  await expect(page).toHaveTitle(/_____ · Pingu/);
});

test('une partie complète se gagne et la page est rendue intacte', async ({ page }) => {
  await page.goto('/');
  const before = await snapshot(page);
  await startQuick(page);

  const s = await page.evaluate(() => {
    const P = window.PinguKPS, st = P.state;
    return {
      roles: [...new Set(P.world.items.map((i) => i.role))],
      letters: st.letters.map((f) => f.txt).join(''), inChest: st.letters.filter((f) => f.inChest).length,
      enemies: st.enemies.length, steal: st.steal,
    };
  });
  for (const role of ['platform', 'checkpoint', 'ladder', 'spring', 'ice', 'portal', 'wall', 'brick', 'chest', 'switch', 'lift', 'disk']) {
    expect(s.roles, 'rôle ' + role).toContain(role);
  }
  expect(s.letters).toBe('PINGU');
  expect(s.inChest).toBe(1);
  expect(s.enemies).toBeGreaterThan(0);
  expect(s.steal).toBe(true);
  expect(await page.locator('span.pingu-hole').count()).toBeGreaterThan(0);

  const r = await playToVictory(page);
  expect(r).toEqual({ lettersOk: true, bossSpawned: true, bossDead: true, won: true, saved: 100 });

  const dialog = page.locator('dialog.pg-dialog');
  await expect(dialog).toContainText('Page sauvegardée', { timeout: 10_000 });
  await expect(page).toHaveTitle(/Page sauvegardée/);
  await dialog.getByRole('button', { name: 'Retour à la page' }).click();
  await page.waitForFunction(() => !window.PinguKPS.state.running);

  expect(await snapshot(page)).toEqual(before);
  expect(await page.evaluate(() => Number(localStorage.getItem('pingu-kps-best')))).toBeGreaterThan(0);
});

test('la sauvegarde refuse tant qu’il manque des lettres', async ({ page }) => {
  await page.goto('/');
  await startQuick(page);
  const r = await page.evaluate(async () => {
    const P = window.PinguKPS;
    Object.assign(P.player, { x: P.disk.x + 40, y: P.disk.y - P.cfg.h - 2, vx: 0, vy: 0 });
    await new Promise((res) => setTimeout(res, 400));
    return { won: P.state.won, out: P.disk.out.textContent, hp: P.state.hp };
  });
  expect(r.won).toBe(false);
  expect(r.out).toContain('Il manque 5 lettres');
});

test('pas de game over : Pingu repart du dernier drapeau, cœurs pleins', async ({ page }) => {
  await page.goto('/');
  await startQuick(page);
  const r = await page.evaluate(async () => {
    const P = window.PinguKPS, s = P.state;
    for (let k = 0; k < P.cfg.maxHp; k++) { P.player.invuln = 0; P.hurt(P.player, P.player.x + 50); }
    await new Promise((res) => setTimeout(res, 1800));
    return { running: s.running, hp: s.hp, dead: P.player.dead, deaths: s.deaths };
  });
  expect(r).toEqual({ running: true, hp: 3, dead: 0, deaths: 1 });
});

test('Échap quitte le jeu et restaure case bonus, ascenseur et coffre', async ({ page }) => {
  await page.goto('/');
  const before = await snapshot(page);
  await startQuick(page);
  const r = await page.evaluate(async () => {
    const P = window.PinguKPS, s = P.state, wait = (ms) => new Promise((res) => setTimeout(res, ms));
    const sw = P.world.items.find((i) => i.role === 'switch');
    const was = sw.el.checked, fish = s.fish.length;
    Object.assign(P.player, { x: sw.x, y: sw.y - 8, vx: 0, vy: 0 });
    await wait(300);
    const flipped = sw.el.checked !== was && s.fish.length >= fish + 3;
    await wait(600);
    const lift = P.world.items.find((i) => i.role === 'lift');
    const moved = !!lift.el.style.translate;
    const chest = P.world.items.find((i) => i.role === 'chest');
    P.openChest(chest);
    return { flipped, moved, opened: chest.el.parentElement.open };
  });
  expect(r).toEqual({ flipped: true, moved: true, opened: true });
  await page.keyboard.press('Escape');
  await page.waitForFunction(() => !window.PinguKPS.state.running);
  expect(await snapshot(page)).toEqual(before);
  await expect(page.locator('.pg-launch')).toBeVisible();
});

test('la démo pas à pas : le joueur fait chaque geste lui-même', async ({ page }) => {
  await page.goto('/?pingu=demo');
  await page.waitForFunction(() => window.PinguKPS.state && window.PinguKPS.state.demo, null, { timeout: 15_000 });
  const roles = await page.evaluate(() => window.PinguKPS.state.demo.steps.map((x) => x.role || '-'));
  expect(roles).toEqual(['-', '-', 'spring', 'ladder', 'ice', 'portal', 'brick', 'enemy', 'fish', 'bridge', 'goal']);
  const bubble = page.locator('.pg-bubble');
  await expect(bubble).toContainText('Démo 1/11');
  const step = () => page.evaluate(() => (window.PinguKPS.state.demo ? window.PinguKPS.state.demo.i : -1));

  // Étape 1 : marcher (pour de vrai, au clavier), vers le côté où il y a de la place
  const dir = await page.evaluate(() => {
    const P = window.PinguKPS, it = P.world.byEl.get(P.state.spawn.el);
    return it && P.player.x > it.x + it.w / 2 ? 'ArrowLeft' : 'ArrowRight';
  });
  await page.keyboard.down(dir);
  await page.waitForFunction(() => window.PinguKPS.state.demo.okT > 0, null, { timeout: 5000 });
  await page.keyboard.up(dir);
  await expect(bubble).toContainText('Bravo');
  await page.waitForFunction(() => window.PinguKPS.state.demo.i === 1);
  // Étape 2 : double saut (un grand saut, puis un battement d'ailes en l'air)
  await page.keyboard.down('Space');
  await page.waitForTimeout(250);
  await page.keyboard.up('Space');
  await page.waitForTimeout(60);
  await page.keyboard.press('Space');
  await page.waitForFunction(() => window.PinguKPS.state.demo.i === 2, null, { timeout: 5000 });
  // Étape 3 : la balise à essayer est entourée
  expect(await page.locator('.pingu-focus').count()).toBe(1);
  await expect(bubble).toContainText('trampolines');
  // Le reste se passe avec Entrée (ou le bouton « Passer »)
  await page.locator('.pg-skip').click();
  await page.waitForFunction(() => window.PinguKPS.state.demo.i === 3);
  for (let i = 0; i < 12 && (await step()) >= 0; i++) await page.keyboard.press('Enter');
  await page.waitForFunction(() => !window.PinguKPS.state.demo);
  await expect(bubble).toContainText('C’est parti');
  expect(await page.locator('.pingu-focus, .pg-focus').count()).toBe(0);
  expect(await page.evaluate(() => [window.PinguKPS.state.time < 1, localStorage.getItem('pingu-kps-demo')])).toEqual([true, '1']);
});

test('les commandes clavier font bouger Pingu', async ({ page }) => {
  await page.goto('/');
  await startQuick(page);
  await page.waitForFunction(() => window.PinguKPS.player.ground);
  const x0 = await page.evaluate(() => window.PinguKPS.player.x);
  await page.keyboard.down('ArrowRight');
  await page.waitForFunction((x) => window.PinguKPS.player.x > x + 30, x0, { timeout: 5000 });
  await page.keyboard.up('ArrowRight');
  await page.waitForFunction(() => window.PinguKPS.player.ground);
  const y0 = await page.evaluate(() => window.PinguKPS.player.y);
  await page.keyboard.down('Space');
  await page.waitForFunction((y) => window.PinguKPS.player.y < y - 20, y0, { timeout: 5000 });
  await page.keyboard.up('Space');
  await page.keyboard.press('v');
  await expect(page.locator('.pg-xray').first()).toBeVisible();
});

test('une page qui défile dans un conteneur est jouable et restaurée', async ({ page }) => {
  await page.goto('/tests/fixtures/conteneur.html');
  const before = await snapshot(page);
  await startQuick(page);
  const r = await page.evaluate(async () => {
    const P = window.PinguKPS, wait = (ms) => new Promise((res) => setTimeout(res, ms));
    const scroller = P.view.el && P.view.el.className;
    const ignored = P.world.items.some((i) => i.el.classList && i.el.classList.contains('bar'));
    Object.assign(P.player, { x: P.disk.x + 30, y: P.disk.y - 200, vx: 0, vy: 0 });
    await wait(800);
    return { scroller, ignored, scrolled: P.view.el.scrollTop > 100 };
  });
  expect(r).toEqual({ scroller: 'scroll', ignored: false, scrolled: true });
  await page.keyboard.press('Escape');
  await page.waitForFunction(() => !window.PinguKPS.state.running);
  expect(await snapshot(page)).toEqual(before);
});

test('sur une page gérée par un framework, le texte n’est pas modifié', async ({ page }) => {
  await page.goto('/tests/fixtures/framework.html');
  const before = await snapshot(page);
  await startQuick(page);
  const r = await page.evaluate(() => ({ steal: window.PinguKPS.state.steal, enemies: window.PinguKPS.state.enemies.length }));
  expect(r.steal).toBe(false);
  expect(r.enemies).toBeGreaterThan(0);
  expect(await page.locator('span.pingu-hole').count()).toBe(0);
  await page.evaluate(() => window.PinguKPS.stop());
  expect(await snapshot(page)).toEqual(before);
});

test('la page du projet : options et bookmarklet', async ({ page }) => {
  await page.goto('/');
  const href = await page.locator('#bookmarklet').getAttribute('href');
  expect(href).toMatch(/^javascript:/);
  expect(href).toContain('/pingu/pingu.js');
  await page.locator('input[name="pseudo"]').fill('Testeur');
  await page.locator('select[name="difficulte"]').selectOption('facile');
  await page.locator('#reglages button[type="submit"]').click();
  await page.waitForFunction(() => window.PinguKPS.state && window.PinguKPS.state.running, null, { timeout: 15_000 });
  const cfg = await page.evaluate(() => ({ hp: window.PinguKPS.state.hp, player: window.PinguKPS.cfg.player }));
  expect(cfg).toEqual({ hp: 5, player: 'Testeur' });
});

test('les nouvelles balises : bouclier <mark>, disquette secrète, tapis roulant, et la page rendue intacte', async ({ page }) => {
  await page.goto('/');
  const before = await snapshot(page);
  await startQuick(page);
  const r = await page.evaluate(async () => {
    const P = window.PinguKPS, s = P.state, wait = (ms) => new Promise((res) => setTimeout(res, ms));
    const put = (x, y) => Object.assign(P.player, { x, y, vx: 0, vy: 0 });
    const roles = new Set(P.world.items.map((i) => i.role));
    // <mark> : bouclier
    const mark = P.world.items.find((i) => i.role === 'shield');
    put(mark.x, mark.y - 10);
    await wait(200);
    const shield = P.player.shield > 0;
    const hp = s.hp;
    P.player.invuln = 0;
    P.hurt(P.player, P.player.x + 30);
    const protectedHp = s.hp === hp;
    // disquette secrète
    const d = s.secrets[0], score = s.score;
    for (let k = 0; k < 8 && !d.taken; k++) { put(d.x, d.y - 10); await wait(120); }
    const secret = d.taken && s.score >= score + 500 && P.missions()[2].ok;
    // tapis roulant : le bandeau défilant emporte Pingu vers la gauche
    const t = P.world.items.find((i) => i.role === 'conveyor');
    put(t.x + t.w / 2, t.y - P.cfg.h - 1);
    await wait(300);
    const x0 = P.player.x;
    await wait(500);
    const carried = P.player.ground && P.player.ground.role === 'conveyor' && P.player.x < x0 - 20;
    return { roles: ['shield', 'cloud', 'laser', 'conveyor'].every((x) => roles.has(x)), shield, protectedHp, secret, carried };
  });
  expect(r).toEqual({ roles: true, shield: true, protectedHp: true, secret: true, carried: true });
  await page.keyboard.press('Escape');
  await page.waitForFunction(() => !window.PinguKPS.state.running);
  expect(await snapshot(page)).toEqual(before);
});

test('la campagne : la borne Nuage téléporte au niveau 2 avec le score, les cœurs et le chrono', async ({ page }) => {
  await page.goto('/');
  await startQuick(page);
  const r = await playToVictory(page);
  expect(r.won).toBe(true);
  const carried = await page.evaluate(() => ({ score: window.PinguKPS.state.score, time: window.PinguKPS.state.time }));
  const dialog = page.locator('dialog.pg-dialog');
  await expect(dialog).toContainText('Niveau 1/3 terminé', { timeout: 10_000 });
  await expect(dialog.locator('.pg-stars i')).toHaveCount(3);
  await dialog.getByRole('button', { name: 'Niveau suivant ▶' }).click();
  await page.waitForURL(/galerie\.html\?pingu=suite/, { timeout: 15_000 });
  await page.waitForFunction(() => window.PinguKPS.state && window.PinguKPS.state.running && window.PinguKPS.state.suite, null, { timeout: 15_000 });
  const card = page.locator('dialog.pg-dialog');
  await expect(card).toContainText('Niveau 2/3');
  await expect(card).toContainText('Tu arrives avec');
  await expect(card).toContainText('K P S');
  await card.getByRole('button', { name: 'C’est parti !' }).click();
  const s = await page.evaluate(() => {
    const P = window.PinguKPS;
    return { score: P.state.score, time: P.state.time, hud: P.ui.hud.querySelector('.pg-hud-title span').textContent, boss: P.bossName(), letters: P.cfg.letters };
  });
  expect(s.score).toBe(carried.score);
  expect(s.time).toBeGreaterThanOrEqual(carried.time);
  expect(s).toMatchObject({ hud: 'NIVEAU 2/3', boss: 'SPAM-BOT', letters: 'KPS' });
});

test('SPAM-BOT lâche des pop-ups qui deviennent des plateformes', async ({ page }) => {
  await page.goto('/galerie.html');
  await startQuick(page);
  const r = await page.evaluate(async () => {
    const P = window.PinguKPS, s = P.state, wait = (ms) => new Promise((res) => setTimeout(res, ms));
    s.letters.forEach((f) => { f.inChest = false; });
    for (const f of s.letters) for (let k = 0; k < 10 && !f.taken; k++) { Object.assign(P.player, { x: f.x, y: f.y, vx: 0, vy: 0 }); await wait(120); }
    for (let k = 0; k < 60 && !s.boss; k++) await wait(100);
    P.player.invuln = 999;
    let landed = false, charged = false;
    for (let k = 0; k < 120 && !landed; k++) {
      Object.assign(P.player, { x: P.disk.x - 240, y: P.disk.y - 50, vx: 0, vy: 0 });
      charged = charged || s.boss.el.classList.contains('is-charge');
      landed = s.popups.some((p) => p.landed && P.world.items.includes(p));
      await wait(100);
    }
    return { name: s.boss.kind.name, hp: s.boss.hp, charged, landed };
  });
  expect(r).toEqual({ name: 'SPAM-BOT', hp: 4, charged: true, landed: true });
});

test('NULL efface des blocs de la page, qui reviennent, et tout est restauré en quittant', async ({ page }) => {
  await page.goto('/noyau.html');
  const before = await snapshot(page);
  await startQuick(page);
  const r = await page.evaluate(async () => {
    const P = window.PinguKPS, s = P.state, wait = (ms) => new Promise((res) => setTimeout(res, ms));
    s.letters.forEach((f) => { f.inChest = false; });
    for (const f of s.letters) for (let k = 0; k < 10 && !f.taken; k++) { Object.assign(P.player, { x: f.x, y: f.y, vx: 0, vy: 0 }); await wait(120); }
    for (let k = 0; k < 60 && !s.boss; k++) await wait(100);
    P.player.invuln = 999;
    const spot = P.world.items.find((i) => i.el.closest && i.el.closest('#console') && i.role === 'platform') || P.world.byEl.get(document.querySelector('#merci p'));
    let erased = false, back = false;
    for (let k = 0; k < 160 && !(erased && back); k++) {
      Object.assign(P.player, { x: spot.x + 40, y: spot.y - P.cfg.h - 1, vx: 0, vy: 0, invuln: 999 });
      if (s.erased.size > 0) erased = true;
      if (erased && s.erased.size === 0) back = true;
      await wait(100);
    }
    return { name: s.boss.kind.name, hp: s.boss.hp, erased, back };
  });
  expect(r).toEqual({ name: 'NULL', hp: 5, erased: true, back: true });
  await page.keyboard.press('Escape');
  await page.waitForFunction(() => !window.PinguKPS.state.running);
  expect(await snapshot(page)).toEqual(before);
});

test('le boss n’est vulnérable qu’après son plongeon', async ({ page }) => {
  await page.goto('/');
  await startQuick(page);
  const r = await page.evaluate(async () => {
    const P = window.PinguKPS, s = P.state, wait = (ms) => new Promise((res) => setTimeout(res, ms));
    s.letters.forEach((f) => { f.inChest = false; });
    for (const f of s.letters) for (let k = 0; k < 10 && !f.taken; k++) { Object.assign(P.player, { x: f.x, y: f.y, vx: 0, vy: 0 }); await wait(120); }
    for (let k = 0; k < 60 && !s.boss; k++) await wait(100);
    const b = s.boss;
    await wait(1600); // fin de l'entrée en scène
    const stomp = async () => { // Pingu tombe sur la tête du boss
      Object.assign(P.player, { x: b.x + b.w / 2 - 17, y: b.y - P.cfg.h - 4, vx: 0, vy: 300, invuln: 999 });
      await wait(80);
    };
    b.mode = 'float'; b.throwT = 99;
    await stomp();
    const guarded = b.hp === b.max;
    b.mode = 'tired'; b.modeT = 5; b.hitT = 0; b.swoopX = b.x; b.swoopY = b.y;
    await stomp();
    return { guarded, hit: b.hp === b.max - 1 };
  });
  expect(r).toEqual({ guarded: true, hit: true });
});
