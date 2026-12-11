// The home page's entry: starts each part once GSAP is here (see `ready` in motion.js), the hero first and each group
// in a task of its own (in-turn.js): the pack art often comes in just as the scripts start, and the browser can paint
// it between them.
import { ready, initMotionSwitch } from './motion.js';
import { inTurn } from './in-turn.js';
import { initOpening } from './opening.js';
import { initPackFeel } from './pack-feel.js';
import { initCollection } from './collection.js';
import { initInspect } from './inspect.js';
import { initStory } from './story.js';
import { initSet } from './set.js';
import { initVideo } from './video.js';
import { initFooter } from './footer.js';

// ScrollTrigger measures where everything sits when it refreshes. The hero grows and shrinks as the pull comes and
// goes, and the set as it is filtered, moving everything below them, so it measures again once their heights settle
// (the hero's once its pack opening has settled too: whenSettled).
// The worlds behind the page past the hero (worlds.js) start at the first scroll, and their code waits with their
// pictures, so the first screen loads what it did before them. Their modules are asked for all at once: imported
// alone, worlds.js would find its own imports only once it arrived, a round trip per wave on a slow line.
const WORLD_MODULES = ['worlds', 'world-rules', 'motes', 'mote-math'];

function loadWorlds(story) {
  for (const name of WORLD_MODULES) {
    document.head.append(Object.assign(document.createElement('link'), { rel: 'modulepreload', href: `js/${name}.js` }));
  }
  import('./worlds.js').then(
    ({ initWorlds }) => initWorlds({ story }),
    // offline or blocked: the page stays on the night behind it, as it was before the worlds
    () => {},
  );
}

function refreshWhenResized(el, whenSettled = (job) => job()) {
  if (!el || !('ResizeObserver' in window)) return;
  let height = el.offsetHeight;
  let timer = 0;
  const refresh = () => window.ScrollTrigger.refresh();
  new ResizeObserver(() => {
    if (el.offsetHeight === height) return;
    height = el.offsetHeight;
    clearTimeout(timer);
    timer = setTimeout(() => whenSettled(refresh), 200);
  }).observe(el);
}

if (ready) {
  let hero = null;
  let story = null;
  inTurn([
    () => {
      initMotionSwitch(document.querySelector('.motion-switch'));
      const opening = document.querySelector('.opening');
      // ?pull=legendary (or common, rare, very-rare, epic) decides the first pack's hit card: for showing the page off
      hero = opening ? initOpening(opening, { forcedHit: new URLSearchParams(location.search).get('pull') }) : null;
      if (opening) {
        initPackFeel(opening);
        initCollection(opening);
      }
    },
    () => {
      const opening = document.querySelector('.opening');
      if (opening) initInspect(opening);
      const section = document.querySelector('.story');
      // The story's card is the one you pulled last (Solarion until then)
      if (section) {
        story = initStory(section, { getHit: () => hero?.currentHit() ?? null, whenSettled: hero?.whenSettled });
      }
      const set = document.querySelector('.set');
      if (set) initSet(set);
      refreshWhenResized(document.querySelector('.hero'), hero?.whenSettled);
      refreshWhenResized(set);
    },
    () => {
      const watch = document.querySelector('.watch');
      if (watch) initVideo(watch);
      const footer = document.querySelector('.site-footer');
      if (footer) initFooter(footer);
      // the game's places behind the page past the hero, following the story: at the first scroll (a tap on the pack
      // doesn't scroll), or at once on a page reloaded part way down
      const worlds = () => loadWorlds(story ?? { timing: () => null });
      if (scrollY > 0) worlds();
      else addEventListener('scroll', worlds, { once: true, passive: true });
    },
  ]);
}
