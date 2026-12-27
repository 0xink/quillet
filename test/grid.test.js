import { test } from 'node:test';
import assert from 'node:assert/strict';
import { columnsFor, overlap } from '../js/grid.js';

test('the grid has the shape of the picture, 180 rows high', () => {
  assert.equal(columnsFor(500, 500), 180);
  assert.equal(columnsFor(1600, 900), 320);
  assert.equal(columnsFor(400, 800), 90);
});

test('a resize keeps the middle of the grid in the middle', () => {
  assert.deepEqual(overlap(100, 160), { shared: 100, from: 0, to: 30 });
  assert.deepEqual(overlap(160, 100), { shared: 100, from: 30, to: 0 });
  assert.deepEqual(overlap(120, 120), { shared: 120, from: 0, to: 0 });
});
