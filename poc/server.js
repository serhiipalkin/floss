// Throwaway POC: drive the real Claude Code CLI from a local web page.
// Zero dependencies. Run: node poc/server.js  ->  http://localhost:3100
const http = require('http');
const fs = require('fs');
const path = require('path');
const readline = require('readline');
const { spawn } = require('child_process');

const PORT = 3100;
const CLAUDE = process.env.CLAUDE_BIN || 'claude';
const REPO = path.resolve(__dirname, '..');
const RAW_LOG = path.join(__dirname, 'last-run.jsonl');
const MODEL = process.env.POC_MODEL || 'haiku';

// Read-only tool set. "Agent" is the sub-agent tool; the init event reports it as "Task".
const TOOLS = 'Read,Grep,Glob,Agent';
const ARGS = [
  '-p',
  '--input-format', 'stream-json',
  '--output-format', 'stream-json',
  '--verbose',
  '--model', MODEL,
  '--tools', TOOLS,                       // only these tools exist in the session
  '--allowedTools', TOOLS,                // and they run without prompting
  '--disallowedTools', 'Bash,Edit,Write,NotebookEdit,WebFetch,WebSearch',
  '--permission-mode', 'dontAsk',         // anything not allowed is denied, never asked
  '--setting-sources', 'project',         // skip user settings (hooks, plugins)
  '--no-session-persistence',
];

let child = null;
let log = [];          // every event sent this session, replayed to late SSE clients
const clients = new Set();

function broadcast(ev) {
  log.push(ev);
  const data = `data: ${JSON.stringify(ev)}\n\n`;
  for (const res of clients) res.write(data);
}

function start() {
  // Force the subscription login: never let an API key or token reach the child.
  const env = { ...process.env };
  delete env.ANTHROPIC_API_KEY;
  delete env.ANTHROPIC_AUTH_TOKEN;

  log = [];
  fs.writeFileSync(RAW_LOG, '');
  child = spawn(CLAUDE, ARGS, { cwd: REPO, env, stdio: ['pipe', 'pipe', 'pipe'] });
  broadcast({ type: 'poc', subtype: 'spawned', pid: child.pid, cmd: [CLAUDE, ...ARGS].join(' ') });

  readline.createInterface({ input: child.stdout }).on('line', (line) => {
    fs.appendFileSync(RAW_LOG, line + '\n');
    try { broadcast(JSON.parse(line)); }
    catch { broadcast({ type: 'poc', subtype: 'unparsed', line }); }
  });
  readline.createInterface({ input: child.stderr }).on('line', (line) => {
    broadcast({ type: 'poc', subtype: 'stderr', line });
  });
  const proc = child;
  proc.on('exit', (code, signal) => {
    if (child === proc) child = null;
    broadcast({ type: 'poc', subtype: 'exit', code, signal });
  });
}

function send(prompt) {
  if (!child) start();
  const msg = { type: 'user', message: { role: 'user', content: prompt } };
  child.stdin.write(JSON.stringify(msg) + '\n');
  broadcast({ type: 'poc', subtype: 'sent', prompt });
}

function body(req) {
  return new Promise((resolve) => {
    let s = '';
    req.on('data', (c) => (s += c));
    req.on('end', () => { try { resolve(JSON.parse(s || '{}')); } catch { resolve({}); } });
  });
}

const server = http.createServer(async (req, res) => {
  if (req.method === 'GET' && req.url === '/') {
    res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
    return fs.createReadStream(path.join(__dirname, 'index.html')).pipe(res);
  }
  if (req.method === 'GET' && req.url === '/events') {
    res.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-cache', connection: 'keep-alive' });
    for (const ev of log) res.write(`data: ${JSON.stringify(ev)}\n\n`);
    clients.add(res);
    req.on('close', () => clients.delete(res));
    return;
  }
  if (req.method === 'POST' && req.url === '/send') {
    const { prompt } = await body(req);
    if (!prompt || !String(prompt).trim()) { res.writeHead(400); return res.end('empty prompt'); }
    send(String(prompt));
    res.writeHead(200, { 'content-type': 'application/json' });
    return res.end(JSON.stringify({ ok: true, pid: child && child.pid }));
  }
  if (req.method === 'POST' && req.url === '/stop') {
    if (child) child.kill('SIGTERM');
    res.writeHead(200, { 'content-type': 'application/json' });
    return res.end('{"ok":true}');
  }
  res.writeHead(404); res.end();
});

server.listen(PORT, () => console.log(`Lookout POC on http://localhost:${PORT} (cwd for claude: ${REPO})`));
process.on('SIGINT', () => { if (child) child.kill('SIGTERM'); process.exit(0); });
process.on('SIGTERM', () => { if (child) child.kill('SIGTERM'); process.exit(0); });
