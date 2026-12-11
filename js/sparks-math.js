// The sparks that burst from the hit card as it turns over (opening.js draws them). Pure, so it can be tested.

// Sparks a burst has by the hit card's rarity: none below Very Rare, so the burst stays special
export const SPARKS = Object.freeze({ 'Very Rare': 10, Epic: 16, Legendary: 26 });
const FOIL_MORE = 1.5;

const between = (rng, low, high) => low + rng() * (high - low);

// One spark per slice of the circle, each a little off its slice's middle. angle: degrees, clockwise from the right;
// distance and fall: shares of the burst's reach (how far out it flies, how far it then drops); size in px; delay and
// duration in seconds.
export function sparkBurst(rarity, rng = Math.random, { foil = false } = {}) {
  const base = SPARKS[rarity] ?? 0;
  const count = Math.round(base * (foil ? FOIL_MORE : 1));
  const slice = 360 / Math.max(count, 1);
  return Array.from({ length: count }, (_, i) => ({
    angle: (i + between(rng, 0.2, 0.8)) * slice,
    distance: between(rng, 0.55, 1),
    size: between(rng, 4, 9),
    delay: between(rng, 0, 0.12),
    duration: between(rng, 0.7, 1.1),
    fall: between(rng, 0, 0.25),
  }));
}
