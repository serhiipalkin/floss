// One-time move of the page's saved state from Lookout to Floss: lookout.* keys become floss.*, paths under the old repo folder
// point at the new one, and ids that hash such a path (the server's fileId: md5, 16 hex) become the ids the server sends now.
// Temporary: deleted once the owner has opened Floss after the cutover.

// MD5 of a string's UTF-8 bytes, as hex (RFC 1321). Only for mapping old ids; the browser has no MD5 of its own.
export function md5(str) {
  const b = new TextEncoder().encode(str), n = ((b.length + 8) >> 6) + 1, w = new Uint32Array(n * 16);
  for (let i = 0; i < b.length; i++) w[i >> 2] |= b[i] << ((i % 4) * 8);
  w[b.length >> 2] |= 0x80 << ((b.length % 4) * 8);
  w[n * 16 - 2] = b.length * 8;
  const S = [7, 12, 17, 22, 5, 9, 14, 20, 4, 11, 16, 23, 6, 10, 15, 21], K = [...Array(64)].map((_, i) => Math.floor(Math.abs(Math.sin(i + 1)) * 2 ** 32) >>> 0);
  let [a0, b0, c0, d0] = [0x67452301, 0xefcdab89, 0x98badcfe, 0x10325476];
  for (let o = 0; o < w.length; o += 16) {
    let [A, B, C, D] = [a0, b0, c0, d0];
    for (let i = 0; i < 64; i++) {
      const r = i >> 4, [F, g] = r === 0 ? [(B & C) | (~B & D), i] : r === 1 ? [(D & B) | (~D & C), (5 * i + 1) % 16] : r === 2 ? [B ^ C ^ D, (3 * i + 5) % 16] : [C ^ (B | ~D), (7 * i) % 16];
      const s = S[r * 4 + (i % 4)], x = (A + F + K[i] + w[o + g]) >>> 0;
      [A, D, C, B] = [D, C, B, (B + ((x << s) | (x >>> (32 - s)))) >>> 0];
    }
    [a0, b0, c0, d0] = [(a0 + A) >>> 0, (b0 + B) >>> 0, (c0 + C) >>> 0, (d0 + D) >>> 0];
  }
  return [a0, b0, c0, d0].map((v) => [0, 8, 16, 24].map((s) => ((v >>> s) & 255).toString(16).padStart(2, '0')).join('')).join('');
}

const under = (p, root) => p === root || p.startsWith(root + '/');
// Old id -> new id for everything in the snapshot that lives under the new folder, by hashing its old path the way the server did.
export function idMap(snap, oldRepo, newRepo) {
  const map = {}, old = (p) => oldRepo + p.slice(newRepo.length), add = (src, newId) => { map[md5(src).slice(0, 16)] = newId; };
  for (const x of [...(snap.visuals || []), ...(snap.docs || [])]) if (under(x.file, newRepo)) add(old(x.file), x.id);
  for (const r of snap.repos || []) if (under(r.top, newRepo)) add(old(r.top), r.id);
  for (const c of snap.changes || []) if (under(c.file, newRepo)) add(c.agent ? `${c.agent}\n${old(c.file)}` : old(c.file), c.id);
  return map;
}

// entries: { key: JSON text } of localStorage. Returns what to write (never over an existing floss.* key) and which old keys to drop.
export function migrateStorage(entries, { oldRepo, newRepo, ids }) {
  const path = new RegExp(oldRepo.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '(?=$|[/\\n"])', 'g');
  const fix = (s) => (ids[s] ?? s).replace(path, newRepo);
  const walk = (v) => typeof v === 'string' ? fix(v) : Array.isArray(v) ? v.map(walk) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [fix(k), walk(x)])) : v;
  const set = {}, del = [];
  for (const [k, text] of Object.entries(entries)) {
    if (!k.startsWith('lookout.')) continue;
    del.push(k);
    const nk = 'floss.' + k.slice(8);
    if (nk in entries) continue;
    let v; try { v = JSON.parse(text); } catch { set[nk] = text; continue; }
    set[nk] = JSON.stringify(walk(v));
  }
  return { set, del };
}

// Runs on the first snapshot when old keys exist: moves them, then reloads so every block starts from the moved state.
export function migrateOnce(snap) {
  const keys = Object.keys(localStorage).filter((k) => k.startsWith('lookout.'));
  if (!keys.length || !snap.repo) return false;
  const newRepo = snap.repo, oldRepo = newRepo.replace(/[^/]+$/, 'lookout');
  const entries = Object.fromEntries(Object.keys(localStorage).map((k) => [k, localStorage.getItem(k)]));
  const { set, del } = migrateStorage(entries, { oldRepo, newRepo, ids: idMap(snap, oldRepo, newRepo) });
  for (const [k, v] of Object.entries(set)) localStorage.setItem(k, v);
  for (const k of del) localStorage.removeItem(k);
  location.reload();
  return true;
}
