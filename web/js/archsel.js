// The Select… dialog's order for archived workflows: by name (numbers in number order), created or modified (modOf), dir 1 up, -1 down.
// Pure, so the tests can load it; ties keep the order given.
const KEY = { name: (w) => w.name || '', created: (w) => w.created || 0 };
export function archSorted(list, by, dir, modOf) {
  const key = by === 'modified' ? modOf : KEY[by];
  const cmp = by === 'name' ? (a, b) => a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' }) : (a, b) => a - b;
  return list.map((w) => [w, key(w)]).sort((a, b) => dir * cmp(a[1], b[1])).map(([w]) => w);
}
