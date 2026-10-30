import { json } from '../http/util.js';
import { gitCommit, gitDiff, gitLog, gitTop, sha } from './git.js';

export const routes = [
  ['GET', '/api/git/log', async ({ res, q }) => json(res, 200, await gitLog(gitTop(q.get('repo')), Math.min(5000, +q.get('n') || 300)))],
  ['GET', '/api/git/commit', async ({ res, q }) => json(res, 200, await gitCommit(gitTop(q.get('repo')), sha(q.get('h'))))],
  ['GET', '/api/git/diff', async ({ res, q }) => json(res, 200, { text: await gitDiff(gitTop(q.get('repo')), sha(q.get('h')), String(q.get('path') || '')) })],
];
