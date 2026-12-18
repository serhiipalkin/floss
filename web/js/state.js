// Server state (snapshot + patches over SSE) and page-only UI state.
import { archSortOk } from './archsel.js';
import { post } from './dialogs.js';
import { store } from './util.js';

export let S = { agents: {}, links: [], workflows: [], projects: [], visuals: [], docs: [], templates: [], notes: [], repos: [], changes: [], runs: {}, repo: '', editor: '', commands: [], models: ['haiku'], modelList: [], defaultModel: 'haiku', store: '' }, live = false;
// Open chats and the viewed phase are kept per workflow, in the workflow's file on the server; only the selected workflow is local.
// cols: chat columns, 0 = one per open chat; lc: layout columns; lay: blocks in display order, each with its layout column.
export const UI = { wf: store.get('floss.wf', null), cols: store.get('floss.cols', 0), chatH: store.get('floss.chatH', 480), lc: store.get('floss.lc', 1), lw: store.get('floss.lw', {}), lay: store.get('floss.lay', [{ id: 'chats', col: 0 }, { id: 'flow', col: 0 }, { id: 'favs', col: 5 }, { id: 'docs', col: 5 }, { id: 'notes', col: 5 }, { id: 'vis', col: 5 }, { id: 'wdirs', col: 5 }, { id: 'files', col: 5 }, { id: 'repos', col: 5 }, { id: 'chg', col: 5 }, { id: 'mrs', col: 5 }, { id: 'tasks', col: 5 }, { id: 'graph', col: 5 }, { id: 'dec', col: 5 }, { id: 'out', col: 5 }]), coll: store.get('floss.coll', {}), drafts: {}, atts: {}, tpl: {}, use: {}, slash: { id: null, sel: 0, off: null }, at: {}, hist: {}, dlg: null, newChat: null, q: '', arch: store.get('floss.arch', {}), showArch: store.get('floss.showArch', false), varch: store.get('floss.varch', {}), showVArch: store.get('floss.showVArch', false), showDArch: store.get('floss.showDArch', false), showWfArch: store.get('floss.showWfArch', false), showProjArch: store.get('floss.showProjArch', false), fbh: store.get('floss.fbh', {}), pins: store.get('floss.pins', {}), ptop: store.get('floss.ptop', {}), npins: store.get('floss.npins', {}), favs: store.get('floss.favs', {}), view: 0, dSort: store.get('floss.dSort', 0), vSort: store.get('floss.vSort', 0), rSort: store.get('floss.rSort', 0), cSort: store.get('floss.cSort', 0), noSp: store.get('floss.noSp', false), noSpD: store.get('floss.noSpD', false), fSort: store.get('floss.fSort', 0), cColl: store.get('floss.cColl', {}), wfArchMenu: false, archSort: archSortOk(store.get('floss.archSort', null)) };
// Layouts saved before these blocks existed: the old combined block splits into the four, missing ones go to the last column (5 is clamped).
UI.lay = UI.lay.flatMap((p) => p.id === 'side' ? ['docs', 'vis', 'dec', 'out'].map((id) => ({ id, col: p.col })) : [p]);
for (const id of ['favs', 'docs', 'notes', 'vis', 'wdirs', 'files', 'repos', 'chg', 'mrs', 'tasks', 'graph', 'dec', 'out']) if (!UI.lay.some((p) => p.id === id)) UI.lay.push({ id, col: 5 });
UI.lay0 = UI.lay;
// lr: each layout row's column count, top to bottom; a block's col counts across rows (row 1's columns first), so lc is their sum.
export const rowsOf = (lr, n) => Array.isArray(lr) && lr.reduce((t, x) => t + x, 0) === n ? lr : [n];
UI.lr = rowsOf(store.get('floss.lr'), UI.lc);
// cc: the folded columns (c, by index across rows) and rows (r) of this view; a new set of rows or columns unfolds them all.
export const CC0 = () => ({ c: [], r: [] });
UI.cc = store.get('floss.cc', CC0());
export const curWf = () => S.workflows.find((x) => x.id === UI.wf);
// The project a workflow belongs to; the selected project is always the one of the selected workflow.
export const projOf = (wfId) => { const w = S.workflows.find((x) => x.id === wfId); return w && S.projects.find((p) => p.id === w.project); };
export const setWf = (fields) => { const w = curWf(); if (!w) return; Object.assign(w, fields); post(`/api/workflows/${w.id}`, fields).catch(() => {}); };
export const curChats = () => (curWf() && curWf().openChats) || [];
export const setChats = (l) => setWf({ openChats: l });
export const curPhase = () => (curWf() && curWf().phase) || 0;
export const inWf = (a) => a && a.wf === UI.wf;
// A chat moved out of Chats into a block of its own on this view (see chatSection).
export const inBlock = (id) => UI.lay.some((p) => p.id === `c:${id}`);
// What is being dragged right now (one at a time), shared by the drag handlers and render.
export const drag = { blk: null, chat: null, paintLater: false, task: null, img: null, ref: null, arr: null, col: null, row: null, tab: null };
export const setS = (v) => { S = v; };
export const setLive = (v) => { live = v; };
