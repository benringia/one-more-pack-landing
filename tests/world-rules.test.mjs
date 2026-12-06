// The worlds behind the page: past the hero the background goes where the story goes (the shop, the Wild, the
// Crystal Abyss, then home to the shop), each place with its own floating things. This is the deciding part, no DOM.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  MOTE_PIXEL_RATIO,
  MOTES,
  WORLDS,
  changes,
  driftOf,
  homeShare,
  layersAt,
  layersFor,
  moteCount,
  moteWeightsAt,
  moteWeightsFor,
  steppedWorld,
  through,
} from '../js/world-rules.js';

// The story's timeline as shares of its length: where each change runs, and where each beat rests
const timing = { progress: 0, summon: [0.42, 0.659], bosses: [0.79, 0.908] };

test('the worlds, in the order the page visits them', () => {
  assert.deepEqual([...WORLDS], ['shop', 'wild', 'abyss', 'home']);
});

test('a change is 0 before its window, 1 after it, and in step with the scroll inside', () => {
  assert.equal(through(0.2, [0.42, 0.659]), 0);
  assert.equal(through(0.7, [0.42, 0.659]), 1);
  assert.ok(Math.abs(through(0.5395, [0.42, 0.659]) - 0.5) < 1e-9);
  assert.equal(through(0.5, [0.5, 0.5]), 1);
  assert.equal(through(0.4, [0.5, 0.5]), 0);
});

test('at each beat the story rests on, every change is whole: the world never rests half-changed', () => {
  const at = (progress) => changes({ ...timing, progress }, 0);
  assert.deepEqual(at(0), { wild: 0, abyss: 0, home: 0 });
  assert.deepEqual(at(0.306), { wild: 0, abyss: 0, home: 0 });
  assert.deepEqual(at(0.659), { wild: 1, abyss: 0, home: 0 });
  assert.deepEqual(at(0.908), { wild: 1, abyss: 1, home: 0 });
  assert.deepEqual(at(1), { wild: 1, abyss: 1, home: 0 });
});

test('a beat the snap lands a pixel or two short of still counts as whole', () => {
  // the pin is 2700 px long on a 900 px high screen: scroll positions are whole pixels
  const short = (progress) => changes({ ...timing, progress }, 0);
  assert.deepEqual(short(0.659 - 2 / 2700), { wild: 1, abyss: 0, home: 0 });
  assert.deepEqual(short(0.908 - 2 / 2700), { wild: 1, abyss: 1, home: 0 });
  assert.ok(short(0.85).abyss < 1);
});

test('before the summon only the shop shows', () => {
  assert.deepEqual(layersAt({ wild: 0, abyss: 0, home: 0 }), {
    shop: { opacity: 1 },
    wild: { opacity: 0, reveal: 0, x: 0 },
    abyss: { opacity: 0, x: 100 },
    home: { opacity: 0 },
  });
});

test('the Wild opens over the shop, and the shop goes once it is whole', () => {
  const half = layersAt({ wild: 0.5, abyss: 0, home: 0 });
  assert.equal(half.shop.opacity, 1);
  assert.equal(half.wild.opacity, 1);
  assert.equal(half.wild.reveal, 0.5);
  const whole = layersAt({ wild: 1, abyss: 0, home: 0 });
  assert.equal(whole.shop.opacity, 0);
  assert.equal(whole.wild.reveal, 1);
});

test('the Abyss pushes in from the right while the Wild moves 30% left, then the Wild goes', () => {
  const half = layersAt({ wild: 1, abyss: 0.5, home: 0 });
  assert.equal(half.abyss.opacity, 1);
  assert.equal(half.abyss.x, 50);
  assert.equal(half.wild.x, -15);
  const whole = layersAt({ wild: 1, abyss: 1, home: 0 });
  assert.equal(whole.wild.opacity, 0);
  assert.equal(whole.abyss.x, 0);
});

test('home fades in over the Abyss, which goes once home is whole', () => {
  const part = layersAt({ wild: 1, abyss: 1, home: 0.4 });
  assert.equal(part.home.opacity, 0.4);
  assert.equal(part.abyss.opacity, 1);
  assert.equal(layersAt({ wild: 1, abyss: 1, home: 1 }).abyss.opacity, 0);
});

test('stacked, only the world of the part being read shows, nothing moved or clipped', () => {
  assert.deepEqual(layersFor('abyss'), {
    shop: { opacity: 0 },
    wild: { opacity: 0, reveal: 1, x: 0 },
    abyss: { opacity: 1, x: 0 },
    home: { opacity: 0 },
  });
  assert.equal(layersFor('nowhere').shop.opacity, 1);
});

test('home comes as the set rises from 95% to 30% of the screen', () => {
  assert.equal(homeShare(950, 1000), 0);
  assert.equal(homeShare(2000, 1000), 0);
  assert.ok(Math.abs(homeShare(625, 1000) - 0.5) < 1e-9);
  assert.equal(homeShare(300, 1000), 1);
  assert.equal(homeShare(-500, 1000), 1);
});

test('stacked, the world is that of the last part starting at or above the middle of the screen', () => {
  const anchors = [
    { world: 'shop', top: -900 },
    { world: 'shop', top: -200 },
    { world: 'wild', top: 300 },
    { world: 'abyss', top: 900 },
    { world: 'home', top: 1500 },
  ];
  assert.equal(steppedWorld(anchors, 400), 'wild');
  assert.equal(steppedWorld(anchors, 900), 'abyss');
  assert.equal(steppedWorld(anchors.slice(0, 2), 400), 'shop');
  assert.equal(steppedWorld([{ world: 'wild', top: 500 }], 400), 'shop');
});

test('the worlds drift 5% down at the top of the page to 5% up at its end', () => {
  assert.equal(driftOf(0), 5);
  assert.equal(driftOf(0.5), 0);
  assert.equal(driftOf(1), -5);
  assert.equal(driftOf(-1), 5);
  assert.equal(driftOf(2), -5);
});

test('three kinds of floating things, fewer on phones', () => {
  const counts = ['dust', 'fireflies', 'sparkles'].map((kind) => [moteCount(kind, false), moteCount(kind, true)]);
  assert.deepEqual(counts, [
    [46, 28],
    [26, 16],
    [34, 20],
  ]);
});

test('none of them flickers faster than once a second', () => {
  for (const [kind, preset] of Object.entries(MOTES)) {
    // each kind peaks once for each turn of its pulse (mote-math.js moteAlpha)
    const perSecond = (preset.speed[1] * preset.pulse) / (2 * Math.PI);
    assert.ok(perSecond <= 1, `${kind}: ${perSecond.toFixed(2)} a second`);
  }
});

test('dust in the shop, fireflies in the Wild, sparkles in the Abyss, dust at home', () => {
  assert.deepEqual(moteWeightsAt({ wild: 0, abyss: 0, home: 0 }), { dust: 1, fireflies: 0, sparkles: 0 });
  assert.deepEqual(moteWeightsAt({ wild: 1, abyss: 0, home: 0 }), { dust: 0, fireflies: 1, sparkles: 0 });
  assert.deepEqual(moteWeightsAt({ wild: 1, abyss: 1, home: 0 }), { dust: 0, fireflies: 0, sparkles: 1 });
  assert.deepEqual(moteWeightsAt({ wild: 1, abyss: 1, home: 1 }), { dust: 1, fireflies: 0, sparkles: 0 });
  assert.deepEqual(moteWeightsFor('wild'), { dust: 0, fireflies: 1, sparkles: 0 });
  assert.deepEqual(moteWeightsFor('home'), { dust: 1, fireflies: 0, sparkles: 0 });
});

test('the canvas never draws more than 1.5 pixels per CSS pixel', () => {
  assert.equal(MOTE_PIXEL_RATIO, 1.5);
});
