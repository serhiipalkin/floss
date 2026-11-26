// A file block (layout id "f:" + a file id) shows one file, or several as tabs once blocks are merged into it (its entry's tabs, in order).
// Its id always names one of its tabs, so "f:" + a file id never stands for a block without that file. Pure: no imports, so node can test it.
export const tabsOf = (p) => p.tabs || [p.id.slice(2)];
export const blockOf = (lay, fid) => lay.find((p) => p.id.startsWith('f:') && tabsOf(p).includes(fid));
// Entry p with only tabs left (in order): renamed after its first tab when its id names one that left; one tab is a plain file block.
export function withTabs(p, tabs) {
  const { tabs: _, ...r } = p, id = tabs.includes(p.id.slice(2)) ? p.id : `f:${tabs[0]}`;
  return tabs.length > 1 ? { ...r, id, tabs } : { ...r, id };
}
// Merge block src into block dst: dst gets src's tabs after its own; src leaves the layout.
export function mergeLay(lay, src, dst) {
  const s = lay.find((p) => p.id === src), add = tabsOf(s);
  return lay.filter((p) => p !== s).map((p) => (p.id === dst ? withTabs(p, [...new Set([...tabsOf(p), ...add])]) : p));
}
// Close tab fid of block k: { lay, id } with the block's id after it (null when that was its last tab and it left the layout).
export function dropTab(lay, k, fid) {
  const p = lay.find((x) => x.id === k), tabs = tabsOf(p).filter((x) => x !== fid);
  if (!tabs.length) return { lay: lay.filter((x) => x !== p), id: null };
  const n = withTabs(p, tabs);
  return { lay: lay.map((x) => (x === p ? n : x)), id: n.id };
}
// In block k, tab from becomes tab to (in its place; once, if to is already a tab): { lay, id } as dropTab gives.
export function swapTab(lay, k, from, to) {
  const p = lay.find((x) => x.id === k), n = withTabs(p, [...new Set(tabsOf(p).map((x) => (x === from ? to : x)))]);
  return { lay: lay.map((x) => (x === p ? n : x)), id: n.id };
}
