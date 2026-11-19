// Environment, paths and the fixed arguments every claude process gets.
import os from 'node:os';
import path from 'node:path';

export const PORT = +process.env.FLOSS_PORT || 3100;
export const CLAUDE = process.env.CLAUDE_BIN || 'claude';
export const REPO = path.resolve(import.meta.dirname, '..');
export const WEB = path.join(REPO, 'web');
// One folder per repo: index.json (id counters), projects/<proj>.json (name, folders, project layout), workflows/<wf>.json (metadata, no chat text), logs/<agent>.jsonl,
// images/<sha256>.<ext> (images you attached; chat items refer to them by file name), trash/.
export const HOME = path.join(process.env.FLOSS_HOME || path.join(os.homedir(), '.floss'), REPO.replace(/[^a-zA-Z0-9]/g, '-'));
export const WF_DIR = path.join(HOME, 'workflows');
export const PROJ_DIR = path.join(HOME, 'projects');
export const LOG_DIR = path.join(HOME, 'logs');
export const TRASH = path.join(HOME, 'trash');
export const IMG_DIR = path.join(HOME, 'images');
export const NOTES_DIR = path.join(HOME, 'notes'); // notes/<workflow id>/<time>.md, written in the user's own editor
// Visual templates: a visual you liked, saved to build later pages from. Global ones are shared by every repo's workflows
// (~/.floss/templates/), a workflow's own sit under its repo folder (templates/<wf-id>/). Each is <slug>.html plus <slug>.json { name, desc, from, created }; desc says what it is for.
export const TPL_GLOBAL = path.join(process.env.FLOSS_HOME || path.join(os.homedir(), '.floss'), 'templates');
export const TPL_WF = path.join(HOME, 'templates');
// The image types and per-image size the Anthropic API accepts.
export const IMG_TYPES = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/gif': 'gif', 'image/webp': 'webp' };
export const IMG_MAX = 5 * 1024 * 1024;
export const DEFAULT_MODEL = process.env.FLOSS_MODEL || 'haiku';
export const MODELS = ['haiku', 'sonnet', 'opus'];
// Permission modes in the order Shift+Tab cycles them in Claude Code. bypassPermissions is left out: the CLI refuses it
// unless the process was started with --dangerously-skip-permissions.
export const MODES = ['default', 'acceptEdits', 'plan', 'auto'];
export const RELAY = path.join(REPO, 'mcp', 'relay.js');
// Permissions come from the user's own Claude Code settings (~/.claude/settings.json and the repo's), so agents edit
// and run commands the way a terminal session does: its defaultMode, allow/deny rules, hooks and plugins apply. What
// would prompt in a terminal comes to Floss instead (--permission-prompt-tool stdio, a can_use_tool control_request)
// and waits in the chat for Allow or Deny. "Agent" is the sub-agent tool (init calls it "Task");
// the two Floss tools come from mcp/relay.js, passed to each process with --mcp-config.
// The relay's MCP server name; agents see its tools as mcp__<name>__list_agents and mcp__<name>__send_to.
export const MCP_NAME = 'floss';
export const MCP_PREFIX = `mcp__${MCP_NAME}__`;
export const ALLOWED = `Agent,${MCP_PREFIX}list_agents,${MCP_PREFIX}send_to`;
export const BASE_ARGS = [
  '-p',
  '--input-format', 'stream-json',
  '--output-format', 'stream-json',
  '--verbose',
  '--forward-subagent-text',              // built-in sub-agents' text arrives with parent_tool_use_id
  '--replay-user-messages',               // the CLI echoes each stdin message when it reads it: where "Send now" ones land
  '--allowedTools', ALLOWED,              // these run without prompting, on top of the user's rules
  '--permission-prompt-tool', 'stdio',    // permission prompts come to us as control_requests
  '--setting-sources', 'user,project,local',
  '--strict-mcp-config',                  // only the Floss relay, no other MCP servers
  '--chrome',                             // ...plus Claude in Chrome, which -p leaves off even when /chrome enables it by default
  // Sessions are persisted (no --no-session-persistence) so "New sub-agent" can fork them.
];
// Slash commands the CLI accepts ({ name, description, argumentHint }), for the composer's autocomplete. Every process is
// asked with an `initialize` control request; the latest answer is kept in commands.json so it is there after a restart.
export const CMD_FILE = path.join(HOME, 'commands.json');
// The editor the floating panel's Edit button opens a file in: a command line where {file} is the file (added at the end when
// missing). Kept in the store's settings.json, changed from the page.
export const SETTINGS = path.join(HOME, 'settings.json');
export const logPath = (id) => path.join(LOG_DIR, `${id}.jsonl`);
