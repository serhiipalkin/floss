// Styles of the pages the server renders (docs, file views, diffs), with the same light and dark tokens as the app.
// A full page with its own light and dark palette; the CSP allows no script at all.
export const DOC_VARS = `:root{color-scheme:light dark;--bg:#FFFFFF;--surface-2:#F4F6F7;--line:#D3DADE;--fg:#16212A;--muted:#55636E;--accent:#0B6A88}
@media (prefers-color-scheme: dark){:root{--bg:#151D23;--surface-2:#1C252C;--line:#2A3740;--fg:#E2E9ED;--muted:#98A8B3;--accent:#4DB2D3}}`;
export const DOC_CSS = `${DOC_VARS}
body{margin:0;background:var(--bg);color:var(--fg);font:15px/1.6 "IBM Plex Sans",ui-sans-serif,system-ui,-apple-system,"Segoe UI",sans-serif}
body > .toc{display:grid;grid-template-columns:minmax(0,816px) 220px;justify-content:center}.toc > main{margin:0;max-width:none}
main{max-width:760px;margin:0 auto;padding:24px 28px 48px;min-width:0}
nav{position:sticky;top:0;align-self:start;max-height:100vh;overflow:auto;box-sizing:border-box;padding:28px 16px 24px 0;font-size:13px;line-height:1.4}
nav b{display:block;font-size:11px;text-transform:uppercase;letter-spacing:.04em;color:var(--muted);margin-bottom:8px}
nav a{display:block;padding:3px 0 3px 10px;border-left:2px solid var(--line);color:var(--muted);text-decoration:none}nav a:hover{color:var(--accent);border-left-color:var(--accent)}nav a.h3{padding-left:22px}
@media (max-width:700px){body > .toc{display:block}nav{display:none}}
.wide body > .toc{grid-template-columns:minmax(0,1fr) 220px}.wide main{max-width:none}
#wbtn{position:fixed;top:6px;right:6px;z-index:1;display:grid;place-items:center;width:26px;height:26px;padding:0;border:1px solid var(--line);border-radius:6px;background:var(--bg);color:var(--muted);cursor:pointer}
#wbtn:hover,#wbtn[aria-pressed="true"]{color:var(--accent)}#wbtn:focus-visible{outline:2px solid var(--accent)}
#wbtn svg{width:16px;height:16px;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}
h1,h2,h3,h4,h5,h6{line-height:1.25;margin:1.6em 0 .5em}h1{font-size:1.8em;margin-top:0}h2{font-size:1.35em;padding-bottom:.25em;border-bottom:1px solid var(--line)}h3{font-size:1.1em}h4,h5,h6{font-size:1em}
p,ul,ol,pre,table,blockquote{margin:0 0 1em}ul,ol{padding-left:1.6em}li > p{margin:0 0 .4em}li > ul,li > ol{margin:.2em 0}
a{color:var(--accent)}hr{border:0;border-top:1px solid var(--line);margin:1.6em 0}
code{font:.88em ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;background:var(--surface-2);border:1px solid var(--line);border-radius:4px;padding:.05em .3em}
pre{background:var(--surface-2);border:1px solid var(--line);border-radius:8px;padding:12px 14px;overflow:auto}pre code{background:none;border:0;padding:0;font-size:.85em}
blockquote{margin-left:0;padding:0 1em;border-left:3px solid var(--line);color:var(--muted)}
table{border-collapse:collapse;display:block;overflow:auto}th,td{border:1px solid var(--line);padding:6px 10px;text-align:left;vertical-align:top}th{background:var(--surface-2)}`;
// A file's source in the Files block's view (fileView).
export const FX_CSS = `${DOC_VARS}
body{margin:0;background:var(--bg);color:var(--fg);font:13px/1.55 ui-monospace,SFMono-Regular,Menlo,Consolas,monospace}
:root{--k:#6650C7;--s:#2C7A4B;--n:#9A6212;--c:#85939D;--f:#0B6A88;--a:#B0407A;--t:#2F6FC4;--d:#B83A33}
@media (prefers-color-scheme: dark){:root{--k:#A594F2;--s:#5CC085;--n:#E3AB4E;--c:#6C7C87;--f:#4DB2D3;--a:#E77FB3;--t:#5E9EEA;--d:#EC766D}}
.src{position:relative;display:flex;min-width:max-content;padding:10px 0}
.mark{position:absolute;left:0;right:0;pointer-events:none;background:color-mix(in srgb,var(--accent) 12%,transparent);box-shadow:inset 3px 0 var(--accent)}
.ln{position:sticky;left:0;margin:0;padding:0 1.2em 0 1em;min-width:4.5em;box-sizing:border-box;text-align:right;background:var(--bg);color:var(--c);user-select:none}
pre{margin:0;padding-right:16px;tab-size:4}code{font:inherit}
.hljs-keyword,.hljs-selector-tag,.hljs-literal,.hljs-doctag{color:var(--k)} .hljs-string,.hljs-regexp,.hljs-addition{color:var(--s)}
.hljs-number,.hljs-symbol,.hljs-bullet{color:var(--n)} .hljs-comment,.hljs-quote{color:var(--c);font-style:italic}
.hljs-title,.hljs-section,.hljs-name,.hljs-selector-id{color:var(--f)} .hljs-attr,.hljs-attribute,.hljs-property,.hljs-variable,.hljs-template-variable,.hljs-selector-class,.hljs-params{color:var(--a)}
.hljs-type,.hljs-built_in,.hljs-title.class_,.hljs-link{color:var(--t)} .hljs-meta,.hljs-punctuation{color:var(--muted)} .hljs-deletion{color:var(--d)}
.hljs-emphasis{font-style:italic} .hljs-strong{font-weight:700}
p{margin:24px;color:var(--muted);font-family:"IBM Plex Sans",ui-sans-serif,system-ui,sans-serif}
.fxo{display:flex;height:100vh}.code{flex:1;min-width:0;overflow:auto}.ln :target,.ln .hit{color:var(--accent);font-weight:700}
nav{flex:0 0 260px;overflow:auto;box-sizing:border-box;padding:12px 12px 24px;border-left:1px solid var(--line);font:12px/1.4 "IBM Plex Sans",ui-sans-serif,system-ui,sans-serif}
nav b{font-size:11px;text-transform:uppercase;letter-spacing:.04em}
.nhd{display:flex;align-items:center;gap:2px;margin-bottom:8px}.nhd .nh{flex:1;margin:0}
.nhd button{display:grid;place-items:center;width:20px;height:20px;padding:0;border:0;border-radius:4px;background:none;color:var(--muted);cursor:pointer}.nhd button:hover{background:var(--surface-2);color:var(--accent)}
.nhd svg{width:14px;height:14px;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}.nhd button:focus-visible{outline:2px solid var(--accent)}
.nh{display:flex;align-items:center;justify-content:space-between;gap:6px;margin-bottom:8px;color:var(--muted);cursor:pointer;user-select:none}.nh:hover{color:var(--accent)}.nh span{font-size:14px;line-height:1}
.sx{position:absolute;opacity:0;pointer-events:none}.sx:focus-visible + nav .nh{outline:2px solid var(--accent);outline-offset:2px}
/* folded to a strip: when checked, or when narrow, where it starts folded and opens over the code */
@media (min-width:601px){.sx:checked + nav{flex-basis:28px;padding:10px 0;overflow:hidden}.sx:checked + nav > :not(.nhd),.sx:checked + nav .nhd button{display:none}.sx:checked + nav .nhd{display:block;margin:0}
.sx:checked + nav .nh{writing-mode:vertical-rl;justify-content:flex-start;gap:10px;margin:0 auto}.sx:checked + nav .nh span{order:-1;writing-mode:horizontal-tb;transform:rotate(180deg)}}
@media (max-width:600px){.sx:not(:checked) + nav{flex-basis:28px;padding:10px 0;overflow:hidden}.sx:not(:checked) + nav > :not(.nhd),.sx:not(:checked) + nav .nhd button{display:none}.sx:not(:checked) + nav .nhd{display:block;margin:0}
.sx:not(:checked) + nav .nh{writing-mode:vertical-rl;justify-content:flex-start;gap:10px;margin:0 auto}.sx:not(:checked) + nav .nh span{order:-1;writing-mode:horizontal-tb;transform:rotate(180deg)}
.fxo{position:relative}.sx:checked + nav{position:absolute;top:0;right:0;bottom:0;width:min(260px,85vw);background:var(--bg);box-shadow:-4px 0 12px rgba(0,0,0,.18)}}
nav a{display:flex;align-items:center;gap:6px;padding:2px 4px;border-radius:4px;color:var(--fg);text-decoration:none;white-space:nowrap}nav a:hover{background:var(--surface-2)}
nav a span{overflow:hidden;text-overflow:ellipsis}nav a em{font-style:normal;color:var(--muted);overflow:hidden;text-overflow:ellipsis;flex:1;min-width:0}
nav i{flex:none;display:inline-grid;place-items:center;width:15px;height:15px;border-radius:50%;border:1.5px solid;font:700 9px/1 ui-monospace,Menlo,monospace;font-style:normal;box-sizing:border-box}
nav .kf{color:var(--d)}nav .kc{color:var(--t)}nav .ki{color:var(--s)}nav .kv{color:var(--n)}nav .kp{color:var(--k)}nav .km{color:var(--muted);border-radius:3px}
nav details > :not(summary){margin-left:14px}nav .leaf{padding-left:14px}nav summary{display:flex;align-items:center;cursor:pointer}nav summary::marker{content:''}
nav summary::before{content:'›';flex:none;width:14px;color:var(--muted);font-size:14px;line-height:1;transition:transform .1s;text-align:center}nav details[open] > summary::before{transform:rotate(90deg)}
nav summary a{flex:1;min-width:0}
`;
// One changed file's diff, as VS Code, WebStorm and GitLab show it: side by side (old left, new right) or unified, with line numbers,
// the changed part of a changed line marked, and only the changes with 3 lines around them or the whole file. The diff is the
// working tree against HEAD; with nothing uncommitted, the last commit that touched the file; an untracked file is all added.
// Plain links switch the view (?view=unified, ?ctx=all): the CSP allows no script. Below 700px it is always unified.
export const DIFF_CSS = `${DOC_VARS}
:root{--add:#E3F4E8;--addw:#B5E2C2;--del:#FBE6E4;--delw:#F2BDB8;--ok:#2C7A4B;--bad:#B83A33;--num:#85939D}
@media (prefers-color-scheme: dark){:root{--add:#16301F;--addw:#22543A;--del:#3A1D1C;--delw:#6B2C29;--ok:#5CC085;--bad:#EC766D;--num:#6C7C87}}
body{margin:0;background:var(--bg);color:var(--fg);font:13px/1.5 ui-monospace,SFMono-Regular,Menlo,Consolas,monospace}
header{position:sticky;top:0;z-index:1;display:flex;flex-wrap:wrap;align-items:center;gap:6px 12px;padding:8px 12px;background:var(--surface-2);border-bottom:1px solid var(--line);font:12px/1.4 "IBM Plex Sans",ui-sans-serif,system-ui,sans-serif}
header b{font-family:ui-monospace,Menlo,monospace;font-size:12.5px}header .m{color:var(--muted)}header .sp{flex:1}.pa{color:var(--ok);font-weight:600}.pd{color:var(--bad);font-weight:600}
.seg{display:inline-flex;border:1px solid var(--line);border-radius:6px;overflow:hidden}.seg a{padding:2px 8px;color:var(--muted);text-decoration:none}.seg a + a{border-left:1px solid var(--line)}
.seg a[aria-current]{background:var(--bg);color:var(--accent);font-weight:600}.seg a:hover{color:var(--accent)}
table{border-collapse:collapse;width:100%;table-layout:fixed}td{padding:0 8px;vertical-align:top;white-space:pre-wrap;word-break:break-all;tab-size:4}
col.w{width:3.5em}col.ws{width:1.2em}td.n{padding:0 6px;text-align:right;color:var(--num);user-select:none;white-space:nowrap;overflow:hidden}.split td.n + td.c + td.n{border-left:1px solid var(--line)}
td.s{padding:0 0 0 4px;color:var(--num);user-select:none}
.a{background:var(--add)}.d{background:var(--del)}.a ins{background:var(--addw);text-decoration:none;border-radius:2px}.d del{background:var(--delw);text-decoration:none;border-radius:2px}
.e{background:var(--surface-2)}tr.h td{background:var(--surface-2);color:var(--muted);padding:3px 8px}
p{margin:24px;color:var(--muted);font-family:"IBM Plex Sans",ui-sans-serif,system-ui,sans-serif}
.uni{display:none}@media (max-width:700px){.split{display:none}.uni{display:table}}`;
// /files/history's two panes, on top of DIFF_CSS; classes are hs- so they never meet the diff's one-letter ones.
export const HIST_CSS = `
body{display:flex;flex-direction:column;height:100vh}.hs{flex:1;min-height:0;display:flex}
.hs-list{flex:none;width:34%;min-width:200px;overflow:auto;border-right:1px solid var(--line);font:12px/1.4 "IBM Plex Sans",ui-sans-serif,system-ui,sans-serif}
.hs-row{display:block;padding:5px 10px;color:var(--fg);text-decoration:none;border-bottom:1px solid var(--line)}.hs-row:hover{background:var(--surface-2)}
.hs-row[aria-current]{background:var(--surface-2);box-shadow:inset 3px 0 var(--accent)}
.hs-s{display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.hs-m{display:flex;gap:8px;color:var(--muted);font-size:11px}.hs-a{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.hs-h{font-family:ui-monospace,Menlo,monospace;color:var(--muted)}.hs-r{display:block;color:var(--accent);font-size:11px}
.hs-more{display:block;padding:8px;text-align:center;color:var(--accent)}
.hs-det{flex:1;min-width:0;overflow:auto}.hs-meta{padding:8px 12px;border-bottom:1px solid var(--line);font:12px/1.5 "IBM Plex Sans",ui-sans-serif,system-ui,sans-serif}.hs-meta .m{color:var(--muted)}
.hs-meta pre{margin:6px 0;white-space:pre-wrap;font:12.5px/1.5 ui-monospace,Menlo,monospace}
@media (max-width:600px){body{display:block;height:auto}.hs{display:block}.hs-list{width:auto;max-height:40vh;border-right:0;border-bottom:1px solid var(--line)}}`;
export const TASK_CSS = `${DOC_VARS}
body{margin:0;background:var(--bg);color:var(--fg);font:14px/1.5 "IBM Plex Sans",ui-sans-serif,system-ui,-apple-system,"Segoe UI",sans-serif}
header{position:sticky;top:0;display:flex;align-items:center;gap:12px;padding:8px 14px;background:var(--surface-2);border-bottom:1px solid var(--line)}
header b{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap} #st{color:var(--muted)}
button{font:inherit;color:var(--fg);background:var(--bg);border:1px solid var(--line);border-radius:6px;padding:3px 10px;cursor:pointer} button:hover{border-color:var(--accent)}
pre{margin:0;padding:12px 14px;font:13px/1.5 "IBM Plex Mono",ui-monospace,Menlo,monospace;white-space:pre-wrap;overflow-wrap:anywhere}`;
