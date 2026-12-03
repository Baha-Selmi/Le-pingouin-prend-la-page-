// Tests de bout en bout : le jeu se lance, se gagne, et rend la page exactement comme avant.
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
    for (const f of s.frags) {
      if (f.inChest) {
        const chest = P.world.items.find((i) => i.role === 'chest' && i.el.closest('details') === f.chest);
        P.toggleChest(chest || P.world.items.find((i) => i.role === 'chest'));
        await wait(200);
      }
      for (let k = 0; k < 10 && !f.taken; k++) { put(f.x, f.y); await wait(120); }
    }
    const fragsOk = s.frags.every((f) => f.taken);
    for (let k = 0; k < 60 && !s.boss; k++) await wait(100);
    const bossSpawned = !!s.boss;
    const h1Stolen = document.querySelector('h1').classList.contains('pingu-stolen');
    for (let k = 0; k < 40 && s.boss && !s.boss.dead; k++) { P.hitBoss(1); await wait(380); }
    for (let k = 0; k < 40 && !s.won; k++) { put(P.term.x + 40, P.term.y - P.cfg.h - 2); await wait(150); }
    return { fragsOk, bossSpawned, h1Stolen, bossDead: !!(s.boss && s.boss.dead), won: s.won, typed: P.term.input.value };
  });
}

test('le chargeur est léger : le jeu n’est téléchargé qu’au lancement', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('.pg-launcher')).toBeVisible();
  expect(await page.locator('script[src*="pingu/pingu.js"]').count()).toBe(0);
  expect(await page.evaluate(() => !!window.PinguKPS.ready)).toBe(false);

  await page.locator('.pg-launcher').click();
  const dialog = page.locator('dialog.pg-dialog');
  await expect(dialog).toBeVisible({ timeout: 15_000 });
  await expect(dialog).toContainText('Pingu');
  expect(await page.locator('script[src*="pingu/pingu.js"]').count()).toBe(1);
  await dialog.getByRole('button', { name: 'C’est parti !' }).click();
  await expect(dialog).toHaveCount(0);
  expect(await page.evaluate(() => window.PinguKPS.state.running)).toBe(true);
  await expect(page).toHaveTitle(/Kernel panic/);
});

test('une partie complète se gagne et la page est rendue intacte', async ({ page }) => {
  await page.goto('/');
  const before = await snapshot(page);
  await startQuick(page);

  const s = await page.evaluate(() => {
    const P = window.PinguKPS, st = P.state;
    const roles = new Set(P.world.items.map((i) => i.role));
    return { roles: [...roles], frags: st.frags.length, inChest: st.frags.filter((f) => f.inChest).length, enemies: st.enemies.length, steal: st.steal };
  });
  for (const role of ['platform', 'checkpoint', 'ladder', 'spring', 'ice', 'portal', 'wall', 'brick', 'hazard', 'firewall', 'chest', 'switch', 'lift', 'terminal']) {
    expect(s.roles, 'rôle ' + role).toContain(role);
  }
  expect(s.frags).toBe(5);
  expect(s.inChest).toBe(1);
  expect(s.enemies).toBeGreaterThan(0);
  expect(s.steal).toBe(true);
  expect(await page.locator('span.pingu-hole').count()).toBeGreaterThan(0);

  const r = await playToVictory(page);
  expect(r).toMatchObject({ fragsOk: true, bossSpawned: true, h1Stolen: true, bossDead: true, won: true });
  expect(r.typed).toContain('KPS{p1ngu_pr3nd_l4_p4g3_!}');

  const dialog = page.locator('dialog.pg-dialog');
  await expect(dialog).toContainText('Système rebooté', { timeout: 10_000 });
  await expect(page).toHaveTitle(/Page rebootée/);
  await dialog.getByRole('button', { name: 'Retour à la page' }).click();
  await page.waitForFunction(() => !window.PinguKPS.state.running);

  const after = await snapshot(page);
  expect(after).toEqual(before);
  expect(await page.evaluate(() => Number(localStorage.getItem('pingu-kps-best')))).toBeGreaterThan(0);
});

test('Échap quitte le jeu et restaure interrupteur, ascenseur et coffre', async ({ page }) => {
  await page.goto('/');
  const before = await snapshot(page);
  await startQuick(page);
  const r = await page.evaluate(async () => {
    const P = window.PinguKPS, s = P.state, wait = (ms) => new Promise((res) => setTimeout(res, ms));
    const put = (x, y) => Object.assign(P.player, { x, y, vx: 0, vy: 0 });
    const sw = P.world.items.find((i) => i.role === 'switch');
    const was = sw.el.checked;
    put(sw.x, sw.y - 8);
    await wait(300);
    const flipped = sw.el.checked !== was && s.laserOffT > 0;
    await wait(600);
    const lift = P.world.items.find((i) => i.role === 'lift');
    const moved = !!lift.el.style.translate;
    const chest = P.world.items.find((i) => i.role === 'chest');
    P.toggleChest(chest);
    const opened = chest.el.closest('details').open;
    return { flipped, moved, opened };
  });
  expect(r).toEqual({ flipped: true, moved: true, opened: true });
  await page.keyboard.press('Escape');
  await page.waitForFunction(() => !window.PinguKPS.state.running);
  expect(await snapshot(page)).toEqual(before);
  await expect(page.locator('.pg-launch')).toBeVisible();
});

test('le bouclier KPS bloque les coups et se recharge sur un <form>', async ({ page }) => {
  await page.goto('/');
  await startQuick(page);
  const r = await page.evaluate(async () => {
    const P = window.PinguKPS, s = P.state, wait = (ms) => new Promise((res) => setTimeout(res, ms));
    const hp = s.hp;
    s.shieldOn = true;
    P.player.invuln = 0;
    P.hurt(P.player, P.player.x + 100);
    const blocked = s.blocked, hpAfter = s.hp;
    s.shieldOn = false;
    s.shield = 0.5;
    const fw = P.world.items.find((i) => i.role === 'firewall');
    Object.assign(P.player, { x: fw.x + 30, y: fw.y - P.cfg.h - 1, vx: 0, vy: 0 });
    await wait(700);
    return { hp, hpAfter, blocked, shield: s.shield, charging: document.querySelectorAll('.pingu-charging').length };
  });
  expect(r.hpAfter).toBe(r.hp);
  expect(r.blocked).toBe(1);
  expect(r.shield).toBeGreaterThan(1);
  expect(r.charging).toBe(1);
});

test('le terminal est un vrai <form> où l’on peut taper', async ({ page }) => {
  await page.goto('/');
  await startQuick(page);
  await page.evaluate(() => window.PinguKPS.termFocus());
  const input = page.locator('.pg-terminal input[name="cmd"]');
  await expect(input).toBeFocused();
  await input.pressSequentially('help');
  await input.press('Enter');
  await input.pressSequentially('cat README.kps');
  await input.press('Enter');
  await input.pressSequentially('sudo reboot');
  await input.press('Enter');
  const log = page.locator('.pg-term-log');
  await expect(log).toContainText('neofetch');
  await expect(log).toContainText('Mascotte officielle : Pingu');
  await expect(log).toContainText('ACCESS DENIED');
  await input.press('Escape');
  expect(await page.evaluate(() => window.PinguKPS.state.termFocus)).toBe(false);
  expect(await page.evaluate(() => window.PinguKPS.state.running)).toBe(true);
});

test('la visite guidée présente chaque détournement', async ({ page }) => {
  await page.goto('/?pingu=tour');
  await page.waitForFunction(() => window.PinguKPS.state && window.PinguKPS.state.tour, null, { timeout: 15_000 });
  const keys = await page.evaluate(() => window.PinguKPS.state.tour.steps.map((x) => x.key));
  expect(keys.length).toBeGreaterThanOrEqual(14);
  await expect(page.locator('.pg-bubble')).toContainText('Visite 1/');
  expect(await page.locator('.pingu-focus').count()).toBe(1);
  for (let i = 0; i < keys.length + 5; i++) {
    const step = await page.evaluate(() => (window.PinguKPS.state.tour ? window.PinguKPS.state.tour.i : -1));
    if (step < 0) break;
    await page.keyboard.press('Space');
    await page.waitForFunction((n) => !window.PinguKPS.state.tour || window.PinguKPS.state.tour.i !== n, step);
  }
  await page.waitForFunction(() => !window.PinguKPS.state.tour);
  await expect(page.locator('.pg-bubble')).toContainText('Fin de la visite');
  expect(await page.locator('.pingu-focus').count()).toBe(0);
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
    const t = P.term;
    Object.assign(P.player, { x: t.x + 30, y: t.y - 200, vx: 0, vy: 0 });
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

test('la page du projet : réglages et bookmarklet', async ({ page }) => {
  await page.goto('/');
  const href = await page.locator('#bookmarklet').getAttribute('href');
  expect(href).toMatch(/^javascript:/);
  expect(href).toContain('/pingu/pingu-loader.js');
  await page.locator('input[name="pseudo"]').fill('Testeur');
  await page.locator('select[name="difficulte"]').selectOption('facile');
  await page.locator('#reglages button[type="submit"]').click();
  await page.waitForFunction(() => window.PinguKPS.state && window.PinguKPS.state.running, null, { timeout: 15_000 });
  const cfg = await page.evaluate(() => ({ hp: window.PinguKPS.state.hp, player: window.PinguKPS.cfg.player }));
  expect(cfg).toEqual({ hp: 5, player: 'Testeur' });
});
