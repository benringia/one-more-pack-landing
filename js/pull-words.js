// The sentence that says what a pack's hit card was: the result line under the cards, read out by screen readers.
import { FOIL_MULTIPLIER } from './odds.js';

const article = (word) => (/^[aeiou]/i.test(word) ? 'an' : 'a');

export function resultLine({ card, foil }) {
  const parts = [`You pulled ${card.name}, ${article(card.rarity)} ${card.rarity}.`];
  // The hit slot's Legendary weight is 0.01 (odds.js)
  if (card.rarity === 'Legendary') parts.push("It's the 1-in-100 card.");
  if (foil) parts.push(`Foil, worth ${FOIL_MULTIPLIER}x.`);
  return parts.join(' ');
}
