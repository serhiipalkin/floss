# Domain audit: notifications (phase 1)

Spec: `docs/superpowers/specs/2026-11-10-notifications-design.md`. Phase 1B, 2026-11-10.

## 1. Domain(s) Identified

- **browser-notifications**: the Web Notifications API in desktop Chrome, permission flow, click-to-focus.
- **background-tab lifecycle**: Page Visibility, timer throttling, freezing and discarding of hidden tabs. These decide whether the notification fires at all.
- **in-page attention UI**: a visibility test for "off-screen", and accessibility of a count badge and a pulsing animation.

There is no regulatory domain. Floss is a local single-user tool bound to `127.0.0.1` (`server/main.js:85`).

## 2. Sources Consulted

- V-memory block in the prompt. All hits were about Projects or the refactor, and none bear on notifications. Agent memory: `domain-constraints-local-tooling.md`, where the localStorage-per-origin lead is reused below.
- KB: `_knowledge-base/browser-native-esm.md`, `claude-code-local-state.md` and `workspace-layout-templates.md`. None covers notifications, so a new KB file was created.
- Recon: none for this topic. The only recon file, `recon/2026-10-13-brainstorm-board-visualization.md`, is unrelated.
- Code read, to ground the claims: `web/js/render.js:16-20` (render via `requestAnimationFrame`), `web/js/sse.js` (snapshot and diff handling), `web/js/main.js:58-63` (EventSource), `web/js/blocks/floating.js:94-120`, and `web/css/dialog.css:36` (global reduced-motion rule).
- Fetched pages:
  - [MDN Notification() constructor](https://developer.mozilla.org/en-US/docs/Web/API/Notification/Notification)
  - [MDN requestPermission](https://developer.mozilla.org/en-US/docs/Web/API/Notification/requestPermission_static)
  - [MDN Notification click event](https://developer.mozilla.org/en-US/docs/Web/API/Notification/click_event)
  - [MDN Notification.close](https://developer.mozilla.org/en-US/docs/Web/API/Notification/close)
  - [Chrome: timer throttling in Chrome 88](https://developer.chrome.com/blog/timer-throttling-in-chrome-88)
  - [Chrome: Page Lifecycle API](https://developer.chrome.com/docs/web-platform/page-lifecycle-api)
  - [Playwright BrowserContext](https://playwright.dev/docs/api/class-browsercontext)
  - [WCAG 2.2 Understanding 2.2.2 Pause, Stop, Hide](https://www.w3.org/WAI/WCAG22/Understanding/pause-stop-hide.html)
- Searches (2026-11-10):
  - macOS Chrome notifications not showing. Lead: [Chrome blog, macOS notification attribution](https://developer.chrome.com/blog/notification-attribution-macos).
  - Memory Saver and EventSource. SEO content only, with no primary source on SSE.
  - `window.focus()` from onclick. Old StackOverflow mirrors with conflicting reports.
  - IntersectionObserver threshold 1.0. MDN definition, and no direct source for elements bigger than the root.
  - localhost secure context and per-port permission. Inference only.
  - Layer 3, agent-input notification. [claude-code issue 36885 mirror](https://claudeissues.com/issue/36885-notification-when-claude-code-is-waiting-for-user-input) and [makandra card](https://makandracards.com/makandra/626297-get-notified-claude-code-needs-input).
  - Layer 3, notification fatigue. Vendor blogs only, with no usable signal.

## 3. Domain Constraints the Brainstorm Probably Missed

- **MUST NOT make the notification depend on `render()`/`paint()`.** `render()` defers to `requestAnimationFrame` (`render.js:19`). Chrome says rAF "will wait for the page to be visible, so it doesn't use any CPU when the page is hidden" ([Chrome 88 throttling](https://developer.chrome.com/blog/timer-throttling-in-chrome-88)). If event detection lives in a paint path, or in any rAF-wrapped code, no notification ever fires while the tab is hidden. That is exactly the case the feature exists for. Detection belongs in the SSE `apply()` / `onmessage` path, which runs on network events and not on frames.
- **MUST NOT drive detection from a `setInterval` poll.** After a page "has been hidden for more than 5 minutes", chained timers (chain count 5 or more) are checked once per minute ([same source](https://developer.chrome.com/blog/timer-throttling-in-chrome-88)). A poll-based detector would be up to 60 s late in the main use case. The existing 2 s file poll (`floating.js:110-111`) also returns early on `document.hidden`. Docs, visuals and notes come over SSE (`sse.js:22-26`), which is the right source.
- **MUST make the go-to robust to a hidden-to-visible transition.** Inside `onclick`, the tab is still hidden until focus lands, so `arrgo`'s own `requestAnimationFrame` (`layout.js:188`) runs only after it becomes visible. That works, but any code that measures layout (`getBoundingClientRect`, `scrollIntoView`) synchronously in `onclick` before the tab is visible may see stale geometry. Run the go-to after focus, through rAF or `visibilitychange`.
- **MUST treat a reconnect snapshot as an initial snapshot.** `EventSource` reconnects by itself (`main.js:60-62`). Every `snapshot` replaces state wholesale (`sse.js:16`). After `npm run restart` or a network blip, the next snapshot must re-baseline the "previous list". It must not be diffed as creations, and it must not re-notify asks that were already pending. Asks that were open before the drop stay pending. Asks answered during the drop must clear.
- **MUST check for `items` as well as `item`.** An ask can arrive as a bulk `items` replace (`sse.js:19`), not only as a single `item`. The domain point: SSE payload shape is a server choice, so detection must key on resulting state (an open ask exists) rather than on one message type.
- **MUST call `n.close()` when an item clears**, whether answered, jumped to, or seen on screen, and when the tab becomes visible with the block on screen. Otherwise a stale bubble stays in the macOS Notification Center and leads to a block with nothing pending. MDN names this exact use: "remove a notification that is no longer relevant (e.g., the user already read the notification on the webpage...)" ([MDN close](https://developer.mozilla.org/en-US/docs/Web/API/Notification/close)). Keep a `blockId -> Notification` map.
- **MUST know that `tag` replacement is silent by default.** `renotify` "default is `false`, which means they won't be notified" ([MDN constructor](https://developer.mozilla.org/en-US/docs/Web/API/Notification/Notification)). A second question in the same chat, or a second doc, replaces the bubble with no banner or sound. Either accept this as the "one item per block" design or set `renotify: true`, which requires a non-empty `tag`, or the constructor throws `TypeError`.
- **MUST guard the constructor.** `new Notification` "throws a `TypeError` when called in nearly all mobile browsers" ([MDN](https://developer.mozilla.org/en-US/docs/Web/API/Notification/Notification)). Use `if ('Notification' in window)` plus `try`/`catch`, so that a phone opening Floss, or the 400px check in a mobile-emulated context, never breaks the bell. Never pass `actions`, which also throws.
- **MUST request permission only from the click handler.** "the request should be made in response to user interaction" ([MDN requestPermission](https://developer.mozilla.org/en-US/docs/Web/API/Notification/requestPermission_static)). Results are `granted`, `denied` and `default`. "`default`... the application will act as if permission was `denied`." After the prompt is dismissed, permission stays `default`, so the button must stay. Read `Notification.permission` each time the dialog opens, because the user can change it in site settings at any time.
- **SHOULD keep the browser's default click focus and add `window.focus()` explicitly.** "The default behavior is to move the focus to the viewport of the notification's related browsing context" ([MDN click](https://developer.mozilla.org/en-US/docs/Web/API/Notification/click_event)). Do not call `preventDefault()`. Community reports on whether a bare `window.focus()` raises the tab conflict: [SO mirror 31949171](https://kaweah.freedombox.rocks/kiwix/stackoverflow.com_en_all_2023-11/questions/31949171/how-to-auto-focus-browser-tab-when-clicking-on-browser-notification-in-chrome) (2022 "works on Chrome 100") versus a [chromium-discuss thread](https://groups.google.com/a/chromium.org/g/chromium-discuss/c/Bi8ex4vgjvQ). These are isolated reports, so verify by hand in the owner's Chrome.
- **SHOULD treat "visible" as more than `!document.hidden`.** A visible Floss tab in a window behind the terminal is `document.hidden === false`, so under the spec it gets a bell item and no notification. Serhii said "works in other tabs", but agents also ask while he is in the terminal or the editor. `document.hasFocus()` is the usual extra signal. This is a product call (see Q1).
- **SHOULD NOT use IntersectionObserver `threshold: 1` for "fully in the viewport".** Threshold 1.0 means "every pixel is visible" ([MDN IO constructor](https://developer.mozilla.org/en-US/docs/Web/API/IntersectionObserver/IntersectionObserver)). A Chats block or a docs list taller than the window can therefore never count as on screen, so it would always be in the bell and never clear by being seen. This is my inference from the definition, not a cited case. Define "on screen" as visible-enough, for example the block header plus some share of its height.

## 4. Common Traps in This Domain

- **Permission granted, nothing appears.** macOS has its own per-app notification switch, and Focus or Do Not Disturb hides banners while `Notification.permission` stays `granted`. The page cannot detect this. Lead: [Chrome macOS attribution blog (2026-07)](https://developer.chrome.com/blog/notification-attribution-macos) says OS-level permission can be revoked independently. The older `Google Chrome Helper (Alerts)` entry comes from [Pushpad](https://pushpad.xyz/blog/google-chrome-helper-alerts) and is unverified for 2026. The denied or "nothing shows" copy in the dialog should mention System Settings.
- **Permission is per origin, including the port.** Notification permission is per origin, and the agent memory confirms localStorage is per origin, with the port as part of the origin. The 3199 test instance and the 3100 instance therefore need separate grants. `localhost` and `127.0.0.1` are also different origins. A test on 3199 that shows `default` is expected. Per-port behaviour for notifications specifically is inferred and was not tested directly.
- **Secure context.** The API is "available only in secure contexts" ([MDN](https://developer.mozilla.org/en-US/docs/Web/API/Notification/Notification)). `http://localhost` and `127.0.0.1` count as secure, but a LAN IP such as `http://192.168.x.x:3100` does not, and `Notification` will be absent or refused there. The server binds 127.0.0.1 today, so this applies only if that ever changes.
- **Discarded or frozen hidden tab.** A frozen page suspends its tasks and network activity, and on a discarded page "No tasks, event callbacks, or JavaScript of any kind can run" ([Page Lifecycle](https://developer.chrome.com/docs/web-platform/page-lifecycle-api)). Chrome's Memory Saver can discard the Floss tab, and then nothing notifies. On return the page reloads, and its first snapshot is "initial", so no notification is ever shown for what happened. Phase 1 accepts this, since there is no push and no service worker. The bell must still show items that are pending on reload, for example open asks.
- **Notification spam on load.** Every open ask in the first snapshot would notify. The spec already rules this out for creations. For asks, the plan has to decide whether an ask that is open at load becomes a bell item without a notification (see Q2).
- **Count badge without a text alternative.** A bare number in the top bar says nothing to a screen reader. The bell button needs an `aria-label` such as "3 blocks need you". Floss has no `aria-live` region today (0 matches in `web/`), so do not add a chatty live region. Updating the label is enough.

## 5. Regulatory / Compliance Notes

- None binding. The tool is local and single-user, with no telemetry.
- Accessibility, as quality guidance. WCAG 2.2.2 says moving or blinking content that "(1) starts automatically, (2) lasts more than five seconds" needs "a mechanism for the user to pause, stop, or hide it" ([W3C](https://www.w3.org/WAI/WCAG22/Understanding/pause-stop-hide.html)). The pulsing cards are in a dialog the user opened, which can be closed, so they comply as long as the pulse stays inside that dialog. Do not pulse the top-bar bell indefinitely. `web/css/dialog.css:36` already turns animations off under `prefers-reduced-motion`. Reuse the existing `@keyframes pulse` (`flow.css:30`) rather than adding a new one.
- Privacy: the notification body appears on the macOS lock screen and in Notification Center. Keep the body short (agent name plus "asks a question" or the file name), and do not put the full question text in it (see Q3).

## 6. Recent Breaking Changes (last 12 months)

- Chrome 152+ (blog, 2026-07): on macOS, notifications from installed PWAs are attributed to the PWA and need their own OS permission ([Chrome blog](https://developer.chrome.com/blog/notification-attribution-macos)). This only matters if Serhii runs Floss as an installed app.
- No change found to the page `Notification` constructor, `requestPermission`, or timer throttling in the last 12 months. The searches turned up nothing newer than the sources above.

## 7. Design Constraints for the Plan (non-negotiable)

1. Event detection runs in the SSE apply path, synchronously per message, never inside `render`/`paint` or any `requestAnimationFrame` or `setInterval` callback. Otherwise hidden tabs never notify, or notify up to a minute late.
2. Every `snapshot`, the first one and every reconnect, re-baselines the previous docs, visuals and notes lists and the known asks. Diffs never count across a snapshot. Pending asks are recomputed from snapshot state.
3. Ask detection is state-based ("this agent now has an open ask it did not have"), so it covers both `item` and `items` messages.
4. Keep a `blockId -> Notification` map, and call `close()` on the live notification whenever its pending item clears for any reason.
5. `tag: <blockId>` is used. Choose `renotify` explicitly. If it is true, the tag is never empty.
6. All Notification use is guarded by `'Notification' in window` and `try`/`catch`. No `actions`. The bell works with no Notification API at all.
7. `Notification.requestPermission()` is called only from the "Enable notifications" click handler. The button shows while permission is `default`, which includes after a dismissed prompt. Permission is re-read each time the dialog opens.
8. `onclick` does not call `preventDefault()`. It calls `window.focus()` and then runs the go-to once the tab is visible, through rAF or `visibilitychange`, never measuring layout while hidden.
9. "On screen" for clearing and for the bell is not `IntersectionObserver` threshold 1.0 or "fully in the viewport". A block taller than the window must be able to count as seen.
10. The bell button has a text label carrying the count. The pulse lives only in the mini-layout dialog, reuses `@keyframes pulse`, and stays under the global reduced-motion rule.
11. The denied or "not showing" copy names the OS-level cause, for example "Also check System Settings > Notifications for Chrome". Copy is in sentence case.
12. Playwright probe: grant with `context.grantPermissions(['notifications'], { origin: 'http://localhost:3199' })`. Playwright warns "Supported permissions differ between browsers" ([Playwright](https://playwright.dev/docs/api/class-browsercontext)). The hidden case cannot be driven by switching tabs headless, so the pending-state logic is proven by the pure unit tests, and the probe covers the bell and the dialog in the visible state.

## 8. Open Questions for the Human

1. When the Floss tab is visible but Chrome is not the frontmost app (for example, you are in the terminal), should a question raise a system notification (`document.hasFocus()` false) or only a bell item? The spec currently does bell only.
2. Asks already open when the page loads or reconnects: should they show as bell items without a notification, or not at all?
3. Notification body for a question: agent name only, or the first line of the question? The body shows on the lock screen and in Notification Center.
4. A second question in the same chat while the first bubble is still up: replace it silently (`renotify: false`) or alert again?

## 9. Knowledge Base Updates

- Created `docs/superpowers/expert/_knowledge-base/browser-notifications.md` with the API matrix, the hidden-tab execution matrix and the traps above, each with its source.
