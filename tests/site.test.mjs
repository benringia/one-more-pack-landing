// Where the pages sit on the web: their own site (GitHub Pages, benringia.github.io/one-more-pack-landing/), its
// sitemap, and the way back to the portfolio, which is a separate site (benringia.github.io/projects/).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';

const here = fileURLToPath(new URL('..', import.meta.url));
const read = (name) => readFileSync(join(here, name), 'utf8');
const attr = (tag, name) => tag.match(new RegExp(`\\s${name}="([^"]*)"`))?.[1];
const canonical = (html) => attr(html.match(/<link rel="canonical"[^>]*>/)?.[0] ?? '', 'href');

const SITE = 'https://benringia.github.io/one-more-pack-landing/';
const PORTFOLIO = 'https://benringia.github.io/projects/';
const PAGES = ['index.html', 'how-it-moves.html'];

test("every address of Ben's sites on the pages is this site's or the portfolio's", () => {
  for (const name of PAGES) {
    const urls = [...read(name).matchAll(/https:\/\/benringia\.github\.io\/[^"'\s<>)]*/g)].map(([url]) => url);
    assert.ok(urls.length > 0, `${name}: no addresses`);
    for (const url of urls) assert.ok(url.startsWith(SITE) || url === PORTFOLIO, `${name}: ${url}`);
  }
});

test('the way back to the portfolio is its full address (../ from this site is the empty domain root)', () => {
  for (const name of PAGES) {
    const html = read(name);
    assert.doesNotMatch(html, /\b(?:href|src)="\.\.\//, `${name}: a link out of this site with ../`);
    const back = [...html.matchAll(/<a\b[^>]*>([^<]*)<\/a>/g)].find(([, text]) => text === 'More projects by Ben Clauser');
    assert.ok(back, `${name}: no link to more projects`);
    assert.equal(attr(back[0], 'href'), PORTFOLIO, name);
  }
});

test('the sitemap lists both pages at their canonical addresses, each with a date', () => {
  const sitemap = read('sitemap.xml');
  assert.match(sitemap, /^<\?xml version="1\.0" encoding="UTF-8"\?>\s*<urlset xmlns="http:\/\/www\.sitemaps\.org\/schemas\/sitemap\/0\.9">/);
  const urls = new Map(
    [...sitemap.matchAll(/<url>\s*<loc>([^<]+)<\/loc>\s*<lastmod>([^<]+)<\/lastmod>\s*<\/url>/g)].map(([, loc, date]) => [loc, date]),
  );
  const pages = PAGES.map((name) => canonical(read(name)));
  assert.deepEqual(pages, [SITE, `${SITE}how-it-moves.html`]);
  assert.deepEqual([...urls.keys()], pages);
  for (const [loc, date] of urls) {
    assert.match(date, /^\d{4}-\d{2}-\d{2}$/, `${loc}: lastmod`);
    assert.ok(new Date(`${date}T00:00:00Z`) <= new Date(), `${loc}: lastmod ${date} is in the future`);
  }
});

test('GitHub Pages serves the files as they are, with no Jekyll build (.nojekyll)', () => {
  assert.ok(existsSync(join(here, '.nojekyll')));
});
