# Library audit: notifications design (phase 1)

Spec: docs/superpowers/specs/2026-11-10-notifications-design.md. Date: 2026-11-10.

## 1. Tools available
- Context7: NO. `ToolSearch` for "context7" returned no matching tool. DEGRADED: WebFetch (MDN) only.
- Bash was clamped to memory/git scripts, so no registry or `ls` lookups; repo was inspected with Grep/Read.
- Manifests: none read (project rule: vanilla JS, no dependencies). The spec names no npm library. V-memory recall contained no notification material.
- No Trigger 0 recon doc handed.

## 2. Libraries mentioned
The spec adds no library; it depends on browser platform APIs only.

| Name | Spec context | Current state (MDN, 2026-11-10) | Repo pinned | Status |
|---|---|---|---|---|
| Notification constructor | `new Notification(title, {body, tag})` | "Limited availability", not Baseline; secure contexts only; throws `TypeError` on nearly all mobile browsers | n/a | OK for desktop Chrome, caveats below |
| Notification.requestPermission | "Enable notifications" button | Promise form current; callback form deprecated | n/a | OK |
| Notification `tag` / `renotify` | tag replaces earlier bubble | replacement is silent unless `renotify: true` (which needs `tag`) | n/a | MEDIUM (behavior gap) |
| document.hidden / visibilitychange | hidden-tab branch | current; `hidden` = background tab, minimized window or OS screen lock | n/a | OK |
| window.focus() | notification `onclick` | Baseline widely available; a request, not guaranteed | n/a | OK |
| Existing CDN libs (marked, DOMPurify) | not touched | see lookout-library-pins memory (marked 12.0.2 vs 18.1.2 etc., checked 2026-10-30) | unchanged | out of scope |
| Playwright (probe) | verification probe | not version-checked; uses chromium from the npx cache per user memory | n/a | not verified |

## 3. API signatures verified
| Call | Spec usage | Verdict |
|---|---|---|
| `new Notification(title, { body, tag })` | ok | Valid. Secure-context only. |
| `Notification.requestPermission()` | "only from a click" | Returns Promise of `"granted"\|"denied"\|"default"`. MDN says "should be made in response to user interaction"; Chrome gesture rule not documented on MDN. Cross-origin iframes cannot request. |
| `Notification.permission` | "while permission is `default`" | Fine. MDN: treat `default` as denied for firing. |
| `notification.onclick` + `window.focus()` | bring tab forward | Valid; `focus()` is best-effort ("may fail due to user settings"). |
| `renotify` | not used | Without it, a same-tag replacement is silent. |

Repo checks: `server/main.js:85` listens on `127.0.0.1`, so `http://localhost:PORT` is a secure context. No existing `Notification` use in web/, server/, mcp/ (Grep). `arrangeHTML` (web/js/layout.js:147), `arrgo` (:185) and `openChat` (web/js/blocks/chats.js:92) exist as the spec names them.

## 4. Critical findings
None.

## 5. High-priority findings
None.

## 6. Medium findings
1. **Secure-context dependence.** The Notification constructor and `requestPermission` exist only in secure contexts. localhost/127.0.0.1 qualify. If Floss is ever reached by a LAN IP, a tunnel host over plain HTTP, or a `*.local` name, `window.Notification` may be absent or permission requests fail. Currently the server binds 127.0.0.1 only, so the risk is latent. Feature-detect (`'Notification' in window`, `isSecureContext`) rather than assume.
2. **Same-tag replacement is silent.** Spec says "the tag makes a later event for the same block replace the earlier bubble". True, but without `renotify: true` the replacement does not alert again, so a second question in the same chat while the first bubble is unread will not re-ping. Decision needed (see section 8). `renotify` requires `tag` or it throws `TypeError`; tag is always set here, so safe.
3. **Constructor throws on mobile and in a ServiceWorker scope.** Not relevant to the desktop-Chrome goal, but the call must be wrapped in try/catch so a thrown `TypeError` cannot break the SSE handler that triggers it.
4. **Permission request gesture.** MDN gives only "should be made in response to user interaction". The spec's choice (button in the dialog, click handler) is the safe form; call `requestPermission()` synchronously inside the click handler and use the Promise result, not the callback form.
5. **`window.focus()` is best-effort.** Notification click usually lets Chrome raise the tab, but the script call is not guaranteed; do not make the go-to depend on it having worked (scroll and focus the block regardless).
6. **`document.hidden` is false for a visible-but-covered window.** MDN: occluded windows are generally still `visible`. A window behind another app but not minimized produces a bell item, not an OS notification. This is a behavior limit of the spec's hidden/visible split, not a bug; flag it to Serhii.

## 7. Design constraints for the plan
MUST:
- Feature-detect `'Notification' in window` and `Notification.permission` before every use; if absent, the bell works and the dialog says notifications are unavailable here.
- Call `Notification.requestPermission()` (Promise form) directly in the click handler for the "Enable notifications" button; re-read `Notification.permission` after it resolves.
- Wrap `new Notification(...)` in try/catch.
- Set `tag: <blockId>` on every notification; if re-alerting on replacement is wanted, also set `renotify: true`.
- In `onclick`, call `window.focus()` and then run go-to unconditionally.
- Listen to `visibilitychange` (or read `document.hidden` at event time) consistently with the spec's rule.
MUST NOT:
- Use the callback form of `requestPermission`.
- Use a service worker or `showNotification` (non-goal: no push when tab closed; adds complexity).
- Add any npm/CDN library for this feature (project ground rule).
- Fire a notification when `Notification.permission !== 'granted'`.

## 8. Open questions for the human
- Should a second question in the same chat re-alert (`renotify: true`) or replace silently as the spec currently implies?
- Is Floss ever opened from a non-localhost origin (LAN, tunnel)? If yes, notifications will not work there.
- Is "window covered but not minimized" counting as visible (bell only, no OS notification) acceptable?

## 9. Knowledge base updates
Created docs/superpowers/library-audit/_knowledge-base/web-notifications-api.md.
