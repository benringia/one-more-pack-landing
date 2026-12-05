// The pack roll must match the game's real odds (PackOdds.luau, PackService.rollPack, Rarities.FOIL_CHANCE).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CARDS, rarityKey, formatPrice } from '../js/cards.js';
import { rollPack, pullValue, mulberry32 } from '../js/odds.js';

const share = (count, total) => (count / total) * 100;
const near = (actual, expected, points, label) =>
  assert.ok(Math.abs(actual - expected) <= points, `${label}: ${actual.toFixed(2)}% is not within ${points} of ${expected}%`);

function tally(packs, slot, options) {
  const rng = mulberry32(1234);
  const counts = {};
  for (let i = 0; i < packs; i++) {
    const rarity = rollPack(rng, options)[slot - 1].card.rarity;
    counts[rarity] = (counts[rarity] ?? 0) + 1;
  }
  return counts;
}

test('CARDS is the First Spark set', () => {
  assert.equal(CARDS.length, 37);
  const count = (rarity) => CARDS.filter((card) => card.rarity === rarity).length;
  assert.deepEqual(
    { common: count('Common'), rare: count('Rare'), veryRare: count('Very Rare'), epic: count('Epic'), legendary: count('Legendary') },
    { common: 15, rare: 9, veryRare: 5, epic: 5, legendary: 3 },
  );
  assert.equal(CARDS[28].name, 'Solarion');
  assert.deepEqual(CARDS.map((card) => card.no), Array.from({ length: 37 }, (_, i) => i + 1));
  for (const card of CARDS) assert.match(card.slug, /^[a-z0-9-]+$/);
  assert.equal(CARDS.find((card) => card.name === 'Abyssal Koi').slug, 'abyssal-koi');
});

test('slots 1-3 are always Common', () => {
  const rng = mulberry32(7);
  for (let i = 0; i < 10_000; i++) {
    const pulls = rollPack(rng);
    assert.equal(pulls.length, 5);
    assert.deepEqual(pulls.map((pull) => pull.slot), [1, 2, 3, 4, 5]);
    for (const pull of pulls.slice(0, 3)) assert.equal(pull.card.rarity, 'Common');
  }
});

test('slot 4 is Common 70% / Rare 30%', () => {
  const counts = tally(100_000, 4);
  near(share(counts.Common, 100_000), 70, 1, 'Common');
  near(share(counts.Rare, 100_000), 30, 1, 'Rare');
  assert.equal(Object.keys(counts).length, 2);
});

test('slot 5 is Rare 70 / Very Rare 15 / Epic 14 / Legendary 1', () => {
  const total = 200_000;
  const counts = tally(total, 5);
  near(share(counts.Rare, total), 70, 0.6, 'Rare');
  near(share(counts['Very Rare'], total), 15, 0.6, 'Very Rare');
  near(share(counts.Epic, total), 14, 0.6, 'Epic');
  const legendary = share(counts.Legendary, total);
  assert.ok(legendary >= 0.85 && legendary <= 1.15, `Legendary ${legendary}%`);
  assert.equal(counts.Common, undefined);
});

test('floor Very Rare keeps the 15:14:1 ratio', () => {
  const total = 100_000;
  const counts = tally(total, 5, { floor: 'Very Rare' });
  assert.equal(counts.Rare, undefined);
  near(share(counts['Very Rare'], total), 50, 1, 'Very Rare');
  near(share(counts.Epic, total), 46.7, 1, 'Epic');
  near(share(counts.Legendary, total), 3.3, 0.4, 'Legendary');
});

test('hit forces slot 5', () => {
  // 30,000 packs: one card's share then moves about 0.27 points between seeds, so 1.5 points is a real bias
  const rng = mulberry32(99);
  const packs = 30_000;
  const names = {};
  for (let i = 0; i < packs; i++) {
    const hit = rollPack(rng, { hit: 'Legendary' })[4].card;
    assert.equal(hit.rarity, 'Legendary');
    names[hit.name] = (names[hit.name] ?? 0) + 1;
  }
  assert.deepEqual(Object.keys(names).sort(), ['Leonbloom', 'Solarion', 'Voidmaw']);
  for (const count of Object.values(names)) near(share(count, packs), 33.3, 1.5, 'each Legendary');
});

test('foil is 4% of cards and triples a card\'s value', () => {
  const rng = mulberry32(5);
  let foils = 0;
  const packs = 50_000;
  for (let i = 0; i < packs; i++) foils += rollPack(rng).filter((pull) => pull.foil).length;
  near(share(foils, packs * 5), 4, 0.3, 'foil');
  const solarion = CARDS[28];
  assert.equal(pullValue({ card: solarion, foil: false, slot: 5 }), 90);
  assert.equal(pullValue({ card: solarion, foil: true, slot: 5 }), 270);
});

test('formatPrice and rarityKey', () => {
  assert.equal(formatPrice(0.2), '$0.20');
  assert.equal(formatPrice(90), '$90.00');
  assert.equal(formatPrice(1.25), '$1.25');
  assert.equal(rarityKey('Very Rare'), 'very-rare');
  assert.equal(rarityKey('Legendary'), 'legendary');
});

test('mulberry32 is deterministic', () => {
  const a = mulberry32(42);
  const b = mulberry32(42);
  const first = Array.from({ length: 5 }, () => a());
  assert.deepEqual(Array.from({ length: 5 }, () => b()), first);
  for (const n of first) assert.ok(n >= 0 && n < 1);
});
