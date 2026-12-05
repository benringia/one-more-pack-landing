// The set's element filter: which cards each button shows, and the line that says how many
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CARDS, ELEMENT_ORDER, elementName } from '../js/cards.js';
import { ALL, countText, shows } from '../js/set-filter.js';

const shown = (filter) => CARDS.filter((card) => shows(filter, card.element));

test('All shows every card and says how many', () => {
  assert.equal(shown(ALL).length, 37);
  assert.equal(countText(ALL, 37), 'All 37 cards.');
});

test('Fire shows its 8 cards, in the set order', () => {
  assert.deepEqual(
    shown('Ember').map((card) => card.name),
    ['Cindercub', 'Ashbeak', 'Coalbit', 'Blazehound', 'Magmaw', 'Infernox', 'Solarion', 'Emberwing'],
  );
  assert.equal(countText('Ember', 8), 'Showing 8 Fire cards.');
});

test('every card is under exactly one element', () => {
  const total = ELEMENT_ORDER.reduce((sum, key) => sum + shown(key).length, 0);
  assert.equal(total, 37);
  for (const key of ELEMENT_ORDER) assert.ok(shown(key).length > 0, `no ${key} cards`);
});

test('the count uses the names players read, never the internal keys', () => {
  for (const key of ELEMENT_ORDER) {
    const line = countText(key, shown(key).length);
    assert.ok(line.includes(` ${elementName(key)} `), line);
    assert.doesNotMatch(line, /\b(Ember|Tide|Bloom|Volt|Shade)\b/, line);
  }
});

test('one card reads in the singular', () => {
  assert.equal(countText('Shade', 1), 'Showing 1 Dark card.');
  assert.equal(countText(ALL, 1), 'All 1 card.');
});
