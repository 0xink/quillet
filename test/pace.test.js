import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createPacer } from '../js/pace.js';

const drawnPerSecond = (screen, cap) => {
  const pace = createPacer();
  let drawn = 0;
  for (let i = 0; i < screen * 10; i++) drawn += pace((i * 1000) / screen, cap);
  return drawn / 10;
};

test('the cap holds on screens of different speeds', () => {
  for (const screen of [60, 75, 144, 240]) {
    for (const cap of [30, 60])
      assert.ok(Math.abs(drawnPerSecond(screen, cap) - cap) <= 1, `${cap} on ${screen}`);
  }
});

test('no limit draws every frame, and a cap never speeds a slow screen up', () => {
  assert.equal(drawnPerSecond(144, 0), 144);
  assert.equal(drawnPerSecond(48, 60), 48);
});
