// Server-sent events: every open page gets each patch; nothing is sent while replaying logs.
import { flags } from '../store/state.js';

export const clients = new Set();
export const pub = (a) => { const { items, ...meta } = a; return meta; };
export function emit(patch) {
  if (flags.replaying) return;
  const data = `data: ${JSON.stringify(patch)}\n\n`;
  for (const res of clients) res.write(data);
}
