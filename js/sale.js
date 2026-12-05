// Selling the pulled card in the story's first beat: its price, the shop's cash before and after, and how the cash
// counter rolls from one to the other. Pure, so the numbers can be tested.
import { CARDS, formatPrice } from './cards.js';
import { pullValue } from './odds.js';

// The shop's cash before the sale
export const START_CASH = 24;

// Until a pack is opened, the case holds Solarion
const DEFAULT_PULL = Object.freeze({ card: CARDS.find((card) => card.name === 'Solarion'), foil: false, slot: 5 });

export function saleOf(pull) {
  const sold = pull ?? DEFAULT_PULL;
  const value = pullValue(sold);
  return {
    pull: sold,
    price: formatPrice(value),
    cashFrom: formatPrice(START_CASH),
    cashTo: formatPrice(START_CASH + value),
  };
}

const isDigit = (char) => /^[0-9]$/.test(char);

// The digits a counting-up column passes through, from one digit to another: 2 to 1 goes 2, 3 ... 9, 0, 1
function countUp(from, to) {
  const path = [from];
  for (let digit = Number(from); String(digit) !== to; ) {
    digit = (digit + 1) % 10;
    path.push(String(digit));
  }
  return path;
}

// Plans the counter as columns lined up from the right, each the characters it shows in order: a digit counts up to
// its new value, a character the new value adds comes in from an empty slot (''), and the rest stay put. The
// currency sign before the number isn't a column (prefix); added says how many columns the new value adds on the
// left. The cash only goes up, so the columns only count up.
export function rollColumns(from, to) {
  const [, prefix, number] = to.match(/^(\D*)(.*)$/);
  const [, , numberFrom] = from.match(/^(\D*)(.*)$/);
  const width = Math.max(number.length, numberFrom.length);
  const before = [...numberFrom.padStart(width, ' ')].map((char) => (char === ' ' ? '' : char));
  const after = [...number.padStart(width, ' ')].map((char) => (char === ' ' ? '' : char));
  const columns = after.map((char, index) => {
    const old = before[index];
    if (old === char) return [char];
    if (isDigit(old) && isDigit(char)) return countUp(old, char);
    return [old, char];
  });
  return { prefix, columns, added: Math.max(0, number.length - numberFrom.length) };
}
