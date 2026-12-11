// The visitor's collection under the opening: a bar with a slot for each of the set's 37 cards, lit in its rarity
// colour once found, and how many are found, how many packs opened and the best pull. A card seen for the first time
// wears a New tag as it turns over. Kept in the browser between visits (tally.js reads it back with care).
import { CARDS, rarityKey } from './cards.js';
import { addPack, emptyTally, readTally, tallyWords } from './tally.js';
import { EASE, onMotionChange, reduced, swapText } from './motion.js';

const { gsap } = window;

const STORAGE_KEY = 'omp-tally';

// The tally as kept, read again before each pack (another tab may have opened some); null when storage is blocked
// (private modes): the tally then lasts until the page is left
function stored() {
  try {
    return readTally(localStorage.getItem(STORAGE_KEY));
  } catch {
    return null;
  }
}

function save(tally) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(tally));
  } catch {
    // as above
  }
}

export function initCollection(root) {
  const box = root.querySelector('.tally');
  const bar = box?.querySelector('.tally__bar');
  const words = {
    found: box?.querySelector('.tally__found'),
    packs: box?.querySelector('.tally__packs'),
    best: box?.querySelector('.tally__best'),
  };
  if (!box || !bar || !words.found || !words.packs || !words.best) return;
  const cards = [...root.querySelectorAll('.pull > .card')];

  // One slot per card in the set's order
  const slots = new Map(
    CARDS.map((card) => {
      const slot = document.createElement('span');
      slot.className = 'tally__slot';
      bar.append(slot);
      return [card.name, slot];
    }),
  );
  const tags = cards.map((card) => {
    const tag = document.createElement('span');
    tag.className = 'card__new';
    tag.textContent = 'New';
    tag.setAttribute('aria-hidden', 'true');
    tag.hidden = true;
    card.querySelector('.card__face')?.append(tag);
    return tag;
  });

  let tally = stored() ?? emptyTally();
  let waiting = null; // the opened pack's pulls, counted once its cards are down
  let pop = null; // the new slots lighting up

  const light = (names) =>
    names.map((name) => {
      const slot = slots.get(name);
      slot.dataset.rarity = rarityKey(CARDS.find((card) => card.name === name).rarity);
      return slot;
    });

  const write = (now) => {
    const next = tallyWords(tally);
    for (const key of Object.keys(words)) {
      if (now) words[key].textContent = next[key];
      else swapText(words[key], next[key]);
    }
  };

  light(tally.found);
  write(true);
  box.dataset.ready = '';

  // The pack's cards are rolled when it tears: the new ones get their tags then, face down, so each shows its tag as
  // it turns over. The count waits for the cards to be down, so it never gives the hit card away early.
  root.addEventListener('omp:pull', ({ detail }) => {
    waiting = detail.pulls;
    tally = stored() ?? tally;
    light(tally.found);
    const seen = new Set(tally.found);
    const firsts = new Set();
    detail.pulls.forEach(({ card }, i) => {
      const fresh = !seen.has(card.name) && !firsts.has(card.name);
      firsts.add(card.name);
      tags[i].hidden = !fresh;
    });
  });

  new MutationObserver(() => {
    const { state } = root.dataset;
    if (state === 'sealed') tags.forEach((tag) => (tag.hidden = true));
    if (state !== 'revealed' || !waiting) return;
    tally = stored() ?? tally;
    light(tally.found);
    const result = addPack(tally, waiting);
    waiting = null;
    tally = result.tally;
    save(tally);
    write(false);
    const lit = light(result.fresh);
    if (lit.length === 0 || reduced()) return;
    pop = gsap.fromTo(
      lit,
      { scaleY: 0, opacity: 0 },
      { scaleY: 1, opacity: 1, duration: 0.5, stagger: 0.06, ease: EASE.pop, clearProps: 'transform,opacity' },
    );
  }).observe(root, { attributes: true, attributeFilter: ['data-state'] });
  onMotionChange(() => pop?.progress(1));
}
