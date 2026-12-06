// Static checks of how-it-moves.html, the case study: its head, that it boots like the home page, its links, and
// that the pack opening's timeline says what its bars show. Plus a guard for both public pages.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { CARDS } from '../js/cards.js';
import { resultLine } from '../js/pull-words.js';
import { saleOf } from '../js/sale.js';
import { ALL, countText } from '../js/set-filter.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = (path) => readFileSync(join(root, path), 'utf8');
const html = read('how-it-moves.html');
const home = read('index.html');

const SITE = 'https://benringia.github.io/one-more-pack-landing/';
const PAGE = `${SITE}how-it-moves.html`;

const decode = (s) => s.replace(/&amp;/g, '&').replace(/&#39;|&apos;/g, "'").replace(/&quot;/g, '"').replace(/&nbsp;/g, ' ');
const text = (fragment) => decode(fragment.replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();
const tags = (doc, name) => [...doc.matchAll(new RegExp(`<${name}\\b[^>]*>`, 'g'))].map((m) => m[0]);
const attr = (tag, name) => tag.match(new RegExp(`\\s${name}="([^"]*)"`))?.[1];
const meta = (doc, key, value) => tags(doc, 'meta').find((tag) => attr(tag, key) === value);
const withClass = (doc, cls) =>
  [...doc.matchAll(new RegExp(`<[a-z]+\\b[^>]*\\bclass="(?:[^"]*\\s)?${cls}(?:\\s[^"]*)?"[^>]*>`, 'g'))].map((m) => m[0]);
const inline = (doc) => [...doc.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((m) => m[1]);

test('one h1, and it names the page', () => {
  const h1s = [...html.matchAll(/<h1\b[^>]*>([\s\S]*?)<\/h1>/g)];
  assert.equal(h1s.length, 1);
  assert.equal(text(h1s[0][1]), 'How this page moves');
});

test('head: its own title, description, canonical and social tags', () => {
  const title = text(html.match(/<title>([\s\S]*?)<\/title>/)[1]);
  assert.match(title, /^How this page moves/);
  const description = attr(meta(html, 'name', 'description'), 'content');
  assert.ok(description && description.length >= 70 && description.length <= 160, 'description length');
  assert.equal(attr(tags(html, 'link').find((tag) => attr(tag, 'rel') === 'canonical'), 'href'), PAGE);
  assert.equal(attr(meta(html, 'property', 'og:url'), 'content'), PAGE);
  assert.equal(attr(meta(html, 'property', 'og:title'), 'content'), title);
  assert.equal(attr(meta(html, 'property', 'og:description'), 'content'), description);
  assert.equal(attr(meta(html, 'property', 'og:image'), 'content'), `${SITE}img/og.jpg`);
  assert.equal(attr(meta(html, 'name', 'twitter:card'), 'content'), 'summary_large_image');
  assert.equal(attr(meta(html, 'name', 'theme-color'), 'content'), attr(meta(home, 'name', 'theme-color'), 'content'));
  assert.equal(html.match(/<html\b[^>]*>/)[0], home.match(/<html\b[^>]*>/)[0]);
});

test("the boot script and its Content Security Policy are the home page's own", () => {
  assert.equal(inline(html).length, 1, 'exactly one inline script');
  assert.equal(inline(html)[0], inline(home)[0]);
  const csp = (doc) => attr(meta(doc, 'http-equiv', 'Content-Security-Policy'), 'content');
  assert.equal(csp(html), csp(home));
  assert.doesNotMatch(html, /\sstyle="/, 'inline style attributes need style-src unsafe-inline');
  assert.doesNotMatch(html, /\son[a-z]+="/, 'inline event handlers');
});

// A browser won't load ES modules from a file:// address: opened that way, the pages must not look like they run their
// scripts, and must say how to see them move
test('opened as a file, each page stays as it is without scripts and says how to run it', () => {
  for (const [name, doc] of [['index.html', home], ['how-it-moves.html', html]]) {
    const boot = inline(doc)[0];
    assert.match(boot, /if \(location\.protocol === 'file:'\) root\.dataset\.file = '';\s*else root\.classList\.replace\('no-js', 'js'\);/, name);
    const note = doc.match(/<p class="file-note">([\s\S]*?)<\/p>/);
    assert.ok(note, `${name}: no .file-note`);
    assert.match(note[1], /<code>python -m http\.server 8080<\/code>/, name);
    assert.match(note[1], /<code>http:\/\/localhost:8080\/<\/code>/, name);
  }
  const base = read('css/base.css');
  assert.match(base, /\.file-note \{\s*display: none;/);
  assert.match(base, /\[data-file\] \.file-note \{\s*display: block;/);
  // The header sits over the top of the page, where the note is: there it comes back into the flow, under the note
  assert.match(base, /\[data-file\] \.site-header \{\s*position: relative;/, 'the header would cover the note');
});

test('both pages change with the page-change styles', () => {
  for (const doc of [home, html]) {
    const sheets = tags(doc, 'link').filter((tag) => attr(tag, 'rel') === 'stylesheet').map((tag) => attr(tag, 'href'));
    assert.ok(sheets.includes('css/transitions.css'), sheets.join());
  }
});

test('scripts: GSAP from the repo, deferred, then the case module', () => {
  const external = tags(html, 'script').filter((tag) => attr(tag, 'src'));
  assert.deepEqual(external.map((tag) => attr(tag, 'src')), [
    'vendor/gsap/gsap.min.js',
    'vendor/gsap/ScrollTrigger.min.js',
    'vendor/gsap/SplitText.min.js',
    'vendor/gsap/Flip.min.js',
    'vendor/gsap/CustomEase.min.js',
    'js/case.js',
  ]);
  for (const tag of external.slice(0, -1)) assert.match(tag, /\sdefer[\s>]/);
  assert.equal(attr(external.at(-1), 'type'), 'module');
});

test('the Legendary pull link opens the home page on a Legendary', () => {
  const link = [...html.matchAll(/<a\b[^>]*href="([^"]*)"[^>]*>([\s\S]*?)<\/a>/g)].find((m) => text(m[2]) === 'See a Legendary pull');
  assert.ok(link, 'no "See a Legendary pull" link');
  assert.equal(link[1], './?pull=legendary#top');
});

test("the pack opening's timeline: each step's words say its numbers, in order, inside the total", () => {
  const figure = withClass(html, 'timeline')[0];
  assert.ok(figure, 'no timeline figure');
  const total = Number(attr(figure, 'data-total'));
  const steps = [...html.matchAll(/<li class="tween" data-start="([\d.]+)" data-end="([\d.]+)" data-ease="([\w.]+)">([\s\S]*?)<\/li>/g)];
  assert.ok(steps.length >= 8, `${steps.length} steps`);
  let previous = 0;
  for (const [, from, to, ease, body] of steps) {
    const [start, end] = [Number(from), Number(to)];
    assert.ok(start >= previous, `${start} comes before ${previous}`);
    previous = start;
    assert.ok(end > start && end <= total, `${start} to ${end} outside 0 to ${total}`);
    const words = text(body).match(/(\d+(?:\.\d+)?) to (\d+(?:\.\d+)?) s\b/);
    assert.ok(words, `no "a to b s" in: ${text(body)}`);
    assert.deepEqual([Number(words[1]), Number(words[2])], [start, end]);
    assert.match(ease, /^(out|move|pop|ramp|none|(sine|power1)\.(in|out|inOut))$/);
  }
  assert.equal(Math.max(...steps.map((step) => Number(step[2]))), total);
});

test("each step's bar is drawn over its own times; a staggered step has one line per element", () => {
  const total = attr(withClass(html, 'timeline')[0], 'data-total');
  // The chart's 0.5 s grid lines and axis are spaced by this number in the CSS
  assert.ok(read('css/case.css').includes(`--total: ${total};`), `case.css --total: ${total}`);
  const steps = [...html.matchAll(/<li class="tween" data-start="([\d.]+)" data-end="([\d.]+)"[^>]*>([\s\S]*?)<\/li>/g)];
  const close = (a, b) => Math.abs(a - b) < 1e-9;
  for (const [, start, end, body] of steps) {
    const svg = body.match(/<svg\b[^>]*>/)?.[0] ?? '';
    assert.equal(attr(svg, 'viewBox'), `0 0 ${total} 3`, `${start} to ${end}: the bar's scale`);
    const lines = [...body.matchAll(/<rect\b[^>]*>/g)].map(([tag]) => [Number(attr(tag, 'x')), Number(attr(tag, 'width'))]);
    assert.ok(lines.length > 0, `${start} to ${end}: no bar`);
    assert.ok(close(Math.min(...lines.map(([x]) => x)), Number(start)), `${start} to ${end}: the bar starts elsewhere`);
    assert.ok(close(Math.max(...lines.map(([x, width]) => x + width)), Number(end)), `${start} to ${end}: the bar ends elsewhere`);
    // a stagger's lines are as long as each other, one gap apart
    const gaps = lines.slice(1).map(([x], i) => x - lines[i][0]);
    assert.ok(lines.every(([, width]) => close(width, lines[0][1])), `${start} to ${end}: uneven lines`);
    assert.ok(gaps.every((gap) => close(gap, gaps[0]) && gap > 0), `${start} to ${end}: uneven gaps`);
  }
});

test("the text specimens show the home page's own words", () => {
  const sample = (effect) => {
    const match = html.match(new RegExp(`<p class="[^"]*\\bspecimen__sample\\b[^"]*" data-effect="${effect}"[^>]*>([\\s\\S]*?)</p>`));
    return match ? text(match[1]) : undefined;
  };
  const solarion = CARDS.find((card) => card.name === 'Solarion');
  assert.equal(sample('lines'), resultLine({ card: solarion, foil: false }));
  assert.equal(sample('label'), countText(ALL, CARDS.length));
  assert.equal(sample('number'), saleOf(null).price);
  const pish = home.match(/<p class="pish__line">([\s\S]*?)<\/p>/)[1];
  assert.equal(sample('words'), text(pish));
});

test('controls that need JavaScript start hidden, so no button does nothing', () => {
  for (const cls of ['motion-switch', 'timeline__play', 'specimen__play']) {
    const found = withClass(html, cls);
    assert.ok(found.length > 0, `no .${cls}`);
    for (const tag of found) assert.match(tag, /\shidden[\s>]/, tag);
  }
});

test('every image has alt text, a size and a source', () => {
  for (const tag of tags(html, 'img')) {
    assert.ok(attr(tag, 'alt') !== undefined, `alt: ${tag}`);
    assert.ok(attr(tag, 'width') && attr(tag, 'height'), `size: ${tag}`);
    assert.ok(attr(tag, 'src'), `src: ${tag}`);
  }
});

// The background past the hero follows the story to its places: the page says where it goes, when its pictures load,
// and what it does with less motion
test('the worlds section says where the background goes and what reduced motion does', () => {
  const section = html.match(/<section\b[^>]*\bid="worlds"[^>]*>([\s\S]*?)<\/section>/);
  assert.ok(section, 'no #worlds section');
  const words = text(section[1]);
  for (const place of ['shop', 'Wild', 'Crystal Abyss']) assert.ok(words.includes(place), place);
  assert.ok(words.includes('first scroll'), 'when it loads');
  assert.match(text(html.match(/<section\b[^>]*\bid="less-motion"[^>]*>([\s\S]*?)<\/section>/)[1]), /worlds/i);
});

// What the page says about the worlds is what the code does (a hiring reader checks one against the other)
test("the case page's lines about the worlds match the code", () => {
  const section = (id) => text(html.match(new RegExp(`<section\\b[^>]*\\bid="${id}"[^>]*>([\\s\\S]*?)<\\/section>`))[1]);
  const facts = (id) => section(id).split(/(?<=\.) /);
  const worlds = facts('worlds');
  // only the Wild and the Abyss run on the story's timeline; home follows the set itself (worlds.js)
  assert.match(worlds.find((line) => line.includes('0.8 s')) ?? '', /the Wild and the Abyss/i);
  // the canvas runs while the parts past the hero it watches are on screen (worlds.js observes them), not otherwise
  assert.ok(!section('worlds').includes('nothing past the hero'), 'the motes stop on a computer only once the story is gone');
  // the worlds' code waits for the first scroll with their pictures (main.js imports it then)
  assert.match(worlds.find((line) => line.includes('first scroll')) ?? '', /code/);
  // the Wild's circle is a clip-path too
  assert.match(facts('rules').find((line) => line.includes('clip-path')) ?? '', /Wild/);
  // the worlds' rules and the floating things' motion are pure modules with their own tests
  assert.match(section('tools'), /worlds/);
});

// Numbers mean nothing without how they were taken: the section gives both, and says where the page falls short
test('the Speed section gives the measured numbers and how they were measured', () => {
  const section = html.match(/<section\b[^>]*\bid="speed"[^>]*>([\s\S]*?)<\/section>/);
  assert.ok(section, 'no #speed section');
  assert.equal(withClass(section[0], 'speed__pending').length, 0, 'the placeholder is still there');
  const words = text(section[1]);
  for (const condition of ['nothing cached', '390 x 844', 'slowed 4 times', '1.44 Mbit/s', '562.5 ms', '1440 x 900']) {
    assert.ok(words.includes(condition), `condition: ${condition}`);
  }
  for (const number of ['2.60 s', '1.92 s', '0.38 s', '0.28 s', '241 KB', '203 KB', '128 ms', '96 ms']) {
    assert.ok(words.includes(number), `number: ${number}`);
  }
  assert.ok(words.includes('2.5 s'), "the line Google calls good, which the slow phone's home page misses");
});

// The worlds came after those numbers. On a busier machine every time runs slower, so they were measured again next
// to the build without them, in turn: the section dates both rounds and gives the comparison, what the worlds cost the
// pack's reveal, and what a slow line's rating does to the bytes (Chrome fetches lazy pictures sooner on 3G)
test('the Speed section dates its numbers and measures the worlds next to the build without them', () => {
  const words = text(html.match(/<section\b[^>]*\bid="speed"[^>]*>([\s\S]*?)<\/section>/)[1]);
  for (const fact of ['December 5', 'December 6', 'within 0.08 s', 'within 0.01 s', '245 KB in 33 requests', 'about 36 KB', 'first scroll', '193 ms against 172', '157 ms', 'about 1 MB']) {
    assert.ok(words.includes(fact), `fact: ${fact}`);
  }
});

// A project site can't serve robots.txt (it belongs at the domain's root), so the sitemap goes in by hand
test('the search section says how the pages reach search engines: a sitemap, sent through Search Console', () => {
  const section = html.match(/<section\b[^>]*\bid="search"[^>]*>([\s\S]*?)<\/section>/);
  assert.ok(section, 'no #search section');
  const words = text(section[1]);
  for (const part of ['sitemap', 'robots.txt', 'Search Console']) assert.ok(words.includes(part), part);
});

// The text a page shows, as written: no comments, scripts, styles or tags, entities left as they are
const shownText = (doc) =>
  doc
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<(script|style)\b[\s\S]*?<\/\1>/g, '')
    .replace(/<[^>]+>/g, '');

// "128" at a line's end and "ms" starting the next reads badly: a non-breaking space keeps a number with its unit,
// and a size's two numbers with their x
test('a number never parts from its unit at the end of a line', () => {
  for (const [name, doc] of [['index.html', home], ['how-it-moves.html', html]]) {
    const parted = shownText(doc).match(/\d (?:s|ms|px|KB|Mbit\/s|degrees)\b|\d x \d/g) ?? [];
    assert.deepEqual(parted, [], name);
  }
});
