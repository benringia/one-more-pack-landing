// The card data the page shows: element names as players read them in the game, and a picture description per card.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CARDS, ELEMENT_ORDER, elementName, rarityFromKey } from '../js/cards.js';

test('elements read as the game shows them to players (Config/ElementNames)', () => {
  assert.equal(elementName('Ember'), 'Fire');
  assert.equal(elementName('Tide'), 'Water');
  assert.equal(elementName('Bloom'), 'Nature');
  assert.equal(elementName('Volt'), 'Electric');
  assert.equal(elementName('Shade'), 'Dark');
  assert.deepEqual(ELEMENT_ORDER, ['Ember', 'Bloom', 'Tide', 'Volt', 'Shade']);
});

test('an unknown element key reads back as given', () => {
  assert.equal(elementName('Frost'), 'Frost');
});

test('every card has a short picture description that does not repeat its name', () => {
  for (const card of CARDS) {
    assert.equal(typeof card.art, 'string', `${card.name} has no description`);
    assert.ok(card.art.length >= 10 && card.art.length <= 60, `${card.name}: "${card.art}" is ${card.art.length} characters`);
    assert.match(card.art, /^(A|An) [a-z]/, `${card.name}: "${card.art}" should start "A ..." or "An ..."`);
    assert.ok(!card.art.toLowerCase().includes(card.name.toLowerCase()), `${card.name}'s description repeats its name`);
  }
});

test('every card belongs to one of the five elements', () => {
  for (const card of CARDS) assert.ok(ELEMENT_ORDER.includes(card.element), `${card.name}: ${card.element}`);
});

test('a rarity key from the address reads back as its rarity', () => {
  assert.equal(rarityFromKey('legendary'), 'Legendary');
  assert.equal(rarityFromKey('very-rare'), 'Very Rare');
  assert.equal(rarityFromKey('EPIC'), 'Epic');
});

test('an unknown rarity key is ignored', () => {
  for (const key of ['mythic', '', null, undefined, 'constructor', '__proto__']) assert.equal(rarityFromKey(key), null);
});
