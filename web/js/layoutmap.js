// The keys that make up a workflow's layout, and the project layout built from them. Pure: no imports, so node can test it.
// A project layout maps these keys without their @<wf> suffix to their saved values; blocks bound to one workflow stay out of it.
export const LAYOUT_KEY = /^floss\.(?:(?:lay|lc|lr|cc)(?:\.[1-5])?|lw|coll|fbh)@.+$/;
export const ownBlock = (id) => /^(?:c:|f:|graph~|files~|find~)/.test(id);
const dropOwn = (o) => Object.fromEntries(Object.entries(o).filter(([id]) => !ownBlock(id)));
const clean = (base, v) => /^floss\.lay/.test(base) && Array.isArray(v) ? v.filter((p) => !ownBlock(p.id))
  : /^floss\.(?:coll|fbh)$/.test(base) && v && typeof v === 'object' ? dropOwn(v) : v;
export function toProjLayout(entries, wf) {
  const sfx = `@${wf}`, out = {};
  for (const [k, v] of Object.entries(entries)) if (k.endsWith(sfx) && LAYOUT_KEY.test(k)) { const base = k.slice(0, -sfx.length); out[base] = clean(base, v); }
  return out;
}
export const fromProjLayout = (layout, wf) => Object.fromEntries(Object.entries(layout).map(([k, v]) => [`${k}@${wf}`, v]));
