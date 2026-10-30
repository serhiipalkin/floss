# Browser Native ESM Knowledge Base

Maintained by Compound V Phase 1B advisor. Append at the bottom on each pass.

---

## Updated 2026-10-30 — floss refactor (no-bundler module split)

- jsdom does not execute `<script type="module">`. [jsdom#2475](https://github.com/jsdom/jsdom/issues/2475) "Implement <script type=module>" is still open in 2026; the maintainer position (2019) is to wait for a stable Node `vm` modules API. A jsdom smoke check of a module page passes vacuously unless it asserts a boot sentinel. Otherwise use a real headless browser.
- Module scripts need a JavaScript MIME type (`text/javascript`), otherwise strict MIME checking fails. They fail under `file://` with CORS errors. They are deferred automatically and run in strict mode, and top-level bindings are module-scoped, not global ([MDN Modules](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Guide/Modules), fetched 2026-10-30).
- localStorage is per origin, meaning scheme, host and port ([MDN localStorage](https://developer.mozilla.org/en-US/docs/Web/API/Window/localStorage), fetched 2026-10-30). A port or host change strands keys. A test instance on another port starts with empty storage.
- Serve module files with `cache-control: no-cache` when the server restarts with new code. Otherwise a browser can mix cached old modules with new ones. (Engineering inference from HTTP heuristic caching, not a cited source.)
- Node server side: `import.meta.dirname` / `import.meta.filename` replace `__dirname` in ESM, from Node v20.11.0 / v21.2.0 ([Node ESM docs](https://r2.nodejs.org/docs/v21.7.0/api/esm.json)).
