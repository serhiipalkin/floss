// With only background tasks left after the turn's result, the CLI takes a message at once, in a turn of its own beside
// them (verified with haiku), as Claude Code does: so the chat sends it rather than queueing it behind them.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

process.env.FLOSS_HOME = fs.mkdtempSync(path.join(os.tmpdir(), 'floss-bgsend-'));
const { LOG_DIR } = await import('../../server/config.js');
fs.mkdirSync(LOG_DIR, { recursive: true });
const { onEvent, onPoc } = await import('../../server/agents/reducer.js');
const { deliver, next } = await import('../../server/agents/delivery.js');
const { procs } = await import('../../server/store/state.js');

const fresh = (id) => {
  const a = { id, wf: 'none', items: [], status: 'working' }, sent = [];
  const p = procs[id] = { child: { stdin: { write: (l) => sent.push(JSON.parse(l).message.content) } }, busy: true, bg: [], tools: {}, subs: {}, queue: [], fx: { onIdle() {}, next, place() {}, setCommands() {}, toolPlaces() {} } };
  return [a, p, sent];
};
const changed = (n) => ({ type: 'system', subtype: 'background_tasks_changed', tasks: n ? [{ task_id: 'b1', task_type: 'local_agent', description: 'Review' }] : [] });
const ended = { type: 'result', result: 'ok', usage: {} };

test('a message while only background tasks run is sent, not queued', () => {
  const [a, p, sent] = fresh('agent-bg1');
  try {
    assert.equal(deliver(a, 'during the turn', { k: 'user', from: 'you' }).queued, true);
    onEvent(a, p, changed(1));
    onEvent(a, p, ended);
    assert.deepEqual(sent, ['during the turn'], 'the queued one goes when the turn ends');
    assert.equal(a.waitBg, false); assert.equal(p.busy, true);
    assert.equal(deliver(a, 'while its turn runs', { k: 'user', from: 'you' }).queued, true);
    onEvent(a, p, ended); // that turn ends, the sub-agent still running
    assert.deepEqual(sent, ['during the turn', 'while its turn runs']);
    onEvent(a, p, ended);
    assert.equal(a.waitBg, true); assert.equal(a.status, 'working');
    assert.equal(deliver(a, 'now', { k: 'user', from: 'you' }).queued, false);
    assert.deepEqual(sent.at(-1), 'now');
    assert.equal(a.items.filter((it) => it.queued).length, 0);
  } finally { delete procs[a.id]; }
});
