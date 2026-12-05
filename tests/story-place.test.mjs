import { test } from 'node:test';
import assert from 'node:assert/strict';
import { beatAtMiddle, nearestBeat, shareInPin } from '../js/story-place.js';

test('pinned, a scroll position inside the pin is a share of its length', () => {
  assert.equal(shareInPin(2650, { start: 1180, end: 4720 }), 0.4152542372881356);
  assert.equal(shareInPin(1180, { start: 1180, end: 4720 }), 0);
  assert.equal(shareInPin(4720, { start: 1180, end: 4720 }), 1);
});

test('pinned, no share outside the pin, or before the pin is measured', () => {
  assert.equal(shareInPin(1000, { start: 1180, end: 4720 }), null);
  assert.equal(shareInPin(5000, { start: 1180, end: 4720 }), null);
  assert.equal(shareInPin(0, { start: 0, end: 0 }), null);
  assert.equal(shareInPin(500, null), null);
});

// Where the three beats rest in the pinned scrub (sell, summon, bosses), as story.js builds them
const points = [0.306, 0.659, 0.908];

test('pinned, the beat showing is the one whose resting point is nearest', () => {
  assert.equal(nearestBeat(points, 0.659), 1);
  assert.equal(nearestBeat(points, 0.7), 1);
  assert.equal(nearestBeat(points, 0.3), 0);
  assert.equal(nearestBeat(points, 0.95), 2);
});

test('pinned, the two ends of the pin belong to the first and the last beat', () => {
  assert.equal(nearestBeat(points, 0), 0);
  assert.equal(nearestBeat(points, 1), 2);
});

// Stacked, measured from the top of the screen: the story's box and each beat's top
const middle = 280;

test('stacked, the reader is at the last beat that starts at or above the middle of the screen', () => {
  assert.equal(beatAtMiddle({ top: -1000, bottom: 1500 }, [-469, 0, 468], middle), 1);
  assert.equal(beatAtMiddle({ top: -1000, bottom: 1500 }, [-469, 280, 748], middle), 1);
  assert.equal(beatAtMiddle({ top: -2000, bottom: 400 }, [-1700, -1231, -763], middle), 2);
});

test('stacked, a story across the middle before its first beat starts is at the first beat', () => {
  assert.equal(beatAtMiddle({ top: 200, bottom: 2600 }, [300, 900, 1500], middle), 0);
});

test('stacked, no beat when the story is not across the middle of the screen', () => {
  assert.equal(beatAtMiddle({ top: 400, bottom: 2800 }, [450, 1050, 1650], middle), null);
  assert.equal(beatAtMiddle({ top: -2400, bottom: 100 }, [-2100, -1500, -900], middle), null);
});
