// The page change between the home page and How this page moves: both pages opt in to a cross-document view
// transition, the boot script in each page's head says which way it slides and keeps the pack out of it when the
// pack can't be seen, and reduced motion turns it off.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = (path) => readFileSync(join(root, path), 'utf8');
const css = read('css/transitions.css');
const pages = { 'index.html': read('index.html'), 'how-it-moves.html': read('how-it-moves.html') };
const script = pages['index.html'].match(/<script>([\s\S]*?)<\/script>/)[1];

// The pack as the boot script sees it: where it is on an 800 px screen, and how it's drawn
const fakePack = ({ top = 100, bottom = 400, visibility = 'visible', opacity = '1' } = {}) => ({
  style: {},
  box: { top, bottom },
  getBoundingClientRect() {
    return this.box;
  },
  computed: { visibility, opacity },
});

// Runs the boot script against a stand-in for the browser and returns the listeners it added
function boot({ path = '/projects/one-more-pack/', pack = null } = {}) {
  const listeners = {};
  runInNewContext(script, {
    document: {
      documentElement: { classList: { replace() {} }, dataset: {} },
      querySelector: (selector) => (selector === '.pack' ? pack : null),
    },
    localStorage: { getItem: () => null },
    location: { pathname: path },
    innerHeight: 800,
    getComputedStyle: (el) => el.computed,
    addEventListener: (type, listener) => {
      listeners[type] = listener;
    },
  });
  return listeners;
}

const pageChange = () => ({ viewTransition: { types: new Set() } });

test('the page change slides forward onto How this page moves and back onto the home page', () => {
  const lands = (path) => {
    const event = pageChange();
    boot({ path }).pagereveal(event);
    return [...event.viewTransition.types];
  };
  assert.deepEqual(lands('/projects/one-more-pack/how-it-moves.html'), ['forward']);
  assert.deepEqual(lands('/projects/one-more-pack/how-it-moves'), ['forward']);
  assert.deepEqual(lands('/projects/one-more-pack/'), ['back']);
  assert.deepEqual(lands('/projects/one-more-pack/index.html'), ['back']);
});

test('the pack flies only while it can be seen, on the page it leaves and on the page it lands on', () => {
  for (const type of ['pageswap', 'pagereveal']) {
    const seen = fakePack();
    boot({ pack: seen })[type](pageChange());
    assert.equal(seen.style.viewTransitionName, '', `${type}: in sight`);
    const unseen = [{ top: -500, bottom: 0 }, { top: 800, bottom: 1100 }, { visibility: 'hidden' }, { opacity: '0' }];
    for (const how of unseen) {
      const pack = fakePack(how);
      boot({ pack })[type](pageChange());
      assert.equal(pack.style.viewTransitionName, 'none', `${type}: ${JSON.stringify(how)}`);
    }
  }
});

test('a pack left out of one page change flies in the next', () => {
  const pack = fakePack({ top: -500, bottom: 0 });
  const listeners = boot({ pack });
  listeners.pageswap(pageChange());
  assert.equal(pack.style.viewTransitionName, 'none');
  // back on this page (from the back-forward cache) with the pack in sight
  pack.box = { top: 100, bottom: 400 };
  listeners.pagereveal(pageChange());
  assert.equal(pack.style.viewTransitionName, '');
});

test('without a page change nothing is touched', () => {
  const pack = fakePack({ visibility: 'hidden' });
  const listeners = boot({ pack });
  listeners.pageswap({ viewTransition: null });
  listeners.pagereveal({ viewTransition: null });
  assert.equal(pack.style.viewTransitionName, undefined);
});

test('both pages opt in, and each has one pack to carry the name', () => {
  assert.match(css, /@view-transition\s*\{\s*navigation:\s*auto;\s*\}/);
  assert.match(css, /\n\.pack\s*\{\s*view-transition-name:\s*pack;\s*\}/);
  for (const [name, html] of Object.entries(pages)) {
    const packs = html.match(/\sclass="(?:[^"]*\s)?pack(?:\s[^"]*)?"/g) ?? [];
    assert.equal(packs.length, 1, `${name}: ${packs.length} elements named pack (two would cancel the page change)`);
  }
});

// Each rule that names an animation: its selectors and the animation
const rules = [...css.matchAll(/([^{}]+)\{\s*animation-name:\s*([\w-]+);\s*\}/g)].map(([, selectors, name]) => ({
  selectors: selectors.replace(/\/\*[\s\S]*?\*\//g, '').split(',').map((selector) => selector.trim()),
  name,
}));
const slide = (type, part) => `:root:active-view-transition-type(${type})::view-transition-${part}`;
const ruleFor = (type, part) => rules.find((rule) => rule.selectors.includes(`${slide(type, part)}(root)`));

test('the page change: 0.5 s on the move ease, sliding 22% of the screen through a 10 px blur, each way', () => {
  assert.match(css, /::view-transition-group\(\*\)\s*\{[^}]*animation-duration:\s*0\.5s;[^}]*animation-timing-function:\s*var\(--ease-move\);/);
  const named = (type, part) => ruleFor(type, part)?.name;
  const frames = (name) => css.match(new RegExp(`@keyframes ${name}\\s*\\{\\s*(from|to)\\s*\\{([^}]*)\\}\\s*\\}`));
  for (const [type, away] of [['forward', -22], ['back', 22]]) {
    const [, outEnd, out] = frames(named(type, 'old')) ?? [];
    const [, inStart, into] = frames(named(type, 'new')) ?? [];
    assert.equal(outEnd, 'to', `${type}: the old page leaves`);
    assert.equal(inStart, 'from', `${type}: the new page arrives`);
    for (const [body, x] of [[out, away], [into, -away]]) {
      // vw, not %: a pack sliding with its page (below) moves as far as the page does
      assert.match(body, new RegExp(`translateX\\(${x}vw\\)`), `${type}: slides ${x}vw`);
      assert.match(body, /filter:\s*blur\(10px\);/);
      assert.match(body, /opacity:\s*0;/);
    }
  }
});

test('a pack in sight on only one of the two pages slides with its page instead of fading where it stands', () => {
  for (const type of ['forward', 'back']) {
    for (const part of ['old', 'new']) {
      const selectors = ruleFor(type, part)?.selectors ?? [];
      assert.ok(selectors.includes(`${slide(type, part)}(pack):only-child`), `${type} ${part}: ${selectors.join(', ')}`);
    }
  }
});

test('reduced motion turns the page change off: the switch, or the system setting unless the switch says full', () => {
  const parts = ['group', 'old', 'new'];
  assert.ok(parts.every((part) => css.includes(`:root[data-motion="reduce"]::view-transition-${part}(*)`)));
  const media = css.match(/@media \(prefers-reduced-motion: reduce\) \{([\s\S]*?)\n\}/)?.[1] ?? '';
  assert.ok(parts.every((part) => media.includes(`:root:not([data-motion="full"])::view-transition-${part}(*)`)));
  assert.equal(css.match(/animation: none !important;/g)?.length, 2);
});
