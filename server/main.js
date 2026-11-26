// Floss's server: a small multi-agent orchestrator on top of the real Claude Code CLI. Zero dependencies.
// Run: node server/main.js  ->  http://localhost:3100. This file only starts and stops it; the order below matters:
// folders, settings and ctags first, then restore (rebuilds chats from the logs), then polling, the slash-command probe and listening.
//
// Every agent we own is its own `claude -p` process (agents/). Workflow metadata and every agent's raw log are kept under
// ~/.floss/<repo>/ (store/); the page gets a snapshot plus patches over SSE (http/). Each feature folder has its own routes.
import http from 'node:http';
import { router } from './http/router.js';
import { routes as httpRoutes } from './http/routes.js';
import { routes as agentRoutes } from './agents/routes.js';
import { routes as workflowRoutes } from './workflows/routes.js';
import { routes as projectRoutes } from './projects/routes.js';
import { routes as templateRoutes } from './templates/routes.js';
import { routes as visualRoutes } from './visuals/routes.js';
import { routes as gitRoutes } from './git/routes.js';
import { routes as fileRoutes } from './files/routes.js';
import { routes as taskRoutes } from './tasks/routes.js';
import { routes as noteRoutes } from './notes/routes.js';
import { routes as settingsRoutes } from './settings.js';
import fs from 'node:fs';
import { PORT, REPO, HOME, WF_DIR, PROJ_DIR, LOG_DIR, IMG_DIR } from './config.js';
import { procs, workflows, flags, loadPrefs, setFlag } from './store/state.js';
import { clients } from './http/sse.js';
import { flush } from './store/persist.js';
import { restore } from './store/restore.js';
import { replayFx } from './agents/index.js';
import { asksEnd } from './agents/permissions.js';
import { fetchCommands } from './agents/process.js';
import { onLine } from './agents/reducer.js';
import { initOutline } from './files/outline.js';
import { pollFiles } from './poll.js';
import { stopTasks } from './tasks/tasks.js';
import { migrateProjects } from './projects/migrate.js';
import { newWorkflow, pickHue } from './workflows/workflows.js';
import { stopSummaries, summarizeArchived } from './workflows/summary.js';





































const server = http.createServer(router([
  ...httpRoutes, ...agentRoutes, ...workflowRoutes, ...projectRoutes, ...templateRoutes, ...visualRoutes, ...gitRoutes, ...fileRoutes, ...taskRoutes, ...noteRoutes, ...settingsRoutes,
]));


fs.mkdirSync(WF_DIR, { recursive: true });
fs.mkdirSync(PROJ_DIR, { recursive: true });
fs.mkdirSync(LOG_DIR, { recursive: true });
fs.mkdirSync(IMG_DIR, { recursive: true });
loadPrefs();
initOutline();
restore({ onLine, asksEnd, pickHue, fx: replayFx });
migrateProjects();
summarizeArchived();
if (!Object.keys(workflows).length) newWorkflow('First workflow');
pollFiles();
fetchCommands();
setInterval(pollFiles, 2000).unref();
server.listen(PORT, '127.0.0.1', () => console.log(`Floss on http://localhost:${PORT} (default cwd for claude: ${REPO}, store: ${HOME})`));
setInterval(() => { for (const res of clients) res.write(': ping\n\n'); }, 20000).unref();

// Shutdown saves first, then stops the children and waits briefly so their exits are logged as stopped by the server.
function shutdown() {
  if (flags.closing) return process.exit(0); // a second Ctrl+C does not wait
  setFlag('closing', true);
  flush();
  for (const p of Object.values(procs)) { p.stopped = 'server'; p.child.kill('SIGTERM'); }
  stopTasks();
  stopSummaries();
  const t0 = Date.now();
  (function wait() {
    if (Object.keys(procs).length && Date.now() - t0 < 3000) return setTimeout(wait, 50);
    flush();
    process.exit(0);
  })();
}
process.on('exit', () => { for (const p of Object.values(procs)) p.child.kill('SIGTERM'); stopTasks(); stopSummaries(); });
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
