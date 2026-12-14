import { A } from './agents.js';
import { openDlg, post } from './dialogs.js';
import { render } from './render.js';
import { on } from './router.js';
import { UI } from './state.js';
import { esc } from './util.js';

/* ---------- /rc: Remote Control, the agent's session open in claude.ai and the Claude mobile app ---------- */
// Not connected: connects, then shows the link. Connected (a.rc is the link): offers Disconnect, as Claude Code does.
export async function openRc(id) {
  const a = A(id);
  if (!a) return;
  if (document.activeElement) document.activeElement.blur();
  if (!a.rc) { try { await post(`/api/agents/${id}/rc`, { on: true }); } catch (e) { return alert(e.message); } }
  openDlg({ kind: 'rc', id });
}
export function rcHTML(d) {
  const url = (A(d.id) || {}).rc;
  if (!url) return `<h2>Remote Control</h2><p>Disconnected. This session is no longer open in claude.ai.</p><div class="acts"><button class="pri" data-act="dlgx">Close</button></div>`;
  return `<h2>Remote Control</h2><p>This session is available in the Claude mobile app and at <a href="${esc(url)}" target="_blank" rel="noopener" class="mono">${esc(url)}</a></p>
    ${d.err ? `<div class="err">${esc(d.err)}</div>` : ''}<div class="acts"><button data-act="rcoff">Disconnect this session</button><button class="pri" data-act="dlgx">Continue</button></div>`;
}
on('rcoff', async () => {
  const d = UI.dlg;
  try { await post(`/api/agents/${d.id}/rc`, { on: false }); delete A(d.id).rc; delete d.err; }
  catch (e) { d.err = e.message; }
  openDlg(d);
});
