import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createQuality, createTicks } from '../js/timing.js';
import { createPacer } from '../js/pace.js';

const FRAME = 1000 / 60;
const send = (quality, frames, gap) => {
  for (let i = 0; i < frames; i++) quality.frame(gap, FRAME);
};
/** How many frames of this length it takes for the resolution to change. */
const framesUntilChange = (quality, gap) => {
  const before = quality.share();
  for (let frames = 1; frames < 100000; frames++) {
    quality.frame(gap, FRAME);
    if (quality.share() !== before) return frames;
  }
  return Infinity;
};

test('the simulation runs 60 ticks a second on any screen', () => {
  for (const screen of [30, 60, 75, 144]) {
    const ticks = createTicks();
    let total = 0;
    for (let i = 0; i < screen * 10; i++) {
      ticks.pass(1000 / screen);
      total += ticks.take();
    }
    assert.ok(Math.abs(total - 600) <= 2, `${total} ticks on ${screen} Hz`);
  }
});

test('a frame that comes a hair early still gets its tick', () => {
  const ticks = createTicks();
  ticks.pass(16.2);
  assert.equal(ticks.take(), 1);
  assert.equal(ticks.take(), 0);
});

test('a stall is followed by four ticks at most', () => {
  const ticks = createTicks();
  ticks.pass(5000);
  assert.equal(ticks.take(), 4);
  assert.equal(ticks.take(), 0);
});

test('frames that keep coming late lower the resolution step by step, to half at most', () => {
  const quality = createQuality();
  send(quality, 20, 33);
  assert.equal(quality.share(), 1);
  send(quality, 1, 33);
  assert.equal(quality.share(), 0.8);
  send(quality, 1000, 33);
  assert.equal(quality.share(), 0.5);
});

test('a few late frames, or the gap of a hidden tab, change nothing', () => {
  const quality = createQuality();
  for (let i = 0; i < 50; i++) {
    send(quality, 1, 33);
    send(quality, 1, FRAME);
  }
  send(quality, 50, 1000);
  assert.equal(quality.share(), 1);
});

test('full resolution comes back once frames are on time', () => {
  const quality = createQuality();
  send(quality, 1000, 33);
  assert.equal(quality.share(), 0.5);
  send(quality, 60, FRAME);
  assert.equal(quality.share(), 0.5, 'not straight away');
  send(quality, 600, FRAME);
  assert.equal(quality.share(), 1);
});

test('full resolution comes back on a 75 Hz screen capped at 60 fps', () => {
  const quality = createQuality();
  send(quality, 1000, 33);
  const pace = createPacer();
  let last = 0;
  let lateFrames = 0;
  for (let i = 1; i < 75 * 60; i++) {
    const now = (i * 1000) / 75;
    if (!pace(now, 60)) continue;
    if (now - last > FRAME * 1.35) lateFrames++;
    quality.frame(now - last, FRAME);
    last = now;
  }
  assert.ok(lateFrames > 100, 'this screen has late frames all along');
  assert.equal(quality.share(), 1);
});

test('a resolution that proved too high is tried less and less often', () => {
  const quality = createQuality();
  const waits = [];
  for (let i = 0; i < 4; i++) {
    framesUntilChange(quality, 33);
    waits.push(framesUntilChange(quality, FRAME));
  }
  assert.deepEqual(waits, [120, 240, 480, 960]);
  // once full resolution has held, an unrelated stall is forgiven quickly again
  send(quality, 2000, FRAME);
  framesUntilChange(quality, 33);
  assert.equal(framesUntilChange(quality, FRAME), 120);
});

test('a new program starts again at full resolution', () => {
  const quality = createQuality();
  send(quality, 1000, 33);
  quality.reset();
  assert.equal(quality.share(), 1);
  send(quality, 20, 33);
  assert.equal(quality.share(), 1);
});
