import { scanChanges } from './changes/changes.js';
import { emit } from './http/sse.js';
import { scanRepos } from './repos/repos.js';
import { scan } from './store/state.js';
import { tplRefresh } from './templates/templates.js';
import { scanDocs, scanVisuals, writers } from './visuals/visuals.js';

export function pollFiles() {
  const by = writers(), v = scanVisuals(by), d = scanDocs(by), r = scanRepos(), ch = scanChanges();
  if (JSON.stringify(r) !== JSON.stringify(scan.repos)) emit({ t: 'repos', repos: (scan.repos = r) });
  if (JSON.stringify(ch) !== JSON.stringify(scan.changes)) emit({ t: 'changes', changes: (scan.changes = ch) });
  if (JSON.stringify(v) !== JSON.stringify(scan.visuals)) emit({ t: 'visuals', visuals: (scan.visuals = v) });
  if (JSON.stringify(d) !== JSON.stringify(scan.docs)) emit({ t: 'docs', docs: (scan.docs = d) });
  tplRefresh();
}
