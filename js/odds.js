// Rolls a First Spark pack the way the game does (PackOdds.luau and PackService.rollPack): each slot picks a rarity
// by weight, then a card of that rarity at random, and any card can be foil.
import { CARDS, RANK } from './cards.js';

// The last slot is the hit slot: it flips last, with a build-up
export const FIRST_SPARK_SLOTS = Object.freeze([
  [{ rarity: 'Common', weight: 1 }],
  [{ rarity: 'Common', weight: 1 }],
  [{ rarity: 'Common', weight: 1 }],
  [{ rarity: 'Common', weight: 0.7 }, { rarity: 'Rare', weight: 0.3 }],
  [
    { rarity: 'Rare', weight: 0.7 },
    { rarity: 'Very Rare', weight: 0.15 },
    { rarity: 'Epic', weight: 0.14 },
    { rarity: 'Legendary', weight: 0.01 },
  ],
]);

export const FOIL_CHANCE = 0.04;
export const FOIL_MULTIPLIER = 3;

// A small seeded random number generator, so a test or a demo can repeat a roll
export function mulberry32(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function pickRarity(options, rng) {
  const total = options.reduce((sum, option) => sum + option.weight, 0);
  let roll = rng() * total;
  for (const option of options) {
    roll -= option.weight;
    if (roll < 0) return option.rarity;
  }
  return options[options.length - 1].rarity;
}

// Only the options at minRarity or better, weights unchanged (the game's LuckRules.atLeast, Pish's gift pack)
export function atLeast(options, minRarity) {
  const floor = RANK[minRarity] ?? 0;
  const kept = options.filter((option) => (RANK[option.rarity] ?? 0) >= floor);
  return kept.length > 0 ? kept : [{ rarity: minRarity, weight: 1 }];
}

const POOLS = Object.fromEntries(
  Object.keys(RANK).map((rarity) => [rarity, CARDS.filter((card) => card.rarity === rarity)]),
);

// floor: the hit slot's lowest rarity; hit: the hit slot's rarity, forced (the case study's demo link)
export function rollPack(rng = Math.random, { floor = null, hit = null } = {}) {
  return FIRST_SPARK_SLOTS.map((options, index) => {
    const isHit = index === FIRST_SPARK_SLOTS.length - 1;
    const odds = isHit && floor ? atLeast(options, floor) : options;
    const rarity = isHit && POOLS[hit] ? hit : pickRarity(odds, rng);
    const pool = POOLS[rarity];
    const card = pool[Math.floor(rng() * pool.length)];
    return { card, foil: rng() < FOIL_CHANCE, slot: index + 1 };
  });
}

export const pullValue = (pull) => pull.card.value * (pull.foil ? FOIL_MULTIPLIER : 1);
