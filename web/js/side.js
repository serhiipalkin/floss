// [id, title, icon, count, body]; the mocks' bodies never change, Docs' and Visual's (count null) are painted with the rest
import { li } from './phases.js';
import { UI } from './state.js';

export const MDEC = [['D1', 'Use PKCE with S256 for every provider', 'Q1 · agent-1'], ['D2', 'Keep login state in a server-side store, not a cookie', 'Q2 · agent-1'],
  ['D3', 'Keep password login next to OAuth', 'Q3 · you'], ['D4', 'Link accounts by verified email only', 'Q4 · agent-1.1']];
export const MOUT = [['O1', 'Sign in with Google and GitHub', 'D1'], ['O2', 'A stolen cookie alone cannot finish a login', 'D2'], ['O3', 'Existing password users keep their login', 'D3'], ['O4', 'One account per person across providers', 'D4']];
export const mockNote = (t) => `<div class="row" style="margin-bottom:8px"><span class="mtag">Mock</span><span class="faint" style="font-size:11px">${t}</span></div>`;

export const SIDE = [
  ['favs', 'Favourites', 'star', null],
  ['docs', 'Docs', 'doc', null],
  ['notes', 'Notes', 'pen', null],
  ['vis', 'Visual', 'eye', null],
  ['wdirs', 'Repos', 'folder', null],
  ['files', 'Files', 'doc', null],
  ['repos', 'Where agents work', 'branch', null],
  ['chg', 'Changed files', 'pen', null],
  ['mrs', 'Merge requests', 'link', null],
  ['tasks', 'Tasks', 'terminal', null],
  ['dec', 'Decisions', 'diamond', MDEC.length, () => mockNote('Each decision links to the question it answers.') + `<div class="slist">${MDEC.map(([r, t, m]) => `<div class="dcard"><div class="row"><span class="ref">${r}</span><span style="flex:1">${t}</span></div><span class="faint" style="font-size:11px">${m}</span></div>`).join('')}</div>`],
  ['out', 'Outcomes', 'out', MOUT.length, () => mockNote('These become PRD, spec and plan items.') + `<ul class="mlist">${MOUT.map(([r, t, m]) => li(`<span class="ref">${r}</span>`, t, `from ${m}`)).join('')}</ul>`],
];
export function collPaint() {
  document.querySelectorAll('#live [data-blk]').forEach((b) => {
    const c = !!UI.coll[b.dataset.blk], btn = b.querySelector('.bcoll');
    b.classList.toggle('coll', c);
    btn.setAttribute('aria-expanded', !c); btn.title = c ? 'Expand' : 'Collapse'; btn.setAttribute('aria-label', c ? 'Expand this block' : 'Collapse this block');
  });
}
