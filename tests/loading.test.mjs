// What each page asks for first. On a slow phone every round trip costs half a second: the browser should learn about
// every module at once (not one wave of imports at a time), and fetch the hero's largest picture before the rest.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = (file) => readFileSync(join(root, file), 'utf8');
const tags = (html, name) => [...html.matchAll(new RegExp(`<${name}\\b[^>]*>`, 'g'))].map((m) => m[0]);
const attr = (tag, name) => tag.match(new RegExp(`\\s${name}="([^"]*)"`))?.[1];

// Every module the entry imports, directly or through other modules (static imports only)
function importsOf(entry) {
  const found = new Set();
  const visit = (file) => {
    for (const [, path] of read(file).matchAll(/\bfrom\s+'\.\/([\w.-]+\.js)'/g)) {
      const next = `js/${path}`;
      if (found.has(next)) continue;
      found.add(next);
      visit(next);
    }
  };
  visit(entry);
  found.delete(entry);
  return [...found].sort();
}

const PAGES = [
  { page: 'index.html', entry: 'js/main.js' },
  { page: 'how-it-moves.html', entry: 'js/case.js' },
];

for (const { page, entry } of PAGES) {
  test(`${page} preloads every module ${entry} imports, so they are all asked for at once`, () => {
    const html = read(page);
    const preloaded = tags(html, 'link')
      .filter((tag) => attr(tag, 'rel') === 'modulepreload')
      .map((tag) => attr(tag, 'href'))
      .sort();
    assert.deepEqual(preloaded, importsOf(entry));
  });
}

test("the hero's pack art, a phone's largest paint, is fetched ahead of the other pictures", () => {
  const packArt = tags(read('index.html'), 'img').find((tag) => attr(tag, 'src')?.startsWith('img/pack-art-'));
  assert.ok(packArt, 'no pack art image');
  assert.equal(attr(packArt, 'fetchpriority'), 'high');
});

// The width a sizes attribute gives the picture on a screen this wide (CSS px; rem = 16px). Reads the forms the pages
// use: "(max-width: <n>rem) <n>vw" and "<n>vw".
function slotWidth(sizes, screen) {
  for (const part of sizes.split(',').map((s) => s.trim())) {
    const narrow = part.match(/^\(max-width:\s*([\d.]+)rem\)\s+([\d.]+)vw$/);
    if (narrow) {
      if (screen <= Number(narrow[1]) * 16) return (Number(narrow[2]) / 100) * screen;
      continue;
    }
    const always = part.match(/^([\d.]+)vw$/);
    if (always) return (Number(always[1]) / 100) * screen;
    throw new Error(`a sizes part this test can't read: ${part}`);
  }
  throw new Error(`no sizes part fits a ${screen}px screen: ${sizes}`);
}

// The file a browser takes from a srcset: the narrowest at least as wide as the slot at the screen's density, else
// the widest
function pick(srcset, slot, density) {
  const files = srcset
    .split(',')
    .map((entry) => entry.trim().split(/\s+/))
    .map(([url, width]) => ({ url, width: parseInt(width, 10) }))
    .sort((a, b) => a.width - b.width);
  return (files.find((file) => file.width >= slot * density) ?? files.at(-1)).url;
}

// Blurred, dimmed and shaded, the backdrop a phone shows (a crop, blown up) holds no more in the 1024 than in the 640:
// compared side by side at 3x, 1:1. Its 21 KB less let the pack art in sooner.
test("the hero's backdrop asks a phone for its small picture, and its preload asks for the same", () => {
  const html = read('index.html');
  const preload = tags(html, 'link').find((tag) => attr(tag, 'rel') === 'preload' && attr(tag, 'imagesrcset')?.includes('shop-night'));
  const source = tags(html, 'source').find((tag) => attr(tag, 'srcset')?.includes('shop-night'));
  const img = tags(html, 'img').find((tag) => attr(tag, 'class') === 'hero__backdrop');
  // A preload is used only when it asks for the file the picture will: else the phone downloads two
  assert.equal(attr(preload, 'imagesrcset'), attr(source, 'srcset'));
  assert.equal(attr(preload, 'imagesizes'), attr(source, 'sizes'));
  assert.equal(attr(img, 'sizes'), attr(source, 'sizes'));
  const sizes = attr(source, 'sizes');
  const srcset = attr(source, 'srcset');
  for (const phone of [360, 390, 430]) assert.equal(pick(srcset, slotWidth(sizes, phone), 3), 'img/shop-night-640.avif', `${phone}px at 3x`);
  assert.equal(pick(srcset, slotWidth(sizes, 1440), 1), 'img/shop-night-1024.avif', 'a 1440px screen');
  assert.equal(pick(srcset, slotWidth(sizes, 1024), 2), 'img/shop-night-1024.avif', 'a 1024px screen at 2x');
});

// The row is hidden until a pack tears, but a browser fetches every eager image, hidden or not: on a slow phone the
// card backs would share the line with the pack art. opening.js lets them load once the pack art is in.
test('the card row waits: none of its pictures loads with the page', () => {
  const html = read('index.html');
  const row = html.slice(html.indexOf('<ol class="pull"'), html.indexOf('</ol>', html.indexOf('<ol class="pull"')));
  const pictures = tags(row, 'img');
  assert.equal(pictures.length, 10, 'five cards, a face and a back each');
  for (const img of pictures) assert.equal(attr(img, 'loading'), 'lazy', img);
});

// worlds.js loads them after the first scroll, so they can never hold up the first screen or become its largest paint
test("the worlds' pictures wait: neither page's HTML nor CSS names them", () => {
  for (const file of ['index.html', 'how-it-moves.html', 'css/base.css', 'css/home.css', 'css/case.css', 'css/transitions.css']) {
    assert.doesNotMatch(read(file), /world-(shop|wild|abyss)/, file);
  }
});

// Their code waits with them: main.js imports worlds.js at the first scroll, so the first screen loads what it did
// before the worlds. It then asks for all of their modules at once, or a slow line would wait a round trip per wave.
test("the worlds' code waits for the first scroll too, then comes in one round trip", () => {
  const main = read('js/main.js');
  assert.ok(!importsOf('js/main.js').includes('js/worlds.js'), 'main.js imports worlds.js up front');
  assert.match(main, /import\('\.\/worlds\.js'\)/);
  const listed = main.match(/const WORLD_MODULES = \[([^\]]*)\]/)?.[1] ?? '';
  const asked = [...listed.matchAll(/'([\w-]+)'/g)].map(([, name]) => `js/${name}.js`).sort();
  const loaded = new Set(importsOf('js/main.js'));
  const needed = ['js/worlds.js', ...importsOf('js/worlds.js')].filter((file) => !loaded.has(file)).sort();
  assert.deepEqual(asked, needed);
});
