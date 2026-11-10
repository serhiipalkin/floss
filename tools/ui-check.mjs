// UI smoke check: loads the page from a fixture server in headless Chromium and clicks through the safe actions, in light and
// dark mode and at 400px. Fails on any page error or console error, or when the entry module did not finish booting.
// Uses the Playwright and Chromium already in the local npx and ms-playwright caches; nothing is installed.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { startServer } from '../test/helpers/server.mjs';

const glob = (dir, re) => { try { return fs.readdirSync(dir).filter((f) => re.test(f)).map((f) => path.join(dir, f)); } catch { return []; } };
const pw = glob(path.join(os.homedir(), '.npm/_npx'), /./).map((d) => path.join(d, 'node_modules/playwright')).find((d) => fs.existsSync(d));
const shell = glob(path.join(os.homedir(), 'Library/Caches/ms-playwright'), /^chromium_headless_shell-/).sort().reverse()
  .flatMap((d) => glob(d, /^chrome-headless-shell/).map((x) => path.join(x, 'chrome-headless-shell'))).find((f) => fs.existsSync(f));
if (!pw || !shell) { console.error('ui-check needs Playwright in the npx cache and a Chromium headless shell in ~/Library/Caches/ms-playwright (run npx playwright install chromium-headless-shell once).'); process.exit(2); }
const { chromium } = createRequire(import.meta.url)(pw);

// Actions that only change what the page shows: never send, delete, run or start anything.
const SAFE = ['open', 'phase', 'wf', 'bcoll', 'ccoll', 'rcoll', 'showarch', 'showvarch', 'showdarch', 'fx', 'graph', 'seg', 'chblk', 'chback', 'lc', 'cgrp', 'tout', 'vopen', 'vclose', 'arrange', 'arrrowfold', 'dlgx', 'theme'];

const srv = await startServer();
const browser = await chromium.launch({ executablePath: shell });
const errors = [];
try {
  for (const [scheme, width] of [['light', 1400], ['dark', 1400], ['light', 400]]) {
    const page = await browser.newPage({ viewport: { width, height: 900 }, colorScheme: scheme });
    page.on('pageerror', (e) => errors.push(`${scheme} ${width}px pageerror: ${e.message}`));
    page.on('console', (m) => { if (m.type() === 'error') errors.push(`${scheme} ${width}px console: ${m.text()}`); });
    await page.goto(srv.url + '/');
    await page.waitForFunction(() => window.__flossBooted === true, null, { timeout: 5000 }).catch(() => errors.push(`${scheme} ${width}px: page did not boot`));
    await page.waitForTimeout(300);
    for (const sel of ['#flow', '#chats']) if (!(await page.$eval(sel, (e) => e.children.length).catch(() => 0))) errors.push(`${scheme} ${width}px: ${sel} is empty`);
    // A live update re-renders the composer: a long draft must stay scrolled to where you are typing, not jump to its top.
    const nb = (await page.$$('[data-act="new"]'))[0];
    if (nb && (await nb.isVisible())) {
      await nb.click(); const tx = page.locator('textarea[data-draft="new"]');
      await tx.click(); await tx.fill('word '.repeat(400)); await tx.press('End');
      const st = await page.evaluate(async () => { (await import('/js/render.js')).paint(); return document.querySelector('textarea[data-draft="new"]').scrollTop; });
      if (!st) errors.push(`${scheme} ${width}px: a re-render scrolled the long draft back to its top`);
      await tx.fill('');
    }
    for (const act of SAFE) {
      const el = (await page.$$(`[data-act="${act}"]`))[0];
      if (el && (await el.isVisible())) { await el.click({ timeout: 2000 }).catch(() => {}); await page.waitForTimeout(80); }
      await page.keyboard.press('Escape');
    }
    await page.close();
  }
  // A browser with no layout saved opens a workflow whose project has one: it gets the project layout, not the shared fallback.
  const lay = [{ id: 'chats', col: 0 }, { id: 'flow', col: 1 }];
  await fetch(srv.url + '/api/projects/proj-1', { method: 'POST', body: JSON.stringify({ layout: { 'floss.lay': lay, 'floss.lc': 2, 'floss.lr': [2] } }) });
  const page = await browser.newPage();
  await page.goto(srv.url + '/');
  await page.waitForFunction(() => window.__flossBooted === true && localStorage.getItem('floss.wf') === '"wf-1"', null, { timeout: 5000 }).catch(() => {});
  await page.waitForTimeout(300);
  const got = await page.evaluate(() => localStorage.getItem('floss.lay@wf-1'));
  if (got !== JSON.stringify(lay)) errors.push(`fresh browser: workflow wf-1 got layout ${got} instead of its project's`);
  await page.close();
} finally {
  await browser.close();
  await srv.stop();
}
if (errors.length) { console.error(errors.join('\n')); process.exit(1); }
console.log('OK: page booted and the safe actions ran without errors (light, dark, 400px)');
