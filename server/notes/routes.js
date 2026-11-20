import fs from 'node:fs';
import { scan } from '../store/state.js';
import { docCsp, docPage } from '../render/pages.js';
import { body, json, jsonOnly, page } from '../http/util.js';
import { deleteNote, newNote } from './notes.js';

export const routes = [
  ['GET', /^\/notes\/([0-9a-f]{16})$/, ({ res, m }) => {
    const n = scan.notes.find((x) => x.id === m[1]);
    const html = n && fs.existsSync(n.file) ? docPage(n) : null;
    page(res, html, { 'content-security-policy': docCsp(html || '') });
  }],
  ['POST', '/api/notes', jsonOnly],
  ['POST', '/api/notes', async ({ req, res }) => json(res, 200, await newNote((await body(req)).wf))],
  ['DELETE', /^\/api\/notes\/([0-9a-f]{16})$/, ({ res, m }) => { const n = scan.notes.find((x) => x.id === m[1]); return n ? json(res, 200, deleteNote(n)) : json(res, 404, { error: 'That note is gone' }); }],
];
