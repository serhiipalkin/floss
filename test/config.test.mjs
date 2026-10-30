// The data folder's name comes from the repo root (REPO); if REPO moved with the code, the app would open with no workflows.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { startServer, ROOT } from './helpers/server.mjs';

test('the server works from the repo root and keeps its store under the root slug', async () => {
  const srv = await startServer();
  const { stdout } = await srv.stop();
  assert.ok(stdout.includes(`default cwd for claude: ${ROOT},`), stdout);
  assert.ok(stdout.includes(`store: ${path.join(srv.home, ROOT.replace(/[^a-zA-Z0-9]/g, '-'))})`), stdout);
});

test('agents get the relay as the floss MCP server', async () => {
  const { ALLOWED, MCP_PREFIX } = await import('../server/config.js');
  assert.equal(MCP_PREFIX, 'mcp__floss__');
  assert.equal(ALLOWED, 'Agent,mcp__floss__list_agents,mcp__floss__send_to');
});
