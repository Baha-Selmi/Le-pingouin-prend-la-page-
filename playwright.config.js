// Tests de bout en bout (Playwright). En local sans navigateur Playwright installé :
//   PW_CHANNEL=msedge npm test      (utilise Microsoft Edge déjà présent sur la machine)
//   PW_CHANNEL=chrome npm test      (utilise Google Chrome)
const { defineConfig } = require('@playwright/test');

const PORT = Number(process.env.PORT) || 8765;

module.exports = defineConfig({
  testDir: 'tests',
  timeout: 60_000,
  fullyParallel: true,
  workers: 2, // chaque partie tourne à plein régime : au-delà, les navigateurs se disputent le processeur
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: `http://localhost:${PORT}`,
    channel: process.env.PW_CHANNEL || undefined,
    viewport: { width: 1280, height: 800 },
    trace: 'retain-on-failure',
  },
  webServer: {
    command: 'node scripts/serve.js',
    url: `http://localhost:${PORT}/`,
    reuseExistingServer: !process.env.CI,
    env: { PORT: String(PORT) },
  },
});
