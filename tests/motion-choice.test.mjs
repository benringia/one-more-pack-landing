// The Motion switch's rules: when the page moves less, and what pressing the switch stores.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { STORAGE_KEY, isReduced, nextChoice } from '../js/motion-choice.js';

test('the stored choice lives under the key the boot script reads', () => {
  assert.equal(STORAGE_KEY, 'omp-motion');
});

test('with no choice the page follows the system setting', () => {
  assert.equal(isReduced('', false), false);
  assert.equal(isReduced('', true), true);
});

test('a stored choice wins over the system setting', () => {
  assert.equal(isReduced('reduce', false), true);
  assert.equal(isReduced('full', true), false);
});

test('an unknown choice is ignored', () => {
  assert.equal(isReduced('fast', true), true);
  assert.equal(isReduced(undefined, false), false);
});

test('pressing the switch reduces motion, pressing again goes back to the system setting', () => {
  assert.equal(nextChoice('', false), 'reduce');
  assert.equal(nextChoice('reduce', false), '');
});

test('on a system that reduces motion, releasing the switch stores full motion', () => {
  assert.equal(nextChoice('', true), 'full');
  assert.equal(nextChoice('full', true), 'reduce');
  assert.equal(nextChoice('reduce', true), 'full');
});

test('every press flips whether the page moves less', () => {
  for (const system of [false, true]) {
    for (const choice of ['', 'reduce', 'full']) {
      assert.equal(isReduced(nextChoice(choice, system), system), !isReduced(choice, system), `${choice} on ${system}`);
    }
  }
});
