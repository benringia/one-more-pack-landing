// The close-up card's spin (inspect.js). Pure, so it can be tested. Angles are GSAP rotationY in degrees, speeds in
// degrees a second.

// How long a let-go spin carries on, in seconds of its speed, and the most it may add
const CARRY = 1 / 3;
const MOST = 720;

// Where a card let go at angle, spinning at speed, comes to rest: the nearest half turn (face up or face down) to
// where its spin would carry it
export function settleAngle(angle, speed) {
  const from = Number.isFinite(angle) ? angle : 0;
  const carry = Number.isFinite(speed) ? Math.max(-MOST, Math.min(MOST, speed * CARRY)) : 0;
  return Math.round((from + carry) / 180) * 180 || 0;
}

// The side the visitor sees at angle: the face within a quarter turn of a whole turn, otherwise the back
export function sideOf(angle) {
  const turned = ((angle % 360) + 360) % 360;
  return turned < 90 || turned > 270 ? 'front' : 'back';
}

// The speed at the end of a drag: the angle covered over its last 100 ms ({ t: ms, angle } samples, oldest first)
export function spinSpeed(samples) {
  const end = samples.at(-1);
  if (!end) return 0;
  const start = samples.find((sample) => sample.t >= end.t - 100) ?? end;
  return end.t > start.t ? ((end.angle - start.angle) / (end.t - start.t)) * 1000 : 0;
}

// A card's own width from its box on screen: a card height `ratio` times its width, turned `rotation` degrees in the
// page, fills a box `width` wide (inspect.js flies the close-up from the row card's true size, not its box's)
export function trueWidth({ width, ratio, rotation }) {
  const turn = ((Number.isFinite(rotation) ? rotation : 0) * Math.PI) / 180;
  return width / (Math.abs(Math.cos(turn)) + ratio * Math.abs(Math.sin(turn)));
}
