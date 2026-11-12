import { test } from 'node:test';
import assert from 'node:assert/strict';
import { nearest } from '../../web/js/nearest.js';

test('nearest picks the closest box in the direction, preferring the same row or column', () => {
  const box = (x, y) => ({ x, y, w: 100, h: 50 });
  const grid = [box(0, 0), box(120, 0), box(240, 0), box(0, 70), box(120, 70), box(240, 200)];
  assert.equal(nearest(grid[0], grid, 'right'), 1);
  assert.equal(nearest(grid[1], grid, 'left'), 0);
  assert.equal(nearest(grid[1], grid, 'down'), 4);
  assert.equal(nearest(grid[4], grid, 'up'), 1);
  assert.equal(nearest(grid[4], grid, 'right'), 2); // up a row beats far down
  assert.equal(nearest(grid[0], grid, 'left'), -1);
  assert.equal(nearest(grid[5], grid, 'down'), -1);
  const col = [box(0, 0), box(0, 100), { x: 0, y: -60, w: 40, h: 20 }]; // one column, a tab up and to the left
  assert.equal(nearest(col[1], col, 'left'), -1);
  const card = { x: 0, y: 0, w: 100, h: 80 }, chat = { x: 10, y: 50, w: 80, h: 16 }, below = box(0, 100);
  assert.equal(nearest(card, [card, chat, below], 'down'), 1);
  assert.equal(nearest(chat, [card, chat, below], 'up'), 0);
  assert.equal(nearest(chat, [card, chat, below], 'down'), 2);
});
