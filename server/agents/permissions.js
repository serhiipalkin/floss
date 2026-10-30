// Permission prompts: the CLI asks before a tool call your settings don't allow, and the turn waits for the answer.
// The chat shows each one (k 'ask') until it is answered; p.asks: request id -> { i (its chat item), input, sugg }.
// state: 'open', then 'allowed', 'always' (allowed, with the CLI's suggested rule saved), 'denied', 'withdrawn' or 'ended'.
import { askWhat } from './labels.js';
import { addItem, touch, updItem } from '../store/items.js';

export function askAdd(a, p, rid, r) {
  const sugg = Array.isArray(r.permission_suggestions) && r.permission_suggestions.length ? r.permission_suggestions : null;
  const i = addItem(a, { k: 'ask', rid, tool: r.tool_name, what: askWhat(r), why: r.description || r.title || r.decision_reason || '', always: !!sugg, state: 'open' });
  (p.asks ||= {})[rid] = { i, input: r.input, sugg };
  a.activity = `Waiting for you: allow ${r.tool_name}?`; touch(a);
}
export function askEnd(a, p, rid, state) {
  const q = p.asks && p.asks[rid];
  if (!q) return;
  delete p.asks[rid];
  a.items[q.i].state = state; updItem(a, q.i);
  if (!Object.keys(p.asks).length && a.status === 'working') { a.activity = 'Thinking'; touch(a); }
}
export const asksEnd = (a, p) => { for (const rid of Object.keys(p.asks || {})) askEnd(a, p, rid, 'ended'); };
