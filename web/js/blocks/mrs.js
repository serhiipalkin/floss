// Merge requests: the GitLab merge requests and GitHub pull requests this workflow's agents opened, newest first. Read from their
// tool calls' output, where `glab mr create` and `gh pr create` print the new one's URL; each shows once, with the agent that printed it first.
import { A, nameOf } from '../agents.js';
import { on } from '../router.js';
import { S, inWf } from '../state.js';
import { I, copyText, esc } from '../util.js';

const MR = /https?:\/\/[^\s"'<>()]+?\/(?:-\/merge_requests|pull)\/\d+/g;
export function mrList() {
  const seen = new Map();
  for (const a of Object.values(S.agents)) {
    if (!inWf(a)) continue;
    for (const it of a.items || []) if (it.k === 'tool' && it.out) for (const url of it.out.match(MR) || []) if (!seen.has(url)) seen.set(url, a.id);
  }
  return [...seen].map(([url, agent]) => ({ url, agent })).reverse();
}
// "pay-it/payeat-platform !169" for GitLab, "owner/repo #12" for GitHub.
const label = (url) => { const m = url.match(/^https?:\/\/[^/]+\/(.+?)\/(?:-\/merge_requests|pull)\/(\d+)$/); return m ? [m[1], `${url.includes('/pull/') ? '#' : '!'}${m[2]}`] : [url, '']; };
export function mrsHTML() {
  const l = mrList();
  if (!l.length) return `<div class="empty">Merge requests and pull requests this workflow's agents open show here.</div>`;
  return l.map(({ url, agent }) => {
    const [repo, n] = label(url), a = A(agent);
    return `<div class="favr"><a class="favo" href="${esc(url)}" target="_blank" rel="noopener" title="${esc(url)}">${I('link')}<span class="ell">${esc(n)} ${esc(repo)}</span></a><span class="fpath faint ell">${a ? esc(nameOf(a)) : ''}</span><button class="ghost" data-act="mrcopy" data-url="${esc(url)}" aria-label="Copy the link" title="Copy the link">${I('copy')}</button></div>`;
  }).join('');
}

on('mrcopy', (b) => copyText(b, b.dataset.url));
