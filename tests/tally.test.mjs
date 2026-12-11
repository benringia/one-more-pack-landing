// The visitor's collection on this page: packs opened, the cards found out of the set's 37, and the best pull (the one
// worth most in the game, foil counted). Kept in the browser between visits, and read back with care: anything that
// isn't a First Spark card is dropped.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CARDS } from '../js/cards.js';
import { addPack, emptyTally, readTally, tallyWords } from '../js/tally.js';

const card = (name) => CARDS.find((c) => c.name === name);
const pull = (name, foil = false) => ({ card: card(name), foil, slot: 1 });
const pack = (...names) => names.map((name) => pull(name));

test('a fresh tally has nothing in it', () => {
  assert.deepEqual(emptyTally(), { packs: 0, found: [], best: null });
});

test('a pack counts, adds its cards and says which were new', () => {
  const { tally, fresh } = addPack(emptyTally(), pack('Cindercub', 'Puffpuddle', 'Cindercub', 'Zappit', 'Blazehound'));
  assert.equal(tally.packs, 1);
  assert.deepEqual(tally.found, ['Cindercub', 'Puffpuddle', 'Zappit', 'Blazehound']);
  assert.deepEqual(fresh, ['Cindercub', 'Puffpuddle', 'Zappit', 'Blazehound']);
});

test('cards found before are not new again', () => {
  const first = addPack(emptyTally(), pack('Cindercub', 'Puffpuddle', 'Sprouthop', 'Zappit', 'Blazehound')).tally;
  const { tally, fresh } = addPack(first, pack('Cindercub', 'Gloomlet', 'Sprouthop', 'Zappit', 'Emberwing'));
  assert.equal(tally.packs, 2);
  assert.deepEqual(fresh, ['Gloomlet', 'Emberwing']);
  assert.equal(tally.found.length, 7);
});

test('adding a pack leaves the tally it was given as it was', () => {
  const before = emptyTally();
  addPack(before, pack('Cindercub', 'Puffpuddle', 'Sprouthop', 'Zappit', 'Blazehound'));
  assert.deepEqual(before, emptyTally());
});

test('the best pull is the one worth most, a foil counted 3x; a tie keeps the first', () => {
  let { tally } = addPack(emptyTally(), pack('Cindercub', 'Puffpuddle', 'Sprouthop', 'Zappit', 'Blazehound'));
  assert.deepEqual(tally.best, { name: 'Blazehound', foil: false });
  ({ tally } = addPack(tally, [pull('Cindercub'), pull('Zappit'), pull('Sprouthop'), pull('Reefray', true), pull('Stormjack')]));
  assert.deepEqual(tally.best, { name: 'Reefray', foil: true }); // $1.50 x 3 beats $2
  ({ tally } = addPack(tally, [pull('Cindercub'), pull('Zappit'), pull('Sprouthop'), pull('Mossmole'), pull('Infernox')]));
  assert.deepEqual(tally.best, { name: 'Infernox', foil: false });
  ({ tally } = addPack(tally, [pull('Cindercub'), pull('Zappit'), pull('Sprouthop'), pull('Mossmole'), pull('Thunderhorn')]));
  assert.deepEqual(tally.best, { name: 'Infernox', foil: false }); // $10 < $12
});

test('a saved tally comes back as it was', () => {
  const saved = { packs: 3, found: ['Voidmaw', 'Zappit'], best: { name: 'Voidmaw', foil: true } };
  assert.deepEqual(readTally(JSON.stringify(saved)), saved);
});

test('anything else in storage comes back as a fresh tally or loses its bad parts', () => {
  assert.deepEqual(readTally(null), emptyTally());
  assert.deepEqual(readTally('not json'), emptyTally());
  assert.deepEqual(readTally('[1,2]'), emptyTally());
  assert.deepEqual(readTally('{"packs":-4,"found":"Zappit","best":"Voidmaw"}'), emptyTally());
  assert.deepEqual(
    readTally('{"packs":2.5,"found":["Zappit","<img src=x>","Zappit",7],"best":{"name":"Nobody","foil":true}}'),
    { packs: 2, found: ['Zappit'], best: null },
  );
  assert.deepEqual(readTally('{"packs":1e9,"found":[],"best":{"name":"Zappit","foil":"yes"}}'), {
    packs: 1e6,
    found: [],
    best: { name: 'Zappit', foil: false },
  });
});

test('the words: cards found of the set, packs opened, the best pull', () => {
  assert.deepEqual(tallyWords(emptyTally()), { found: '0 of 37 found', packs: 'No packs opened yet', best: '' });
  const one = { packs: 1, found: ['Zappit', 'Blazehound'], best: { name: 'Blazehound', foil: false } };
  assert.deepEqual(tallyWords(one), { found: '2 of 37 found', packs: '1 pack opened', best: 'Best pull: Blazehound' });
  const more = { packs: 12, found: ['Voidmaw'], best: { name: 'Voidmaw', foil: true } };
  assert.deepEqual(tallyWords(more), { found: '1 of 37 found', packs: '12 packs opened', best: 'Best pull: foil Voidmaw' });
});
