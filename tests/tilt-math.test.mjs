// How far a card turns for the pointer's place on it (GSAP rotationX / rotationY, in degrees). CSS turns the top
// away for a positive rotateX and the right edge away for a positive rotateY, so a face turning toward the pointer
// has positive values toward the top and the right.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { tiltFor } from '../js/tilt-math.js';

const box = { width: 200, height: 300 };

test('a pointer at the middle leaves the card flat', () => {
  assert.deepEqual(tiltFor({ ...box, x: 100, y: 150 }), { rotationX: 0, rotationY: 0 });
});

test('the face turns toward the pointer: at the top-right corner, the top and the right edge dip away', () => {
  assert.deepEqual(tiltFor({ ...box, x: 200, y: 0 }), { rotationX: 8, rotationY: 8 });
});

test('at the bottom-left corner it turns the other way', () => {
  assert.deepEqual(tiltFor({ ...box, x: 0, y: 300 }), { rotationX: -8, rotationY: -8 });
});

test('the turn grows evenly from the middle to the edge, up to max', () => {
  assert.deepEqual(tiltFor({ ...box, x: 150, y: 150 }, 4), { rotationX: 0, rotationY: 2 });
  assert.deepEqual(tiltFor({ ...box, x: 100, y: 75 }, 4), { rotationX: 2, rotationY: 0 });
});

test('past the edges it keeps the edge tilt', () => {
  assert.deepEqual(tiltFor({ ...box, x: 500, y: -200 }), { rotationX: 8, rotationY: 8 });
});

test('a box with no size does not turn', () => {
  assert.deepEqual(tiltFor({ x: 10, y: 10, width: 0, height: 300 }), { rotationX: 0, rotationY: 0 });
});
