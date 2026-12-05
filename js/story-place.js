// Which beat of the story the reader is at, so a resize, a rotation or the Motion switch can put them back there.
// No DOM here, so Node tests it.

// Pinned: how far through the pin a scroll position is, 0 to 1; null outside the pin, or before it's measured.
// pin: { start, end } in scroll pixels
export function shareInPin(scroll, pin) {
  if (!pin || !(pin.end > pin.start)) return null;
  const share = (scroll - pin.start) / (pin.end - pin.start);
  return share >= 0 && share <= 1 ? share : null;
}

// Pinned: points are where each beat rests in the scrub (0 to 1), progress is the scrub's
export const nearestBeat = (points, progress) =>
  points.reduce((best, point, beat) => (Math.abs(point - progress) < Math.abs(points[best] - progress) ? beat : best), 0);

// Stacked: story is the story's box and beatTops each beat's top, measured from the top of the screen. The reader is at
// the last beat that starts at or above the middle of the screen; at none when the story isn't across the middle.
export function beatAtMiddle(story, beatTops, middle) {
  if (story.top > middle || story.bottom < middle) return null;
  const started = beatTops.filter((top) => top <= middle).length;
  return Math.max(0, started - 1);
}
