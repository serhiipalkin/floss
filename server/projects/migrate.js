// One-time step for workflows saved before projects existed: each gets a project of its own, named like it, with its folders copied as they are.
// Oldest workflow first, so project ids follow workflow age. upload: the page may send this project its first workflow's layout once.
import { projects, workflows, nextSeq } from '../store/state.js';
import { save, saveProject } from '../store/persist.js';

export function migrateProjects() {
  const byAge = (a, b) => (a.created || 0) - (b.created || 0) || a.id.localeCompare(b.id, undefined, { numeric: true });
  for (const w of Object.values(workflows).sort(byAge)) {
    if (Object.hasOwn(projects, w.project)) continue;
    const p = { id: `proj-${nextSeq('proj')}`, name: w.name, dirs: [...(w.dirs || [])], layout: null, created: Date.now(), upload: true };
    projects[p.id] = p;
    w.project = p.id;
    saveProject(p.id); save(w.id);
  }
}
