// One table of routes: [method, path (exact string or RegExp), handler({ req, res, url, q, m })]. The first match handles the
// request; a handler that returns NEXT lets later routes try. Errors become JSON: e.code when it is an HTTP status, else 400.
import { json, NEXT } from './util.js';

export function router(routes) {
  return async (req, res) => {
    const url = new URL(req.url, 'http://x');
    try {
      for (const [method, pattern, handler] of routes) {
        if (method !== req.method) continue;
        const m = typeof pattern === 'string' ? (url.pathname === pattern ? [pattern] : null) : url.pathname.match(pattern);
        if (m && (await handler({ req, res, url, q: url.searchParams, m })) !== NEXT) return;
      }
      res.writeHead(404); res.end();
    } catch (e) {
      json(res, e.code && e.code >= 400 && e.code < 600 ? e.code : 400, { error: e.message });
    }
  };
}

