// Docs are rendered here by a small Markdown subset (headings, paragraphs, lists, tables, code, links, bold/italic, quotes),
// so the server keeps zero dependencies. Every bit of the source is escaped first: raw HTML in a doc shows as text.
export const escH = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export function mdInline(s) {
  const keep = [], put = (h) => `\0${keep.push(h) - 1}\0`, back = (h) => h.replace(/\0(\d+)\0/g, (_, k) => back(keep[k])); // finished HTML is set aside so later passes leave it alone
  const em = (h) => h.replace(/(\*\*|__)(?=\S)([\s\S]*?\S)\1/g, '<strong>$2</strong>').replace(/(^|[^\w*])([*_])(?=\S)([\s\S]*?\S)\2(?![\w*])/g, '$1<em>$3</em>');
  const h = escH(s.replace(/\0/g, '').replace(/(`+)([\s\S]+?)\1/g, (_, q, c) => put(`<code>${escH(c.trim())}</code>`)))
    .replace(/\[([^\]]+)\]\(([^)\s]+)(?:\s+&quot;[^)]*&quot;)?\)/g, (m, t, u) => /^[a-z][\w+.-]*:/i.test(u) && !/^(https?|mailto):/i.test(u) ? t : put(`<a href="${u}">${em(t)}</a>`));
  return back(em(h).replace(/ {2,}\n/g, '<br>\n'));
}
export const LI = /^( *)([-*+]|\d+[.)]) +(.*)$/, FENCE = /^ *(`{3,}|~{3,})/, HR = /^ *([-*_])( *\1){2,} *$/, TSEP = /^ *\|?( *:?-+:? *\|)+( *:?-+:? *)?\|? *$/;
export const cells = (l) => l.trim().replace(/^\|/, '').replace(/(^|[^\\])\|$/, '$1').split(/(?<!\\)\|/).map((c) => c.trim().replace(/\\\|/g, '|'));
export const isBlock = (l) => /^ *#{1,6} /.test(l) || FENCE.test(l) || HR.test(l) || /^ *>/.test(l) || LI.test(l);
export function mdHTML(src) {
  const L = src.replace(/\r\n?/g, '\n').replace(/\t/g, '    ').split('\n'), out = [];
  for (let i = 0; i < L.length;) {
    const l = L[i]; let m;
    if (!l.trim()) i++;
    else if ((m = l.match(FENCE))) {
      const b = []; for (i++; i < L.length && !L[i].trim().startsWith(m[1]); i++) b.push(L[i]);
      i++; out.push(/^ *(?:`{3,}|~{3,}) *mermaid\b/i.test(l) ? `<pre class="mermaid">${escH(b.join('\n'))}</pre>` : `<pre><code>${escH(b.join('\n'))}</code></pre>`);
    } else if ((m = l.match(/^ *(#{1,6}) +(.*?)(?: +#+)? *$/))) { out.push(`<h${m[1].length}>${mdInline(m[2])}</h${m[1].length}>`); i++; }
    else if (HR.test(l)) { out.push('<hr>'); i++; }
    else if (/^ *>/.test(l)) {
      const b = []; for (; i < L.length && L[i].trim() && /^ *>/.test(L[i]); i++) b.push(L[i].replace(/^ *> ?/, ''));
      out.push(`<blockquote>${mdHTML(b.join('\n'))}</blockquote>`);
    } else if ((m = l.match(LI))) {
      // An item is its marker line plus the lines indented under it (dedented, and rendered as blocks when there is more than one).
      const ind = m[1].length, ol = /\d/.test(m[2]), items = [];
      for (; i < L.length; i++) {
        const x = L[i], n = x.match(LI), next = L[i + 1] || '', same = (y) => y && y[1].length === ind && /\d/.test(y[2]) === ol;
        if (same(n)) items.push({ w: ind + n[2].length + 1, b: [n[3]] });
        else if (x.trim() && /^ */.exec(x)[0].length > ind) items[items.length - 1].b.push(x.replace(new RegExp(`^ {0,${items[items.length - 1].w}}`), ''));
        else if (!x.trim() && next.trim() && /^ */.exec(next)[0].length >= ind && (/^ */.exec(next)[0].length > ind || same(next.match(LI)))) items[items.length - 1].b.push('');
        else break;
      }
      const t = ol ? 'ol' : 'ul', start = ol && parseInt(m[2], 10) !== 1 ? ` start="${parseInt(m[2], 10)}"` : '';
      out.push(`<${t}${start}>${items.map((it) => `<li>${it.b.length === 1 ? mdInline(it.b[0]) : mdHTML(it.b.join('\n'))}</li>`).join('')}</${t}>`);
    } else if (l.includes('|') && TSEP.test(L[i + 1] || '')) {
      const al = cells(L[i + 1]).map((c) => (c.endsWith(':') ? (c.startsWith(':') ? 'center' : 'right') : '')), td = (tag, c, k) => `<${tag}${al[k] ? ` style="text-align:${al[k]}"` : ''}>${mdInline(c)}</${tag}>`;
      const head = cells(l).map((c, k) => td('th', c, k)).join(''), rows = [];
      for (i += 2; i < L.length && L[i].trim() && L[i].includes('|'); i++) rows.push(`<tr>${cells(L[i]).map((c, k) => td('td', c, k)).join('')}</tr>`);
      out.push(`<table><thead><tr>${head}</tr></thead><tbody>${rows.join('')}</tbody></table>`);
    } else {
      const b = []; for (; i < L.length && L[i].trim() && !(b.length && isBlock(L[i])); i++) b.push(L[i].replace(/^ +/, ''));
      out.push(`<p>${mdInline(b.join('\n'))}</p>`);
    }
  }
  return out.join('\n');
}
