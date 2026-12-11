// A pulled card up close. Once the cards are down, click, tap or press one: it flies out of the row and spins round
// into the middle of the screen, big. Drag it to spin it (it carries on a little and lands face up or face down),
// tap it or press Turn it over to turn it, and Escape, a tap beside it or Back to the pack sends it home. A native
// modal dialog: focus stays inside it and comes back to the card's button when it closes. With less motion it fades
// in and out, doesn't spin, and turns over by a fade.
import { rarityKey } from './cards.js';
import { cardFacts, lookLabel, sideWords } from './pull-words.js';
import { settleAngle, sideOf, spinSpeed, trueWidth } from './spin-math.js';
import { EASE, onMotionChange, reduced } from './motion.js';
import { addTilt } from './tilt.js';

const { gsap } = window;

// Degrees a dragged pixel turns the card, round and over; the most it tips over; a press that moves less is a tap
const SPIN_PER_PX = 0.6;
const TIP_PER_PX = 0.3;
const TIP_MOST = 25;
const SLOP = 6;

const HOW_FULL = 'Drag it to spin it. Tap it to turn it over.';
const HOW_CALM = 'Tap it to turn it over.';

const artUrl = (card, width) => `img/cards/${card.slug}-${width}.webp`;
const centreOf = (box) => ({ x: box.left + box.width / 2, y: box.top + box.height / 2 });
const rotateOf = (el) => parseFloat(getComputedStyle(el).rotate) || 0;

// An element's box as laid out, without its own transform (the close-up card may be tilted)
const flatBox = (el) => {
  const turned = el.style.transform;
  el.style.transform = 'none';
  const box = el.getBoundingClientRect();
  el.style.transform = turned;
  return box;
};

export function initInspect(root) {
  const dialog = document.querySelector('.inspect');
  const pull = root.querySelector('.pull');
  if (!dialog || !pull) return;
  const dim = dialog.querySelector('.inspect__dim');
  const panel = dialog.querySelector('.inspect__panel');
  const stage = dialog.querySelector('.inspect__stage');
  const card = dialog.querySelector('.inspect__card');
  const spin = dialog.querySelector('.inspect__spin');
  const art = dialog.querySelector('.face__art');
  const back = dialog.querySelector('.card__back img');
  const name = dialog.querySelector('.face__name');
  const glare = dialog.querySelector('.card__glare');
  const title = dialog.querySelector('.inspect__name');
  const facts = dialog.querySelector('.inspect__facts');
  const worth = dialog.querySelector('.inspect__worth');
  const how = dialog.querySelector('.inspect__how');
  const buttons = dialog.querySelector('.inspect__buttons');
  const side = dialog.querySelector('.inspect__side');
  const words = [title, facts, worth, how];
  const fading = [...words, buttons];
  const turnButton = dialog.querySelector('.inspect__turn');
  const closeButton = dialog.querySelector('.inspect__close');
  const cards = [...pull.querySelectorAll(':scope > .card')];

  // Each card in the row gets a button over it, for the keyboard (a click anywhere on the card opens it too)
  const looks = cards.map((li) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'card__look';
    button.hidden = true;
    li.querySelector('.card__inner').append(button);
    return button;
  });

  let pulls = null;
  let source = null; // the row's card being looked at
  let show = null; // the timeline bringing it out or sending it back
  let turning = null; // a turn over on its way
  let goal = null; // the angle that turn is heading for, so taps in a row each turn it once more
  let drag = null;
  let opened = 0; // counts the openings, so a late sharp picture never lands on another card

  const closing = () => dialog.hasAttribute('data-closing');

  addTilt(card, { max: 10, glare });

  // The page behind holds still while the card is out. The wheel is stopped unless it zooms (a trackpad pinch) or
  // the panel scrolls (a short screen, or zoomed in: the words go below the fold); the CSS lets a finger pan only a
  // panel that scrolls.
  const measure = () => panel.toggleAttribute('data-scrolls', panel.scrollHeight > panel.clientHeight + 1);
  if ('ResizeObserver' in window) {
    const watch = new ResizeObserver(measure);
    watch.observe(panel);
    watch.observe(dialog.querySelector('.inspect__words'));
  }
  dialog.addEventListener(
    'wheel',
    (event) => {
      if (event.ctrlKey || panel.hasAttribute('data-scrolls')) return;
      event.preventDefault();
    },
    { passive: false },
  );

  // collection.js hears the pull first (it is set up first) and has shown each new card's tag by now
  root.addEventListener('omp:pull', ({ detail }) => {
    pulls = detail.pulls;
    pulls.forEach((one, i) => {
      const fresh = cards[i].querySelector('.card__new')?.hidden === false;
      looks[i].setAttribute('aria-label', lookLabel(one, fresh));
    });
  });
  new MutationObserver(() => {
    const revealed = root.dataset.state === 'revealed';
    looks.forEach((button) => (button.hidden = !revealed));
    pull.classList.toggle('pull--lookable', revealed);
  }).observe(root, { attributes: true, attributeFilter: ['data-state'] });

  const fill = ({ card: c, foil }) => {
    card.dataset.rarity = rarityKey(c.rarity);
    card.toggleAttribute('data-foil', foil);
    // The row's picture at once (it has loaded), the sharper one when it has
    art.src = source.querySelector('.face__art')?.currentSrc || artUrl(c, 240);
    art.alt = c.art;
    const sharp = new Image();
    const at = opened;
    sharp.src = artUrl(c, 480);
    sharp.decode().then(
      () => {
        if (at === opened && dialog.open) art.src = sharp.src;
      },
      () => {}, // it stays on the row's picture
    );
    name.textContent = c.name;
    const text = cardFacts({ card: c, foil });
    title.textContent = text.name;
    facts.textContent = text.facts;
    worth.textContent = text.worth;
    how.textContent = reduced() ? HOW_CALM : HOW_FULL;
    side.textContent = '';
  };

  // Where the card in the row sits, as a move from the close-up's own place: its centre, its true size (a turned
  // card's box is wider than the card) and its turn
  const fromRow = () => {
    const face = source.querySelector('.card__face');
    const box = face.getBoundingClientRect();
    const rotation = rotateOf(source);
    const width = trueWidth({ width: box.width, ratio: face.offsetHeight / face.offsetWidth, rotation });
    const a = centreOf(box);
    const b = centreOf(flatBox(card));
    return { x: a.x - b.x, y: a.y - b.y, scale: width / card.offsetWidth || 1, rotation };
  };

  const reset = () => {
    show?.kill();
    turning?.kill();
    gsap.killTweensOf([card, spin, dim, ...fading]);
    gsap.set([card, spin, dim, ...fading], { clearProps: 'transform,opacity' });
    source?.removeAttribute('data-looking');
    dialog.removeAttribute('data-closing');
    source = null;
    show = null;
    turning = null;
    goal = null;
    drag = null;
  };

  const open = (index) => {
    if (!pulls?.[index] || dialog.open) return;
    source = cards[index];
    opened += 1;
    fill(pulls[index]);
    art.loading = 'eager';
    back.loading = 'eager';
    dialog.showModal();
    panel.scrollTop = 0;
    measure();
    if (reduced()) {
      show = gsap.fromTo([dim, card, ...fading], { opacity: 0 }, { opacity: 1, duration: 0.3, ease: 'none' });
      return;
    }
    const from = fromRow();
    source.setAttribute('data-looking', ''); // home.css leaves its place in the row empty
    show = gsap
      .timeline()
      .fromTo(dim, { opacity: 0 }, { opacity: 1, duration: 0.4, ease: EASE.out }, 0)
      .fromTo(card, from, { x: 0, y: 0, scale: 1, rotation: 0, duration: 0.7, ease: EASE.move }, 0)
      // it spins once round on the way, landing face up
      .fromTo(spin, { rotationY: 0, transformPerspective: 1000 }, { rotationY: 360, duration: 0.9, ease: EASE.move }, 0)
      .set(spin, { rotationY: 0 })
      // the buttons at once (the first one has the focus), the words as the card arrives
      .fromTo(buttons, { opacity: 0 }, { opacity: 1, duration: 0.25, ease: EASE.out }, 0)
      .fromTo(words, { opacity: 0, y: 8 }, { opacity: 1, y: 0, duration: 0.4, stagger: 0.05, ease: EASE.out }, 0.45);
  };

  const close = () => {
    if (!dialog.open || closing()) return;
    show?.progress(1);
    dialog.setAttribute('data-closing', ''); // home.css stops the drag and the tilt
    drag = null;
    goal = null;
    turning = null;
    gsap.killTweensOf(spin); // a spin or a turn still going
    gsap.killTweensOf(card, 'rotationX,rotationY,opacity'); // the tilt, or a calm turn's fade
    const done = () => {
      dialog.close();
      reset();
    };
    // Opened calmly (its place in the row still shows), or calm now: it fades
    if (reduced() || !source?.hasAttribute('data-looking')) {
      show = gsap.to([dim, card, ...fading], { opacity: 0, duration: 0.3, ease: 'none', onComplete: done });
      return;
    }
    const home = settleAngle(gsap.getProperty(spin, 'rotationY'), 0);
    show = gsap
      .timeline({ onComplete: done })
      .to(fading, { opacity: 0, duration: 0.2, ease: 'none' }, 0)
      .to(dim, { opacity: 0, duration: 0.5, ease: EASE.out }, 0.1)
      // face up again on the way home, then it takes its place in the row, flat
      .to(spin, { rotationY: sideOf(home) === 'front' ? home : home + 180, rotationX: 0, duration: 0.5, ease: EASE.move }, 0)
      .to(card, { ...fromRow(), rotationX: 0, rotationY: 0, duration: 0.5, ease: EASE.move }, 0.05);
  };

  const turnOver = () => {
    if (!dialog.open || closing()) return;
    show?.progress(1);
    if (reduced()) turning?.progress(1); // one fade at a time: the last one finishes first
    const target = (goal ?? settleAngle(gsap.getProperty(spin, 'rotationY'), 0)) + 180;
    goal = target;
    side.textContent = sideWords(sideOf(target));
    const landed = () => {
      goal = null;
      turning = null;
    };
    // Calm: the whole card fades out and back (the spinning part keeps its 3D, so the back never shows mirrored)
    turning = reduced()
      ? gsap
          .timeline({ onComplete: landed })
          .to(card, { opacity: 0, duration: 0.15, ease: 'none' })
          .set(spin, { rotationY: target, rotationX: 0 })
          .to(card, { opacity: 1, duration: 0.15, ease: 'none' })
      : gsap.to(spin, {
          rotationY: target,
          rotationX: 0,
          transformPerspective: 1000,
          duration: 0.7,
          ease: EASE.ramp,
          overwrite: 'auto',
          onComplete: landed,
        });
  };

  // The Motion switch (or the system setting) changed while the card is out: everything moving lands where it was
  // going, and the words say what works now
  onMotionChange((calm) => {
    if (!dialog.open) return;
    show?.progress(1);
    if (!dialog.open) return; // that finished sending it home
    turning?.progress(1);
    gsap.killTweensOf(spin);
    gsap.set(spin, { rotationY: settleAngle(gsap.getProperty(spin, 'rotationY'), 0), rotationX: 0 });
    goal = null;
    turning = null;
    drag = null;
    how.textContent = calm ? HOW_CALM : HOW_FULL;
  });

  pull.addEventListener('click', (event) => {
    if (root.dataset.state !== 'revealed') return;
    const li = event.target.closest('.card');
    const index = cards.indexOf(li);
    if (index >= 0) open(index);
  });
  turnButton.addEventListener('click', turnOver);
  closeButton.addEventListener('click', close);
  // a tap beside the card and the words (on the panel itself, over the dim)
  panel.addEventListener('click', (event) => {
    if (event.target === panel) close();
  });
  // Escape: send the card home instead of closing at once
  dialog.addEventListener('cancel', (event) => {
    event.preventDefault();
    close();
  });
  // closed any other way, it still leaves everything as it was
  dialog.addEventListener('close', () => {
    if (source) reset();
  });

  // The drag: round and over the card follows the pointer; let go, it carries on a little and lands on a side.
  // A press that hardly moves is a tap: it turns the card over (and leaves a turn on its way alone).
  stage.addEventListener('pointerdown', (event) => {
    if (event.button !== 0 || show?.isActive() || closing()) return;
    stage.setPointerCapture(event.pointerId);
    drag = { id: event.pointerId, x: event.clientX, y: event.clientY, moved: false };
  });
  stage.addEventListener('pointermove', (event) => {
    if (drag?.id !== event.pointerId || reduced()) return;
    if (!drag.moved) {
      if (Math.hypot(event.clientX - drag.x, event.clientY - drag.y) <= SLOP) return;
      // it's a drag: the card is caught where it is, from here
      gsap.killTweensOf(spin, 'rotationY,rotationX');
      goal = null;
      turning = null;
      const angle = gsap.getProperty(spin, 'rotationY');
      Object.assign(drag, {
        moved: true,
        x: event.clientX,
        y: event.clientY,
        angle,
        tip: gsap.getProperty(spin, 'rotationX'),
        samples: [{ t: event.timeStamp, angle }],
      });
      return;
    }
    const angle = drag.angle + (event.clientX - drag.x) * SPIN_PER_PX;
    const tip = gsap.utils.clamp(-TIP_MOST, TIP_MOST, drag.tip - (event.clientY - drag.y) * TIP_PER_PX);
    gsap.set(spin, { rotationY: angle, rotationX: tip, transformPerspective: 1000 });
    drag.samples.push({ t: event.timeStamp, angle });
    if (drag.samples.length > 12) drag.samples.shift();
  });
  const letGo = (event) => {
    if (drag?.id !== event.pointerId) return;
    const { moved, samples } = drag;
    drag = null;
    if (!moved) {
      if (event.type === 'pointerup') turnOver();
      return;
    }
    const now = gsap.getProperty(spin, 'rotationY');
    const target = settleAngle(now, spinSpeed(samples));
    if (sideOf(target) !== sideOf(samples[0].angle)) side.textContent = sideWords(sideOf(target));
    const duration = gsap.utils.clamp(0.45, 1.2, Math.abs(target - now) / 400);
    gsap.to(spin, { rotationY: target, rotationX: 0, duration, ease: 'power3.out' });
  };
  stage.addEventListener('pointerup', letGo);
  stage.addEventListener('pointercancel', letGo);
}
