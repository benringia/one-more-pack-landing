// The sentence that says what a pack's hit card was: the result line under the cards, read out by screen readers.
// And a card's close-up words (inspect.js).
import { CARDS, elementName, formatPrice } from './cards.js';
import { FOIL_MULTIPLIER, pullValue } from './odds.js';

const article = (word) => (/^[aeiou]/i.test(word) ? 'an' : 'a');
const capital = (text) => text.charAt(0).toUpperCase() + text.slice(1);

export function resultLine({ card, foil }) {
  const parts = [`You pulled ${card.name}, ${article(card.rarity)} ${card.rarity}.`];
  // The hit slot's Legendary weight is 0.01 (odds.js)
  if (card.rarity === 'Legendary') parts.push("It's the 1-in-100 card.");
  if (foil) parts.push(`Foil, worth ${FOIL_MULTIPLIER}x.`);
  return parts.join(' ');
}

// A pulled card up close: its name, what it is and its number in the set, and what it sells for in the game
export function cardFacts(pull) {
  const { card, foil } = pull;
  const price = formatPrice(pullValue(pull));
  return {
    name: foil ? `Foil ${card.name}` : card.name,
    facts: `${capital(article(card.rarity))} ${card.rarity} ${elementName(card.element)} card, number ${card.no} of ${CARDS.length}.`,
    worth: foil ? `Foil: sells for ${price} in the game.` : `Sells for ${price} in the game.`,
  };
}

// The button over a card in the row: what it opens, and whether the card is the visitor's first of it
export function lookLabel({ card, foil }, fresh) {
  return `Look at ${fresh ? 'your new ' : ''}${foil ? 'foil ' : ''}${card.name}`;
}

// The close-up's side, read out as it turns over
export function sideWords(side) {
  return side === 'back' ? 'Showing its back.' : 'Showing its front.';
}
