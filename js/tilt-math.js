// How far a card turns for the pointer's place on it. Pure, so it can be tested.

const clamp = (value) => Math.max(-1, Math.min(1, value));

// GSAP's rotationX and rotationY (degrees) for a pointer at (x, y) in a box of width by height: the face turns
// toward the pointer, the spot under it dipping away as if pressed, by up to max degrees at the edges. CSS turns
// the top away for a positive rotateX and the right edge away for a positive rotateY. Past the edges (a stale
// box) it keeps the edge's tilt.
export function tiltFor({ x, y, width, height }, max = 8) {
  if (!(width > 0 && height > 0)) return { rotationX: 0, rotationY: 0 };
  return {
    rotationX: clamp(1 - (2 * y) / height) * max,
    rotationY: clamp((2 * x) / width - 1) * max,
  };
}

const half = (value) => Math.max(-50, Math.min(50, value));

// Where a glare as big as the face sits (GSAP xPercent / yPercent) to keep its bright middle under a pointer at (x, y):
// 0 in the middle, 50 at an edge. Past the edges it stays at the edge; a box with no size keeps it in the middle.
export function glareFor({ x, y, width, height }) {
  if (!(width > 0 && height > 0)) return { xPercent: 0, yPercent: 0 };
  return { xPercent: half((x / width - 0.5) * 100), yPercent: half((y / height - 0.5) * 100) };
}
