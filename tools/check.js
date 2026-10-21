// Smoke test: loads the prototype in jsdom, exercises the main views,
// then replays the session from the start and answers every question
// until the agent reaches the Implement phase. Exits non-zero on any script error.
const { JSDOM } = require('jsdom');
const fs = require('fs');
const path = require('path');

const html = fs.readFileSync(path.join(__dirname, '..', 'prototype', 'index.html'), 'utf8');
const errors = [];
const dom = new JSDOM(html, {
  runScripts: 'dangerously',
  pretendToBeVisual: true,
  beforeParse(w) {
    w.Element.prototype.scrollIntoView = function () {};
    w.addEventListener('error', (e) => errors.push(e.message));
  },
});
const w = dom.window;
const d = w.document;
const click = (sel) => {
  const el = d.querySelector(sel);
  if (!el) { errors.push('Missing element: ' + sel); return; }
  el.dispatchEvent(new w.MouseEvent('click', { bubbles: true }));
};
const fail = (msg) => { console.error('FAIL: ' + msg); process.exit(1); };

setTimeout(() => {
  if (!d.querySelector('.tree svg')) fail('Brainstorm tree did not render');
  click('[data-act="openws"][data-q="q2"]');
  if (!d.querySelector('.ws')) fail('Q2 workspace did not open');
  click('[data-act="closews"]');
  if (d.querySelectorAll('#sbar [data-act="doc"]').length < 3) fail('Docs section is missing docs');
  click('#sbar [data-act="doc"]');
  if (!d.querySelector('.stage .doc')) fail('Clicking a doc did not put it on stage');
  click('.stage [data-act="unstage"]');
  click('#sbar .rail [data-s="vis"]');
  if (!d.querySelector('#sbar .vrow [data-act="vopen"]')) fail('Visual section is missing the shared visual');
  click('#sbar .rail [data-s="dec"]');
  if (!d.querySelector('#sbar .sbs[data-s="dec"] .dcard') || d.querySelector('#sbar .vrow')) fail('Decisions tab did not replace the Visual tab');
  click('#sbar .rail [data-s="docs"]');
  if (d.querySelector('.stage .doc') || !d.querySelector('.tree svg')) fail('Discussion did not come back on stage');
  click('[data-act="bsmode"][data-m="flow"]');
  if (d.querySelectorAll('#chat .chcol').length !== 1) fail('Chat should open with the main agent');
  click('.fbox[data-box="s1"]');
  if (![...d.querySelectorAll('#chat .chcol:not(.chmain) h2')].some(h => h.textContent.includes('existing auth'))) fail('Clicking a Discussion box did not open it as a sub-chat');
  click('#chat [data-act="chatadd"]');
  if (d.querySelectorAll('#chat .chcol').length !== 3 || !d.querySelector('#chat [data-nset="effort"]')) fail('+ did not open a new agent column with model and effort');
  const nt = d.querySelector('#chat [data-draft="f-new"]');
  nt.value = 'Check token refresh'; nt.dispatchEvent(new w.Event('input', { bubbles: true }));
  click('#chat [data-act="chatnew"]');
  if (![...d.querySelectorAll('#chat .chcol h2')].some(h => h.textContent === 'Check token refresh')) fail('Start the agent did not open the new agent in the chat');
  if (!d.querySelector('.flane .fpc[data-box^="a"]')) fail('New agent did not get its own family in Discussion');
  click('#chat .chcol [data-act="chatsub"][data-id="main"]');
  if (!(d.querySelector('#chat .chcol[aria-label="New sub-agent"] header') || {}).textContent?.includes('Sub-agent of Add OAuth login')) fail('New sub-agent from a chat did not target that chat');
  click('#chat .chcol[aria-label="New sub-agent"] [data-act="chatx"]');
  click('#chat [data-act="chatx"][data-i="1"]');
  const boxes = d.querySelectorAll('.fbox').length;
  if (boxes < 3) fail('Flow view is missing agent boxes');
  click('[data-act="fconnect"][data-id="main"]');
  d.querySelector('#cn-p').value = 'Check how session cookies are rotated';
  d.querySelector('#cnf').dispatchEvent(new w.Event('submit', { cancelable: true }));
  if (d.querySelectorAll('.fbox').length !== boxes + 1) fail('Connect another agent did not add a box');
  if (!d.querySelector('#chat .chcol .cgit')) fail('Chat column is missing the worktree, branch and commit line');
  click('.fbox[data-box="main"] [data-act="git"]');
  if (!d.querySelector('#pop .agd dl')) fail('Box icon did not open the git details');
  click('#pop [data-act="dlgx"]');
  click('.fbox .fid');
  if (!d.querySelector('#pop .agd')) fail('Agent ID did not open agent details');
  click('#pop [data-act="dlgx"]');
  click('[data-act="bsmode"][data-m="thread"]');
  if (d.querySelectorAll('.thq').length < 4) fail('Thread view is missing question cards');
  click('#ctxmini');
  if (d.querySelector('#ctxpanel').hidden) fail('Context panel did not open');
  click('#ctxmini');

  click('#restart');
  click('#play');
  let ticks = 0;
  const iv = setInterval(() => {
    ticks++;
    if (!d.querySelector('#gate').hidden) {
      const target = d.querySelector('[data-act="acceptout"]') || d.querySelector('[data-act="quick"]') ||
        d.querySelector('[data-act="pick"]') || d.querySelector('[data-act="approve"]') || d.querySelector('[data-act="gotoq"]');
      if (target) target.dispatchEvent(new w.MouseEvent('click', { bubbles: true }));
    }
    const phase = d.querySelector('#ptitle').textContent;
    if (phase === 'Implement' || ticks > 600) {
      clearInterval(iv);
      if (errors.length) fail(errors.join('\n'));
      if (phase !== 'Implement') fail('Replay did not reach Implement (stuck in ' + phase + ', clock ' + d.querySelector('#clock').textContent + ')');
      console.log('OK: views render and the replay reached Implement at ' + d.querySelector('#clock').textContent);
      process.exit(0);
    }
  }, 50);
}, 300);
