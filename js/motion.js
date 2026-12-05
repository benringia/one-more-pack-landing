// The page's motion core: GSAP and its plugins, the three eases, the Motion switch, and the text effects the
// sections share. CSS holds every element's end state; these animate from a start state and leave the end state
// behind. The timings are the page's motion rules (listed on how-it-moves.html).
import { EASES } from './eases.js';
import { STORAGE_KEY, isReduced, nextChoice } from './motion-choice.js';

const { gsap, ScrollTrigger, SplitText, Flip, CustomEase } = window;

// GSAP arrives as deferred scripts that run before this module. If any of them failed to load, nothing starts and
// the page stays its no-script version: every section readable, the pack sealed, the trailer on its own controls.
export const ready = Boolean(gsap && ScrollTrigger && SplitText && Flip && CustomEase);

// Entering, moving across the screen, numbers (a small overshoot), and the hit card's flip (eases.js has the curves)
export const EASE = Object.freeze({ out: 'out', move: 'move', pop: 'pop', ramp: 'ramp' });

// Registered here rather than in main.js: this module runs first, and the eases need CustomEase
if (ready) {
  gsap.registerPlugin(ScrollTrigger, SplitText, Flip, CustomEase);
  for (const [name, curve] of Object.entries(EASES)) CustomEase.create(name, curve);
  gsap.defaults({ duration: 0.5, ease: EASE.out });
}

// ---------- Reduced motion ----------

const root = document.documentElement;
// Made before any gsap.matchMedia() query: media query lists report a change oldest first, so on a system change
// the onMotionChange() listeners run before GSAP re-runs the whenMotion() setups, as they do for the switch
const system = window.matchMedia('(prefers-reduced-motion: reduce)');
const listeners = new Set();
let wasReduced = isReduced(root.dataset.motion, system.matches);

// Whether the page moves less right now: the visitor's Motion switch, otherwise the system setting
export const reduced = () => isReduced(root.dataset.motion, system.matches);

// Calls fn(isReduced) whenever that changes, by the switch or the system setting. Returns a function that stops it.
export function onMotionChange(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

function motionChanged() {
  const now = reduced();
  if (now === wasReduced) return;
  wasReduced = now;
  for (const el of [...running.keys()]) settle(el);
  for (const fn of listeners) fn(now);
}

system.addEventListener('change', motionChanged);

// One shared gsap.matchMedia(): what a setup makes is reverted before the setup runs again
export const media = ready ? gsap.matchMedia() : null;

// Runs setupFull or setupReduced now, and again whenever motion changes. Each gets the gsap.Context and may return
// a clean-up function. One of the two conditions always matches, so GSAP re-runs it when the system setting changes;
// the Motion switch re-runs it with gsap.matchMediaRefresh().
export function whenMotion(setupFull, setupReduced) {
  media.add(
    { full: '(prefers-reduced-motion: no-preference)', reduce: '(prefers-reduced-motion: reduce)' },
    (context) => (reduced() ? setupReduced?.(context) : setupFull?.(context)),
  );
}

function choose(choice) {
  root.dataset.motion = choice;
  try {
    if (choice) localStorage.setItem(STORAGE_KEY, choice);
    else localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Storage can be blocked (private modes): the choice then lasts until the page is left
  }
  motionChanged();
  gsap.matchMediaRefresh();
}

// The header's "Reduce motion" switch: shown once scripts run, pressed while the page moves less
export function initMotionSwitch(button) {
  if (!button) return;
  const show = () => button.setAttribute('aria-pressed', String(reduced()));
  show();
  onMotionChange(show);
  button.addEventListener('click', () => choose(nextChoice(root.dataset.motion, system.matches)));
  button.hidden = false;
}

// ---------- Text effects ----------
// Each one finishes at once when motion changes or another effect starts on the same element, and then leaves the
// element as it found it: its own markup, no inline styles. Reduced motion fades the whole element instead.

const running = new Map(); // element → { tl, split, keep }: effects still playing
const kept = new Map(); // live region → its finished split, let go when the next effect starts there

const isHeading = (el) => /^H[1-6]$/.test(el.tagName);
// Headings keep their name while split (SplitText's aria-label, the pieces hidden). Screen readers ignore an
// aria-label on a paragraph or a span, so there the pieces themselves stay readable.
const ariaFor = (el) => (isHeading(el) ? 'auto' : 'none');
// A live region keeps its pieces when done: putting its text back would make screen readers announce it twice
const inLiveRegion = (el) => Boolean(el.closest('[aria-live]'));

// Whether the element still shows the split's pieces (its text wasn't replaced since)
const holds = (el, split) => [...split.lines, ...split.words, ...split.chars].some((piece) => el.contains(piece));

// Lets a split go. SplitText's revert puts back the markup it split (and a later split of the same element would
// too), so if the text was replaced since, the new content goes back in after it.
function unsplit(el, split) {
  if (holds(el, split)) {
    split.revert();
    return;
  }
  const current = [...el.childNodes];
  split.revert();
  el.replaceChildren(...current);
}

function begin(el, keep = false) {
  settle(el);
  const old = kept.get(el);
  if (old) {
    kept.delete(el);
    unsplit(el, old);
  }
  const entry = { tl: null, split: null, keep };
  running.set(el, entry);
  return entry;
}

// An effect's timeline calls this as it completes; the clean-up waits until GSAP has finished drawing that frame
function finished(el, entry) {
  queueMicrotask(() => {
    if (running.get(el) === entry) settle(el);
  });
}

function settle(el) {
  const entry = running.get(el);
  if (!entry) return;
  running.delete(el);
  const { tl, split, keep } = entry;
  if (!split) {
    tl?.progress(1);
  } else if (keep && holds(el, split)) {
    tl?.progress(1);
    kept.set(el, split);
  } else {
    tl?.kill();
    unsplit(el, split);
  }
}

function fade(el, entry, delay = 0) {
  entry.tl = gsap
    .timeline({ delay, onComplete: () => finished(el, entry) })
    .fromTo(el, { opacity: 0 }, { opacity: 1, duration: 0.3, ease: 'none', clearProps: 'opacity' });
  return entry.tl;
}

// Lines rise 12 px out of a 3 px blur, 40 ms apart, over 500 ms. The lines follow the element's width if fonts
// load or the window resizes mid-effect (autoSplit): SplitText then swaps in a new timeline at the same progress
// and the returned one stops, so chain on it only for effects shorter than that risk.
export function textIn(el, { delay = 0 } = {}) {
  const entry = begin(el, inLiveRegion(el));
  if (reduced()) return fade(el, entry, delay);
  entry.split = SplitText.create(el, {
    type: 'lines',
    aria: ariaFor(el),
    autoSplit: !entry.keep,
    onSplit: (self) => {
      entry.tl = gsap.timeline({ delay, onComplete: () => finished(el, entry) }).fromTo(
        self.lines,
        { y: 12, opacity: 0, filter: 'blur(3px)' },
        {
          y: 0,
          opacity: 1,
          filter: 'blur(0px)',
          duration: 0.5,
          stagger: 0.04,
          ease: EASE.out,
          clearProps: 'transform,opacity,filter',
        },
      );
      return entry.tl;
    },
  });
  return entry.tl;
}

// Changes a label in place: the old text leaves up 4 px into a 2 px blur, the new one arrives from 4 px below,
// 150 ms each. Resolves when the new text has settled.
export function swapText(el, text) {
  const entry = begin(el);
  return new Promise((resolve) => {
    if (el.textContent === text) {
      running.delete(el);
      resolve();
      return;
    }
    const calm = reduced();
    const away = calm ? { opacity: 0 } : { opacity: 0, y: -4, filter: 'blur(2px)' };
    const from = calm ? { opacity: 0 } : { opacity: 0, y: 4, filter: 'blur(2px)' };
    const to = calm ? { opacity: 1 } : { opacity: 1, y: 0, filter: 'blur(0px)' };
    entry.tl = gsap
      .timeline({
        defaults: { duration: 0.15 },
        onComplete: () => {
          resolve();
          finished(el, entry);
        },
        onInterrupt: resolve,
      })
      .to(el, { ...away, ease: 'power1.in' })
      .call(() => {
        el.textContent = text;
      })
      .fromTo(el, from, { ...to, ease: EASE.out, immediateRender: false, clearProps: 'transform,opacity,filter' });
  });
}

// A button's words in their own span, made once, so swapText moves the words and the button stays still
export function labelOf(button) {
  let label = button.querySelector(':scope > .button-label');
  if (!label) {
    label = document.createElement('span');
    label.className = 'button-label';
    label.append(...button.childNodes);
    button.append(label);
  }
  return label;
}

// Numbers: each character rises 8 px out of a 2 px blur, 70 ms apart, with a small overshoot. popNumber plays it,
// and the story's price runs the same tweens inside its scrubbed timeline (pass copies: GSAP keeps what it's given).
export const NUMBER_IN = Object.freeze({
  from: { y: 8, opacity: 0, filter: 'blur(2px)' },
  to: { y: 0, opacity: 1, filter: 'blur(0px)', duration: 0.5, ease: EASE.pop },
  gap: 0.07,
});

// Puts text in el and pops its characters in (NUMBER_IN)
export function popNumber(el, text) {
  const entry = begin(el);
  el.textContent = text;
  if (reduced() || !text) return fade(el, entry);
  entry.split = SplitText.create(el, { type: 'chars', aria: ariaFor(el) });
  entry.tl = gsap
    .timeline({ onComplete: () => finished(el, entry) })
    .fromTo(entry.split.chars, { ...NUMBER_IN.from }, { ...NUMBER_IN.to, stagger: NUMBER_IN.gap });
  return entry.tl;
}

// Words appear one after another, 60 ms apart, each fading in over 350 ms out of a 1 px blur
export function streamWords(el) {
  const entry = begin(el);
  if (reduced()) return fade(el, entry);
  entry.split = SplitText.create(el, { type: 'words', aria: ariaFor(el) });
  entry.tl = gsap.timeline({ onComplete: () => finished(el, entry) }).fromTo(
    entry.split.words,
    { opacity: 0, filter: 'blur(1px)' },
    { opacity: 1, filter: 'blur(0px)', duration: 0.35, stagger: 0.06, ease: EASE.out },
  );
  return entry.tl;
}
