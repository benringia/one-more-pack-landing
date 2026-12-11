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

// Where the light on a card or the pack sits for the pointer's place on it: GSAP xPercent / yPercent of a glare as big
// as the face, 0 at the middle, out to 50 at the edges, so the bright spot stays under the pointer
import { glareFor } from '../js/tilt-math.js';

test('the glare sits under the pointer: in the middle at the middle', () => {
  assert.deepEqual(glareFor({ ...box, x: 100, y: 150 }), { xPercent: 0, yPercent: 0 });
});

test('the glare follows the pointer to the corners', () => {
  assert.deepEqual(glareFor({ ...box, x: 200, y: 0 }), { xPercent: 50, yPercent: -50 });
  assert.deepEqual(glareFor({ ...box, x: 0, y: 300 }), { xPercent: -50, yPercent: 50 });
  assert.deepEqual(glareFor({ ...box, x: 150, y: 225 }), { xPercent: 25, yPercent: 25 });
});

test('past the edges the glare stays at the edge', () => {
  assert.deepEqual(glareFor({ ...box, x: -90, y: 900 }), { xPercent: -50, yPercent: 50 });
});

test('a box with no size keeps the glare in the middle', () => {
  assert.deepEqual(glareFor({ x: 5, y: 5, width: 200, height: 0 }), { xPercent: 0, yPercent: 0 });
});
