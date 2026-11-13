// The page itself, its modules and stylesheets, the event stream and the state snapshot.
import fs from 'node:fs';
import path from 'node:path';
import { WEB } from '../config.js';
import { agents, links, projects, workflows } from '../store/state.js';
import { clients } from './sse.js';
import { snapshot } from './snapshot.js';
import { json, serveStatic } from './util.js';

export const routes = [
  ['GET', '/', ({ res }) => {
    res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
    fs.createReadStream(path.join(WEB, 'index.html')).on('error', () => res.end()).pipe(res);
  }],
  ['GET', /^\/(js|css|app)\//, ({ url, res }) => serveStatic(url.pathname, res)],
  ['GET', '/events', ({ req, res }) => {
    res.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-cache', connection: 'keep-alive' });
    res.write(`data: ${JSON.stringify(snapshot())}\n\n`);
    clients.add(res);
    req.on('close', () => clients.delete(res));
  }],
  ['GET', '/api/state', ({ res }) => json(res, 200, { agents: Object.values(agents), links, workflows: Object.values(workflows), projects: Object.values(projects) })],
];
