// One-time step for workflows saved before projects existed: each gets a project of its own, named like it, with its folders copied as they are.
import { projects, workflows, nextSeq } from '../store/state.js';
import { save, saveProject } from '../store/persist.js';

export function migrateProjects() {
  for (const w of Object.values(workflows)) {
    if (projects[w.project]) continue;
    const p = { id: `proj-${nextSeq('proj')}`, name: w.name, dirs: [...(w.dirs || [])], layout: null, created: Date.now() };
    projects[p.id] = p;
    w.project = p.id;
    saveProject(p.id); save(w.id);
  }
}
