import { fileDiff } from '../render/pages.js';
import { json } from '../http/util.js';
import { fileView, findFiles, listDir } from './files.js';

export const routes = [
  ['GET', '/files/diff', ({ res, q }) => fileDiff(res, q.get('repo'), String(q.get('path') || ''), q.get('view') || 'split', q.get('ctx') || '')],
  ['GET', '/files/view', ({ res, q }) => fileView(res, q.get('root'), String(q.get('path') || ''))],
  ['GET', '/api/fs/list', ({ res, q }) => json(res, 200, { entries: listDir(q.get('wf'), q.get('root'), String(q.get('path') || '')) })],
  ['GET', '/api/fs/find', async ({ res, q }) => json(res, 200, { roots: await findFiles(q.get('wf')) })],
];
