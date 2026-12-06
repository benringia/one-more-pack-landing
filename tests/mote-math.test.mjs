// The floating things behind the page (lamp dust, fireflies, crystal sparkles): how each one starts, moves, comes
// back round and glows. No DOM, so Node tests it; motes.js only draws what this says.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { advanceMote, moteAlpha, spawnMote } from '../js/mote-math.js';
import { MOTES } from '../js/world-rules.js';

const bounds = { width: 1000, height: 800 };
const always = (value) => () => value;

test('the first motes start anywhere on the screen, the ones that replace a mote just below it', () => {
  const first = spawnMote(MOTES.dust, bounds, always(0.5), true);
  assert.equal(first.x, 500);
  assert.equal(first.y, 400);
  assert.equal(first.size, 10);
  assert.equal(first.color, '255,236,200');
  const next = spawnMote(MOTES.dust, bounds, always(0.5), false);
  assert.equal(next.y, 830);
});

test('scrolling down carries a mote up by the scroll times its depth', () => {
  const mote = { ...spawnMote(MOTES.dust, bounds, always(0.5), true), rise: 0, depth: 0.25, phase: 0 };
  advanceMote(mote, MOTES.dust, 0, 100, bounds, always(0.5));
  assert.equal(mote.y, 375);
  assert.equal(mote.x, 500);
});

test('a mote that leaves the top comes back below the bottom, somewhere new', () => {
  const mote = { ...spawnMote(MOTES.dust, bounds, always(0.5), true), y: -35, depth: 0.3 };
  advanceMote(mote, MOTES.dust, 0, 50, bounds, always(0.25));
  assert.equal(mote.y, 830);
  assert.equal(mote.x, 250);
});

test('scrolling back up, a mote that leaves the bottom comes back above the top', () => {
  const mote = { ...spawnMote(MOTES.dust, bounds, always(0.5), true), y: 835, depth: 0.3 };
  advanceMote(mote, MOTES.dust, 0, -50, bounds, always(0.25));
  assert.equal(mote.y, -30);
});

test('sideways a mote wraps round', () => {
  const mote = { ...spawnMote(MOTES.dust, bounds, always(0.5), true), x: -41, depth: 0 };
  advanceMote(mote, MOTES.dust, 0, 0, bounds, always(0.5));
  assert.equal(mote.x, 1039);
});

test('a firefly wanders: it moves with no scroll at all', () => {
  const fly = spawnMote(MOTES.fireflies, bounds, always(0.5), true);
  let calls = 0;
  const random = () => [0.9, 0.1][calls++ % 2];
  advanceMote(fly, MOTES.fireflies, 0.5, 0, bounds, random);
  assert.notEqual(fly.x, 500);
});

test('brightness: nothing with its kind off, never over 1, and a firefly dark between blinks', () => {
  const mote = spawnMote(MOTES.dust, bounds, always(0.5), true);
  assert.equal(moteAlpha(mote, MOTES.dust, 0), 0);
  for (let phase = 0; phase < 7; phase += 0.1) {
    assert.ok(moteAlpha({ ...mote, phase, depth: 0.55 }, MOTES.dust, 1) <= 1);
  }
  const fly = { ...spawnMote(MOTES.fireflies, bounds, always(0.5), true), phase: 0 };
  assert.equal(moteAlpha(fly, MOTES.fireflies, 1), 0);
});
