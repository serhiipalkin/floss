import { test } from 'node:test';
import assert from 'node:assert/strict';
import os from 'node:os';
import { jsonc, taskVars, taskLabel, argOf, shq, tasksSpan, ghosttyArgv } from '../../server/tasks/tasksjson.js';

test('jsonc drops comments and trailing commas but keeps them inside strings', () => {
  assert.deepEqual(jsonc('{ // c\n "a": "x // y", /* b */ "b": [1, 2,], }'), { a: 'x // y', b: [1, 2] });
});

test('taskVars expands the VS Code variables it knows and leaves the rest', () => {
  assert.equal(taskVars('${workspaceFolder}/x ${workspaceFolderBasename} ${userHome} ${other}', '/r/proj'), `/r/proj/x proj ${os.homedir()} \${other}`);
});

test('labels, args and shell quoting', () => {
  assert.equal(taskLabel({ type: 'npm', script: 'test' }), 'npm: test');
  assert.equal(taskLabel({ label: ' Build ' }), 'Build');
  assert.equal(argOf({ value: 'a b', quoting: 'strong' }), 'a b');
  assert.equal(shq('plain/path-1.js'), 'plain/path-1.js');
  assert.equal(shq("it's"), `'it'\\''s'`);
});

test('tasksSpan finds the top-level tasks array, not a nested one or one in a comment', () => {
  const s = '{ // "tasks": [0]\n "x": { "tasks": [1] }, "tasks": [ { "label": "]" } ] }';
  const [a, b] = tasksSpan(s);
  assert.equal(s.slice(a, b), '[ { "label": "]" } ]');
  assert.equal(tasksSpan('{ "version": "2.0.0" }'), null);
});

test('ghosttyArgv asks the running Ghostty for one new window running the task in its folder, with its env', () => {
  const a = ghosttyArgv({ cmd: "echo 'a b'", cwd: '/r/my proj', env: { FOO: 'x y' } }, '/bin/zsh'), i = a.lastIndexOf('-e') + 2;
  assert.match(a.slice(0, i).join('\n'), /new window with configuration/);
  assert.deepEqual(a.slice(i), ['/r/my proj', `/bin/zsh -lc ${shq("echo 'a b'")}`, 'FOO=x y']);
  const b = ghosttyArgv({ cmd: 'ls', cwd: '/r' }, '/bin/sh');
  assert.deepEqual(b.slice(b.lastIndexOf('-e') + 2), ['/r', '/bin/sh -lc ls']);
});
