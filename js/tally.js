// The visitor's collection on this page: packs opened, the First Spark cards found and the best pull (worth most in
// the game, a foil counted 3x). Pure, so it can be tested; collection.js keeps it in the browser and shows it.
import { CARDS } from './cards.js';
import { pullValue } from './odds.js';

const BY_NAME = new Map(CARDS.map((card) => [card.name, card]));
const MOST_PACKS = 1e6;

export const emptyTally = () => ({ packs: 0, found: [], best: null });

const valueOf = (best) => (best ? pullValue({ card: BY_NAME.get(best.name), foil: best.foil }) : -1);

// The tally after one more pack: a new tally (the one given stays as it was) and the names this pack found first
export function addPack(tally, pulls) {
  const found = [...tally.found];
  const fresh = [];
  let best = tally.best;
  for (const { card, foil } of pulls) {
    if (!found.includes(card.name)) {
      found.push(card.name);
      fresh.push(card.name);
    }
    if (pullValue({ card, foil }) > valueOf(best)) best = { name: card.name, foil: Boolean(foil) };
  }
  return { tally: { packs: Math.min(tally.packs + 1, MOST_PACKS), found, best }, fresh };
}

const isRecord = (value) => typeof value === 'object' && value !== null && !Array.isArray(value);

// A tally saved as JSON, read back: only First Spark card names are kept, once each, and a count that isn't a
// whole number of packs is made one; anything unreadable is a fresh tally
export function readTally(text) {
  let saved;
  try {
    saved = JSON.parse(text);
  } catch {
    return emptyTally();
  }
  if (!isRecord(saved)) return emptyTally();
  const packs = Number.isFinite(saved.packs) ? Math.min(Math.max(Math.floor(saved.packs), 0), MOST_PACKS) : 0;
  const found = Array.isArray(saved.found)
    ? [...new Set(saved.found.filter((name) => typeof name === 'string' && BY_NAME.has(name)))]
    : [];
  const best =
    isRecord(saved.best) && BY_NAME.has(saved.best.name) ? { name: saved.best.name, foil: saved.best.foil === true } : null;
  return { packs, found, best };
}

export function tallyWords({ packs, found, best }) {
  return {
    found: `${found.length} of ${CARDS.length} found`,
    packs: packs === 0 ? 'No packs opened yet' : `${packs} ${packs === 1 ? 'pack' : 'packs'} opened`,
    best: best ? `Best pull: ${best.foil ? 'foil ' : ''}${best.name}` : '',
  };
}
