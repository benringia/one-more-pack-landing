// Cards tilt toward the pointer and ease back flat when it leaves. Only with a mouse or trackpad (a finger has no
// hover) and full motion.
import { glareFor, tiltFor } from './tilt-math.js';
import { EASE, reduced } from './motion.js';

const { gsap } = window;

const FINE_POINTER = '(hover: hover) and (pointer: fine)';

// Turns el toward the pointer, up to max degrees, while the pointer is over el's parent, and back flat over 1 s when
// it leaves. The parent hears the pointer because it doesn't turn: el's edge under the pointer dips away, and el
// alone would slip out from under it. `also` turns as one with el: elements with el's box that sit outside it (the
// hit card's light). Its own gsap.matchMedia() checks again when the pointer kind or the motion setting changes (the
// Motion switch reaches it through gsap.matchMediaRefresh()). `glare`: an element as big as el, inside it, that
// shows while the pointer is over and keeps its bright middle under the pointer. Returns a function that takes the
// tilt away and leaves them flat.
export function addTilt(el, { max = 8, also = [], glare = null } = {}) {
  const area = el.parentElement;
  const turning = [el, ...also];
  const mm = gsap.matchMedia();
  mm.add(
    { fine: FINE_POINTER, full: '(prefers-reduced-motion: no-preference)', calm: '(prefers-reduced-motion: reduce)' },
    ({ conditions }) => {
      if (!area || !conditions.fine || reduced()) return undefined;
      let box = null; // el's box on the page, flat, measured as the pointer comes in
      const measure = () => {
        const turned = el.style.transform;
        el.style.transform = 'none';
        const rect = el.getBoundingClientRect();
        el.style.transform = turned;
        box = { left: rect.left + scrollX, top: rect.top + scrollY, width: rect.width, height: rect.height };
      };
      // A short tween per move, each taking over from the last (quickTo can't drive rotationX and rotationY: GSAP
      // keeps them in one transform). Made outside the matchMedia context, so the clean-up below decides what's left.
      const follow = (event) => {
        if (event.pointerType === 'touch') return;
        if (!box) measure();
        const at = { x: event.pageX - box.left, y: event.pageY - box.top, width: box.width, height: box.height };
        gsap.to(turning, { ...tiltFor(at, max), transformPerspective: 1000, duration: 0.5, ease: EASE.out, overwrite: 'auto' });
        if (glare) gsap.to(glare, { ...glareFor(at), opacity: 1, duration: 0.5, ease: EASE.out, overwrite: 'auto' });
      };
      const flatten = () => {
        box = null;
        gsap.to(turning, { rotationX: 0, rotationY: 0, duration: 1, ease: EASE.out, overwrite: 'auto' });
        if (glare) gsap.to(glare, { opacity: 0, duration: 1, ease: EASE.out, overwrite: 'auto' });
      };
      area.addEventListener('pointerenter', measure);
      area.addEventListener('pointermove', follow);
      area.addEventListener('pointerleave', flatten);
      return () => {
        area.removeEventListener('pointerenter', measure);
        area.removeEventListener('pointermove', follow);
        area.removeEventListener('pointerleave', flatten);
        gsap.killTweensOf(turning, 'rotationX,rotationY');
        gsap.set(turning, { clearProps: 'transform' });
        if (glare) {
          gsap.killTweensOf(glare);
          gsap.set(glare, { clearProps: 'transform,opacity' });
        }
      };
    },
  );
  return () => mm.revert();
}
