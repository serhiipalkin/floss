// Where an arrow key goes among boxes on screen. Pure: no imports, no DOM, so node can test it.
// Arrow keys in a dialog of cards: the index of the box nearest to from in direction dir ('left' | 'right' | 'up' | 'down'), or -1.
// Boxes are { x, y, w, h }. A box counts when it lies past from's edge in that direction, or (a marked chat in its card) one holds the
// other and its center is that way; the nearest center wins, sideways distance counting twice.
export function nearest(from, boxes, dir) {
  const c = (b) => [b.x + b.w / 2, b.y + b.h / 2], [fx, fy] = c(from), h = dir === 'left' || dir === 'right', s = dir === 'left' || dir === 'up' ? -1 : 1;
  const holds = (a, b) => a.x <= b.x && a.y <= b.y && a.x + a.w >= b.x + b.w && a.y + a.h >= b.y + b.h;
  const past = (b) => ({ left: b.x + b.w <= from.x + 1, right: b.x >= from.x + from.w - 1, up: b.y + b.h <= from.y + 1, down: b.y >= from.y + from.h - 1 })[dir];
  let best = -1, bestD = Infinity;
  boxes.forEach((b, i) => {
    const [x, y] = c(b), along = s * (h ? x - fx : y - fy), side = Math.abs(h ? y - fy : x - fx);
    if (along <= 1 || !(past(b) || holds(b, from) || holds(from, b))) return;
    const d = along + 2 * side;
    if (d < bestD) { best = i; bestD = d; }
  });
  return best;
}
