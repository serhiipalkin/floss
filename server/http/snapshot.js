import os from 'node:os';
import { DEFAULT_MODEL, HOME, MODELS, REPO } from '../config.js';
import { agents, limits, links, prefs, projects, scan, workflows } from '../store/state.js';
import { runPub, runs } from '../tasks/tasks.js';

export const snapshot = () => ({ t: 'snapshot', agents: Object.values(agents), links, workflows: Object.values(workflows), projects: Object.values(projects), visuals: scan.visuals, docs: scan.docs, repos: scan.repos, changes: scan.changes, runs: Object.values(runs).map(runPub), templates: scan.templates, notes: scan.notes, limits, repo: REPO, editor: prefs.editor, commands: prefs.commands, models: MODELS, modelList: prefs.models, defaultModel: DEFAULT_MODEL, store: HOME.replace(os.homedir(), '~'), pid: process.pid });
