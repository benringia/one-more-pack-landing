// Prints the set grid's 37 <li> items from js/cards.js, so the HTML always matches the game's cards.
// With --write it puts them into index.html between the <!-- set:start --> and <!-- set:end --> markers.
// Run from one-more-pack/: node tools/print-set.mjs [--write]
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { CARDS, elementName, rarityKey } from '../js/cards.js';

const INDENT = '          ';
// The grid is 3 columns on phones, 4 on tablets, 6 on computers (css/home.css)
const SIZES = '(min-width: 84rem) 12.5rem, (min-width: 64rem) 14vw, (min-width: 48rem) 21vw, 30vw';

const escapeHtml = (value) =>
  value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const item = (card) => {
  const art = (width) => `img/cards/${card.slug}-${width}.webp`;
  return [
    `<li class="set-card" data-element="${card.element}" data-rarity="${rarityKey(card.rarity)}">`,
    '  <div class="set-card__face face">',
    `    <img src="${art(240)}" srcset="${art(240)} 240w, ${art(480)} 480w" sizes="${SIZES}" alt="${escapeHtml(card.art)}" width="240" height="358" loading="lazy" decoding="async">`,
    `    <p class="face__name">${escapeHtml(card.name)}</p>`,
    '  </div>',
    `  <p class="set-card__meta"><span class="set-card__rarity">${card.rarity}</span> <span>${elementName(card.element)}</span></p>`,
    '</li>',
  ].map((line) => INDENT + line).join('\n');
};

const items = CARDS.map(item).join('\n');

if (!process.argv.includes('--write')) {
  console.log(items);
} else {
  const page = join(dirname(fileURLToPath(import.meta.url)), '..', 'index.html');
  const html = readFileSync(page, 'utf8');
  const marked = /<!-- set:start -->[\s\S]*?\n([ \t]*)<!-- set:end -->/;
  if (!marked.test(html)) throw new Error('index.html has no <!-- set:start --> ... <!-- set:end --> markers');
  writeFileSync(page, html.replace(marked, (_, indent) => `<!-- set:start -->\n${items}\n${indent}<!-- set:end -->`));
  console.log(`wrote ${CARDS.length} cards into index.html`);
}
