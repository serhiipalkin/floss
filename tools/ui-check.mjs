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
const SAFE = ['open', 'phase', 'wf', 'bcoll', 'ccoll', 'rcoll', 'showarch', 'showwfarch', 'showprojarch', 'showvarch', 'showdarch', 'fx', 'graph', 'seg', 'chblk', 'chback', 'lc', 'cgrp', 'tout', 'vopen', 'vclose', 'arrange', 'arrrowfold', 'dlgx', 'bell', 'settings', 'theme', 'darktheme'];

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
    // An open question, as the server sends it: the bell shows, and its "Needs you" dialog has a marked card to go to (which clears it).
    // A second one keeps the bell up for the safe actions.
    const ask = (rid) => page.evaluate(async (rid) => { const { apply } = await import('/js/sse.js'); const { S } = await import('/js/state.js'); const id = Object.keys(S.agents)[0];
      apply({ t: 'item', id, i: S.agents[id].items.length, item: { k: 'ask', rid, tool: 'AskUserQuestion', state: 'open', qs: [{ question: 'Which?', options: [{ label: 'A' }] }] } }); }, rid);
    await ask('ui-check-1');
    if (await page.isHidden('#bell')) errors.push(`${scheme} ${width}px: an open question did not show the bell`);
    else { await page.click('#bell'); await page.click('#dlg .arrc.hot', { timeout: 2000 }).catch(() => errors.push(`${scheme} ${width}px: "Needs you" has no marked block`)); await page.waitForTimeout(80); }
    await ask('ui-check-2');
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
  // A project made by New project never gets a layout uploaded: not on reload, not on a projects patch.
  const api = async (method, p, b) => (await fetch(srv.url + p, { method, body: b && JSON.stringify(b) })).json().catch(() => null);
  const fresh = await api('POST', '/api/projects', { name: 'Fresh' }), fw = await api('POST', '/api/workflows', { name: 'Fresh', project: fresh.id });
  await page.waitForTimeout(300);
  await page.click(`[data-act="proj"][data-id="${fresh.id}"]`).catch(() => errors.push('new project: no chip to open it'));
  await page.waitForTimeout(500);
  if (await page.evaluate((id) => localStorage.getItem(`floss.lay@${id}`) == null, fw.id)) errors.push('new project: its workflow kept no layout of its own, so the upload check proves nothing');
  await page.reload();
  await page.waitForTimeout(800);
  await api('POST', `/api/projects/${fresh.id}`, { name: 'Fresh renamed' });
  await page.waitForTimeout(500);
  const freshLay = (await api('GET', '/api/state')).projects.find((x) => x.id === fresh.id).layout;
  if (freshLay != null) errors.push('new project: its workflow\'s layout was uploaded as the project layout without "Save layout to project"');
  // Deleting the last workflow makes "First workflow" in the lowest project (proj-1, which has a layout): the open page gives it that layout.
  const ids = (await api('GET', '/api/state')).workflows.map((w) => w.id), sel = JSON.parse(await page.evaluate(() => localStorage.getItem('floss.wf')));
  for (const id of [...ids.filter((x) => x !== sel), sel]) { await api('DELETE', `/api/workflows/${id}`); await page.waitForTimeout(300); }
  await page.waitForTimeout(500);
  const first = (await api('GET', '/api/state')).workflows[0];
  const firstLay = await page.evaluate((id) => localStorage.getItem(`floss.lay@${id}`), first.id);
  if (first.project !== 'proj-1' || firstLay !== JSON.stringify(lay)) errors.push(`last workflow deleted: "First workflow" (${first.project}) got layout ${firstLay} instead of its project's`);
  await page.close();
} finally {
  await browser.close();
  await srv.stop();
}
if (errors.length) { console.error(errors.join('\n')); process.exit(1); }
console.log('OK: page booted and the safe actions ran without errors (light, dark, 400px)');
