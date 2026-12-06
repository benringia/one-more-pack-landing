// The worlds behind the page past the hero: the shop at night behind the hero's bottom and the Sell beat, the Wild
// behind Summon (opening out of the case card, the way the summon picture does), the Crystal Abyss behind Bosses
// (pushed in from the right, like the boss picture), and home to the shop for the set, the trailer and the footer.
// Pinned, they follow the story's own scrubbed timeline, its lag and its snap to each beat included (story.js
// timing()); stacked (reduced motion, short screens) they fade from part to part. main.js imports this at the first
// scroll, so nothing of the worlds, code or pictures, loads before it and the first screen is as fast as without them.
// How much of each world shows is world-rules.js; the floating things are motes.js.
import { EASE, whenMotion } from './motion.js';
import { createMotes } from './motes.js';
import {
  WORLDS,
  changes,
  driftOf,
  homeShare,
  layersAt,
  layersFor,
  moteWeightsAt,
  moteWeightsFor,
  steppedWorld,
} from './world-rules.js';

// Each world's picture (home is the shop again), made by tools/make-images.py
const PICTURES = { shop: 'world-shop-960', wild: 'world-wild-680', abyss: 'world-abyss-960', home: 'world-shop-960' };
const MAX_STEP = 0.05; // s: after a pause, the first frame moves nothing further than this

const el = (tag, className) => Object.assign(document.createElement(tag), { className });
const round = (value, places) => Math.round(value * 10 ** places) / 10 ** places;

// A world's picture: AVIF where the browser has it, else WebP. It fades in once decoded; one that fails to load
// leaves the night behind it, as the page was before the worlds.
function picture(name) {
  const frame = document.createElement('picture');
  const source = Object.assign(document.createElement('source'), { type: 'image/avif', srcset: `img/${name}.avif` });
  const img = Object.assign(document.createElement('img'), { alt: '', decoding: 'async' });
  img.setAttribute('fetchpriority', 'low');
  frame.append(source, img);
  // set last, with the source already in place, so only one of the two files is fetched
  img.src = `img/${name}.webp`;
  const show = () => img.classList.add('is-ready');
  // decode() can turn down a picture that still loads (a browser may refuse to decode ahead): it shows once loaded
  img.decode().then(show, () => {
    if (img.complete && img.naturalWidth) show();
    else img.addEventListener('load', show, { once: true });
  });
  return frame;
}

export function initWorlds({ story }) {
  const move = window.gsap.parseEase(EASE.move);
  const ease = (value) => (value <= 0 ? 0 : value >= 1 ? 1 : move(value));
  const timing = () => story?.timing?.() ?? null;

  const worlds = el('div', 'worlds');
  worlds.setAttribute('aria-hidden', 'true');
  const layers = Object.fromEntries(WORLDS.map((world) => [world, el('div', `worlds__layer worlds__layer--${world}`)]));
  const canvas = el('canvas', 'worlds__motes');
  worlds.append(...WORLDS.map((world) => layers[world]), el('div', 'worlds__shade'), canvas);
  document.body.prepend(worlds);
  document.documentElement.classList.add('has-worlds');
  const motes = createMotes(canvas);

  const set = document.querySelector('.set');
  const card = document.querySelector('.case__card');
  // Stacked, the world is that of the last of these parts starting at or above the middle of the screen
  const parts = [
    [document.querySelector('.hero'), 'shop'],
    [document.querySelector('.beat[data-beat="sell"]'), 'shop'],
    [document.querySelector('.beat[data-beat="summon"]'), 'wild'],
    [document.querySelector('.beat[data-beat="bosses"]'), 'abyss'],
    [set, 'home'],
  ].filter(([part]) => part);
  const anchors = () => parts.map(([part, world]) => ({ world, top: part.getBoundingClientRect().top }));

  // The layers' box (past the screen's edges, css/home.css), for drawing the Wild's circle in it
  let box = null;
  const measure = () => {
    const { offsetLeft: left, offsetTop: top, offsetWidth: width, offsetHeight: height } = layers.wild;
    box = { left, top, width, height };
  };

  // The Wild opens from the middle of the case card. The circle is drawn in the layer's own box, which starts past the
  // screen's top left corner and moves with the layer's drift.
  function circleFrom(reveal, x, drift) {
    const rect = card?.getBoundingClientRect();
    const middle = rect?.width
      ? { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 }
      : { x: innerWidth / 2, y: innerHeight / 2 };
    const cx = middle.x - box.left - (x / 100) * box.width;
    const cy = middle.y - box.top - (drift / 100) * box.height;
    const radius = reveal * Math.hypot(innerWidth, innerHeight);
    return `circle(${round(radius, 1)}px at ${round(cx, 1)}px ${round(cy, 1)}px)`;
  }

  // Only what changed is written: a frame where nothing moves touches no style
  const was = Object.fromEntries(WORLDS.map((world) => [world, {}]));
  const write = (world, property, value) => {
    if (was[world][property] === value) return;
    was[world][property] = value;
    layers[world].style[property] = value;
  };

  // drift: per cent of a layer's height, or null for none (reduced motion); clip: the Wild's, '' for none
  function apply(shown, drift, clip) {
    for (const world of WORLDS) {
      const { opacity, x = 0 } = shown[world];
      write(world, 'opacity', String(round(opacity, 3)));
      write(world, 'visibility', opacity > 0 ? 'visible' : 'hidden');
      write(world, 'transform', drift === null ? '' : `translate3d(${round(x, 2)}%, ${round(drift, 2)}%, 0)`);
    }
    write('wild', 'clipPath', clip);
  }

  let stepped = null;
  const setStepped = (on) => {
    if (on === stepped) return;
    stepped = on;
    worlds.classList.toggle('worlds--stepped', on);
  };

  // One frame with full motion. Pinned: the changes as far as the story has played them, on the page's move ease.
  // Stacked: the part's world, faded to by CSS.
  let lastScroll = scrollY;
  function render(dt) {
    const played = timing();
    let shown;
    let weights;
    if (played) {
      const home = homeShare(set ? set.getBoundingClientRect().top : Infinity, innerHeight);
      const linear = changes(played, home);
      const eased = { wild: ease(linear.wild), abyss: ease(linear.abyss), home: ease(linear.home) };
      shown = layersAt(eased);
      weights = moteWeightsAt(eased);
    } else {
      const world = steppedWorld(anchors(), innerHeight / 2);
      shown = layersFor(world);
      weights = moteWeightsFor(world);
    }
    const reach = document.documentElement.scrollHeight - innerHeight;
    const drift = driftOf(reach > 0 ? scrollY / reach : 0);
    const { reveal, x } = shown.wild;
    const clip = reveal < 1 ? circleFrom(reveal, x, drift) : '';
    setStepped(!played);
    apply(shown, drift, clip);
    motes.setWeights(weights);
    motes.step(dt, scrollY - lastScroll);
    lastScroll = scrollY;
  }

  // Reduced motion: the part's world, faded to; nothing drifts or floats
  function calm() {
    setStepped(true);
    apply(layersFor(steppedWorld(anchors(), innerHeight / 2)), null, '');
  }

  // The frame loop runs only with full motion, while the tab shows and part of the page past the hero is on screen
  let started = false;
  let full = false;
  let raf = 0;
  let last = 0;
  const onScreen = new Set();
  const running = () => started && full && !document.hidden && onScreen.size > 0;
  function tick(now) {
    raf = 0;
    if (!running()) return;
    const dt = last ? Math.min((now - last) / 1000, MAX_STEP) : 0;
    last = now;
    render(dt);
    raf = requestAnimationFrame(tick);
  }
  function wake() {
    if (raf || !running()) return;
    last = 0;
    raf = requestAnimationFrame(tick);
  }

  if ('IntersectionObserver' in window) {
    const watcher = new IntersectionObserver((entries) => {
      for (const { target, isIntersecting } of entries) {
        if (isIntersecting) onScreen.add(target);
        else onScreen.delete(target);
      }
      wake();
    });
    for (const part of document.querySelectorAll('.story, .set, .watch, .site-footer')) watcher.observe(part);
  } else {
    onScreen.add(document.body);
  }
  document.addEventListener('visibilitychange', wake);
  addEventListener('resize', () => {
    motes.resize();
    if (started) measure();
    wake();
  });

  // Called at the first scroll (main.js), so the pictures come in at once
  function start() {
    started = true;
    for (const world of WORLDS) layers[world].append(picture(PICTURES[world]));
    measure();
    if (full) render(0);
    else calm();
    wake();
  }

  whenMotion(
    () => {
      full = true;
      canvas.hidden = false;
      if (started) render(0);
      wake();
      return () => {
        full = false;
        cancelAnimationFrame(raf);
        raf = 0;
        motes.clear();
      };
    },
    () => {
      canvas.hidden = true;
      let queued = 0;
      const later = () => {
        if (queued || !started) return;
        queued = requestAnimationFrame(() => {
          queued = 0;
          calm();
        });
      };
      addEventListener('scroll', later, { passive: true });
      addEventListener('resize', later);
      if (started) calm();
      return () => {
        removeEventListener('scroll', later);
        removeEventListener('resize', later);
        cancelAnimationFrame(queued);
        queued = 0;
      };
    },
  );

  start();
}
