// Agents and their chat items: every change goes to the page as a patch; new agents are saved.
import { agents, flags } from './state.js';
import { emit, pub } from '../http/sse.js';
import { save } from './persist.js';

export const touch = (a) => emit({ t: 'agent', a: pub(a) });
export function addItem(a, item) {
  item.at = flags.clock ?? Date.now();
  a.items.push(item);
  emit({ t: 'item', id: a.id, i: a.items.length - 1, item });
  return a.items.length - 1;
}
export const updItem = (a, i) => emit({ t: 'item', id: a.id, i, item: a.items[i] });
export function newAgent(fields) {
  const a = { status: 'working', activity: 'Starting', items: [], created: Date.now(), ...fields };
  agents[a.id] = a;
  touch(a);
  save(a.wf);
  return a;
}
