// The page's eases live once, in js/eases.js: the CSS custom properties and the curves drawn on the case study must
// be the same ones GSAP registers.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { EASES } from '../js/eases.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = (path) => readFileSync(join(root, path), 'utf8');

const bezier = (curve) => `cubic-bezier(${curve.split(',').join(', ')})`;
// A cubic-bezier as SVG path data from (0,0) to (1,1); a CustomEase path is already one
const pathOf = (curve) => {
  if (curve.startsWith('M')) return curve;
  const [x1, y1, x2, y2] = curve.split(',');
  return `M0,0 C${x1},${y1} ${x2},${y2} 1,1`;
};

test('the eases: out, move, pop and the hit flip\'s ramp', () => {
  assert.deepEqual(Object.keys(EASES), ['out', 'move', 'pop', 'ramp']);
  assert.equal(EASES.out, '0.23,1,0.32,1');
  assert.equal(EASES.move, '0.77,0,0.175,1');
  assert.equal(EASES.pop, '0.34,1.45,0.64,1');
});

test('the CSS curves are the ones GSAP registers', () => {
  const css = read('css/base.css');
  for (const name of ['out', 'move', 'pop']) {
    assert.ok(css.includes(`--ease-${name}: ${bezier(EASES[name])};`), `base.css --ease-${name}`);
  }
});

test('the case study draws the curves the code uses', () => {
  const html = read('how-it-moves.html');
  const drawn = Object.fromEntries(
    [...html.matchAll(/<path\b[^>]*\bdata-ease="([a-z]+)"[^>]*\bd="([^"]+)"/g)].map((m) => [m[1], m[2]]),
  );
  assert.deepEqual(Object.keys(drawn).sort(), Object.keys(EASES).sort());
  for (const [name, curve] of Object.entries(EASES)) assert.equal(drawn[name], pathOf(curve), name);
});
