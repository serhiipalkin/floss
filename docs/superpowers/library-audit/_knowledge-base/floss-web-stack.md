# Floss web stack Library Knowledge Base

Maintained by Compound V Phase 1C validator. Append at the bottom.

---

## Updated 2026-10-30 — floss refactor design
Sources: registry.npmjs.org/<pkg>/latest, nodejs.org/api/test.html, nodejs.org/api/esm.html (checked 2026-10-30). Context7 unavailable.
- marked: latest 18.1.2; repo pins 12.0.2 (`poc/index.html:439`).
- dompurify: latest 3.4.17; repo pins 3.1.6 (`poc/index.html:440`).
- jsdom: latest 30.1.3, engines `^22.22.2 || ^24.15.0 || >=26`; repo pins 24.1.3 (`package.json`).
- @highlightjs/cdn-assets: latest 11.12.0 = pin (`poc/server.js:846`).
- @fontsource/jetbrains-mono: latest 5.3.0 = pin.
- ~~marked latest 18.1.2~~ → updated 2026-11-10: 18.2.0 (registry.npmjs.org/marked/latest); repo pin still 12.0.2 in `web/index.html:36`.
- dompurify latest 3.4.17 re-confirmed 2026-11-10; repo pin 3.1.6 in `web/index.html:37`.
- 2026-11-10 (projects design): spec adds no library; only localStorage and Node built-ins.
- node:test stable since v20; `t.assert.snapshot` added v22.3.0, non-experimental v23.4.0; `import.meta.dirname` added v20.11/v21.2, non-experimental v22.16/v24.
