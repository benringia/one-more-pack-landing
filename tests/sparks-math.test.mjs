// The sparks that burst from the hit card as it turns over: more the rarer it is, none for a Common or a Rare. Each
// spark's numbers come from the random source it's given, so a test can repeat a burst.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mulberry32 } from '../js/odds.js';
import { SPARKS, sparkBurst } from '../js/sparks-math.js';

test('the rarer the card, the more sparks; a Common or a Rare gets none', () => {
  assert.equal(sparkBurst('Common', mulberry32(1)).length, 0);
  assert.equal(sparkBurst('Rare', mulberry32(1)).length, 0);
  const counts = ['Very Rare', 'Epic', 'Legendary'].map((rarity) => sparkBurst(rarity, mulberry32(1)).length);
  assert.deepEqual(counts, [SPARKS['Very Rare'], SPARKS.Epic, SPARKS.Legendary]);
  assert.ok(counts[0] > 0 && counts[0] < counts[1] && counts[1] < counts[2]);
});

test('a foil card gets half as many again', () => {
  assert.equal(sparkBurst('Epic', mulberry32(1), { foil: true }).length, Math.round(SPARKS.Epic * 1.5));
  assert.equal(sparkBurst('Rare', mulberry32(1), { foil: true }).length, 0);
});

test('an unknown rarity gets none', () => {
  assert.deepEqual(sparkBurst('Mythic', mulberry32(1)), []);
});

test('the sparks fly out all round the card', () => {
  const sparks = sparkBurst('Legendary', mulberry32(7));
  const quarters = new Set(sparks.map(({ angle }) => Math.floor((((angle % 360) + 360) % 360) / 90)));
  assert.equal(quarters.size, 4);
});

test("each spark's numbers stay in their ranges", () => {
  for (const seed of [1, 2, 3, 4, 5]) {
    for (const spark of sparkBurst('Legendary', mulberry32(seed), { foil: true })) {
      assert.ok(spark.distance >= 0.55 && spark.distance <= 1, `distance ${spark.distance}`);
      assert.ok(spark.size >= 4 && spark.size <= 9, `size ${spark.size}`);
      assert.ok(spark.delay >= 0 && spark.delay <= 0.12, `delay ${spark.delay}`);
      assert.ok(spark.duration >= 0.7 && spark.duration <= 1.1, `duration ${spark.duration}`);
      assert.ok(spark.fall >= 0 && spark.fall <= 0.25, `fall ${spark.fall}`);
    }
  }
});

test('the same random source gives the same burst', () => {
  assert.deepEqual(sparkBurst('Epic', mulberry32(42)), sparkBurst('Epic', mulberry32(42)));
});
