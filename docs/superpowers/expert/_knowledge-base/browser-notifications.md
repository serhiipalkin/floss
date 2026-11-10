# Browser Notifications Knowledge Base

Maintained by the Compound V Phase 1B advisor. Each pass appends at the bottom.

---

## Updated 2026-11-10: notifications phase 1 (page notifications in desktop Chrome)

### Page Notification API (no service worker)
| Fact | Source |
|---|---|
| Secure context only. `http://localhost` and `127.0.0.1` qualify, a LAN IP over http does not. | [MDN constructor](https://developer.mozilla.org/en-US/docs/Web/API/Notification/Notification) |
| `new Notification` throws `TypeError` in nearly all mobile browsers, and also when `actions` is non-empty or `renotify: true` has an empty `tag`. | same |
| A same `tag` replaces the bubble. `renotify` defaults to false, so the replacement is silent. | same |
| `requestPermission` must be called from a user interaction. It returns `granted`, `denied` or `default`, and `default` is treated as denied. | [MDN requestPermission](https://developer.mozilla.org/en-US/docs/Web/API/Notification/requestPermission_static) |
| A click focuses the source tab by default. `preventDefault()` suppresses that. | [MDN click event](https://developer.mozilla.org/en-US/docs/Web/API/Notification/click_event) |
| Use `close()` to remove a notification once it is no longer relevant, for example when it was seen in the page, but not on a timer. | [MDN close](https://developer.mozilla.org/en-US/docs/Web/API/Notification/close) |
| Permission is per origin, and the port is part of the origin. Inferred, not tested directly. | chromium notification_permission_context sources (search, 2026-11-10) |
| macOS can block notifications at the OS level while the web permission stays `granted`. Installed PWAs on Chrome 152+ need their own OS permission. | [Chrome blog 2026-07](https://developer.chrome.com/blog/notification-attribution-macos) |

### What runs in a hidden tab (Chrome)
| Mechanism | Hidden behaviour | Source |
|---|---|---|
| `requestAnimationFrame` | Does not run until visible | [Chrome 88 throttling](https://developer.chrome.com/blog/timer-throttling-in-chrome-88) |
| Chained `setTimeout`/`setInterval` | Once per minute after 5 min hidden, at chain count 5 or more, after 30 s silent | same |
| Network events (EventSource) | Run while the tab is visible-or-hidden and not frozen | inferred, [Page Lifecycle](https://developer.chrome.com/docs/web-platform/page-lifecycle-api) |
| Frozen tab | Tasks and network suspended | [Page Lifecycle](https://developer.chrome.com/docs/web-platform/page-lifecycle-api) |
| Discarded tab | No JavaScript at all, reloads on return, `document.wasDiscarded` | same |

Rule: notification triggers belong in network-event handlers, never in rAF or polling paths.

### Testing
- Playwright `grantPermissions(['notifications'], { origin })`. Support varies by browser and version. [Playwright](https://playwright.dev/docs/api/class-browsercontext)

### UI accessibility
- WCAG 2.2.2: auto-starting motion that lasts more than 5 s needs a way to pause, stop or hide it. [W3C](https://www.w3.org/WAI/WCAG22/Understanding/pause-stop-hide.html)
- IntersectionObserver threshold 1.0 means every pixel is visible, so a target bigger than its root can never meet it (inference from the definition). [MDN](https://developer.mozilla.org/en-US/docs/Web/API/IntersectionObserver/IntersectionObserver)
