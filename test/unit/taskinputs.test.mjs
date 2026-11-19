import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { readTasks, withInputs } from '../../server/tasks/tasks.js';

const root = fs.mkdtempSync(path.join(os.tmpdir(), 'floss-inputs-'));
fs.mkdirSync(path.join(root, '.vscode'));
fs.writeFileSync(path.join(root, '.vscode', 'tasks.json'), JSON.stringify({
  inputs: [{ id: 'addr', type: 'promptString', description: 'host:port', default: '1.2.3.4:5' }, { id: 'pick', type: 'pickString', options: ['a', { label: 'B', value: 'b' }] }, { id: 'cmd', type: 'command', command: 'x' }],
  tasks: [
    { label: 'pair', type: 'shell', command: '"${ANDROID_HOME:-$HOME/sdk}/adb" pair "${input:addr}" ${input:pick}' },
    { label: 'after', type: 'shell', command: 'echo done', dependsOn: ['pair'] },
    { label: 'cmdinput', type: 'shell', command: 'echo ${input:cmd}' },
    { label: 'undefined', type: 'shell', command: 'echo ${input:nope}' },
    { label: 'file', type: 'shell', command: 'echo ${file}' },
  ],
}));
const by = Object.fromEntries(readTasks(root).tasks.map((t) => [t.label, t]));

test('a promptString or pickString input is asked for, shell expansions are left alone', () => {
  assert.equal(by.pair.why, '');
  assert.deepEqual(by.pair.need.map((n) => [n.id, n.default, n.options && n.options.map((o) => o.value)]), [['addr', '1.2.3.4:5', null], ['pick', '', ['a', 'b']]]);
});

test('a task asks for its dependencies inputs too', () => {
  assert.deepEqual(by.after.need.map((n) => n.id), ['addr', 'pick']);
});

test('other input types, undefined inputs and other variables still block the task', () => {
  assert.match(by.cmdinput.why, /"command" input/);
  assert.match(by.undefined.why, /doesn't define/);
  assert.match(by.file.why, /\$\{file\}/);
});

test('withInputs puts the values in, and the defaults where none was given', () => {
  assert.equal(withInputs(by.pair, { addr: '9.9.9.9:1', pick: 'b' }).cmd, '"${ANDROID_HOME:-$HOME/sdk}/adb" pair "9.9.9.9:1" b');
  assert.equal(withInputs(by.pair, { pick: 'a' }).cmd, '"${ANDROID_HOME:-$HOME/sdk}/adb" pair "1.2.3.4:5" a');
});
