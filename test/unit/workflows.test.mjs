import { test } from 'node:test';
import assert from 'node:assert/strict';
import { okHue, pickHue } from '../../server/workflows/workflows.js';

test('a hue is an integer in [0, 360)', () => {
  assert.equal(okHue(0), true); assert.equal(okHue(359), true);
  assert.equal(okHue(360), false); assert.equal(okHue(1.5), false); assert.equal(okHue('10'), false);
});

test('with no workflows the first hue is the default', () => {
  assert.equal(pickHue(), 195);
});
