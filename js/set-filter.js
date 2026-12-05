// The set's element filter: which cards a button shows, and the line saying how many. Pure, so it can be tested.
import { elementName } from './cards.js';

// The "All" button's filter
export const ALL = 'all';

// Whether a card of this element shows under the filter (an element key, or ALL)
export const shows = (filter, element) => filter === ALL || filter === element;

// "All 37 cards." or "Showing 8 Fire cards.", with the element's name as players read it
export function countText(filter, count) {
  const cards = count === 1 ? 'card' : 'cards';
  if (filter === ALL) return `All ${count} ${cards}.`;
  return `Showing ${count} ${elementName(filter)} ${cards}.`;
}
