import { openDlg } from './dialogs.js';
import { soundHTML } from './notifications.js';
import { on } from './router.js';
import { isMac, raw } from './util.js';

/* ---------- Settings: the page's own preferences, kept in this browser; opened from the top bar ---------- */
// The dark theme, used whenever the page is dark (by system preference or Theme); its colors are in theme.css under data-dark.
const DARK = { floss: 'Floss dark', sublime: 'Sublime' };
let dark = raw.get('floss.dark', 'floss');
const applyDark = () => { if (dark === 'floss') delete document.documentElement.dataset.dark; else document.documentElement.dataset.dark = dark; };
applyDark();
const darkHTML = () => `<div class="seg" style="align-self:flex-start" role="group" aria-label="Dark theme">${Object.entries(DARK).map(([k, n]) => `<button data-act="darktheme" data-id="${k}" aria-pressed="${k === dark}">${n}</button>`).join('')}</div>`;
export const settingsHTML = () => `<h2>Settings</h2>
  <div class="flds"><span class="muted" style="font-size:12px">Notification sound</span>${soundHTML()}<span class="faint" style="font-size:12px">Plays with Floss's notifications only, while Floss is in the background.</span></div>
  <div class="flds"><span class="muted" style="font-size:12px">Dark theme</span>${darkHTML()}<span class="faint" style="font-size:12px">Used whenever Floss is dark, by your system setting or the Theme button.</span></div>
  <div class="flds"><span class="muted" style="font-size:12px">Page</span><button data-act="reload" style="align-self:flex-start">Reload Floss</button><span class="faint" style="font-size:12px">Loads the page again, with any new changes. ${isMac ? '⌘R' : 'Ctrl+R'} does the same.</span></div>
  <div class="acts"><button class="pri" data-act="dlgx">Done</button></div>`;
on('darktheme', (b, id, e) => { if (!DARK[id]) return; dark = id; raw.set('floss.dark', id); applyDark(); return openDlg({ kind: 'settings' }); });
on('reload', (b, id, e) => { location.reload(); });
on('settings', (b, id, e) => { return openDlg({ kind: 'settings' }); });
