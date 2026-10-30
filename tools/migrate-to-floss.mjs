// One-time move from Lookout to Floss. Run it from a plain terminal with no Lookout server and no claude session in the repo:
//   node tools/migrate-to-floss.mjs --dry-run     # print every action, change nothing
//   node tools/migrate-to-floss.mjs               # do it
// It backs up everything it touches first (~/.floss-migration-backup-<time>/), then:
//   ~/.lookout/<old repo slug>/ -> ~/.floss/<new repo slug>/ (the rest of ~/.lookout, e.g. templates/, moves to ~/.floss/ as is);
//   rewrites the old repo path (and ~/projects/lookout) to the new one and mcp__lookout__ to mcp__floss__ in the store's JSON and logs
//   (trash included), in Claude Code's transcripts for the repo and in ~/.claude/history.jsonl; moves ~/.claude/projects/<old slug>*;
//   copies the repo's ~/.claude.json project entry to the new path and updates githubRepoPaths; renames the repo folder.
// A second run finds nothing to do. Built-ins only.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const DRY = process.argv.includes('--dry-run');
const HOME = path.resolve(arg('--home', os.homedir()));
const OLD = path.resolve(arg('--repo', path.join(HOME, 'projects', 'lookout')));
const NEW = path.resolve(arg('--new-repo', path.join(path.dirname(OLD), 'floss')));
const PORT = +arg('--port', 3100);
const slug = (p) => p.replace(/[^a-zA-Z0-9]/g, '-');
const OLD_SLUG = slug(OLD), NEW_SLUG = slug(NEW);
const tilde = (p) => (p.startsWith(HOME + '/') ? '~' + p.slice(HOME.length) : null);
const LOOKOUT = path.join(HOME, '.lookout'), FLOSS = path.join(HOME, '.floss');
const PROJECTS = path.join(HOME, '.claude', 'projects'), HISTORY = path.join(HOME, '.claude', 'history.jsonl'), CLAUDE_JSON = path.join(HOME, '.claude.json');

const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
// A path counts only as a whole path: followed by /, a quote, a backslash (JSON escapes), whitespace or the end.
const END = '(?=$|[/"\'\\\\\\s])';
const RULES = [
  [new RegExp(esc(OLD) + END, 'g'), NEW],
  ...(tilde(OLD) ? [[new RegExp(esc(tilde(OLD)) + END, 'g'), tilde(NEW)]] : []),
  [/mcp__lookout__/g, 'mcp__floss__'],
];
const rewrite = (s) => { let n = 0; for (const [re, to] of RULES) s = s.replace(re, () => (n++, to)); return [s, n]; };
const exists = (p) => fs.existsSync(p);
const say = (s) => console.log((DRY ? '[dry run] ' : '') + s);
const files = (dir, re) => { const out = []; const walk = (d) => { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, e.name); if (e.isDirectory()) walk(p); else if (re.test(e.name)) out.push(p); } }; if (exists(dir)) walk(dir); return out; };
function writeAtomic(file, text) { const tmp = `${file}.${process.pid}.tmp`; fs.writeFileSync(tmp, text); fs.renameSync(tmp, file); }
function rewriteFile(file) {
  const [text, n] = rewrite(fs.readFileSync(file, 'utf8'));
  if (!n) return;
  say(`${path.relative(HOME, file)}: ${n} replacements`);
  if (!DRY) writeAtomic(file, text);
}
// Claude Code names a project folder after its cwd with / and - alike, so <old slug>-x is either a folder inside the repo or a sibling
// (lookout-x); only its transcripts' cwd tells which.
const cwdOf = (dir) => { for (const f of files(dir, /\.jsonl$/)) for (const l of fs.readFileSync(f, 'utf8').split('\n')) { try { const c = JSON.parse(l).cwd; if (c) return c; } catch {} } return null; };
const inRepo = (p) => p === OLD || (p || '').startsWith(OLD + '/');
const oldProjects = () => (exists(PROJECTS) ? fs.readdirSync(PROJECTS).filter((d) => d === OLD_SLUG || (d.startsWith(OLD_SLUG + '-') && inRepo(cwdOf(path.join(PROJECTS, d))))) : []);
const historyHits = () => (exists(HISTORY) ? rewrite(fs.readFileSync(HISTORY, 'utf8'))[1] : 0);
const claudeJson = () => { try { return JSON.parse(fs.readFileSync(CLAUDE_JSON, 'utf8')); } catch { return null; } };
const claudeJsonStale = (j) => j && ((j.projects && j.projects[OLD] && !j.projects[NEW]) || Object.values(j.githubRepoPaths || {}).some((l) => Array.isArray(l) && l.includes(OLD)));

// ---- nothing left to move?
if (!exists(LOOKOUT) && !exists(OLD) && !oldProjects().length && !historyHits() && !claudeJsonStale(claudeJson())) { console.log('Nothing to do: already on Floss.'); process.exit(0); }

// ---- refuse while anything could write the old places back
function refuse(why) { if (DRY) return console.log(`[dry run] the real run would stop here: ${why}`); console.error(`Not migrating: ${why}`); process.exit(1); }
try { if (execFileSync('lsof', ['-t', '-nP', `-iTCP:${PORT}`, '-sTCP:LISTEN'], { encoding: 'utf8' }).trim()) refuse(`a server listens on port ${PORT}; stop Lookout first.`); } catch {}
try {
  const cwds = execFileSync('lsof', ['-a', '-d', 'cwd', '-c', 'claude', '-Fn'], { encoding: 'utf8' }).split('\n').filter((l) => l.startsWith('n')).map((l) => l.slice(1));
  if (cwds.some((d) => d === OLD || d.startsWith(OLD + '/'))) refuse(`a claude process runs in ${OLD}; close every Claude Code session there (and its agents) first.`);
} catch {}
try {
  const wts = execFileSync('git', ['-C', OLD, 'worktree', 'list', '--porcelain'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).split('\n').filter((l) => l.startsWith('worktree ')).map((l) => l.slice(9)).filter((p) => p !== OLD);
  if (wts.length) refuse(`the repo has linked worktrees, which break when its folder moves; remove them first:\n${wts.map((w) => `  git worktree remove ${w}`).join('\n')}`);
} catch {}
if (exists(OLD) && exists(NEW)) refuse(`${NEW} already exists.`);
if (exists(path.join(FLOSS, NEW_SLUG)) && exists(path.join(LOOKOUT, OLD_SLUG))) refuse(`${path.join(FLOSS, NEW_SLUG)} already exists.`);
for (const d of oldProjects()) if (exists(path.join(PROJECTS, NEW_SLUG + d.slice(OLD_SLUG.length)))) refuse(`${path.join(PROJECTS, NEW_SLUG + d.slice(OLD_SLUG.length))} already exists.`);

// ---- 1. backup, once
const BACKUP = path.join(HOME, `.floss-migration-backup-${new Date().toISOString().replace(/[:.]/g, '-')}`);
say(`back up to ${BACKUP}`);
if (!DRY) {
  const copy = (from, rel) => { if (exists(from)) fs.cpSync(from, path.join(BACKUP, rel), { recursive: true }); };
  copy(LOOKOUT, '.lookout');
  for (const d of oldProjects()) copy(path.join(PROJECTS, d), path.join('.claude', 'projects', d));
  copy(HISTORY, path.join('.claude', 'history.jsonl'));
  copy(CLAUDE_JSON, '.claude.json');
}

// ---- 2. rewrite the store, then move it
for (const f of files(LOOKOUT, /\.(json|jsonl)$/)) rewriteFile(f);
if (exists(LOOKOUT)) {
  for (const name of fs.readdirSync(LOOKOUT)) {
    const to = path.join(FLOSS, name === OLD_SLUG ? NEW_SLUG : name);
    if (exists(to)) { say(`skip ${path.join(LOOKOUT, name)}: ${to} exists`); continue; }
    say(`move ${path.join(LOOKOUT, name)} -> ${to}`);
    if (!DRY) { fs.mkdirSync(FLOSS, { recursive: true }); fs.renameSync(path.join(LOOKOUT, name), to); }
  }
  if (!DRY && !fs.readdirSync(LOOKOUT).length) fs.rmdirSync(LOOKOUT);
}

// ---- 3. Claude Code: the repo's transcripts and memory, and the prompt history
for (const d of oldProjects()) {
  for (const f of files(path.join(PROJECTS, d), /\.jsonl$/)) rewriteFile(f);
  const to = path.join(PROJECTS, NEW_SLUG + d.slice(OLD_SLUG.length));
  say(`move ${path.join(PROJECTS, d)} -> ${to}`);
  if (!DRY) fs.renameSync(path.join(PROJECTS, d), to);
}
if (exists(HISTORY)) rewriteFile(HISTORY);

// ---- 4. ~/.claude.json: the project entry (trust, settings) and the GitHub repo's path
const j = claudeJson();
if (claudeJsonStale(j)) {
  if (j.projects && j.projects[OLD] && !j.projects[NEW]) { say(`~/.claude.json: copy projects["${OLD}"] to projects["${NEW}"]`); j.projects[NEW] = j.projects[OLD]; }
  for (const [k, l] of Object.entries(j.githubRepoPaths || {})) if (Array.isArray(l) && l.includes(OLD)) { say(`~/.claude.json: githubRepoPaths["${k}"] -> ${NEW}`); j.githubRepoPaths[k] = l.map((p) => (p === OLD ? NEW : p)); }
  if (!DRY) {
    writeAtomic(CLAUDE_JSON, JSON.stringify(j, null, 2));
    if (claudeJsonStale(claudeJson())) { console.error('~/.claude.json changed under us (a Claude Code session wrote it); run the migration again.'); process.exit(1); }
  }
}

// ---- 5. settings that still name the old tools or path: reported, not edited
for (const f of [path.join(HOME, '.claude', 'settings.json'), path.join(HOME, '.claude', 'settings.local.json'), path.join(OLD, '.claude', 'settings.json'), path.join(OLD, '.claude', 'settings.local.json')]) {
  if (exists(f) && rewrite(fs.readFileSync(f, 'utf8'))[1]) console.log(`Check ${f}: it mentions mcp__lookout__ or ${OLD}; update it by hand.`);
}

// ---- 6. the repo folder
if (exists(OLD)) { say(`move ${OLD} -> ${NEW}`); if (!DRY) fs.renameSync(OLD, NEW); }
console.log(`\nDone${DRY ? ' (dry run)' : ''}. Then, by hand:\n  gh repo rename floss            # in ${NEW}\n  cd ${NEW} && npm run restart`);
