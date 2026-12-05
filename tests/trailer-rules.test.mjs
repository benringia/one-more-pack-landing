import { test } from 'node:test';
import assert from 'node:assert/strict';
import { autoplays, toggleLabel } from '../js/trailer-rules.js';

const moving = { held: false, reduced: false };

test('the trailer plays by itself once half of it is on screen', () => {
  assert.equal(autoplays({ ...moving, ratio: 0.5 }), true);
  assert.equal(autoplays({ ...moving, ratio: 1 }), true);
  assert.equal(autoplays({ ...moving, ratio: 0.49 }), false);
  assert.equal(autoplays({ ...moving, ratio: 0 }), false);
});

test('a visitor who paused it keeps it paused', () => {
  assert.equal(autoplays({ ...moving, ratio: 1, held: true }), false);
});

test('reduced motion never starts it', () => {
  assert.equal(autoplays({ ...moving, ratio: 1, reduced: true }), false);
});

test('the toggle names what pressing it does', () => {
  assert.equal(toggleLabel(true), 'Play the trailer');
  assert.equal(toggleLabel(false), 'Pause the trailer');
});
