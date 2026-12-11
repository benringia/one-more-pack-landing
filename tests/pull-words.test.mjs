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

// The close-up of a pulled card (inspect.js): what it is, its number in the set and what it sells for in the game
import { cardFacts, lookLabel, sideWords } from '../js/pull-words.js';

test("a close-up names the card's rarity and element by the names players read, and its number", () => {
  assert.deepEqual(cardFacts(pull('Solarion')), {
    name: 'Solarion',
    facts: 'A Legendary Fire card, number 29 of 37.',
    worth: 'Sells for $90.00 in the game.',
  });
  assert.equal(cardFacts(pull('Infernox')).facts, 'An Epic Fire card, number 25 of 37.');
  assert.equal(cardFacts(pull('Duskstalker')).facts, 'A Very Rare Dark card, number 35 of 37.');
});

test('a foil close-up says so, and sells for 3x', () => {
  const { name, worth } = cardFacts(pull('Zappit', true));
  assert.equal(name, 'Foil Zappit');
  assert.equal(worth, 'Foil: sells for $0.60 in the game.');
});

// The button over each card in the row says what it opens, and whether the card is new to the visitor's collection
test('a card button names the card, foil or not', () => {
  assert.equal(lookLabel(pull('Solarion', false), false), 'Look at Solarion');
  assert.equal(lookLabel(pull('Zappit', true), false), 'Look at foil Zappit');
});

test('a card found for the first time is your new one', () => {
  assert.equal(lookLabel(pull('Solarion', false), true), 'Look at your new Solarion');
  assert.equal(lookLabel(pull('Zappit', true), true), 'Look at your new foil Zappit');
});

// Turned over, the close-up says which side shows (read out, not shown)
test('the side showing, in words', () => {
  assert.equal(sideWords('front'), 'Showing its front.');
  assert.equal(sideWords('back'), 'Showing its back.');
});
