import { fileDiff } from '../render/pages.js';
import { historyPage } from '../render/history.js';
import { body, json, jsonOnly } from '../http/util.js';
import { createEntry, fileStat, fileView, findFiles, listDir, openTerminal } from './files.js';
import { grepFiles } from './grep.js';

export const routes = [
  ['GET', '/files/diff', ({ res, q }) => fileDiff(res, q.get('repo'), String(q.get('path') || ''), q.get('view') || 'split', q.get('ctx') || '')],
  ['GET', '/files/history', ({ res, q }) => historyPage(res, { root: q.get('root'), rel: String(q.get('path') || ''), h: q.get('h') || '', n: q.get('n'), view: q.get('view') })],
  ['GET', '/files/view', ({ res, q }) => fileView(res, q.get('root'), String(q.get('path') || ''))],
  ['GET', '/api/fs/stat', ({ res, q }) => json(res, 200, fileStat(q.get('root'), q.get('repo'), String(q.get('path') || '')))],
  ['GET', '/api/fs/list', ({ res, q }) => json(res, 200, { entries: listDir(q.get('wf'), q.get('root'), String(q.get('path') || '')) })],
  ['POST', '/api/fs/create', jsonOnly],
  ['POST', '/api/fs/create', async ({ req, res }) => { const b = await body(req); return json(res, 200, createEntry(b.wf, b.root, String(b.path || ''), String(b.name || '').trim(), !!b.dir)); }],
  ['POST', '/api/fs/terminal', jsonOnly],
  ['POST', '/api/fs/terminal', async ({ req, res }) => { const b = await body(req); return json(res, 200, await openTerminal(b.wf, b.root, String(b.path || ''))); }],
  ['GET', '/api/fs/find', async ({ res, q }) => json(res, 200, { roots: await findFiles(q.get('wf')) })],
  ['GET', '/api/fs/grep', async ({ res, q }) => json(res, 200, await grepFiles(q.get('wf'), { q: q.get('q') || '', dir: q.get('dir') || '', mask: q.get('mask') || '', cs: q.get('cs') === '1', word: q.get('word') === '1', re: q.get('re') === '1' }))],
];
