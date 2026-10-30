// Server state (snapshot + patches over SSE) and page-only UI state.
import { post } from './dialogs.js';
import { store } from './util.js';

export let S = { agents: {}, links: [], workflows: [], visuals: [], docs: [], templates: [], repos: [], changes: [], runs: {}, repo: '', editor: '', commands: [], models: ['haiku'], defaultModel: 'haiku', store: '' }, live = false;
// Open chats and the viewed phase are kept per workflow, in the workflow's file on the server; only the selected workflow is local.
// cols: chat columns, 0 = one per open chat; lc: layout columns; lay: blocks in display order, each with its layout column.
export const UI = { wf: store.get('lookout.wf', null), cols: store.get('lookout.cols', 0), chatH: store.get('lookout.chatH', 480), lc: store.get('lookout.lc', 1), lw: store.get('lookout.lw', {}), lay: store.get('lookout.lay', [{ id: 'chats', col: 0 }, { id: 'flow', col: 0 }, { id: 'favs', col: 5 }, { id: 'docs', col: 5 }, { id: 'vis', col: 5 }, { id: 'wdirs', col: 5 }, { id: 'files', col: 5 }, { id: 'repos', col: 5 }, { id: 'chg', col: 5 }, { id: 'tasks', col: 5 }, { id: 'graph', col: 5 }, { id: 'dec', col: 5 }, { id: 'out', col: 5 }]), coll: store.get('lookout.coll', {}), drafts: {}, atts: {}, tpl: {}, use: {}, slash: { id: null, sel: 0, off: null }, at: {}, hist: {}, dlg: null, newChat: null, q: '', arch: store.get('lookout.arch', {}), showArch: store.get('lookout.showArch', false), varch: store.get('lookout.varch', {}), showVArch: store.get('lookout.showVArch', false), showDArch: store.get('lookout.showDArch', false), fbh: store.get('lookout.fbh', {}), pins: store.get('lookout.pins', {}), favs: store.get('lookout.favs', {}), view: 0, dSort: store.get('lookout.dSort', 0), vSort: store.get('lookout.vSort', 0), rSort: store.get('lookout.rSort', 0), cSort: store.get('lookout.cSort', 0), cColl: store.get('lookout.cColl', {}) };
// Layouts saved before these blocks existed: the old combined block splits into the four, missing ones go to the last column (5 is clamped).
UI.lay = UI.lay.flatMap((p) => p.id === 'side' ? ['docs', 'vis', 'dec', 'out'].map((id) => ({ id, col: p.col })) : [p]);
for (const id of ['favs', 'docs', 'vis', 'wdirs', 'files', 'repos', 'chg', 'tasks', 'graph', 'dec', 'out']) if (!UI.lay.some((p) => p.id === id)) UI.lay.push({ id, col: 5 });
UI.lay0 = UI.lay;
// lr: each layout row's column count, top to bottom; a block's col counts across rows (row 1's columns first), so lc is their sum.
export const rowsOf = (lr, n) => Array.isArray(lr) && lr.reduce((t, x) => t + x, 0) === n ? lr : [n];
UI.lr = rowsOf(store.get('lookout.lr'), UI.lc);
// cc: the folded columns (c, by index across rows) and rows (r) of this view; a new set of rows or columns unfolds them all.
export const CC0 = () => ({ c: [], r: [] });
UI.cc = store.get('lookout.cc', CC0());
export const curWf = () => S.workflows.find((x) => x.id === UI.wf);
export const setWf = (fields) => { const w = curWf(); if (!w) return; Object.assign(w, fields); post(`/api/workflows/${w.id}`, fields).catch(() => {}); };
export const curChats = () => (curWf() && curWf().openChats) || [];
export const setChats = (l) => setWf({ openChats: l });
export const curPhase = () => (curWf() && curWf().phase) || 0;
export const inWf = (a) => a && a.wf === UI.wf;
// What is being dragged right now (one at a time), shared by the drag handlers and render.
export const drag = { blk: null, chat: null, paintLater: false, task: null, img: null, ref: null, arr: null, col: null, row: null };
export const setS = (v) => { S = v; };
export const setLive = (v) => { live = v; };
