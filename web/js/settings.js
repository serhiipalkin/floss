import { openDlg } from './dialogs.js';
import { soundHTML } from './notifications.js';
import { on } from './router.js';
import { isMac } from './util.js';

/* ---------- Settings: the page's own preferences, kept in this browser; opened from the top bar ---------- */
export const settingsHTML = () => `<h2>Settings</h2>
  <div class="flds"><span class="muted" style="font-size:12px">Notification sound</span>${soundHTML()}<span class="faint" style="font-size:12px">Plays with Floss's notifications only, while Floss is in the background.</span></div>
  <div class="flds"><span class="muted" style="font-size:12px">Page</span><button data-act="reload" style="align-self:flex-start">Reload Floss</button><span class="faint" style="font-size:12px">Loads the page again, with any new changes. ${isMac ? '⌘R' : 'Ctrl+R'} does the same.</span></div>
  <div class="acts"><button class="pri" data-act="dlgx">Done</button></div>`;
on('reload', (b, id, e) => { location.reload(); });
on('settings', (b, id, e) => { return openDlg({ kind: 'settings' }); });
