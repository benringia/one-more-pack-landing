// The set. The element filters move the cards to their new places with GSAP Flip: cards that leave fade out where
// they were, cards that come in fade in at their new place, the rest glide over. Every card tilts toward the pointer,
// the light on its face following it.
import { countText, shows } from './set-filter.js';
import { EASE, onMotionChange, reduced, swapText } from './motion.js';
import { addTilt } from './tilt.js';

const { gsap, Flip } = window;

export function initSet(section) {
  const filters = section.querySelector('.set__filters');
  const count = section.querySelector('.set__count');
  const grid = section.querySelector('.set__grid');
  if (!filters || !count || !grid) return;
  const buttons = [...filters.querySelectorAll('button[data-element]')];
  const cards = [...grid.querySelectorAll('.set-card')];
  let flip = null;

  // Ends a running filter at its end look: the shown cards in place and opaque, the others gone, the grid its own
  // height again
  const settle = () => {
    flip?.progress(1);
    flip = null;
    gsap.killTweensOf(cards, 'opacity,scale');
    gsap.set(cards, { clearProps: 'opacity,transform' });
    grid.style.minHeight = '';
  };

  const show = (filter) => {
    for (const button of buttons) button.setAttribute('aria-pressed', String(button.dataset.element === filter));
    const shown = cards.filter((card) => shows(filter, card.dataset.element));
    swapText(count, countText(filter, shown.length));
    // Taken before settling, so a filter changed mid-move starts from where the cards are on screen
    const before = grid.offsetHeight;
    const state = reduced() ? null : Flip.getState(cards);
    settle();
    for (const card of cards) card.classList.toggle('set-card--out', !shown.includes(card));
    if (!state) return;
    // The moving cards are taken out of the flow, so the grid holds the taller of its two heights until they land:
    // nothing below it jumps mid-move
    grid.style.minHeight = `${Math.max(before, grid.offsetHeight)}px`;
    flip = Flip.from(state, {
      absolute: true,
      duration: 0.5,
      ease: EASE.move,
      stagger: 0.02,
      onEnter: (entering) =>
        gsap.fromTo(
          entering,
          { opacity: 0, scale: 0.95 },
          { opacity: 1, scale: 1, duration: 0.5, delay: 0.2, ease: EASE.out },
        ),
      onLeave: (leaving) => gsap.to(leaving, { opacity: 0, scale: 0.95, duration: 0.3, ease: 'power1.in' }),
      onComplete: () => {
        flip = null;
        grid.style.minHeight = '';
      },
    });
  };

  filters.addEventListener('click', (event) => {
    const button = event.target.closest('button[data-element]');
    if (!button || button.getAttribute('aria-pressed') === 'true') return;
    show(button.dataset.element);
  });
  // Motion changing mid-move lands the cards where they were going
  onMotionChange(settle);
  filters.hidden = false;

  for (const card of cards) {
    const face = card.querySelector('.set-card__face');
    const glare = document.createElement('span');
    glare.className = 'card__glare';
    face.append(glare);
    addTilt(face, { glare });
  }
}
