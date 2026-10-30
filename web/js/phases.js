import { viewLoad } from './layout.js';
import { render } from './render.js';
import { on } from './router.js';
import { UI, curPhase, setWf } from './state.js';
import { $ } from './util.js';

/* ---------- phases: only Brainstorm is wired to the CLI; the rest are static mocks of what each would show ---------- */
export const st = (k, t) => `<span class="st ${k}">${t}</span>`;
export const li = (s, t, m) => `<li>${s}<span class="ell" style="flex:1">${t}</span>${m ? `<span class="faint" style="font-size:11px">${m}</span>` : ''}</li>`;
// A phase's mock is the body of the "mock" block on that phase's view; note says where its real data would come from.
export const mpanel = (h, body, note) => ({ h, body, note });
export const PH = [
  { n: 'Brainstorm' },
  { n: 'Plan', mock: () => mpanel('Plan', `<ul class="mlist">${[
      ['ok', 'Add OAuth provider config for Google and GitHub', 'from D1'], ['ok', 'PKCE helpers with S256', 'from D1'], ['run', 'Server-side login state store', 'from D2'],
      ['todo', 'Callback route and account linking', 'from D4'], ['todo', 'Migration for the Account table', 'from D2'], ['todo', 'Keep password login next to OAuth', 'from D3'], ['todo', 'Tests for login and refresh', '']]
      .map(([k, t, m]) => li(st(k, k === 'ok' ? 'Accepted' : k === 'run' ? 'Drafting' : 'Proposed'), t, m)).join('')}</ul>
      <div class="row" style="margin-top:10px"><button class="pri" disabled>Accept plan and start implementing</button><span class="faint" style="font-size:12px">Would come from the main agent's plan (TodoWrite / plan mode) and link back to brainstorm decisions.</span></div>`) },
  { n: 'Implement', mock: () => mpanel('Implement', `<ul class="mlist">${[
      ['ok', 'Step 1 · OAuth provider config', 'agent-1 · 3 files'], ['ok', 'Step 2 · PKCE helpers', 'agent-1 · 2 files'], ['run', 'Step 3 · Login state store', 'fork agent-1.1 · own worktree'], ['todo', 'Step 4 · Callback route', '']]
      .map(([k, t, m]) => li(st(k, k === 'ok' ? 'Done' : k === 'run' ? 'Working' : 'Waiting'), t, m)).join('')}</ul>
      <pre class="mock" style="margin-top:10px">auth/session-store.ts  +48 −0
routes/oauth/callback.ts  +31 −4
db/migrations/0007_login_state.sql  +12 −0</pre>`, 'Steps from the plan, each owned by an agent; edits from Edit/Write tool calls and git diff.') },
  { n: 'Test', mock: () => mpanel('Test', `<pre class="mock">$ npm test
Test Suites: 1 failed, 11 passed
Tests:       1 failed, 38 passed
  ✕ session › refresh after expiry returns 200</pre>
      <ul class="mlist" style="margin-top:10px">${li(st('bad', 'Failing'), 'session › refresh after expiry returns 200', 'agent-1 is fixing')}${li(st('ok', 'Passing'), '38 other tests', '')}</ul>`, 'Would come from Bash tool calls the agents run.') },
  { n: 'Review', mock: () => mpanel('Review', `<ul class="mlist">${[
      ['warn', 'Session cookie missing SameSite=Lax', 'middleware.ts:42'], ['ok', 'PKCE verifier stays server-side', 'auth/pkce.ts'], ['warn', 'No rate limit on /oauth/callback', 'routes/oauth/callback.ts:9']]
      .map(([k, t, m]) => li(st(k, k === 'ok' ? 'Fine' : 'Finding'), t, m)).join('')}</ul>`, 'A review sub-agent reads the diff; findings link to files and decisions.') },
  { n: 'Ship', mock: () => mpanel('Ship', `<pre class="mock">feat(auth): OAuth login with Google and GitHub

- PKCE with S256 for every provider (D1)
- Login state in a server-side store (D2)
- Password login kept alongside OAuth (D3)

7 files · 38 tests passing</pre><div class="row" style="margin-top:10px"><button class="pri" disabled>Open pull request</button><span class="faint" style="font-size:12px">PR text drafted from the decision log.</span></div>`) },
];
export function phasesPaint() {
  $('#steps').innerHTML = PH.map((p, i) => (i ? '<span class="bar" aria-hidden="true"></span>' : '') + `<button class="step${i === 0 ? ' live' : ''}${i === curPhase() ? ' view' : ''}" data-act="phase" data-i="${i}" aria-current="${i === curPhase() ? 'page' : 'false'}" title="${i === 0 ? 'Live: driven by the Claude Code CLI' : 'Mock: static example'}"><span class="dot" aria-hidden="true"></span>${p.n}</button>`).join('');
  const p = curPhase(), m = p && PH[p].mock();
  if (m) { const b = $('#live [data-blk="mock"]'); b.setAttribute('aria-label', m.h); $('#mockh').textContent = m.h; $('#mockn').textContent = m.note || ''; $('#b-mock').innerHTML = m.body; }
  if (p !== UI.view || UI.layWf !== UI.wf) viewLoad(p);
}

on('phase', (b, id, e) => { setWf({ phase: +b.dataset.i }); render(true); return phasesPaint(); });
