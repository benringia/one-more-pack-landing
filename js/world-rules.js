// The worlds behind the page past the hero: the shop at night, the Wild, the Crystal Abyss, then home to the shop.
// Which world shows how much at any point, and which floating things go with it. No DOM here, so Node tests it.

export const WORLDS = Object.freeze(['shop', 'wild', 'abyss', 'home']);

const clamp = (value) => Math.min(1, Math.max(0, value));

// How far a change has got: 0 before its window, 1 once through it, in step with the value inside.
// An empty window is a step: 1 as soon as it's reached.
export function through(value, [from, to]) {
  if (value >= to) return 1;
  if (value <= from) return 0;
  return (value - from) / (to - from);
}

// The story rests on each beat to the nearest whole scroll pixel, so a change can stop a hair short of its end: past
// this share it has ended (eased, what is left there is a few millionths: nobody sees it close)
const WHOLE = 0.99;
const ended = (share) => (share >= WHOLE ? 1 : share);

// timing: the story's own (see story.js), its progress as played and where its two changes run, as shares of it.
// home: how far home has come in (homeShare). Each change is linear here; the page eases it.
export const changes = ({ progress, summon, bosses }, home) => ({
  wild: ended(through(progress, summon)),
  abyss: ended(through(progress, bosses)),
  home,
});

// What each layer shows for the changes so far. x is a share of the screen's width in per cent, reveal how far the
// Wild's circle has opened (0 to 1). A world is hidden once the one over it is whole, so nothing paints unseen.
export const layersAt = ({ wild, abyss, home }) => ({
  shop: { opacity: wild < 1 ? 1 : 0 },
  wild: { opacity: wild > 0 && abyss < 1 ? 1 : 0, reveal: wild, x: 0 - 30 * abyss },
  abyss: { opacity: abyss > 0 && home < 1 ? 1 : 0, x: 100 * (1 - abyss) },
  home: { opacity: home },
});

// Where each change stands once a world is reached
const REACHED = {
  shop: { wild: 0, abyss: 0, home: 0 },
  wild: { wild: 1, abyss: 0, home: 0 },
  abyss: { wild: 1, abyss: 1, home: 0 },
  home: { wild: 1, abyss: 1, home: 1 },
};

const reached = (world) => REACHED[world] ?? REACHED.shop;

// Stacked (reduced motion, short screens): one world at a time, nothing moved or clipped; the page fades between them
export function layersFor(world) {
  const layers = layersAt(reached(world));
  return { ...layers, wild: { ...layers.wild, reveal: 1, x: 0 }, abyss: { ...layers.abyss, x: 0 } };
}

// Home comes in as the set's top rises from 95% to 30% of the screen's height
export const homeShare = (setTop, height) => through(height * 0.95 - setTop, [0, height * 0.65]);

// Stacked: the world of the last part that starts at or above the middle of the screen; anchors in page order
export const steppedWorld = (anchors, middle) => anchors.filter(({ top }) => top <= middle).at(-1)?.world ?? 'shop';

// The worlds sit 5% down the screen at the top of the page and drift to 5% up at its end
export const driftOf = (pageShare) => (0.5 - clamp(pageShare)) * 10;

// The floating things. Colours as 'r,g,b'; size in px, rise in px a second (negative sinks), speed in radians a second
// (how fast each one sways and pulses), pulse how many pulses to a sway; depth how much scrolling carries it past.
export const MOTES = Object.freeze({
  // lamp dust drifting up through the shop's warm light
  dust: Object.freeze({
    computer: 46,
    phone: 28,
    colors: ['255,212,140', '255,236,200', '255,186,110'],
    size: [5, 15],
    rise: [5, 14],
    speed: [0.4, 1.2],
    pulse: 2.2,
    sway: 9,
    depth: [0.05, 0.4],
    twinkle: 0.45,
  }),
  // fireflies wandering over the meadow, each one blinking on and off
  fireflies: Object.freeze({
    computer: 26,
    phone: 16,
    colors: ['214,255,120', '250,240,140'],
    size: [9, 20],
    rise: [-3, 6],
    speed: [0.4, 1.2],
    pulse: 1.2,
    wander: 26,
    depth: [0.1, 0.5],
    blink: true,
  }),
  // crystal sparkles rising out of the Abyss, four-pointed and twinkling
  sparkles: Object.freeze({
    computer: 34,
    phone: 20,
    colors: ['205,160,255', '140,230,255', '255,175,240'],
    size: [8, 22],
    rise: [9, 22],
    speed: [0.4, 1.2],
    pulse: 2.2,
    sway: 5,
    depth: [0.1, 0.45],
    twinkle: 0.85,
    star: true,
  }),
});

export const moteCount = (kind, small) => MOTES[kind]?.[small ? 'phone' : 'computer'] ?? 0;

// How much of each kind shows for the changes so far: dust in the shop and at home, fireflies in the Wild, sparkles
// in the Abyss, crossing over as the worlds do
export const moteWeightsAt = ({ wild, abyss, home }) => ({
  dust: 1 - Math.max(wild - home, 0),
  fireflies: wild * (1 - abyss),
  sparkles: abyss * (1 - home),
});

export const moteWeightsFor = (world) => moteWeightsAt(reached(world));

// The canvas is soft glows: past 1.5 device pixels per CSS pixel nobody sees the difference, but the GPU pays for it
export const MOTE_PIXEL_RATIO = 1.5;
