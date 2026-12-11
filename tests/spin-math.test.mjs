// The close-up card spins round its upright axis as it's dragged, and lands face up or face down: the nearest half
// turn to where its spin would carry it. Angles are GSAP rotationY in degrees; speeds in degrees a second.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { settleAngle, sideOf, spinSpeed, trueWidth } from '../js/spin-math.js';

test('let go still, a card lands on the nearest side', () => {
  assert.equal(settleAngle(30, 0), 0);
  assert.equal(settleAngle(100, 0), 180);
  assert.equal(settleAngle(-100, 0), -180);
  assert.equal(settleAngle(400, 0), 360);
});

test('let go spinning, it carries on for a third of a second of its speed before it lands', () => {
  assert.equal(settleAngle(30, 600), 180); // 30 + 200 = 230: nearer 180
  assert.equal(settleAngle(30, 1200), 360); // 30 + 400 = 430
  assert.equal(settleAngle(-10, -900), -360); // -10 - 300 = -310
});

test('a fling never spins it more than two turns past where it was let go', () => {
  assert.equal(settleAngle(0, 100000), 720);
  assert.equal(settleAngle(0, -100000), -720);
});

test('a bad angle or speed lands face up where it is', () => {
  assert.equal(settleAngle(Number.NaN, 0), 0);
  assert.equal(settleAngle(170, Number.NaN), 180);
});

test('the side facing the visitor: face up within a quarter turn of a whole turn', () => {
  assert.equal(sideOf(0), 'front');
  assert.equal(sideOf(80), 'front');
  assert.equal(sideOf(-80), 'front');
  assert.equal(sideOf(360), 'front');
  assert.equal(sideOf(180), 'back');
  assert.equal(sideOf(-180), 'back');
  assert.equal(sideOf(540), 'back');
  assert.equal(sideOf(275), 'front');
});

test("the drag's speed is the last tenth of a second of it", () => {
  const samples = [
    { t: 0, angle: 0 },
    { t: 500, angle: 10 },
    { t: 550, angle: 40 },
    { t: 600, angle: 70 },
  ];
  assert.equal(spinSpeed(samples), 600); // 60 degrees in 100 ms
});

test('a drag held still at the end has no speed', () => {
  assert.equal(spinSpeed([{ t: 0, angle: 0 }, { t: 300, angle: 90 }, { t: 900, angle: 90 }]), 0);
  assert.equal(spinSpeed([{ t: 10, angle: 45 }]), 0);
  assert.equal(spinSpeed([]), 0);
});

// A card in the row is turned a little: its box on screen is wider than the card. The close-up flies from the card's
// own width, worked back from the box, its height to width and its turn.
test('a card turned 0 degrees is as wide as its box', () => {
  assert.equal(trueWidth({ width: 100, ratio: 1.4, rotation: 0 }), 100);
});

test('a turned card is narrower than its box', () => {
  const turn = (10 * Math.PI) / 180;
  const box = 100 * Math.cos(turn) + 140 * Math.sin(turn); // 122.8
  assert.ok(Math.abs(trueWidth({ width: box, ratio: 1.4, rotation: 10 }) - 100) < 1e-9);
  assert.ok(Math.abs(trueWidth({ width: box, ratio: 1.4, rotation: -10 }) - 100) < 1e-9);
});

test('a card on its side is its box height wide', () => {
  assert.ok(Math.abs(trueWidth({ width: 140, ratio: 1.4, rotation: 90 }) - 100) < 1e-9);
});

test('a bad turn counts as none, and an empty box is no width', () => {
  assert.equal(trueWidth({ width: 100, ratio: 1.4, rotation: Number.NaN }), 100);
  assert.equal(trueWidth({ width: 0, ratio: 1.4, rotation: 10 }), 0);
});
