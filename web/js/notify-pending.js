// What is waiting on you, as plain data: block id -> items. No imports, no DOM, no storage, so it runs in node tests.
// Item = { block, kind: 'ask' | 'doc' | 'visual', label, key }; key is the ask request id or the file id, unique per event.
// An ask also carries chat (the asking agent's id); a doc or visual its name.
export const emptyPending = () => new Map();
export function addItem(p, item) {
  const l = p.get(item.block) || [];
  if ([...p.values()].some((xs) => xs.some((x) => x.key === item.key))) return { added: false };
  l.push(item);
  p.set(item.block, l);
  return { added: true };
}
// Returns the block ids that became empty.
export function clearKey(p, key) {
  const gone = [];
  for (const [b, l] of p) {
    const rest = l.filter((x) => x.key !== key);
    if (rest.length === l.length) continue;
    if (rest.length) p.set(b, rest); else { p.delete(b); gone.push(b); }
  }
  return gone;
}
// Returns the keys removed.
export function clearBlock(p, block) {
  const keys = (p.get(block) || []).map((x) => x.key);
  p.delete(block);
  return keys;
}
export const newFiles = (prevIds, nextIds) => nextIds.filter((id) => !prevIds.includes(id));
// Mirrors ASKED in blocks/conversation.js: these states mean the ask is no longer waiting.
const CLOSED = ['answered', 'allowed', 'always', 'denied', 'withdrawn', 'ended'];
// One item per open ask (a question or a tool-permission prompt). agents = S.agents; arch = UI.arch (id -> true), since archiving
// is a page setting, not on the agent. An agent archived itself or under an archived parent is skipped.
export function openAsks(agents, arch = {}) {
  const archUp = (a) => { for (; a; a = agents[a.parent]) if (arch[a.id]) return true; return false; };
  const out = [];
  for (const a of Object.values(agents)) {
    if (archUp(a)) continue;
    for (const it of a.items || []) {
      if (it.k !== 'ask' || CLOSED.includes(it.state)) continue;
      out.push({ block: 'chats', kind: 'ask', label: it.qs ? 'asks a question' : 'needs permission', key: it.rid, chat: a.id });
    }
  }
  return out;
}
// The bell's count across every workflow: one per block that needs you. An ask counts per chat (it may sit in a block of its own);
// a doc or visual per workflow, view and block. Items carry wf, and a doc or visual its view (phase).
export const bellCount = (items) => new Set(items.map((it) => `${it.wf}|${it.kind === 'ask' ? `chat:${it.chat}` : `${it.phase}:${it.block}`}`)).size;
