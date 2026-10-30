// A source file's outline, as a tree like an IDE's Structure view: universal-ctags gives each symbol its kind, parent and
// signature for most languages; YAML is read by indentation (ctags only sees anchors there). Without universal-ctags (brew install
// universal-ctags; apt, winget or choco elsewhere) it falls back to plain patterns, flat. Each entry links to its line number (#L12); folding is <details>: no script.
// The first ctags on PATH (then Homebrew's folders, which a GUI-started server may lack) that is universal-ctags; macOS's own isn't.
import crypto from 'node:crypto';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { escH } from '../render/markdown.js';

export let CTAGS;
// Run once at start: it execs each candidate's --version.
export function initOutline() {
  CTAGS = [...(process.env.PATH || '').split(path.delimiter), '/opt/homebrew/bin', '/usr/local/bin'].filter(Boolean)
    .map((d) => path.join(d, process.platform === 'win32' ? 'ctags.exe' : 'ctags'))
    .find((f) => { try { return /Universal Ctags/.test(execFileSync(f, ['--version'], { encoding: 'utf8', timeout: 2000, stdio: ['ignore', 'pipe', 'ignore'] })); } catch { return false; } });
}
export const FX_SYM = [
  /^(\s*)(?:(?:export|default|public|private|protected|internal|static|final|abstract|sealed|data|open|async|pub(?:\([^)]*\))?)\s+)*(?:function\*?|class|interface|enum|struct|trait|impl|def|fn|func|type|mod|object|record)\s+(?:\([^)]*\)\s*)?([\w$]+)/,
  /^(\s*)(?:export\s+)?(?:const|let|var)\s+([\w$]+)\s*=\s*(?:async\s+)?(?:function\b|\([^)]*\)\s*=>|[\w$]+\s*=>)/,
  /^(\s*)(?:function\s+)?([\w-]+)\s*\(\)\s*\{/,
];
export function ctagsTree(file) {
  const out = execFileSync(CTAGS, ['--output-format=json', '--fields=+nKSZl', '--sort=no', '-o', '-', file], { encoding: 'utf8', timeout: 3000, maxBuffer: 32 << 20 });
  const top = [], by = new Map(), all = [];
  for (const l of out.split('\n')) {
    if (!l) continue;
    const t = JSON.parse(l);
    if (t._type !== 'tag' || /^(heredoc|namespace)$/.test(t.kind) || /<lambda>/.test(t.name + (t.scope || ''))) continue;
    const n = { name: /^anonymous(Object|Function|Class)\w+$/.test(t.name) ? '{…}' : t.name, kind: t.kind, sh: t.language === 'Sh', sig: (t.signature || '') + (t.typeref ? ': ' + t.typeref.replace(/^typename:/, '') : ''), line: t.line, kids: [] };
    by.set(t.scope ? `${t.scope}.${t.name}` : t.name, n); all.push([t.scope, n]);
  }
  for (const [sc, n] of all) (sc && by.get(sc) || { kids: top }).kids.push(n); // in a second pass: a child can come before its parent
  return top;
}
export function yamlTree(lines) {
  const top = [], st = [{ ind: -1, kids: top }];
  lines.forEach((l, i) => {
    const m = /^(\s*)(- +)?(?:([\w.$/-]+|"[^"]*"|'[^']*')\s*:(?=\s|$)\s*(.*)|(\S.*))$/.exec(l);
    if (!m || /^\s*#/.test(l) || (!m[3] && !m[2])) return;
    const ind = m[1].length + (m[2] ? m[2].length : 0);
    while (st[st.length - 1].ind >= ind) st.pop();
    const v = (m[3] ? m[4] : m[5]).replace(/\s+#.*$/, ''), n = { name: m[3] ? m[3].replace(/^["']|["']$/g, '') : v, kind: 'key', sig: m[3] && v && !/^[|>&*]/.test(v) ? ' ' + v : '', line: i + 1, kids: [] };
    st[st.length - 1].kids.push(n); st.push({ ind, kids: n.kids });
  });
  return top;
}
// Expand all and Collapse all: the one script on the page besides highlighting, allowed by its hash.
export const OUT_RUN = "document.addEventListener('click',(e)=>{const b=e.target.closest('[data-all]');if(b)document.querySelectorAll('nav details').forEach((d)=>{d.open=!!b.dataset.all})})";
export const OUT_RUN_HASH = `sha256-${crypto.createHash('sha256').update(OUT_RUN).digest('base64')}`;
export const KIND = [['f', 'f', /^(function|method|member|subroutine|func|constructor|macro)$/], ['c', 'c', /^(class|struct|object|enum|record|union)$/], ['I', 'i', /^(interface|trait|protocol|typedef|type|alias)$/],
  ['v', 'v', /^(variable|constant|field|local|const|var|enumerator)$/], ['p', 'p', /^(property|key|signal|getter|setter)$/], ['m', 'm', /^(package|module|namespace|section|chapter|subsection)$/]];
export function outlineHTML(nodes) {
  let count = 0;
  const row = (n) => {
    const [ch, c] = n.kind === 'key' ? (n.kids.length ? ['<>', 'm'] : ['p', 'p']) : n.sh && n.kind === 'function' ? ['λ', 'f'] : (KIND.find((k) => k[2].test(n.kind)) || [n.kind[0], 'm']);
    return `<a href="#L${n.line}" title="${escH(n.kind)}, line ${n.line}"><i class="k${c}">${escH(ch)}</i><span>${escH(n.name)}</span><em>${escH(n.sig)}</em></a>`;
  };
  const tree = (l) => l.map((n) => ++count > 3000 ? '' : n.kids.length ? `<details open><summary>${row(n)}</summary>${tree(n.kids)}</details>` : `<div class="leaf">${row(n)}</div>`).join('');
  const html = tree(nodes);
  return count > 1 ? `<input type="checkbox" id="sx" class="sx" aria-label="Fold or unfold the structure"><nav aria-label="Structure"><div class="nhd"><label for="sx" class="nh" title="Fold or unfold the structure"><b>Structure</b><span aria-hidden="true">»</span></label><button data-all="1" title="Expand all" aria-label="Expand all"><svg viewBox="0 0 24 24"><path d="M7 6l5 5 5-5M7 13l5 5 5-5"/></svg></button><button data-all="" title="Collapse all" aria-label="Collapse all"><svg viewBox="0 0 24 24"><path d="M7 11l5-5 5 5M7 18l5-5 5 5"/></svg></button></div>${html}</nav>` : '';
}
export function fxOutline(file, ext, lines) {
  try {
    if (/^ya?ml$/.test(ext)) return outlineHTML(yamlTree(lines));
    if (CTAGS) return outlineHTML(ctagsTree(file));
  } catch { /* the plain patterns below */ }
  const o = [];
  lines.forEach((l, i) => { for (const re of FX_SYM) { const m = re.exec(l); if (m) { o.push({ name: m[2], kind: 'function', sig: '', line: i + 1, kids: [] }); break; } } });
  return outlineHTML(o);
}
