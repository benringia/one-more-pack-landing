// A pulled card up close. Once the cards are down, click, tap or press one: it flies out of the row and spins round
// into the middle of the screen, big. Drag it to spin it (it carries on a little and lands face up or face down),
// tap it or press Turn it over to turn it, and Escape, the dim around it or Back to the pack sends it home. A native
// modal dialog: focus stays inside it and comes back to the card's button when it closes. With less motion it fades
// in and out, doesn't spin, and turns over by a fade.
import { rarityKey } from './cards.js';
import { cardFacts } from './pull-words.js';
import { settleAngle, sideOf, spinSpeed } from './spin-math.js';
import { EASE, reduced } from './motion.js';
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

export function initInspect(root) {
  const dialog = document.querySelector('.inspect');
  const pull = root.querySelector('.pull');
  if (!dialog || !pull) return;
  const dim = dialog.querySelector('.inspect__dim');
  const stage = dialog.querySelector('.inspect__stage');
  const card = dialog.querySelector('.inspect__card');
  const spin = dialog.querySelector('.inspect__spin');
  const art = dialog.querySelector('.face__art');
  const name = dialog.querySelector('.face__name');
  const glare = dialog.querySelector('.card__glare');
  const title = dialog.querySelector('.inspect__name');
  const facts = dialog.querySelector('.inspect__facts');
  const worth = dialog.querySelector('.inspect__worth');
  const how = dialog.querySelector('.inspect__how');
  const words = [title, facts, worth, how, dialog.querySelector('.inspect__buttons')];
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
  let drag = null;

  addTilt(card, { max: 10, glare });
  // the page behind holds still while the card is out (the CSS stops a finger's pan)
  dialog.addEventListener('wheel', (event) => event.preventDefault(), { passive: false });

  root.addEventListener('omp:pull', ({ detail }) => {
    pulls = detail.pulls;
    pulls.forEach(({ card: c, foil }, i) => looks[i].setAttribute('aria-label', `Look at ${foil ? 'foil ' : ''}${c.name}`));
  });
  new MutationObserver(() => {
    const revealed = root.dataset.state === 'revealed';
    looks.forEach((button) => (button.hidden = !revealed));
    pull.classList.toggle('pull--lookable', revealed);
  }).observe(root, { attributes: true, attributeFilter: ['data-state'] });

  const fill = ({ card: c, foil }) => {
    card.dataset.rarity = rarityKey(c.rarity);
    card.toggleAttribute('data-foil', foil);
    art.srcset = `${artUrl(c, 240)} 240w, ${artUrl(c, 480)} 480w`;
    art.src = artUrl(c, 480);
    art.alt = c.art;
    name.textContent = c.name;
    const text = cardFacts({ card: c, foil });
    title.textContent = text.name;
    facts.textContent = text.facts;
    worth.textContent = text.worth;
    how.textContent = reduced() ? HOW_CALM : HOW_FULL;
  };

  // Where the card in the row sits, as a move from the close-up's own place: its centre, size and turn
  const fromRow = () => {
    const face = source.querySelector('.card__face').getBoundingClientRect();
    const at = card.getBoundingClientRect();
    const a = centreOf(face);
    const b = centreOf(at);
    return { x: a.x - b.x, y: a.y - b.y, scale: face.width / at.width, rotation: rotateOf(source) };
  };

  const reset = () => {
    gsap.killTweensOf([card, spin, dim, ...words]);
    gsap.set([card, spin, dim, ...words], { clearProps: 'transform,opacity' });
    if (source) gsap.set(source, { clearProps: 'opacity' });
    source = null;
    show = null;
    drag = null;
  };

  const open = (index) => {
    if (!pulls?.[index] || dialog.open) return;
    source = cards[index];
    fill(pulls[index]);
    dialog.showModal();
    if (reduced()) {
      show = gsap.fromTo([dim, card, ...words], { opacity: 0 }, { opacity: 1, duration: 0.3, ease: 'none' });
      return;
    }
    const from = fromRow();
    gsap.set(source, { opacity: 0 });
    show = gsap
      .timeline()
      .fromTo(dim, { opacity: 0 }, { opacity: 1, duration: 0.4, ease: EASE.out }, 0)
      .fromTo(card, from, { x: 0, y: 0, scale: 1, rotation: 0, duration: 0.7, ease: EASE.move }, 0)
      // it spins once round on the way, landing face up
      .fromTo(spin, { rotationY: 0, transformPerspective: 1000 }, { rotationY: 360, duration: 0.9, ease: EASE.move }, 0)
      .set(spin, { rotationY: 0 })
      .fromTo(words, { opacity: 0, y: 8 }, { opacity: 1, y: 0, duration: 0.4, stagger: 0.05, ease: EASE.out }, 0.45);
  };

  const close = () => {
    if (!dialog.open || show?.data === 'closing') return;
    show?.progress(1);
    drag = null;
    const done = () => {
      dialog.close();
      reset();
    };
    if (reduced() || !source) {
      show = gsap.to([dim, card, ...words], { opacity: 0, duration: 0.3, ease: 'none', onComplete: done });
      show.data = 'closing';
      return;
    }
    const home = settleAngle(gsap.getProperty(spin, 'rotationY'), 0);
    show = gsap
      .timeline({ onComplete: done })
      .to(words, { opacity: 0, duration: 0.2, ease: 'none' }, 0)
      .to(dim, { opacity: 0, duration: 0.5, ease: EASE.out }, 0.1)
      // face up again on the way home, then it takes its place in the row
      .to(spin, { rotationY: sideOf(home) === 'front' ? home : home + 180, rotationX: 0, duration: 0.5, ease: EASE.move }, 0)
      .to(card, { ...fromRow(), duration: 0.5, ease: EASE.move }, 0.05);
    show.data = 'closing';
  };

  const turnOver = () => {
    if (!dialog.open || show?.data === 'closing') return;
    show?.progress(1);
    const now = gsap.getProperty(spin, 'rotationY');
    const target = settleAngle(now, 0) + 180;
    if (reduced()) {
      gsap
        .timeline()
        .to(spin, { opacity: 0, duration: 0.15, ease: 'none' })
        .set(spin, { rotationY: target })
        .to(spin, { opacity: 1, duration: 0.15, ease: 'none' });
      return;
    }
    gsap.to(spin, { rotationY: target, rotationX: 0, transformPerspective: 1000, duration: 0.7, ease: EASE.ramp, overwrite: 'auto' });
  };

  pull.addEventListener('click', (event) => {
    if (root.dataset.state !== 'revealed') return;
    const li = event.target.closest('.card');
    const index = cards.indexOf(li);
    if (index >= 0) open(index);
  });
  turnButton.addEventListener('click', turnOver);
  closeButton.addEventListener('click', close);
  dim.addEventListener('click', close);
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
  // A press that hardly moves is a tap: it turns the card over.
  stage.addEventListener('pointerdown', (event) => {
    if (event.button !== 0 || show?.isActive()) return;
    stage.setPointerCapture(event.pointerId);
    gsap.killTweensOf(spin, 'rotationY,rotationX');
    const angle = gsap.getProperty(spin, 'rotationY');
    drag = {
      id: event.pointerId,
      x: event.clientX,
      y: event.clientY,
      angle,
      tip: gsap.getProperty(spin, 'rotationX'),
      moved: false,
      samples: [{ t: event.timeStamp, angle }],
    };
  });
  stage.addEventListener('pointermove', (event) => {
    if (drag?.id !== event.pointerId) return;
    const dx = event.clientX - drag.x;
    const dy = event.clientY - drag.y;
    if (Math.hypot(dx, dy) > SLOP) drag.moved = true;
    if (!drag.moved || reduced()) return;
    const angle = drag.angle + dx * SPIN_PER_PX;
    const tip = gsap.utils.clamp(-TIP_MOST, TIP_MOST, drag.tip - dy * TIP_PER_PX);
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
    if (reduced()) return;
    const now = gsap.getProperty(spin, 'rotationY');
    const target = settleAngle(now, spinSpeed(samples));
    const duration = gsap.utils.clamp(0.45, 1.2, Math.abs(target - now) / 400);
    gsap.to(spin, { rotationY: target, rotationX: 0, duration, ease: 'power3.out' });
  };
  stage.addEventListener('pointerup', letGo);
  stage.addEventListener('pointercancel', letGo);
}
