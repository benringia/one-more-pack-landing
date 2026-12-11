// The sealed pack, alive in your hands: it floats a little over the counter, leans toward a mouse while the light on
// its foil follows it, squashes under a press on its strip and rattles when tapped. Full motion only, and only while
// it is sealed. opening.js moves the pack itself; this moves the two wrappers inside it (.pack__float for the float,
// .pack__turn for the lean, the squash and the rattle) and its shadow, so the two never fight over one transform.
import { glareFor, tiltFor } from './tilt-math.js';
import { EASE, reduced } from './motion.js';

const { gsap } = window;

const FINE_POINTER = '(hover: hover) and (pointer: fine)';
// The lean at most (degrees), reached half a pack's width or height past its edges; how far it lifts toward you (px)
const LEAN = 14;
const REACH = 0.5;
const LIFT = 8;
// The float: how high (px) and how far it turns (degrees), and the seconds each way
const FLOAT = { y: -6, rotation: 1.2, duration: 2.4 };
const SEALED = new Set(['sealed', 'tearing']);

export function initPackFeel(root) {
  const pack = root.querySelector('.pack');
  const float = pack?.querySelector('.pack__float');
  const turn = pack?.querySelector('.pack__turn');
  const body = pack?.querySelector('.pack__body');
  const glare = pack?.querySelector('.pack__glare');
  const sheen = pack?.querySelector('.pack__sheen');
  const strip = pack?.querySelector('.pack__strip');
  const tab = pack?.querySelector('.pack__tab');
  const shadow = pack?.querySelector('.pack__shadow');
  if (!float || !turn || !body || !glare || !sheen || !strip || !tab || !shadow) return;

  const sealed = () => SEALED.has(root.dataset.state);
  const mm = gsap.matchMedia();
  mm.add(
    { fine: FINE_POINTER, full: '(prefers-reduced-motion: no-preference)', calm: '(prefers-reduced-motion: reduce)' },
    ({ conditions }) => {
      if (reduced()) return undefined;
      const stops = [];
      const listen = (el, type, fn, options) => {
        el.addEventListener(type, fn, options);
        stops.push(() => el.removeEventListener(type, fn, options));
      };

      // The float: up and back down, round and round, while the pack is sealed and on screen. Its shadow on the
      // counter shrinks and fades a little as the pack rises.
      const bob = gsap
        .timeline({ repeat: -1, yoyo: true, paused: true })
        .to(float, { y: FLOAT.y, rotation: FLOAT.rotation, duration: FLOAT.duration, ease: 'sine.inOut' })
        .to(shadow, { scale: 0.9, opacity: 0.7, duration: FLOAT.duration, ease: 'sine.inOut' }, 0);
      let onScreen = true;
      const playBob = () => (onScreen && sealed() ? bob.play() : bob.pause());
      const watch = 'IntersectionObserver' in window
        ? new IntersectionObserver(([entry]) => {
            onScreen = entry.isIntersecting;
            playBob();
          })
        : null;
      watch?.observe(pack);

      // The lean: with a mouse, the pack turns toward the pointer anywhere over the opening, as if held up to look at
      // it; the glare on its foil stays under the pointer, the printed sheen slides the other way and its shadow
      // shifts opposite the lean
      let box = null;
      const measure = () => {
        const rect = pack.getBoundingClientRect();
        box = { left: rect.left + scrollX, top: rect.top + scrollY, width: rect.width, height: rect.height };
      };
      const lean = (event) => {
        if (!sealed() || event.pointerType === 'touch') return;
        if (!box) measure();
        const at = { x: event.pageX - box.left, y: event.pageY - box.top };
        const reach = {
          x: at.x + REACH * box.width,
          y: at.y + REACH * box.height,
          width: box.width * (1 + 2 * REACH),
          height: box.height * (1 + 2 * REACH),
        };
        const turned = tiltFor(reach, LEAN);
        const light = glareFor({ ...at, width: box.width, height: box.height });
        const ease = { duration: 0.5, ease: EASE.out, overwrite: 'auto' };
        gsap.to(turn, { ...turned, y: -LIFT, transformPerspective: 700, ...ease });
        gsap.to(glare, { ...light, opacity: 1, ...ease });
        gsap.to(sheen, { xPercent: -0.5 * light.xPercent, ...ease });
        gsap.to(shadow, { xPercent: -0.6 * turned.rotationY, ...ease });
      };
      const settle = (duration) => {
        box = null;
        const ease = { duration, ease: EASE.out, overwrite: 'auto' };
        gsap.to(turn, { rotationX: 0, rotationY: 0, y: 0, ...ease });
        gsap.to(glare, { xPercent: 0, yPercent: 0, opacity: 0, ...ease });
        gsap.to(sheen, { xPercent: 0, ...ease });
        gsap.to(shadow, { xPercent: 0, ...ease });
      };
      if (conditions.fine) {
        listen(root, 'pointerenter', measure);
        listen(root, 'pointermove', lean);
        listen(root, 'pointerleave', () => settle(1));
        // a scroll or a resize moves the pack under a still pointer
        listen(window, 'scroll', () => (box = null), { passive: true });
        listen(window, 'resize', () => (box = null), { passive: true });
      }

      // The squash: a press on the strip squeezes the pack a little, and it springs back when let go (if it tore
      // open meanwhile, the state change below has straightened it)
      let squashed = false;
      listen(strip, 'pointerdown', (event) => {
        if (!sealed() || event.button !== 0) return;
        squashed = true;
        gsap.to(turn, { scaleX: 1.03, scaleY: 0.96, duration: 0.12, ease: EASE.out, overwrite: 'auto' });
      });
      const unsquash = () => {
        if (!squashed) return;
        squashed = false;
        if (sealed()) gsap.to(turn, { scaleX: 1, scaleY: 1, duration: 0.5, ease: EASE.pop, overwrite: 'auto' });
      };
      listen(strip, 'pointerup', unsquash);
      listen(strip, 'pointercancel', unsquash);

      // The rattle: tap the pack and it shakes like a pack of cards, and its tab wiggles toward the strip to tear
      let rattle = null;
      listen(body, 'click', () => {
        if (!sealed()) return;
        rattle?.progress(1);
        navigator.vibrate?.([10, 40, 10]);
        rattle = gsap
          .timeline()
          .to(turn, { scaleX: 1.04, scaleY: 0.95, duration: 0.08, ease: 'power1.out' })
          .to(turn, { scaleX: 1, scaleY: 1, duration: 0.45, ease: EASE.pop })
          .to(turn, { keyframes: { rotation: [0, -5, 4, -3, 2, -1, 0] }, duration: 0.55, ease: 'none' }, 0)
          .fromTo(tab, { x: 0 }, { x: 5, duration: 0.09, repeat: 5, yoyo: true, ease: 'sine.inOut' }, 0.3)
          .set(tab, { clearProps: 'transform' });
      });

      // Leaving the sealed states (the pack tears), the pack straightens at once for the cards to rise out of it;
      // back to sealed (Open one more), it floats again
      const state = new MutationObserver(() => {
        if (sealed()) {
          playBob();
          return;
        }
        rattle?.progress(1);
        bob.pause();
        gsap.to(float, { y: 0, rotation: 0, duration: 0.25, ease: EASE.out, overwrite: 'auto' });
        gsap.to(shadow, { scale: 1, opacity: 1, duration: 0.25, ease: EASE.out });
        settle(0.25);
        gsap.to(turn, { scaleX: 1, scaleY: 1, rotation: 0, duration: 0.25, ease: EASE.out, overwrite: 'auto' });
      });
      state.observe(root, { attributes: true, attributeFilter: ['data-state'] });
      playBob();

      return () => {
        stops.forEach((stop) => stop());
        state.disconnect();
        watch?.disconnect();
        bob.kill();
        rattle?.kill();
        gsap.killTweensOf([float, turn, glare, sheen, tab, shadow]);
        gsap.set([float, turn, glare, sheen, tab, shadow], { clearProps: 'transform,opacity' });
      };
    },
  );
}
