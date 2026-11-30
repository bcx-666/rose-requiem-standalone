const { test } = require('node:test');
const assert = require('node:assert/strict');
const { DeskTimeline, paperPoint, turnedPoint, clockAngles, IDLE_MS, TURN_MS, CYCLE_MS } = require('../study/desk-motion.js');

test('the book pauses offscreen, under reduced motion, and across long clock gaps', () => {
  const timeline = new DeskTimeline();
  timeline.update(0, true); timeline.update(50, true);
  const elapsed = timeline.elapsed;
  timeline.update(100, false); timeline.update(15000, false); timeline.update(16000, true);
  assert.equal(timeline.elapsed, elapsed);
  timeline.update(16050, true); assert.equal(timeline.elapsed, elapsed + 50);
  timeline.update(26050, true); assert.equal(timeline.elapsed, elapsed + 50);
});

test('the page spends more time resting than turning and returns to a quiet state', () => {
  const timeline = new DeskTimeline();
  assert.ok(IDLE_MS > TURN_MS);
  timeline.elapsed = IDLE_MS + TURN_MS / 2;
  assert.equal(timeline.sample().active, true);
  assert.equal(timeline.sample().turn, .5);
  assert.equal(timeline.sample().opacity, 1);
  timeline.elapsed = CYCLE_MS;
  assert.equal(timeline.sample().active, false);
  assert.equal(timeline.sample().opacity, 0);
});

test('every spine vertex stays anchored through the entire page turn', () => {
  for (let step = 0; step <= 100; step++) for (let row = 0; row <= 18; row++) {
    const v = row / 18, actual = turnedPoint(0, v, step / 100);
    assert.deepEqual(actual.slice(0, 2), paperPoint(0, v));
  }
});

test('a full turn starts on the right spread and lands on the left without leaving the scene', () => {
  for (let col = 0; col <= 32; col++) for (let row = 0; row <= 18; row++) {
    const u = col / 32, v = row / 18;
    assert.deepEqual(turnedPoint(u, v, 0).slice(0, 2), paperPoint(u, v));
    const end = turnedPoint(u, v, 1), left = paperPoint(u, v, true);
    assert.ok(Math.abs(end[0] - left[0]) < 1e-8 && Math.abs(end[1] - left[1]) < 1e-8);
    for (let step = 0; step <= 20; step++) {
      const point = turnedPoint(u, v, step / 20);
      assert.ok(point.every(Number.isFinite));
      assert.ok(point[0] > 1700 && point[0] < 3500 && point[1] > 700 && point[1] < 1650);
    }
  }
});

test('all clock hands advance from actual time and wrap naturally at midnight', () => {
  const before = clockAngles(23, 59, 59, 500), after = clockAngles(0, 0, 0, 0);
  assert.ok(before.hour > 359.99 && before.minute > 359.9 && before.second > 356);
  assert.deepEqual(after, { hour: 0, minute: 0, second: 0 });
  assert.equal(clockAngles(3, 15, 30, 500).second, 183);
  assert.equal(clockAngles(3, 15, 30, 500, true).second, 180);
});
