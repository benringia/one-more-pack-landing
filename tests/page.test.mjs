// Static checks of index.html: what the page delivers before any script runs (search engines, no-JS visitors,
// screen readers), and that its set list matches the game's cards.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { CARDS, ELEMENT_ORDER, elementName, rarityKey } from '../js/cards.js';
import { saleOf } from '../js/sale.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const html = readFileSync(join(root, 'index.html'), 'utf8');

const SITE = 'https://benringia.github.io/one-more-pack-landing/';
const GAME = 'https://www.roblox.com/games/75599593337434';

const decode = (s) => s.replace(/&amp;/g, '&').replace(/&#39;|&apos;/g, "'").replace(/&quot;/g, '"').replace(/&nbsp;/g, ' ');
const text = (fragment) => decode(fragment.replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();
const tags = (name) => [...html.matchAll(new RegExp(`<${name}\\b[^>]*>`, 'g'))].map((m) => m[0]);
const attr = (tag, name) => tag.match(new RegExp(`\\s${name}="([^"]*)"`))?.[1];
const meta = (key, value) => tags('meta').find((tag) => attr(tag, key) === value);
// The opening tag of the first element whose class list includes the given class
const byClass = (cls) => html.match(new RegExp(`<[a-z]+\\b[^>]*\\bclass="(?:[^"]*\\s)?${cls}(?:\\s[^"]*)?"[^>]*>`))?.[0];
const elementText = (cls) => {
  const match = html.match(new RegExp(`<([a-z0-9]+)\\b[^>]*\\bclass="(?:[^"]*\\s)?${cls}(?:\\s[^"]*)?"[^>]*>([\\s\\S]*?)</\\1>`));
  return match ? text(match[2]) : undefined;
};

test('one h1, and it is the headline', () => {
  const h1s = [...html.matchAll(/<h1\b[^>]*>([\s\S]*?)<\/h1>/g)];
  assert.equal(h1s.length, 1);
  assert.equal(text(h1s[0][1]), 'One more pack.');
  assert.equal(attr(tags('h1')[0], 'id'), 'hero-title');
});

test('head: title, description, canonical, theme and social tags', () => {
  assert.equal(text(html.match(/<title>([\s\S]*?)<\/title>/)[1]), 'One More Pack: open packs and run a card shop in Roblox');
  const description = attr(meta('name', 'description'), 'content');
  assert.ok(description.length >= 70 && description.length <= 155, `description is ${description.length} characters`);
  assert.equal(attr(tags('link').find((tag) => attr(tag, 'rel') === 'canonical'), 'href'), SITE);
  assert.equal(attr(meta('property', 'og:url'), 'content'), SITE);
  assert.equal(attr(meta('property', 'og:image'), 'content'), `${SITE}img/og.jpg`);
  assert.ok(attr(meta('property', 'og:image:alt'), 'content').length > 20);
  assert.equal(attr(meta('name', 'twitter:card'), 'content'), 'summary_large_image');
  assert.match(html, /<html lang="en" class="no-js" data-motion="">/);
});

// A JPEG's size, from its start-of-frame segment (any SOF type: baseline, progressive...)
function jpegSize(bytes) {
  assert.deepEqual([...bytes.subarray(0, 3)], [0xff, 0xd8, 0xff], 'not a JPEG');
  for (let at = 2; at + 9 < bytes.length; ) {
    assert.equal(bytes[at], 0xff, `no segment marker at byte ${at}`);
    const type = bytes[at + 1];
    if (type >= 0xc0 && type <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(type)) {
      return { height: bytes.readUInt16BE(at + 5), width: bytes.readUInt16BE(at + 7) };
    }
    at += 2 + bytes.readUInt16BE(at + 2);
  }
  throw new Error('no start-of-frame segment');
}

test('the social image is there, a JPEG of the size the tags give', () => {
  const size = jpegSize(readFileSync(join(root, 'img/og.jpg')));
  assert.deepEqual(size, {
    width: Number(attr(meta('property', 'og:image:width'), 'content')),
    height: Number(attr(meta('property', 'og:image:height'), 'content')),
  });
  assert.deepEqual(size, { width: 1200, height: 630 });
});

test('structured data: a free Roblox VideoGame by Ben Clauser, with its trailer', () => {
  const block = html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/);
  assert.ok(block, 'no JSON-LD block');
  const data = JSON.parse(block[1]);
  assert.equal(data['@type'], 'VideoGame');
  assert.equal(data.name, 'One More Pack');
  assert.equal(data.url, GAME);
  assert.equal(data.gamePlatform, 'Roblox');
  assert.deepEqual(data.author, { '@type': 'Person', name: 'Ben Clauser' });
  assert.equal(data.offers.price, 0);
  assert.equal(data.trailer['@type'], 'VideoObject');
  assert.equal(data.trailer.duration, 'PT30S');
});

test('the inline boot script is allowed by its hash in the Content Security Policy', () => {
  const csp = attr(meta('http-equiv', 'Content-Security-Policy'), 'content');
  assert.ok(csp, 'no CSP meta tag');
  assert.match(csp, /object-src 'none'/);
  assert.doesNotMatch(csp, /'unsafe-inline'|'unsafe-eval'/);
  const inline = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((m) => m[1]);
  assert.equal(inline.length, 1, 'exactly one inline script');
  const hash = createHash('sha256').update(inline[0], 'utf8').digest('base64');
  assert.ok(csp.includes(`'sha256-${hash}'`), `CSP is missing 'sha256-${hash}'`);
  assert.doesNotMatch(html, /\sstyle="/, 'inline style attributes need style-src unsafe-inline');
  assert.doesNotMatch(html, /\son[a-z]+="/, 'inline event handlers');
});

test('scripts: GSAP from the repo, deferred, plugins after the core, then the page module', () => {
  const external = tags('script').filter((tag) => attr(tag, 'src'));
  assert.deepEqual(external.map((tag) => attr(tag, 'src')), [
    'vendor/gsap/gsap.min.js',
    'vendor/gsap/ScrollTrigger.min.js',
    'vendor/gsap/SplitText.min.js',
    'vendor/gsap/Flip.min.js',
    'vendor/gsap/CustomEase.min.js',
    'js/main.js',
  ]);
  for (const tag of external.slice(0, 5)) assert.match(tag, /\sdefer[\s>]/, `not deferred: ${tag}`);
  assert.equal(attr(external[5], 'type'), 'module');
});

test('every image has alt text, a size and a source', () => {
  for (const tag of tags('img')) {
    assert.notEqual(attr(tag, 'alt'), undefined, `no alt: ${tag}`);
    assert.ok(attr(tag, 'width') && attr(tag, 'height'), `no width/height: ${tag}`);
    assert.ok(attr(tag, 'src'), `no src: ${tag}`);
  }
});

test('the hero copy is the approved copy', () => {
  assert.equal(
    text(html.match(/<div class="hero__copy">\s*<p>([\s\S]*?)<\/p>/)[1]),
    'Run a card shop in Roblox. Rip packs, sell what you pull and keep the best. Then your cards come to life and fight beside you.',
  );
  assert.equal(elementText('hero__odds'), 'Real odds from the game: a Legendary in 1 of every 100 packs.');
  assert.equal(
    elementText('opening__hint'),
    'Your first pack is a gift from Pish: its last card is Very Rare or better. Drag the strip across to open it.',
  );
  const play = [...html.matchAll(/<a\b[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/g)].filter((m) => text(m[2]) === 'Play free on Roblox');
  assert.equal(play.length, 2, 'a play button in the hero and one in the footer');
  for (const m of play) assert.equal(m[1], GAME);
  const beats = [...html.matchAll(/<article class="beat" data-beat="([a-z]+)">\s*<h2>([\s\S]*?)<\/h2>/g)].map((m) => [m[1], text(m[2])]);
  assert.deepEqual(beats, [
    ['sell', 'Sell what you pull'],
    ['summon', 'Summon your cards'],
    ['bosses', 'Take on the bosses together'],
  ]);
});

test('controls that need JavaScript start hidden, so no button does nothing', () => {
  for (const cls of ['pack__strip', 'motion-switch', 'copy-code', 'opening__again', 'watch__toggle', 'set__filters']) {
    const tag = byClass(cls);
    assert.ok(tag, `no .${cls}`);
    assert.match(tag, /\shidden[\s>]/, `.${cls} is not hidden`);
  }
  assert.match(byClass('opening'), /data-state="sealed"/);
  assert.match(byClass('pull__result'), /aria-live="polite"/);
});

test('the set lists the 37 First Spark cards in the game order', () => {
  const items = [...html.matchAll(/<li class="set-card" data-element="([A-Za-z]+)" data-rarity="([a-z-]+)">([\s\S]*?)<\/li>/g)];
  assert.equal(items.length, 37);
  items.forEach((m, i) => {
    const card = CARDS[i];
    assert.equal(m[1], card.element, card.name);
    assert.equal(m[2], rarityKey(card.rarity), card.name);
    assert.match(m[3], new RegExp(`<p class="face__name">${card.name}</p>`));
    assert.match(m[3], new RegExp(`src="img/cards/${card.slug}-240.webp"`));
    assert.match(m[3], new RegExp(`alt="${card.art}"`));
    assert.match(text(m[3]), new RegExp(`${card.rarity} ${elementName(card.element)}$`));
  });
});

test('element filters use the names players read, in the wheel order', () => {
  const filters = html.match(/<div class="set__filters"[^>]*>([\s\S]*?)<\/div>/)[1];
  const buttons = [...filters.matchAll(/<button\b[^>]*data-element="([A-Za-z]+)"[^>]*>([\s\S]*?)<\/button>/g)].map((m) => [m[1], text(m[2])]);
  assert.deepEqual(buttons, [['all', 'All'], ...ELEMENT_ORDER.map((key) => [key, elementName(key)])]);
  const visible = text(html.replace(/<script[\s\S]*?<\/script>/g, ''));
  assert.doesNotMatch(visible, /\b(Ember|Tide|Bloom|Volt|Shade)\b/, 'an internal element key in visible text');
});

test('the trailer plays without JavaScript and loads nothing until asked', () => {
  const video = byClass('watch__video');
  assert.match(video, /\scontrols[\s>]/);
  assert.match(video, /\smuted[\s>]/);
  assert.match(video, /\splaysinline[\s>]/);
  assert.equal(attr(video, 'preload'), 'none');
  // A poster attribute loads with the page, sharing a slow line with the pack art: the same picture waits under the
  // video as a lazy image instead (a video with no frames yet draws transparent, so it shows through)
  assert.equal(attr(video, 'poster'), undefined);
  const poster = byClass('watch__poster');
  assert.ok(poster, 'a poster image');
  const frame = html.match(/<div class="watch__frame">([\s\S]*?)<\/div>/)[1];
  assert.ok(frame.includes(poster) && frame.indexOf(poster) < frame.indexOf(video), 'the poster sits under the video, in its frame');
  assert.equal(attr(poster, 'src'), 'video/trailer-poster.webp');
  assert.equal(attr(poster, 'loading'), 'lazy');
  assert.equal(attr(poster, 'alt'), '');
  const sources = tags('source').filter((tag) => attr(tag, 'src')?.startsWith('video/'));
  assert.deepEqual(sources.map((tag) => attr(tag, 'src')), ['video/trailer.webm', 'video/trailer.mp4']);
  assert.match(attr(sources[0], 'type'), /codecs=/, 'the AV1 source needs a codecs string so Safari skips it');
});

test('the footer gives the gift code and what it gives', () => {
  assert.equal(elementText('gift-code'), 'ONEMOREPACK');
  assert.equal(elementText('pish__line'), 'Your first pack is on me. Come and find me in the shop!');
  assert.match(text(html.match(/<footer[\s\S]*<\/footer>/)[0]), /\$250/);
});

test("the story's price and cash read as words; the digits that move are hidden from screen readers", () => {
  const { price, cashTo } = saleOf(null);
  const tag = html.match(/<p class="price-tag">([\s\S]*?)<\/p>/)[1];
  assert.ok(tag.includes(`<span class="visually-hidden">Price: ${price}</span>`), tag);
  assert.ok(tag.includes(`<span class="price-tag__amount" aria-hidden="true">${price}</span>`), tag);
  const cash = html.match(/<p class="cash">([\s\S]*?)<\/p>/)[1];
  assert.equal(text(cash.replace(/<span class="cash__digits"[^>]*>[\s\S]*?<\/span>/, '')), `Shop cash ${cashTo}`);
  assert.ok(cash.includes(`<span class="cash__digits" aria-hidden="true">${cashTo}</span>`), cash);
});

test("Pish's trot is one decorative picture of twelve frames", () => {
  const progress = html.match(/<div class="story__progress"[^>]*>([\s\S]*?)<\/div>/);
  assert.equal(attr(progress[0].match(/<div\b[^>]*>/)[0], 'aria-hidden'), 'true');
  const img = progress[1].match(/<img\b[^>]*>/)?.[0];
  assert.ok(img, 'no picture inside the progress line');
  assert.equal(attr(img, 'alt'), '');
  assert.equal(attr(img, 'src'), 'img/pish-trot.webp');
  assert.deepEqual([attr(img, 'width'), attr(img, 'height')], ['512', '384']);
});

test('the worlds sit behind the page: fixed, under everything, never catching a tap', () => {
  const css = readFileSync(join(root, 'css/home.css'), 'utf8');
  const rule = css.match(/\.worlds \{([^}]*)\}/)?.[1] ?? '';
  assert.match(rule, /position: fixed;/);
  assert.match(rule, /z-index: -1;/);
  assert.match(rule, /pointer-events: none;/);
});

test("a world's picture fills its layer, whatever the screen's shape (the picture element is a block in base.css)", () => {
  const css = readFileSync(join(root, 'css/home.css'), 'utf8');
  const rule = css.match(/\.worlds__layer picture,\s*\.worlds__layer img \{([^}]*)\}/)?.[1] ?? '';
  assert.match(rule, /width: 100%;/);
  assert.match(rule, /height: 100%;/);
});

test('the hero melts into the worlds instead of ending on a flat band', () => {
  const css = readFileSync(join(root, 'css/home.css'), 'utf8');
  // the shop picture fades out before the two dogs at its bottom corners show, under the copy
  assert.match(css, /\.js \.hero__backdrop \{\s*mask-image: linear-gradient\(180deg, #000 50%, transparent 76%\);/);
  // its shade fades out with it, or the shade's own bottom edge draws a line across the page
  assert.match(css, /\.js \.hero__shade \{[^}]*mask-image: linear-gradient\(180deg, #000 62%, transparent\);/);
  // on a computer no copy sits over the bottom right, so the dog peeking there stays, fading out before the hero's edge
  assert.match(css, /@media \(min-width: 60rem\) \{\s*\.js \.hero__backdrop \{\s*mask-image: linear-gradient\(180deg, #000 50%, transparent 76%\), radial-gradient\(17% 21% at 87% 82%, #000 50%, transparent 100%\);/);
});

// The head script sets .js before the first paint; worlds.js adds .has-worlds only once the page's modules have run.
// A hero rule keyed on that would restyle the first screen a second or two after it shows on a slow phone.
test('the first screen looks the same from its first frame: no hero rule waits for the worlds', () => {
  const css = readFileSync(join(root, 'css/home.css'), 'utf8');
  const late = [...css.matchAll(/([^{}]*\.has-worlds[^{]*)\{/g)].map((m) => m[1].trim()).filter((s) => /\.hero/.test(s));
  assert.deepEqual(late, []);
});
