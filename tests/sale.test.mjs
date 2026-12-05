// Selling the pulled card in the story: its price, the shop's cash before and after, and the cash counter's columns.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CARDS } from '../js/cards.js';
import { START_CASH, rollColumns, saleOf } from '../js/sale.js';

const pull = (name, foil = false) => ({ card: CARDS.find((card) => card.name === name), foil, slot: 5 });
const paths = (plan) => plan.columns.map((column) => column.join(''));

test('the shop starts the story with $24.00', () => {
  assert.equal(START_CASH, 24);
  assert.equal(saleOf(pull('Cindercub')).cashFrom, '$24.00');
});

test('nothing pulled yet: the case holds Solarion at $90.00', () => {
  const sale = saleOf(null);
  assert.equal(sale.pull.card.name, 'Solarion');
  assert.equal(sale.pull.foil, false);
  assert.deepEqual([sale.price, sale.cashFrom, sale.cashTo], ['$90.00', '$24.00', '$114.00']);
});

test('a Common sells for cents', () => {
  assert.deepEqual([saleOf(pull('Ashbeak')).price, saleOf(pull('Ashbeak')).cashTo], ['$0.10', '$24.10']);
});

test('a foil sells for 3x, rounded to the cent', () => {
  // 0.15 x 3 is 0.44999999999999996 in floating point
  assert.deepEqual([saleOf(pull('Fizzlebug', true)).price, saleOf(pull('Fizzlebug', true)).cashTo], ['$0.45', '$24.45']);
  assert.deepEqual([saleOf(pull('Voidmaw', true)).price, saleOf(pull('Voidmaw', true)).cashTo], ['$450.00', '$474.00']);
});

test('a digit rolls up through the digits between its old and new value', () => {
  const plan = rollColumns('$24.00', '$24.20');
  assert.equal(plan.prefix, '$');
  assert.deepEqual(paths(plan), ['2', '4', '.', '012', '0']);
  assert.equal(plan.added, 0);
});

test('rolling past 9 goes on from 0, the way an odometer counts', () => {
  assert.deepEqual(paths(rollColumns('$24.00', '$114.00')).slice(1), ['2345678901', '4', '.', '0', '0']);
});

test('a digit the new value adds rolls in from an empty slot, and says how many were added', () => {
  const plan = rollColumns('$24.00', '$114.00');
  assert.deepEqual(plan.columns[0], ['', '1']);
  assert.equal(plan.added, 1);
});

test('the same value rolls nothing', () => {
  const plan = rollColumns('$114.00', '$114.00');
  assert.ok(plan.columns.every((column) => column.length === 1));
  assert.equal(plan.added, 0);
});

test('a separator the new value adds comes in like a digit; the decimal point stays put', () => {
  const plan = rollColumns('$999.00', '$1,023.00');
  assert.deepEqual(paths(plan), ['1', ',', '90', '9012', '90123', '.', '0', '0']);
  assert.deepEqual(plan.columns.slice(0, 2), [['', '1'], ['', ',']]);
  assert.equal(plan.added, 2);
});
