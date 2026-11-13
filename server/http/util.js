import fs from 'node:fs';
import path from 'node:path';
import { WEB } from '../config.js';

export function body(req) {
  return new Promise((resolve) => {
    let s = '';
    req.on('data', (c) => (s += c));
    req.on('end', () => { try { resolve(JSON.parse(s || '{}')); } catch { resolve({}); } });
  });
}
// The page's modules and stylesheets (web/js/**, web/css/**) and its app manifest and icons (web/app/**), never cached so a restart never mixes old and new files.
export const STATIC_TYPES = { '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.webmanifest': 'application/manifest+json', '.png': 'image/png' };
export function serveStatic(pathname, res) {
  let rel; try { rel = decodeURIComponent(pathname); } catch { rel = ''; }
  const file = path.join(WEB, rel), type = STATIC_TYPES[path.extname(file)];
  const inside = file.startsWith(path.join(WEB, rel.split('/')[1]) + path.sep);
  if (!type || !inside || !fs.statSync(file, { throwIfNoEntry: false })?.isFile()) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { 'content-type': type, 'cache-control': 'no-cache' });
  fs.createReadStream(file).on('error', () => res.end()).pipe(res);
}
export const json = (res, code, v) => { res.writeHead(code, { 'content-type': 'application/json' }); res.end(JSON.stringify(v)); };

// A page the server renders, or 404 when it is gone.
export function page(res, html, headers = {}) {
  if (html == null) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-cache', ...headers });
  res.end(html);
}

// A handler's answer for "not mine, let later routes try".
export const NEXT = Symbol('next');
// JSON only: a page on another site can't send that without asking first, so it can't start a task or an editor.
export const jsonOnly = ({ req, res }) => (/^application\/json/.test(req.headers['content-type'] || '') ? NEXT : json(res, 415, { error: 'Send JSON' }));
