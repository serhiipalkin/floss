// Tiny MCP server (stdio, newline-delimited JSON-RPC 2.0) that lets one Floss agent talk to the others.
// Claude Code starts one per agent process from --mcp-config; FLOSS_AGENT says which agent it belongs to.
// Tools: list_agents(), send_to(agent, text). Both are forwarded to server.js over HTTP on localhost.
import http from 'node:http';
import readline from 'node:readline';

const SELF = process.env.FLOSS_AGENT || 'unknown';
const PORT = +process.env.FLOSS_PORT || 3100;

const TOOLS = [
  {
    name: 'list_agents',
    description: 'List the other Floss agents in your workflow, with their names, tasks and status. Your own name is marked "(you)". A stopped agent is resumed when you message it. Agents in other workflows are not listed, but send_to reaches them by name.',
    inputSchema: { type: 'object', properties: {}, additionalProperties: false },
  },
  {
    name: 'send_to',
    description: 'Send a message to another Floss agent by name (from list_agents, or a name you were given for an agent in another workflow). It arrives in that agent\'s conversation as "Message from <your name>: ..." (from another workflow, with your workflow\'s name). If it is busy, it gets the message when its current turn ends. Replies, if any, come back to you the same way.',
    inputSchema: {
      type: 'object',
      properties: { agent: { type: 'string', description: 'Name of the agent, e.g. agent-2' }, text: { type: 'string', description: 'The message' } },
      required: ['agent', 'text'],
      additionalProperties: false,
    },
  },
];

function api(method, path, payload) {
  return new Promise((resolve, reject) => {
    const data = payload ? JSON.stringify(payload) : '';
    const req = http.request({ host: '127.0.0.1', port: PORT, method, path, headers: { 'content-type': 'application/json', 'content-length': Buffer.byteLength(data) } }, (res) => {
      let s = '';
      res.on('data', (c) => (s += c));
      res.on('end', () => (res.statusCode < 300 ? resolve(s) : reject(new Error(s || `HTTP ${res.statusCode}`))));
    });
    req.on('error', reject);
    req.end(data);
  });
}

async function callTool(name, args = {}) {
  if (name === 'list_agents') {
    const list = JSON.parse(await api('GET', '/api/agents?self=' + encodeURIComponent(SELF)));
    return list.map((a) => `${a.name}${a.name === SELF ? ' (you)' : ''}: ${a.title} [${a.status}${a.parent ? ', sub-agent of ' + a.parent : ''}]`).join('\n') || 'No agents.';
  }
  if (name === 'send_to') {
    const r = JSON.parse(await api('POST', '/api/relay', { from: SELF, to: args.agent, text: args.text }));
    return r.queued ? `Queued for ${args.agent}; it is busy and gets the message when its current turn ends.` : `Delivered to ${args.agent}.`;
  }
  throw new Error(`Unknown tool: ${name}`);
}

const out = (msg) => process.stdout.write(JSON.stringify({ jsonrpc: '2.0', ...msg }) + '\n');

readline.createInterface({ input: process.stdin }).on('line', async (line) => {
  let msg;
  try { msg = JSON.parse(line); } catch { return out({ id: null, error: { code: -32700, message: 'Parse error' } }); }
  const { id, method, params = {} } = msg;
  if (id === undefined) return; // notifications (notifications/initialized, cancelled) need no reply
  if (method === 'initialize') {
    return out({ id, result: {
      protocolVersion: params.protocolVersion || '2025-06-18',
      capabilities: { tools: {} },
      serverInfo: { name: 'floss', version: '0.1.0' },
    } });
  }
  if (method === 'ping') return out({ id, result: {} });
  if (method === 'tools/list') return out({ id, result: { tools: TOOLS } });
  if (method === 'tools/call') {
    try {
      const text = await callTool(params.name, params.arguments);
      return out({ id, result: { content: [{ type: 'text', text }] } });
    } catch (e) {
      // Tool failures go back to the model as a tool result, not a protocol error.
      return out({ id, result: { content: [{ type: 'text', text: String(e.message || e) }], isError: true } });
    }
  }
  out({ id, error: { code: -32601, message: `Method not found: ${method}` } });
});
