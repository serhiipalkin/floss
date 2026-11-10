# Web Notifications API Library Knowledge Base

Maintained by Compound V Phase 1C validator. Append at the bottom.

---

## Updated 2026-11-10 — notifications design (phase 1)

Source: MDN pages for Notification constructor, requestPermission, tag, Document.visibilityState, Window.focus (fetched 2026-11-10 via WebFetch; Context7 absent).
- Notification constructor and requestPermission: secure contexts only; "Limited availability" (not Baseline) as of 2026-11-10. localhost/127.0.0.1 count as secure.
- Constructor throws TypeError on nearly all mobile browsers and inside ServiceWorkerGlobalScope; use `registration.showNotification()` there.
- `requestPermission()` returns a Promise; callback form deprecated. "default" should be treated as denied. Cross-origin iframes cannot request (Chrome, Firefox).
- `tag`: same-tag notification replaces the old one; replacement is silent unless `renotify: true`, which throws TypeError without `tag`. (Replacement detail is from general knowledge, not stated on the tag page itself.)
- `document.hidden` true only for background tab, minimized window, or OS screen lock; occluded windows are generally still visible.
- `window.focus()`: Baseline widely available, best-effort.
