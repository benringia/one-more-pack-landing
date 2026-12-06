// The floating things' motion: where each one starts, how it moves each frame, when it comes back round and how
// bright it is. No DOM, so Node tests it; motes.js draws them. Presets are world-rules.js MOTES.

const TAU = Math.PI * 2;
const OUT = 40; // a mote this many px off the screen comes back round
const BACK_IN = 30; // starting again this far off the other edge

const lerp = ([min, max], share) => min + (max - min) * share;

// random: () => 0 to 1 (Math.random on the page, fixed in tests). anywhere: the first motes are spread over the
// whole screen; the ones that replace a mote start just below it.
export function spawnMote(preset, { width, height }, random, anywhere) {
  const x = random() * width;
  const y = anywhere ? random() * height : height + BACK_IN;
  const size = lerp(preset.size, random());
  const rise = lerp(preset.rise, random());
  const depth = lerp(preset.depth, random());
  const phase = random() * TAU;
  const speed = lerp(preset.speed, random());
  const color = preset.colors[Math.min(preset.colors.length - 1, Math.floor(random() * preset.colors.length))];
  return { x, y, size, rise, depth, phase, speed, color, vx: 0, vy: 0 };
}

// One frame: dt seconds since the last, scrolled px the page moved since (down is positive). Changes the mote and
// returns it.
export function advanceMote(mote, preset, dt, scrolled, bounds, random) {
  if (preset.wander) {
    // a firefly turns a little at random and slows as it goes; the damping is per 60th of a second, so a 120 Hz
    // screen moves it the same as a 60 Hz one
    const damping = 0.985 ** (dt * 60);
    mote.vx = (mote.vx + (random() - 0.5) * preset.wander * dt * 3) * damping;
    mote.vy = (mote.vy + (random() - 0.5) * preset.wander * dt * 3) * damping;
    mote.x += mote.vx * dt;
    mote.y += (mote.vy - mote.rise) * dt;
  } else {
    mote.x += Math.sin(mote.phase) * preset.sway * dt;
    mote.y -= mote.rise * dt;
  }
  mote.phase += dt * mote.speed;
  // scrolling carries it past you, the nearer (deeper) ones faster
  mote.y -= scrolled * mote.depth;

  const { width, height } = bounds;
  if (mote.y < -OUT) return Object.assign(mote, spawnMote(preset, bounds, random, false));
  if (mote.y > height + OUT) return Object.assign(mote, spawnMote(preset, bounds, random, false), { y: -BACK_IN });
  if (mote.x < -OUT) mote.x += width + 2 * OUT;
  else if (mote.x > width + OUT) mote.x -= width + 2 * OUT;
  return mote;
}

// How bright a mote is, 0 to 1: its kind's weight (as the worlds change), nearer ones brighter, then its pulse. A
// blinker lights for half of each pulse only, so it is dark between blinks; the others only dim a little.
export function moteAlpha(mote, preset, weight) {
  const turn = Math.sin(mote.phase * preset.pulse);
  const pulse = preset.blink ? Math.max(0, turn) ** 2 : 1 - (preset.twinkle ?? 0) * 0.5 * (1 + turn);
  return Math.min(1, weight * (0.45 + mote.depth) * pulse);
}
