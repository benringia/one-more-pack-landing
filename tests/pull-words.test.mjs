// The line that tells the visitor what they pulled (read out by screen readers).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CARDS } from '../js/cards.js';
import { resultLine } from '../js/pull-words.js';

const pull = (name, foil = false) => ({ card: CARDS.find((card) => card.name === name), foil, slot: 5 });

test('the result names the card and its rarity', () => {
  assert.equal(resultLine(pull('Blazehound')), 'You pulled Blazehound, a Rare.');
  assert.equal(resultLine(pull('Emberwing')), 'You pulled Emberwing, a Very Rare.');
});

test('an Epic takes "an"', () => {
  assert.equal(resultLine(pull('Infernox')), 'You pulled Infernox, an Epic.');
});

test('a Legendary is the 1-in-100 card', () => {
  assert.equal(resultLine(pull('Solarion')), "You pulled Solarion, a Legendary. It's the 1-in-100 card.");
});

test('a foil says it is worth 3x, after the Legendary line', () => {
  assert.equal(resultLine(pull('Reefray', true)), 'You pulled Reefray, a Rare. Foil, worth 3x.');
  assert.equal(resultLine(pull('Voidmaw', true)), "You pulled Voidmaw, a Legendary. It's the 1-in-100 card. Foil, worth 3x.");
});

test('every card reads with the right article', () => {
  for (const card of CARDS) {
    assert.match(resultLine({ card, foil: false, slot: 5 }), card.rarity === 'Epic' ? / an Epic\./ : / a [A-Z]/);
  }
});
