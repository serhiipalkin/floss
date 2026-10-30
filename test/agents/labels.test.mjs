// Tool labels are a contract: the chat shows them, and the visuals, docs and changed-files scanners read paths back out of them.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { toolLabel, labelPath, askWhat, clip, rel } from '../../server/agents/labels.js';
import { REPO, MCP_PREFIX } from '../../server/config.js';

test('file tools show the path relative to the repo', () => {
  assert.equal(toolLabel('Write', { file_path: `${REPO}/docs/a.md` }), 'Write docs/a.md');
  assert.equal(toolLabel('Edit', { file_path: '/elsewhere/b.md' }), 'Edit /elsewhere/b.md');
  assert.equal(toolLabel('Bash', { command: 'ls', description: 'List files' }), 'Bash List files');
  assert.equal(toolLabel('Grep', { pattern: 'x', path: `${REPO}/sub` }), 'Grep x in sub');
  assert.equal(toolLabel('Read', {}), 'Read ');
});

test('the relay tools show their short name, target and text, whatever the prefix length', () => {
  assert.equal(toolLabel(`${MCP_PREFIX}send_to`, { agent: 'agent-2', text: 'hello' }), 'send_to → agent-2: hello');
  assert.equal(toolLabel(`${MCP_PREFIX}list_agents`, {}), 'list_agents');
  assert.equal(toolLabel(`${MCP_PREFIX}send_to`, { agent: 'a', text: 'x'.repeat(200) }), `send_to → a: ${'x'.repeat(120)}…`);
});

test('labelPath reads back the path a file tool label holds', () => {
  for (const [name, input] of [['Write', { file_path: `${REPO}/docs/a.md` }], ['Edit', { file_path: '/elsewhere/b c.md' }]]) {
    assert.equal(labelPath({ k: 'tool', name, text: toolLabel(name, input) }), rel(input.file_path));
  }
});

test('askWhat picks the most telling input field', () => {
  assert.equal(askWhat({ input: { command: 'rm -rf x' } }), 'rm -rf x');
  assert.equal(askWhat({ input: { url: 'https://e.com' } }), 'https://e.com');
  assert.equal(askWhat({ input: { other: 1 } }), '{"other":1}');
  assert.equal(clip('abcdef', 3), 'abc…');
});
