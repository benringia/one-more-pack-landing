// The page's eases, once: motion.js registers them with GSAP, base.css keeps the first three as custom properties, and
// how-it-moves.html draws all four (tests/eases.test.mjs checks they agree). No DOM here.
export const EASES = Object.freeze({
  // things entering
  out: '0.23,1,0.32,1',
  // things moving across the screen
  move: '0.77,0,0.175,1',
  // numbers: a small overshoot
  pop: '0.34,1.45,0.64,1',
  // the hit card's flip: a slow start, a snap through the edge, a small settle
  ramp: 'M0,0 C0.3,0.02 0.42,0.06 0.48,0.14 0.56,0.3 0.6,1.02 0.72,1.04 0.82,1.05 0.9,1 1,1',
});
