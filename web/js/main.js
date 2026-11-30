// The page's entry: every module registers its handlers on import, in this order (listener order is behavior);
// then the statements below build the static blocks, paint, and connect to the server.
import './util.js';
import './state.js';
import './router.js';
import './render.js';
import './agents.js';
import './phases.js';
import './blocks/flow.js';
import './blocks/conversation.js';
import './blocks/composer.js';
import './blocks/chats.js';
import './blocks/docs.js';
import './blocks/notes.js';
import './blocks/mrs.js';
import './blocks/repos.js';
import './blocks/tasks.js';
import './blocks/changes.js';
import './blocks/graph.js';
import './blocks/files.js';
import './blocks/find.js';
import './blocks/favs.js';
import './side.js';
import './blocks/floating.js';
import './blocks/fileblock.js';
import './layout.js';
import './workflows.js';
import './dialogs.js';
import './sse.js';
import './notifications.js';
import './model.js';
import './drag.js';
import './keys.js';
import './pointer.js';
import { onClick } from './router.js';
import { setChatH } from './blocks/chats.js';
import { VF, linkBtn, vfFitted } from './blocks/floating.js';
import { filesSections, fxSelBtn } from './blocks/files.js';
import { findSections } from './blocks/find.js';
import { graphSection, graphSections } from './blocks/graph.js';
import { layoutPaint } from './layout.js';
import { phasesPaint } from './phases.js';
import { render } from './render.js';
import { SIDE, collPaint } from './side.js';
import { apply } from './sse.js';
import { UI, setLive } from './state.js';
import { $, I, since, store } from './util.js';

document.addEventListener('click', onClick);

// Elapsed times tick without a re-render.
setInterval(() => document.querySelectorAll('[data-since]').forEach((e) => (e.textContent = since(+e.dataset.since))), 1000);
$('#live').insertAdjacentHTML('beforeend', SIDE.map(([id, n, ic, c, body]) => `<section class="panel" data-blk="${id}" aria-label="${n}"><header><span class="bgrip" draggable="true" title="Drag to move this block" aria-hidden="true">⠿</span>${$('#live .bcoll').outerHTML}${I(ic)}<h2>${n}</h2><span class="cnt" id="cnt-${id}">${c ?? ''}</span><span style="flex:1"></span>${c === null ? `<span id="sort-${id}"></span><span id="arch-${id}"></span>` : ''}</header><div class="pb" id="b-${id}">${c === null ? '' : body()}</div></section>`).join(''));
graphSection('graph');
$('#live').insertAdjacentHTML('beforeend', `<section class="panel" data-blk="mock" aria-label="Phase"><header><span class="bgrip" draggable="true" title="Drag to move this block" aria-hidden="true">⠿</span>${$('#live .bcoll').outerHTML}<h2 id="mockh"></h2><span class="mtag">Mock</span><span class="muted ell" id="mockn" style="font-size:12px;flex:1"></span></header><div class="pb" id="b-mock"></div></section>`);
// A visual or a doc opens in one floating panel over the layout; opening another swaps its page. Its place and size are kept per workflow (floss.vf),
// and fitted into the window when shown, without overwriting what was saved.
document.body.insertAdjacentHTML('beforeend', `<section class="vfloat" id="vf" hidden aria-label="Visual"><header>${I('eye')}<div class="vfhd"><h2 class="ell"></h2><button class="faint mono ell vfp" id="vfp" data-act="pcopy" hidden></button></div><span class="faint" style="font-size:11px" id="vft"></span><select data-vver aria-label="Version" title="Earlier versions of this visual: the companion writes each update as a new file" hidden></select><button class="vfhist" data-act="vopen" style="display:inline-flex;align-items:center;gap:4px" title="Show this file's git history" hidden>${I('clock')}History</button>${fxSelBtn()}<button data-act="vedit" style="display:inline-flex;align-items:center;gap:4px" title="Open this file in your editor" hidden>${I('pen')}Edit</button><button class="ghost" data-act="veditor" title="Choose the editor Edit opens files in" aria-label="Choose the editor" hidden>…</button><button data-act="vblock" data-move="1" title="Close this panel and show it in the layout as a block of its own">Move to a block</button>${linkBtn()}<button class="ghost" data-act="vrefresh" title="Refresh: reload it, a visual at its newest version" aria-label="Refresh">${I('refresh')}</button><button data-act="vwin" style="display:inline-flex;align-items:center;gap:4px" title="Open this in its own browser window">${I('ext')}Open in window</button><button class="ghost" data-act="vfold" aria-label="Collapse this panel" title="Collapse to its header, to see what is below">${I('collapse')}</button><button class="ghost" data-act="vclose" aria-label="Close this panel" title="Close this panel">×</button></header><div class="vftabs" role="tablist" aria-label="Open in this panel" hidden></div></section>`);
new ResizeObserver(() => { const p = $('#vf'); if (p.hidden || p.classList.contains('folded') || (p.offsetWidth === vfFitted.w && p.offsetHeight === vfFitted.h)) return; VF.w = p.offsetWidth; VF.h = p.offsetHeight; store.set('floss.vf', VF); }).observe($('#vf'));
setChatH(UI.chatH);
graphSections(); filesSections(); findSections(); layoutPaint(); collPaint();
if (typeof EventSource !== 'undefined') {
  const es = new EventSource('/events');
  es.onopen = () => { setLive(true); render(); };
  es.onerror = () => { setLive(false); render(); };
  es.onmessage = (m) => { setLive(true); apply(JSON.parse(m.data)); render(); };
}
render(true); phasesPaint();
window.__flossBooted = true; // the UI check waits for this: every script above ran
