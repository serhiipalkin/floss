# Library audit: Floss refactor design (2026-10-30)

DEGRADED: Context7 absent (ToolSearch for `context7` returned no tools). Lookups via npm registry JSON and nodejs.org docs through WebFetch. Bash was clamped, so no `node --version` or `npm ls` was run.
V-memory: the prompt's recall block held no library facts (CLAUDE.md "Libraries... from a CDN with a pinned version" is the only relevant rule).

## 1. Tools Available
- Context7: no. WebFetch (registry.npmjs.org, nodejs.org): yes.
- Manifests: `/Users/serhiip/projects/lookout/package.json` (devDependency jsdom 24.1.3 only; scripts check/serve/poc:restart). No lockfile read.
- CDN pins in `poc/index.html` (lines 7-8, 439-440) and `poc/server.js:846`.

## 2. Libraries Mentioned
| name | spec context | current (2026-10-30) | repo pinned | maintenance | status |
|---|---|---|---|---|---|
| node:test | test runner, `npm test` | Stable (Stability 2 since v20) | n/a, Node version not pinned | core | OK |
| Node ESM, `import.meta.dirname` | server as ES modules | added v20.11 / v21.2; non-experimental v22.16 / v24 | `poc/server.js` is CommonJS and uses `__dirname` (lines 18, 35, 1420) and inline `require` (860, 867) | core | OK, but needs a Node floor |
| marked | CDN, kept | 18.1.2 (npm latest) | 12.0.2 (`poc/index.html:439`) | active, no deprecation | MEDIUM: 6 majors behind |
| DOMPurify | CDN, kept | 3.4.17 | 3.1.6 (`poc/index.html:440`) | active | MEDIUM: 3.1 to 3.4 minors behind, a sanitizer that handles agent output |
| jsdom | dev dep, UI smoke check | 30.1.3, engines `^22.22.2 \|\| ^24.15.0 \|\| >=26` | 24.1.3 | active | MEDIUM: 6 majors behind |
| highlight.js cdn-assets | server-injected CDN script | 11.12.0 | 11.12.0 (`poc/server.js:846`) | no deprecation | OK |
| @fontsource/jetbrains-mono | CDN | 5.3.0 | 5.3.0 | n/a | OK |
| `npx serve` | prototype | not checked | unpinned | n/a | unverified |

## 3. API Signatures Verified
| API | Result |
|---|---|
| `t.assert.snapshot(value)` | Added v22.3.0, not experimental from v23.4.0. Snapshot file is `<testfile>.snapshot`; update with `--test-update-snapshots`; path override via `snapshot.setResolveSnapshotPath`. |
| `import.meta.dirname` / `.filename` | Present only for `file:` modules; replaces `__dirname`. |
| `mock.module()` | Stability not confirmed (page truncated). |
| `require(esm)` | Sync modules only (no top-level await). Version not confirmed. |

## 4. Critical Findings
None.

## 5. High-Priority Findings
None.

## 6. Medium Findings
- marked 12.0.2 vs 18.1.2. The spec says "marked and DOMPurify from the pinned CDN" stay. A pin is not a reason to leave it stale: re-pinning is a one-line change, but marked majors changed the renderer and extension API. Re-check `marked.parse` and any renderer use before bumping. Not a blocker for a behavior-neutral refactor.
- DOMPurify 3.1.6 vs 3.4.17. It sanitizes untrusted agent and markdown output, so a bump is security-relevant. Do it as its own commit, not mixed into the split.
- jsdom 24.1.3 vs 30.1.3. The spec relies on jsdom for the new `web/` smoke check. jsdom 30 needs Node 22.22.2+ or 24.15+. Staying on 24.1.3 works, but module-script support in jsdom is the real risk (see constraints). jsdom does not execute `<script type="module">` / ES imports without custom handling; this is from memory and not verified in this run.
- Server load-time `require` calls and `__dirname` must be rewritten when going ESM. `import.meta.dirname` needs Node 20.11+ (non-experimental from 22.16/24).

## 7. Design Constraints for the Plan
- MUST pin a Node floor (`engines.node` in package.json) before the ESM conversion. At least 20.11 for `import.meta.dirname`; 22.3+ if tests use `t.assert.snapshot`.
- MUST replace `__dirname` and inline `require()` (ctags probe, `poc/server.js:860,867`) with `import.meta.dirname` and top-level `node:` imports.
- MUST verify the jsdom smoke check can load `<script type="module">` with relative imports before relying on it. If not, load with a custom resource loader or test the modules without a DOM. Check this empirically in the first UI-split step, not in the final one.
- MUST keep the highlight.js CSP: the CSP uses `script-src` with a sha256 of the inline `hljs.highlightAll()` and a CDN URL (`poc/server.js:848,931`), on the rendered-file route with `default-src 'none'`. That is separate from the app page, but the spec's "CSP hashes" init step must preserve it.
- MUST NOT bump marked, DOMPurify or jsdom inside a structural commit. Each bump is its own commit with the UI/test floor green. Spec says dependencies must not be added; bumping pins is not adding, but needs an explicit owner decision (see section 8).
- MUST NOT rely on `mock.module()` without confirming its stability on the chosen Node floor. Prefer passing side-effect functions in, as the spec already requires.
- MUST commit `.snapshot` files if snapshot testing is used, and run `--test-update-snapshots` only deliberately. The characterization harness's purpose is lost if snapshots are regenerated to go green.

## 8. Open Questions for the Human
1. Which Node version runs 3100 today? The spec leaves the floor unset and the choice of `t.assert.snapshot` depends on it.
2. Do you want marked, DOMPurify and jsdom re-pinned during the refactor, or left until after cutover?
3. Which `npx serve` version is acceptable for the prototype? It is unpinned (not checked).

## 9. Knowledge Base Updates
Created `docs/superpowers/library-audit/_knowledge-base/floss-web-stack.md`.
