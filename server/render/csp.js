// Highlighting in file views: highlight.js from a pinned CDN with SRI; inline scripts are allowed by their CSP hashes.
// One file from the Files block, for the floating panel: images as they are, Markdown rendered as Docs are, other text as source
// with line numbers; binary or very large files get a note instead. root must be the repo or a workflow's folder.
// Source is highlighted in the page by highlight.js (its common bundle, from a CDN, pinned), allowed by the CSP only for that file and
// the one inline call (by its hash); files over 512 KB, or of a kind it doesn't know, stay plain.
import crypto from 'node:crypto';

export const HLJS = 'https://cdn.jsdelivr.net/npm/@highlightjs/cdn-assets@11.12.0/highlight.min.js';
export const HLJS_SRI = 'sha384-wjfDDhOPPdjtva8vWBhWeVprSpmxisEu5aYT3q1JyACqXpdKpo3PWZTMVq24MBix';
export const HL_RUN = 'hljs.highlightAll()', HL_RUN_HASH = `sha256-${crypto.createHash('sha256').update(HL_RUN).digest('base64')}`;
// A background task's output page: reads the end of the output every 1.5 s while the task runs (keeping to the bottom when there),
// once more when it ends, and stops it on a click.
export const TASK_RUN = `const api = document.body.dataset.api, pre = document.querySelector('pre'), st = document.getElementById('st'), stop = document.getElementById('stop');
async function tick() {
  try {
    const r = await fetch(api + '/output'), d = await r.json();
    if (!r.ok) throw new Error(d.error);
    const end = scrollY + innerHeight >= document.documentElement.scrollHeight - 8;
    pre.textContent = d.output ? (d.truncated ? '… earlier output not shown\\n' : '') + d.output : 'No output yet.';
    st.textContent = d.running ? 'Running' : 'Ended'; stop.hidden = !d.running;
    if (end) scrollTo(0, document.documentElement.scrollHeight);
    if (d.running) setTimeout(tick, 1500);
  } catch (e) { st.textContent = e.message; stop.hidden = true; }
}
stop.onclick = async () => {
  stop.disabled = true;
  const r = await fetch(api + '/stop', { method: 'POST' });
  if (!r.ok) { st.textContent = (await r.json()).error; stop.disabled = false; return; }
  setTimeout(tick, 300);
};
tick();`, TASK_RUN_HASH = `sha256-${crypto.createHash('sha256').update(TASK_RUN).digest('base64')}`;
