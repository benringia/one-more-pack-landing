// The floating things behind the page: one canvas of soft glows (lamp dust, fireflies, crystal sparkles). How they
// move and how bright they are is mote-math.js, tested; this file only draws them.
import { advanceMote, moteAlpha, spawnMote } from './mote-math.js';
import { MOTE_PIXEL_RATIO, MOTES, moteCount } from './world-rules.js';

const SPRITE = 64; // px: each glow is painted once at this size, then stamped
const NO_MOTES = { resize() {}, setWeights() {}, step() {}, clear() {} };

export function createMotes(canvas) {
  const context = canvas.getContext('2d');
  if (!context) return NO_MOTES;
  const sprites = new Map();
  const groups = Object.entries(MOTES).map(([kind, preset]) => ({ kind, preset, weight: 0, target: 0, motes: [] }));
  let bounds = { width: 0, height: 0 };
  let small = null;

  // A white core in the mote's colour, fading out; sparkles get a four-pointed star on top
  function sprite(color, star) {
    const key = `${color}${star ? '*' : ''}`;
    if (sprites.has(key)) return sprites.get(key);
    const image = document.createElement('canvas');
    image.width = image.height = SPRITE;
    const paint = image.getContext('2d');
    const middle = SPRITE / 2;
    const halo = paint.createRadialGradient(middle, middle, 0, middle, middle, middle);
    halo.addColorStop(0, 'rgba(255,255,255,1)');
    halo.addColorStop(0.16, `rgba(${color},0.9)`);
    halo.addColorStop(0.42, `rgba(${color},0.22)`);
    halo.addColorStop(1, `rgba(${color},0)`);
    paint.fillStyle = halo;
    paint.fillRect(0, 0, SPRITE, SPRITE);
    if (star) {
      paint.fillStyle = 'rgba(255,255,255,0.9)';
      paint.beginPath();
      for (let point = 0; point < 8; point += 1) {
        const reach = point % 2 ? 3 : middle - 2;
        const angle = (point * Math.PI) / 4;
        paint.lineTo(middle + Math.cos(angle) * reach, middle + Math.sin(angle) * reach);
      }
      paint.fill();
    }
    sprites.set(key, image);
    return image;
  }

  // Fits the canvas to the screen. A phone's address bar coming and going changes the height a little: the canvas is
  // stretched to fit by CSS meanwhile, rather than cleared and rebuilt mid-scroll.
  function resize() {
    const width = innerWidth;
    const height = innerHeight;
    if (Math.abs(width - bounds.width) <= 1 && Math.abs(height - bounds.height) <= 120) return;
    const ratio = Math.min(devicePixelRatio || 1, MOTE_PIXEL_RATIO);
    bounds = { width, height };
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    context.setTransform(ratio, 0, 0, ratio, 0, 0);
    // fewer on a phone: new motes only when the screen crosses that line
    if (small === (width < 720)) return;
    small = width < 720;
    for (const group of groups) {
      group.motes = Array.from({ length: moteCount(group.kind, small) }, () =>
        spawnMote(group.preset, bounds, Math.random, true),
      );
    }
  }

  // weights: { dust, fireflies, sparkles }, 0 to 1; each kind eases there over about half a second
  function setWeights(weights) {
    for (const group of groups) group.target = weights[group.kind] ?? 0;
  }

  // One frame: dt seconds since the last, scrolled px the page moved since
  function step(dt, scrolled) {
    context.clearRect(0, 0, bounds.width, bounds.height);
    context.globalCompositeOperation = 'lighter';
    for (const group of groups) {
      group.weight += (group.target - group.weight) * Math.min(1, dt * 2.5);
      if (group.weight < 0.01) continue;
      for (const mote of group.motes) {
        advanceMote(mote, group.preset, dt, scrolled, bounds, Math.random);
        const alpha = moteAlpha(mote, group.preset, group.weight);
        if (alpha < 0.01) continue;
        const size = mote.size * (0.7 + mote.depth);
        context.globalAlpha = alpha;
        context.drawImage(sprite(mote.color, group.preset.star), mote.x - size / 2, mote.y - size / 2, size, size);
      }
    }
    context.globalAlpha = 1;
  }

  // Empty, and every kind faded out, so they fade back in when the motion comes back
  function clear() {
    context.clearRect(0, 0, bounds.width, bounds.height);
    for (const group of groups) group.weight = 0;
  }

  resize();
  return { resize, setWeights, step, clear };
}
