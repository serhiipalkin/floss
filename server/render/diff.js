// The changed part of a changed line: what is left between the common start and the common end of the old and new line.
import { escH } from './markdown.js';

export function wordMark(o, n) {
  let a = 0, z = 0;
  while (a < o.length && a < n.length && o[a] === n[a]) a++;
  while (z < o.length - a && z < n.length - a && o[o.length - 1 - z] === n[n.length - 1 - z]) z++;
  const mark = (s, tag) => a + z >= s.length || (a === 0 && z === 0) ? escH(s) : `${escH(s.slice(0, a))}<${tag}>${escH(s.slice(a, s.length - z))}</${tag}>${escH(s.slice(s.length - z))}`;
  return [mark(o, 'del'), mark(n, 'ins')];
}
// Unified diff text -> hunks of rows { t: ' ' | '-' | '+', o, n, s }.
export function parseDiff(text) {
  const hunks = []; let h = null, o = 0, n = 0;
  for (const l of text.split('\n')) {
    const m = l.match(/^@@ -(\d+)(?:,\d+)? \+(\d+)(?:,\d+)? @@(.*)$/);
    if (m) { hunks.push(h = { head: l, at: m[3].trim(), rows: [] }); o = +m[1]; n = +m[2]; continue; }
    if (!h || l.startsWith('\\')) continue;
    if (l[0] === ' ') h.rows.push({ t: ' ', o: o++, n: n++, s: l.slice(1) });
    else if (l[0] === '-') h.rows.push({ t: '-', o: o++, s: l.slice(1) });
    else if (l[0] === '+') h.rows.push({ t: '+', n: n++, s: l.slice(1) });
  }
  return hunks;
}
export function diffTables(hunks) {
  const split = [], uni = [];
  for (const h of hunks) {
    const hd = `<tr class="h"><td colspan="4">${escH(h.head)}</td></tr>`;
    split.push(hd); uni.push(`<tr class="h"><td colspan="4">${escH(h.head)}</td></tr>`);
    for (let i = 0; i < h.rows.length;) {
      const r = h.rows[i];
      if (r.t === ' ') { split.push(`<tr><td class="n">${r.o}</td><td class="c">${escH(r.s)}</td><td class="n">${r.n}</td><td class="c">${escH(r.s)}</td></tr>`); uni.push(`<tr><td class="n">${r.o}</td><td class="n">${r.n}</td><td class="s"> </td><td>${escH(r.s)}</td></tr>`); i++; continue; }
      const dels = [], adds = [];
      while (i < h.rows.length && h.rows[i].t === '-') dels.push(h.rows[i++]);
      while (i < h.rows.length && h.rows[i].t === '+') adds.push(h.rows[i++]);
      const md = [], ma = [];
      for (let k = 0; k < Math.max(dels.length, adds.length); k++) {
        const d = dels[k], a = adds[k];
        [md[k], ma[k]] = d && a ? wordMark(d.s, a.s) : [d && escH(d.s), a && escH(a.s)];
        split.push(`<tr>${d ? `<td class="n d">${d.o}</td><td class="c d">${md[k]}</td>` : '<td class="n e"></td><td class="c e"></td>'}${a ? `<td class="n a">${a.n}</td><td class="c a">${ma[k]}</td>` : '<td class="n e"></td><td class="c e"></td>'}</tr>`);
      }
      dels.forEach((d, k) => uni.push(`<tr class="d"><td class="n">${d.o}</td><td class="n"></td><td class="s">−</td><td>${md[k]}</td></tr>`));
      adds.forEach((a, k) => uni.push(`<tr class="a"><td class="n"></td><td class="n">${a.n}</td><td class="s">+</td><td>${ma[k]}</td></tr>`));
    }
  }
  // Fixed layout takes the widths from the first row, a hunk header spanning them all; the colgroups set them.
  return { split: `<table class="split"><colgroup><col class="w"><col><col class="w"><col></colgroup>${split.join('')}</table>`, uni: (cls) => `<table class="${cls}"><colgroup><col class="w"><col class="w"><col class="ws"><col></colgroup>${uni.join('')}</table>` };
}
