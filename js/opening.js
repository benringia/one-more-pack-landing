// The hero's pack. Drag the strip across (or press it) to open it: five cards rise out of the pack, fan out and
// flip, the last one after a build-up, and its rarity light washes the shop. root.dataset.state moves
// sealed → tearing → opening → revealed → again → sealed. CSS holds each state's end look; the timelines here
// animate into it, and finish at once if motion changes mid-way.
import { rarityFromKey, rarityKey } from './cards.js';
import { rollPack } from './odds.js';
import { resultLine } from './pull-words.js';
import { EASE, onMotionChange, reduced, swapText, textIn, whenMotion } from './motion.js';
import { createSettle } from './settle.js';
import { sparkBurst } from './sparks-math.js';
import { addTilt } from './tilt.js';

const { gsap } = window;

// The gesture: how far (a share of the pack's width) or how fast (px per ms) a leftward drag must go to tear, and
// how far a press may wander before it counts as a drag
const TEAR_AT = 0.55;
const FLICK = 0.6;
const SLOP = 6;
// The pack's top at a full drag, lifting on its left hinge
const TOP_LIFT = { rotation: -14, y: -6 };
// Each card's place in the row from left to right, -2 to 2, by its order in the markup (the hit card is in the middle)
const SLOT = [-2, -1, 1, 2, 0];

const HINT_REVEALED = "Every pack from here uses the game's real odds.";
const HINT_SEALED = 'Drag the strip across to open it.';

const artUrl = (card, width) => `img/cards/${card.slug}-${width}.webp`;
const centreOf = (box) => ({ x: box.left + box.width / 2, y: box.top + box.height / 2 });
// A screen vector turned by deg, clockwise like CSS rotate
const turn = ({ x, y }, deg) => {
  const rad = (deg * Math.PI) / 180;
  return { x: x * Math.cos(rad) - y * Math.sin(rad), y: x * Math.sin(rad) + y * Math.cos(rad) };
};
const idle = (fn) => (window.requestIdleCallback ? requestIdleCallback(fn, { timeout: 2000 }) : setTimeout(fn, 200));
// How strongly a rarity lights things once settled: CSS keeps these beside the rarity colours, as the end states
const strength = (el, name) => parseFloat(getComputedStyle(el).getPropertyValue(name)) || 0;

function span(className) {
  const el = document.createElement('span');
  el.className = className;
  return el;
}

// forcedHit: a rarity key from the address (?pull=legendary) that the first pack's last card will be
export function initOpening(root, { forcedHit = null } = {}) {
  const hero = root.closest('.hero') ?? root;
  const wash = hero.querySelector('.hero__wash');
  const backdrop = hero.querySelector('.hero__backdrop');
  const hint = root.querySelector('.opening__hint');
  const pack = root.querySelector('.pack');
  const top = pack.querySelector('.pack__top');
  const glow = pack.querySelector('.pack__glow');
  const strip = pack.querySelector('.pack__strip');
  const pull = root.querySelector('.pull');
  const cards = [...pull.querySelectorAll('.card')];
  const inners = cards.map((card) => card.querySelector('.card__inner'));
  const arts = cards.map((card) => card.querySelector('.face__art'));
  const backs = cards.map((card) => card.querySelector('.card__back img'));
  const names = cards.map((card) => card.querySelector('.face__name'));
  // Each card's front: it tilts toward the pointer once the cards are revealed (the card and its inner are the
  // reveal's, so the tilt can't fight the fan or the flips)
  const faces = cards.map((card) => card.querySelector('.card__face'));
  const result = root.querySelector('.pull__result');
  const again = root.querySelector('.opening__again');
  const hitCard = cards.at(-1);
  const hitInner = inners.at(-1);
  const hitFace = faces.at(-1);
  // The hit card's light round its edges, and the one band of light a Legendary or foil hit gets
  const light = span('card__light');
  const shine = span('card__shine');
  hitCard.prepend(light);
  hitFace.append(shine);
  // The light on each face that follows a mouse over it
  const glares = faces.map((face) => face.appendChild(span('card__glare')));

  const forced = rarityFromKey(forcedHit);
  let pulls = null; // the sealed pack's cards: rolled when it is sealed, like a real pack
  let facesLoaded = false;
  let opened = 0; // packs opened so far; the first is Pish's gift
  let hit = null; // the last opened pack's hit card
  let reveal = null;
  let shift = null; // "Open one more" clearing the row and bringing the next pack up
  let shimmered = false;
  let touched = false; // the visitor has reached for the pack: no more nudges
  let nudge = null;
  let drag = null;
  let dragMoved = false;
  let untilt = null; // takes the revealed cards' tilt away
  // From the tear (or Open one more) until the cards settle, work that measures the page waits (settle.js)
  const settled = createSettle();

  const tiltFaces = () => {
    untilt?.();
    // The flips are over: their leftover perspective would add to the tilt's
    gsap.set(inners, { clearProps: 'transform' });
    // The hit card's light turns with its face, so its glow keeps to the card's edges
    const stops = faces.map((face, i) => addTilt(face, { also: face === hitFace ? [light] : [], glare: glares[i] }));
    untilt = () => stops.forEach((stop) => stop());
  };

  const roll = () => {
    const first = opened === 0;
    pulls = rollPack(Math.random, { floor: first ? 'Very Rare' : null, hit: first ? forced : null });
    pulls.forEach(({ card, foil }, i) => {
      cards[i].dataset.rarity = rarityKey(card.rarity);
      cards[i].toggleAttribute('data-foil', foil);
      arts[i].alt = card.art;
      names[i].textContent = card.name;
    });
    facesLoaded = false;
  };

  // The row's pictures are lazy in the page, so they never share a slow line with the pack art. The backs load once
  // the pack art is in, the card paintings after the page (or as soon as the visitor reaches for the pack)
  const loadBacks = () => backs.forEach((img) => (img.loading = 'eager'));

  const loadFaces = () => {
    loadBacks();
    if (facesLoaded) return;
    facesLoaded = true;
    pulls.forEach(({ card }, i) => {
      arts[i].srcset = `${artUrl(card, 240)} 240w, ${artUrl(card, 480)} 480w`;
      arts[i].src = artUrl(card, 240);
      arts[i].loading = 'eager';
    });
  };

  const stopNudge = () => {
    touched = true;
    nudge?.kill();
    nudge = null;
  };

  const cleanUp = () => {
    gsap.set([...cards, ...inners, pull, pack, top, glow, shine, wash, backdrop, hint], {
      clearProps: 'transform,opacity,filter,zIndex',
    });
    // The light's transform is the tilt's (it may be turned by now)
    gsap.set(light, { clearProps: 'opacity' });
    hitCard.querySelector('.card__sparks')?.remove();
    settled.settle();
  };

  // Sparks burst out of the hit card as it turns over, in its rarity colour: Very Rare and up, more the rarer (and a
  // foil's in its rainbow). Each flies out, slowing and sinking a little, then shrinks away.
  const addSparks = (tl, at) => {
    const burst = sparkBurst(hit.card.rarity, Math.random, { foil: hit.foil });
    if (burst.length === 0) return;
    const box = span('card__sparks');
    box.setAttribute('aria-hidden', 'true');
    const reach = hitCard.offsetWidth * 1.35;
    for (const { angle, distance, size, delay, duration, fall } of burst) {
      const spark = box.appendChild(span('card__spark'));
      const rad = (angle * Math.PI) / 180;
      // a streak along its flight, its bright head leading
      gsap.set(spark, { width: size * 4, height: size * 0.7, xPercent: -50, yPercent: -50, rotation: angle, opacity: 0 });
      tl.fromTo(
        spark,
        { x: 0, y: 0 },
        {
          x: Math.cos(rad) * distance * reach,
          y: (Math.sin(rad) * distance + fall) * reach,
          duration,
          ease: EASE.out,
          immediateRender: false,
        },
        `${at}+=${delay}`,
      )
        .set(spark, { opacity: 1 }, `${at}+=${delay}`)
        .to(spark, { opacity: 0, scale: 0.2, duration: duration * 0.6, ease: 'power1.in' }, `${at}+=${delay + duration * 0.4}`);
    }
    hitCard.append(box);
  };

  const showResult = () => {
    // Focus still on the pack (keyboard, or a press) moves on to "Open one more"
    const focusWas = root.contains(document.activeElement);
    root.dataset.state = 'revealed';
    tiltFaces();
    result.textContent = resultLine(hit);
    textIn(result);
    again.hidden = false;
    const comeIn = reduced()
      ? [{ opacity: 0 }, { opacity: 1, duration: 0.3, ease: 'none' }]
      : [{ opacity: 0, y: 8 }, { opacity: 1, y: 0, duration: 0.4, delay: 0.15, ease: EASE.out }];
    gsap.fromTo(again, comeIn[0], { ...comeIn[1], clearProps: 'transform,opacity' });
    swapText(hint, HINT_REVEALED);
    if (focusWas) again.focus({ preventScroll: true });
  };

  // Full motion. Measured with the row in place (state opening), then every card starts back in the pack.
  // GSAP folds the cards' CSS rotate and translate into its own transform, so its x, y and rotation for a card
  // are where it sits in the row: those are the ends, and the starts put each card's centre on the pack's.
  const revealFull = () => {
    gsap.set(cards, { clearProps: 'transform' });
    const from = centreOf(pack.getBoundingClientRect());
    const tilt = gsap.getProperty(pack, 'rotation');
    const { offsetWidth: packWidth, offsetHeight: packHeight } = pack;
    const paths = cards.map((card, i) => {
      const end = {
        x: gsap.getProperty(card, 'x'),
        y: gsap.getProperty(card, 'y'),
        rotation: gsap.getProperty(card, 'rotation'),
      };
      const at = centreOf(card.getBoundingClientRect());
      const inPack = { x: end.x + from.x - at.x, y: end.y + from.y - at.y };
      // out of the pack's mouth along its tilt, fanning a little
      const lift = turn({ x: SLOT[i] * 0.07 * packWidth, y: -0.5 * packHeight }, tilt);
      return {
        end,
        inPack,
        risen: { x: inPack.x + lift.x, y: inPack.y + lift.y },
        fan: tilt + SLOT[i] * 3,
        scale: (packWidth * 0.8) / card.offsetWidth,
      };
    });
    const hitEnd = paths.at(-1).end;
    const lightLevel = strength(hitCard, '--rarity-glow');
    const tintLevel = strength(wash, '--rarity-tint');
    const shines = (hit.card.rarity === 'Legendary' || hit.foil) && !shimmered;
    if (shines) shimmered = true;

    gsap.set(pack, { zIndex: 1 }); // above the row while the cards rise out of it (home.css puts the row at 0)
    const faceDown = { rotationY: 180, transformPerspective: 800 };
    const tl = gsap.timeline({ onComplete: cleanUp });
    tl.addLabel('tear', 0)
      // the strip flies off up and to the left, seen for most of its flight; the hint makes room for the cards
      .to(top, { x: -0.5 * packWidth, y: -0.35 * packHeight, rotation: -75, duration: 0.5, ease: EASE.out }, 'tear')
      .to(top, { opacity: 0, duration: 0.25, ease: 'power1.in' }, 'tear+=0.25')
      .to(hint, { opacity: 0, duration: 0.2, ease: 'none' }, 'tear')
      .fromTo(glow, { opacity: 0 }, { opacity: 1, duration: 0.35, ease: EASE.out }, 'tear+=0.1')
      .fromTo(
        cards,
        {
          x: (i) => paths[i].inPack.x,
          y: (i) => paths[i].inPack.y,
          rotation: tilt,
          scale: (i) => paths[i].scale,
        },
        {
          x: (i) => paths[i].risen.x,
          y: (i) => paths[i].risen.y,
          rotation: (i) => paths[i].fan,
          duration: 0.45,
          ease: EASE.out,
          stagger: 0.04,
        },
        'tear+=0.2',
      )
      .addLabel('travel', 'tear+=0.7')
      // the pack drops away and fades as the cards fan out to the row, then they pass in front of it
      .to(pack, { y: `+=${0.1 * packHeight}`, opacity: 0, duration: 0.4, ease: EASE.out }, 'travel-=0.1')
      .to(
        cards,
        {
          x: (i) => paths[i].end.x,
          y: (i) => paths[i].end.y,
          rotation: (i) => paths[i].end.rotation,
          scale: 1,
          duration: 0.5,
          ease: EASE.move,
          stagger: 0.08,
        },
        'travel',
      )
      .set(pull, { zIndex: 2 }, 'travel+=0.35')
      .addLabel('flips', 'travel+=0.6')
      .fromTo(inners.slice(0, -1), faceDown, { rotationY: 0, duration: 0.35, ease: EASE.move, stagger: 0.12 }, 'flips')
      // the hit card: it lifts and its edges light up in its rarity colour while the shop dims (the rarer the card,
      // the brighter its light and the darker the shop)
      .addLabel('build', 'flips+=0.3')
      .to(hitCard, { y: hitEnd.y - 10, duration: 0.9, ease: EASE.out }, 'build')
      .fromTo(light, { opacity: 0 }, { opacity: Math.min(1, lightLevel + 0.35), duration: 0.9, ease: 'sine.in' }, 'build')
      .to(backdrop, { opacity: 0.9 - 0.6 * lightLevel, duration: 0.9, ease: 'sine.inOut' }, 'build')
      .addLabel('flip', 'build+=0.9')
      .fromTo(hitInner, faceDown, { rotationY: 0, duration: 0.7, ease: EASE.ramp }, 'flip')
      .to(hitCard, { y: hitEnd.y, duration: 0.7, ease: EASE.out }, 'flip')
      .to(hitCard, { filter: 'blur(3px)', duration: 0.13, ease: 'power1.in' }, 'flip+=0.25')
      .to(hitCard, { filter: 'blur(0px)', duration: 0.16, ease: 'power1.out' }, 'flip+=0.38')
      // its light washes the shop, then settles to a tint
      .addLabel('light', 'flip+=0.36')
      .fromTo(wash, { opacity: 0 }, { opacity: Math.min(1, tintLevel * 1.7), duration: 0.5, ease: EASE.out }, 'light')
      .to(backdrop, { opacity: 1, duration: 0.5, ease: EASE.out }, 'light')
      .call(showResult, null, 'flip+=0.7')
      .to(wash, { opacity: tintLevel, duration: 1.5, ease: 'sine.inOut' }, 'light+=0.5')
      .to(light, { opacity: lightLevel, duration: 1.5, ease: 'sine.inOut' }, 'light+=0.5');
    addSparks(tl, 'light');
    if (shines) {
      tl.fromTo(shine, { xPercent: -100, opacity: 1 }, { xPercent: 100, duration: 2, ease: 'none' }, 'flip+=0.7');
    }
    return tl;
  };

  // Reduced motion: no tear and no flips; the pack fades out as the cards fade in face up
  const revealCalm = () =>
    gsap
      .timeline({ onComplete: cleanUp })
      .to(pack, { opacity: 0, duration: 0.3, ease: 'none' })
      .fromTo(pull, { opacity: 0 }, { opacity: 1, duration: 0.3, ease: 'none' }, 0)
      .fromTo(wash, { opacity: 0 }, { opacity: strength(wash, '--rarity-tint'), duration: 0.3, ease: 'none' }, 0)
      .fromTo(light, { opacity: 0 }, { opacity: strength(hitCard, '--rarity-glow'), duration: 0.3, ease: 'none' }, 0)
      .call(showResult, null, 0.3);

  const open = () => {
    const { state } = root.dataset;
    if (state !== 'sealed' && state !== 'tearing') return;
    stopNudge();
    shift?.progress(1);
    settled.start();
    gsap.killTweensOf(top);
    loadFaces();
    opened += 1;
    hit = pulls.at(-1);
    wash.dataset.rarity = rarityKey(hit.card.rarity);
    // On narrow screens the cards need more room than the pack: the stage grows, and the pack is held where it was
    const before = pack.getBoundingClientRect().top;
    root.dataset.state = 'opening';
    const drop = before - pack.getBoundingClientRect().top;
    if (drop) gsap.set(pack, { y: drop });
    navigator.vibrate?.(12);
    reveal = reduced() ? revealCalm() : revealFull();
    root.dispatchEvent(new CustomEvent('omp:pull', { bubbles: true, detail: { pulls } }));
  };

  const openAnother = () => {
    if (root.dataset.state !== 'revealed') return;
    reveal?.progress(1);
    untilt?.();
    untilt = null;
    const focusWas = root.contains(document.activeElement);
    const calm = reduced();
    root.dataset.state = 'again';
    again.hidden = true;
    settled.start();
    shift = gsap
      .timeline({ onComplete: settled.settle })
      .to([pull, result, wash], { opacity: 0, duration: 0.2, ease: 'none' })
      .add(() => {
        gsap.set([pull, result, wash], { clearProps: 'opacity' });
        result.textContent = '';
        roll();
        loadFaces();
        root.dataset.state = 'sealed';
        swapText(hint, HINT_SEALED);
        if (focusWas) strip.focus({ preventScroll: true });
      })
      .fromTo(
        pack,
        calm ? { opacity: 0 } : { opacity: 0, y: 40 },
        { opacity: 1, y: 0, duration: calm ? 0.3 : 0.5, ease: EASE.out, clearProps: 'transform,opacity' },
      );
  };

  const springBack = () => {
    root.dataset.state = 'sealed';
    const duration = reduced() ? 0 : 0.4;
    gsap.to(top, { rotation: 0, y: 0, duration, ease: EASE.out, overwrite: true, clearProps: 'transform' });
  };

  // Leftward speed over the last 100 ms of the drag, in px per ms
  const flickSpeed = (samples) => {
    const end = samples.at(-1);
    const start = samples.find((sample) => sample.t >= end.t - 100) ?? end;
    return end.t > start.t ? (start.x - end.x) / (end.t - start.t) : 0;
  };

  strip.addEventListener('pointerenter', loadFaces);
  strip.addEventListener('pointerdown', (event) => {
    loadFaces();
    if (root.dataset.state !== 'sealed' || event.button !== 0) return;
    stopNudge();
    dragMoved = false;
    strip.setPointerCapture(event.pointerId);
    gsap.killTweensOf(top);
    drag = {
      id: event.pointerId,
      x: event.clientX,
      width: pack.offsetWidth,
      progress: 0,
      moved: false,
      samples: [{ t: event.timeStamp, x: event.clientX }],
      rotation: gsap.quickTo(top, 'rotation', { duration: 0.2, ease: 'power3' }),
      y: gsap.quickTo(top, 'y', { duration: 0.2, ease: 'power3' }),
    };
    root.dataset.state = 'tearing';
  });

  strip.addEventListener('pointermove', (event) => {
    if (drag?.id !== event.pointerId) return;
    const distance = drag.x - event.clientX;
    if (Math.abs(distance) > SLOP) drag.moved = true;
    drag.progress = gsap.utils.clamp(0, 1, distance / drag.width);
    drag.samples.push({ t: event.timeStamp, x: event.clientX });
    if (drag.samples.length > 12) drag.samples.shift();
    // Reduced motion: the drag still opens the pack, the top just doesn't lift with it
    if (reduced()) return;
    drag.rotation(TOP_LIFT.rotation * drag.progress);
    drag.y(TOP_LIFT.y * drag.progress);
  });

  const release = (event) => {
    if (drag?.id !== event.pointerId) return;
    const { moved, progress, samples } = drag;
    drag = null;
    dragMoved = moved;
    const torn = event.type === 'pointerup' && (progress >= TEAR_AT || flickSpeed(samples) >= FLICK);
    if (moved && torn) open();
    else if (moved) springBack();
    else root.dataset.state = 'sealed'; // a press: the click that follows opens it
  };
  strip.addEventListener('pointerup', release);
  strip.addEventListener('pointercancel', release);

  // A press, Enter or Space; not the click that ends a drag
  strip.addEventListener('click', (event) => {
    if (event.detail !== 0 && dragMoved) return;
    open();
  });
  strip.addEventListener('focus', () => {
    loadFaces();
    stopNudge();
  });
  again.addEventListener('click', openAnother);

  // A motion change mid-way lands everything on the current state's end look
  onMotionChange(() => {
    reveal?.progress(1);
    shift?.progress(1);
  });

  // Full motion only: the tab lifts a little now and then until the visitor reaches for the pack
  whenMotion(() => {
    if (touched || opened > 0) return undefined;
    nudge = gsap
      .timeline({ delay: 1.2, repeat: 2, repeatDelay: 3.5 })
      .to(top, { rotation: -4, y: -2, duration: 0.3, ease: EASE.out })
      .to(top, { rotation: 0, y: 0, duration: 0.45, ease: 'power2.inOut' });
    return () => {
      nudge = null;
    };
  });

  roll();
  const packArt = pack.querySelector('.pack__body img');
  if (packArt.complete) loadBacks();
  else ['load', 'error'].forEach((type) => packArt.addEventListener(type, loadBacks, { once: true }));
  if (document.readyState === 'complete') idle(loadFaces);
  else window.addEventListener('load', () => idle(loadFaces), { once: true });
  strip.hidden = false;
  root.dataset.ready = '';

  return { currentHit: () => hit, whenSettled: settled.whenSettled };
}
