// The trailer. It starts loading as it nears the screen, plays (muted) while at least half of it is on screen, and
// pauses when it leaves. The visitor's own pause wins until they press play again, and reduced motion never starts
// it. Without scripts it keeps the browser's controls (index.html), and gets them back if it can't load.
import { labelOf, onMotionChange, reduced, swapText } from './motion.js';
import { autoplays, toggleLabel } from './trailer-rules.js';

// It starts buffering this far before it reaches the screen
const NEAR = '300px 0px';

export function initVideo(section) {
  const video = section.querySelector('.watch__video');
  const toggle = section.querySelector('.watch__toggle');
  const sources = section.querySelectorAll('source');
  if (!video || !toggle || !('IntersectionObserver' in window)) return;
  const label = labelOf(toggle);
  let ratio = 0; // how much of the video is on screen
  let held = false; // the visitor paused it

  // A refused play (autoplay blocked) or one cut short by a pause leaves the button saying Play
  const play = () => video.play().catch(() => {});
  const playIfWanted = () => {
    if (autoplays({ ratio, held, reduced: reduced() })) play();
  };

  video.addEventListener('play', () => swapText(label, toggleLabel(false)));
  video.addEventListener('pause', () => swapText(label, toggleLabel(true)));
  toggle.addEventListener('click', () => {
    held = !video.paused;
    if (held) video.pause();
    else play();
  });
  // Every source failed: the browser's own controls show it
  sources[sources.length - 1]?.addEventListener('error', () => {
    video.controls = true;
    toggle.hidden = true;
  });

  // preload="none" fetched nothing so far; raising it starts the download. With reduced motion it waits for the
  // visitor's play (it won't start by itself), or for the next time it comes near in full motion.
  const near = new IntersectionObserver(
    (entries) => {
      if (!entries.some((entry) => entry.isIntersecting) || reduced()) return;
      near.disconnect();
      video.preload = 'auto';
    },
    { rootMargin: NEAR },
  );
  near.observe(video);

  new IntersectionObserver(
    ([entry]) => {
      ratio = entry.isIntersecting ? entry.intersectionRatio : 0;
      if (ratio === 0) video.pause();
      else playIfWanted();
    },
    { threshold: [0, 0.5] },
  ).observe(video);

  onMotionChange((isReduced) => {
    if (isReduced) video.pause();
    else playIfWanted();
  });

  // The script's button takes over from the browser's controls
  video.controls = false;
  label.textContent = toggleLabel(video.paused);
  toggle.hidden = false;
}
