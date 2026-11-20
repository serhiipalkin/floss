import fs from 'node:fs';
import { scan } from '../store/state.js';
import { docCsp, docPage } from '../render/pages.js';
import { page } from '../http/util.js';
import { visualPage } from './visuals.js';

export const routes = [
  ['GET', /^\/visuals\/([0-9a-f]{16})$/, ({ res, m }) => { const v = scan.visuals.find((x) => x.id === m[1]); page(res, v && fs.existsSync(v.file) ? visualPage(v) : null); }],
  ['GET', /^\/docs\/([0-9a-f]{16})$/, ({ res, m }) => {
    const d = scan.docs.find((x) => x.id === m[1]);
    const html = d && fs.existsSync(d.file) ? docPage(d) : null;
    page(res, html, { 'content-security-policy': docCsp(html || '') });
  }],
];
