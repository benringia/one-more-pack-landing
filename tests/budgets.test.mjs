// File-size budgets for the page's assets: the page has to stay fast on a phone.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { statSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const KB = 1024;
const size = (path) => statSync(join(root, path)).size;

test('the hero backdrop is small enough to be the LCP image', () => {
  assert.ok(size('img/shop-night-1024.avif') <= 120 * KB);
  assert.ok(size('img/shop-night-640.avif') <= 60 * KB);
});

test('every card painting exists at both sizes and the small ones stay under 25 KB', () => {
  const files = readdirSync(join(root, 'img/cards'));
  const small = files.filter((f) => f.endsWith('-240.webp'));
  const large = files.filter((f) => f.endsWith('-480.webp'));
  assert.equal(small.length, 37);
  assert.equal(large.length, 37);
  for (const file of small) assert.ok(size(`img/cards/${file}`) <= 25 * KB, `${file} is over 25 KB`);
});

test('the trailer stays under 4 MB (H.264) and 3 MB (AV1)', () => {
  assert.ok(size('video/trailer.mp4') <= 4 * KB * KB);
  assert.ok(size('video/trailer.webm') <= 3 * KB * KB);
});

test('each font file stays under 90 KB', () => {
  assert.ok(size('fonts/fredoka.woff2') <= 90 * KB);
  assert.ok(size('fonts/atkinson-next.woff2') <= 90 * KB);
});

test("the worlds' pictures are small: blurred, they need few bytes", () => {
  for (const name of ['world-shop-960', 'world-wild-680', 'world-abyss-960']) {
    for (const ext of ['avif', 'webp']) assert.ok(size(`img/${name}.${ext}`) <= 24 * KB, `${name}.${ext}`);
  }
});
