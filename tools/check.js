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
  if (d.querySelectorAll('.strip [data-act="doc"]').length < 3) fail('Docs strip is missing doc stacks');
  click('.strip [data-act="doc"]');
  if (!d.querySelector('.stage .doc')) fail('Clicking a doc stack did not put the doc on stage');
  click('.strip [data-act="unstage"]');
  if (d.querySelector('.stage .doc') || !d.querySelector('.tree svg')) fail('Discussion did not come back on stage');
  click('[data-act="bsmode"][data-m="flow"]');
  const boxes = d.querySelectorAll('.fbox').length;
  if (boxes < 3) fail('Flow view is missing agent boxes');
  click('[data-act="fconnect"][data-id="main"]');
  d.querySelector('#cn-p').value = 'Check how session cookies are rotated';
  d.querySelector('#cnf').dispatchEvent(new w.Event('submit', { cancelable: true }));
  if (d.querySelectorAll('.fbox').length !== boxes + 1) fail('Connect another agent did not add a box');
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
