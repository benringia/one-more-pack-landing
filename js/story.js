// The story: the card you pulled goes through the game in three beats, pinned to one screen and scrubbed by scroll.
// Sell it (it glides into the lit glass case, its price pops in, the shop's cash rolls up), summon it (the summon scene
// opens behind it in the shape of the card), take it to the bosses (a push to the boss scene). Pish trots along the
// progress line, his legs moving only while you scroll. With reduced motion, or a screen too short for the pinned
// stage, the beats stay stacked beside their scenes, as the CSS lays them out.
import { rarityKey } from './cards.js';
import { rollColumns, saleOf } from './sale.js';
import { beatAtMiddle, nearestBeat, shareInPin } from './story-place.js';
import { EASE, NUMBER_IN, whenMotion } from './motion.js';

const { gsap, ScrollTrigger, SplitText } = window;

// Tall enough for the pinned stage: stacked (phones) it needs about 40rem, side by side (60rem wide) 36rem
const PINNABLE = '(min-height: 40rem), (min-width: 60rem) and (min-height: 36rem)';
// How long each beat holds before the next starts, in the timeline's own units (scroll spreads them over the pin)
const HOLD = 0.5;
// Pish's trot is 12 frames, 4 across and 3 down, and one cycle carries him 1.2 of his widths
const FRAMES = 12;
const ACROSS = 4;
const DOWN = 3;
const STRIDE = 1.2;

const el = (tag, className, text) => {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
};

export function initStory(section, { getHit = () => null, whenSettled = (job) => job() } = {}) {
  const stage = section.querySelector('.story__stage');
  const visual = section.querySelector('.story__visual');
  const beats = ['sell', 'summon', 'bosses'].map((beat) => section.querySelector(`.beat[data-beat="${beat}"]`));
  const [sellScene, summonScene, bossesScene] = ['sell', 'summon', 'bosses'].map((scene) =>
    section.querySelector(`.scene--${scene}`),
  );
  const kase = section.querySelector('.case');
  const caseCard = section.querySelector('.case__card');
  const art = section.querySelector('.case__card .face__art');
  const name = section.querySelector('.case__name');
  const priceTag = section.querySelector('.price-tag');
  const priceWords = section.querySelector('.price-tag .visually-hidden');
  const priceAmount = section.querySelector('.price-tag__amount');
  const cashWords = section.querySelector('.cash__value .visually-hidden');
  const cashDigits = section.querySelector('.cash__digits');
  const progress = section.querySelector('.story__progress');
  const pish = section.querySelector('.story__pish');
  const sheet = section.querySelector('.story__sheet');
  const parts = [stage, visual, ...beats, sellScene, summonScene, bossesScene, kase, caseCard, art, name, priceTag];
  if ([...parts, priceWords, priceAmount, cashWords, cashDigits, progress, pish, sheet].some((part) => !part)) return;

  let sale = saleOf(getHit());
  let pending = null; // a pull not shown yet: it waits for the opening to settle, and for the story to be below the viewport
  let pinned = null; // while pinned: { progress(), timing(), rebuild() }

  // Puts a sale in the page: the card in the case, its price, and the cash after it sold
  function show({ pull: { card, foil }, price, cashTo }) {
    caseCard.dataset.rarity = rarityKey(card.rarity);
    caseCard.toggleAttribute('data-foil', foil);
    art.srcset = `img/cards/${card.slug}-240.webp 240w, img/cards/${card.slug}-480.webp 480w`;
    art.src = `img/cards/${card.slug}-240.webp`;
    art.alt = card.art;
    name.textContent = card.name;
    priceWords.textContent = `Price: ${price}`;
    priceAmount.textContent = price;
    cashWords.textContent = cashTo;
    cashDigits.textContent = cashTo;
  }

  function apply(next) {
    pending = null;
    sale = next;
    if (pinned) pinned.rebuild();
    else show(sale);
  }

  // Only while the story is below the viewport, where nothing it changes can be seen
  function applyPending() {
    if (pending && !(pinned && pinned.progress() > 0)) apply(pending);
  }

  show(sale);
  document.addEventListener('omp:pull', () => {
    pending = saleOf(getHit());
    // Stacked, the new sale is a few words and a picture. Pinned, the rebuild measures the page, which would stall
    // the pack opening above: it waits until the cards settle (whenSettled, from opening.js)
    if (pinned) whenSettled(applyPending);
    else apply(pending);
  });
  ScrollTrigger.addEventListener('refresh', () => requestAnimationFrame(applyPending));

  // ---------- Keeping the reader's place ----------
  // A resize or a rotation re-measures the pin (its length follows the screen's height), or swaps it for the stacked
  // beats or back: the reader carries on from where they were, never landing past a beat or snapped on to the next.

  // Stacked, the beat the reader is at is noted once their scroll settles: a resize moves the layout before any of
  // its handlers can look
  let lastBeat = null;
  let settling = 0;
  const beatInView = () =>
    beatAtMiddle(
      section.getBoundingClientRect(),
      beats.map((beat) => beat.getBoundingClientRect().top),
      innerHeight / 2,
    );
  const noteBeat = () => {
    clearTimeout(settling);
    settling = setTimeout(() => {
      if (!pinned) lastBeat = beatInView();
    }, 150);
  };
  addEventListener('scroll', noteBeat, { passive: true });

  // Scrolls to a share of the pin's length, unless already there (a scroll set mid-fling would stop the fling)
  function scrollToShare(pinTrigger, share) {
    const target = pinTrigger.start + share * (pinTrigger.end - pinTrigger.start);
    if (Math.abs(target - scrollY) > 1) pinTrigger.scroll(target);
  }

  // ---------- The pinned stage ----------

  function pin() {
    // Stacked until now (a resize, a rotation or the Motion switch): the reader carries on from the beat they were at
    const resumeAt = lastBeat;
    section.classList.add('story--pinned');
    const track = el('span', 'story__track');
    const fill = el('span', 'story__fill');
    track.append(fill);
    progress.prepend(track);
    const pinTrigger = ScrollTrigger.create({
      trigger: stage,
      start: 'top top',
      end: () => `+=${innerWidth < 720 ? 220 : 300}%`,
      pin: true,
      anticipatePin: 1,
      invalidateOnRefresh: true,
    });
    let built = build(pinTrigger, fill);
    pinned = {
      progress: () => built.trigger()?.progress ?? 0,
      // the timeline as played (its lag behind the scroll included) and where its two changes run, as shares of it:
      // the worlds behind the page follow it (worlds.js)
      timing() {
        const trigger = built.trigger();
        return trigger ? { progress: trigger.animation.progress(), ...built.windows } : null;
      },
      rebuild() {
        built.revert();
        show(sale);
        built = build(pinTrigger, fill);
      },
    };
    if (resumeAt !== null) requestAnimationFrame(() => scrollToShare(pinTrigger, built.points[resumeAt]));

    // Where the reader is comes from the pin as last measured: a refresh resets every trigger before it says it's
    // starting, and the new measures only exist once it's done
    let measured = { start: pinTrigger.start, end: pinTrigger.end };
    let place = null;
    const remember = () => {
      place = shareInPin(scrollY, measured);
    };
    const restore = () => {
      if (place !== null) scrollToShare(pinTrigger, place);
      place = null;
      measured = { start: pinTrigger.start, end: pinTrigger.end };
    };
    ScrollTrigger.addEventListener('refreshInit', remember);
    ScrollTrigger.addEventListener('refresh', restore);

    return () => {
      const share = shareInPin(scrollY, measured);
      const at = share === null ? null : nearestBeat(built.points, share);
      ScrollTrigger.removeEventListener('refreshInit', remember);
      ScrollTrigger.removeEventListener('refresh', restore);
      built.revert();
      pinned = null;
      track.remove();
      section.classList.remove('story--pinned');
      if (pending) apply(pending);
      // Stacked now: the reader lands on the beat they were reading, once the pin's spacer is gone
      if (at !== null) requestAnimationFrame(() => beats[at].scrollIntoView({ block: 'start' }));
    };
  }

  // Where the case card sits in the visual, from layout (transforms left out): the lifted copy starts there and the
  // summon scene opens from there. The case is centred with translate: -50% 0.
  const cardBox = () => ({
    left: sellScene.offsetLeft + kase.offsetLeft - kase.offsetWidth / 2 + caseCard.offsetLeft,
    top: sellScene.offsetTop + kase.offsetTop + caseCard.offsetTop,
    width: caseCard.offsetWidth,
    height: caseCard.offsetHeight,
  });
  const lift = () => 0.1 * sellScene.offsetHeight;
  // The summon scene clipped to the lifted card, its corners the card's own (.face: border-radius 7% / 5%)
  function cardClip() {
    const { left, top, width, height } = cardBox();
    const t = top - lift() - summonScene.offsetTop;
    const l = left - summonScene.offsetLeft;
    const r = summonScene.offsetWidth - l - width;
    const b = summonScene.offsetHeight - t - height;
    return `inset(${t}px ${r}px ${b}px ${l}px round ${0.07 * width}px / ${0.05 * height}px)`;
  }
  const fullClip = () => {
    const radius = parseFloat(getComputedStyle(summonScene).borderTopLeftRadius) || 0;
    return `inset(0px 0px 0px 0px round ${radius}px / ${radius}px)`;
  };

  // The cash as columns that roll (see sale.js), in place of its text until the build is reverted
  function makeRoll() {
    const plan = rollColumns(sale.cashFrom, sale.cashTo);
    const row = el('span', 'roll');
    row.append(el('span', null, plan.prefix));
    const columns = plan.columns.map((path) => {
      const strip = el('span', 'roll__strip');
      strip.append(...path.map((char) => el('span', null, char)));
      const column = el('span', 'roll__col');
      column.append(strip);
      row.append(column);
      return { column, strip, steps: path.length - 1 };
    });
    cashDigits.replaceChildren(row);
    return { columns, added: plan.added };
  }

  function makeTwin() {
    const twin = el('div', 'story__lift');
    twin.setAttribute('aria-hidden', 'true');
    twin.dataset.rarity = caseCard.dataset.rarity;
    twin.toggleAttribute('data-foil', caseCard.hasAttribute('data-foil'));
    twin.append(caseCard.querySelector('.face').cloneNode(true));
    visual.append(twin);
    return twin;
  }

  // Every tween in the story states where it starts (fromTo), so the timeline never depends on what the page looked
  // like when a resize re-measured it; the ones after the start wait to render (immediateRender: false). A stagger
  // is written as one tween per element: after a refresh, GSAP puts back only the first target's start state.
  function stagger(tl, targets, from, to, at, gap) {
    [...targets].forEach((target, index) => tl.fromTo(target, { ...from }, { ...to }, at + index * gap));
  }

  // The old copy leaves up into a blur, the new arrives from below
  function swapCopy(tl, from, to, at) {
    stagger(
      tl,
      from.children,
      { y: 0, opacity: 1, filter: 'blur(0px)' },
      { y: -12, opacity: 0, filter: 'blur(3px)', duration: 0.35, ease: 'power1.in', immediateRender: false },
      at,
      0.05,
    );
    stagger(
      tl,
      to.children,
      { y: 12, opacity: 0, filter: 'blur(3px)' },
      { y: 0, opacity: 1, filter: 'blur(0px)', duration: 0.5, ease: EASE.out },
      at + 0.3,
      0.05,
    );
  }

  // The columns the new value adds make room first (the rest slide over from where they stood), then every column
  // rolls to its new character, the rightmost first, the way a count carries
  function addRoll(tl, { columns, added }, at) {
    if (added > 0) {
      const room = () => columns.slice(0, added).reduce((sum, { column }) => sum + column.offsetWidth, 0);
      tl.fromTo(
        columns.slice(added).map(({ column }) => column),
        { x: () => -room() },
        { x: 0, duration: 0.4, ease: EASE.move },
        at,
      );
    }
    columns
      .filter(({ steps }) => steps > 0)
      .reverse()
      .forEach(({ strip, steps }, index) => {
        tl.fromTo(
          strip,
          { yPercent: 0 },
          { yPercent: (-100 * steps) / (steps + 1), duration: 0.6, ease: EASE.out },
          at + 0.1 + index * 0.06,
        );
      });
  }

  function build(pinTrigger, fill) {
    let trigger = null;
    let points = [];
    let windows = null;
    const context = gsap.context(() => {
      const twin = makeTwin();
      const roll = makeRoll();
      const price = SplitText.create(priceAmount, { type: 'chars', aria: 'none' });
      const tl = gsap.timeline({ defaults: { ease: EASE.out } });

      // Sell: the card glides down into the lit case, its price pops in, the cash rolls up
      tl.fromTo(
        caseCard,
        {
          x: () => -0.3 * sellScene.offsetWidth,
          y: () => -1.1 * (kase.offsetTop + caseCard.offsetTop + caseCard.offsetHeight),
          rotation: -14,
        },
        { x: 0, y: 0, rotation: 0, duration: 0.75, ease: EASE.move },
        0,
      )
        .fromTo(priceTag, { opacity: 0 }, { opacity: 1, duration: 0.1, ease: 'none' }, 0.55);
      stagger(tl, price.chars, NUMBER_IN.from, NUMBER_IN.to, 0.6, NUMBER_IN.gap);
      addRoll(tl, roll, 0.9);
      const sold = tl.duration();

      // Summon: a copy of the card takes its place and lifts out of the case, and the summon scene opens behind it
      // from its shape. (A switch is a fromTo lasting a hundredth.)
      const summonGo = sold + HOLD;
      const later = { immediateRender: false };
      swapCopy(tl, beats[0], beats[1], summonGo);
      tl.fromTo(twin, { opacity: 0 }, { opacity: 1, duration: 0.01 }, summonGo)
        .fromTo(caseCard, { opacity: 1 }, { opacity: 0, duration: 0.01, ...later }, summonGo)
        .fromTo(
          twin,
          { width: () => cardBox().width, x: () => cardBox().left, y: () => cardBox().top },
          { y: () => cardBox().top - lift(), duration: 0.5 },
          summonGo,
        )
        .fromTo(summonScene, { opacity: 0 }, { opacity: 1, duration: 0.01 }, summonGo + 0.4)
        .fromTo(summonScene, { clipPath: cardClip }, { clipPath: fullClip, duration: 1, ease: EASE.move }, summonGo + 0.4)
        .fromTo(twin, { opacity: 1 }, { opacity: 0, duration: 0.3, ease: 'none', ...later }, summonGo + 1.1)
        .fromTo(sellScene, { opacity: 1 }, { opacity: 0, duration: 0.01, ...later }, summonGo + 1.4);
      const summoned = tl.duration();

      // Bosses: the summon scene is pushed out to the left as the boss scene comes in from the right
      const bossesGo = summoned + HOLD;
      swapCopy(tl, beats[1], beats[2], bossesGo);
      tl.fromTo(
        summonScene,
        { xPercent: 0, opacity: 1, filter: 'blur(0px)' },
        { xPercent: -22, opacity: 0, filter: 'blur(10px)', duration: 0.6, ease: EASE.move, ...later },
        bossesGo,
      ).fromTo(
          bossesScene,
          { xPercent: 22, opacity: 0, filter: 'blur(10px)' },
          { xPercent: 0, opacity: 1, filter: 'blur(0px)', duration: 0.6, ease: EASE.move },
          bossesGo + 0.2,
        );
      const bossed = tl.duration();
      const end = bossed + HOLD;

      // Pish walks the whole line as it fills, his legs following the distance he covers
      let step = 1;
      let lastX = 0;
      let walked = 0;
      let frame = 0;
      let facing = 1;
      const measure = () => {
        step = (STRIDE * pish.offsetWidth) / FRAMES || 1;
      };
      const walk = () => {
        const x = gsap.getProperty(pish, 'x');
        const moved = x - lastX;
        lastX = x;
        if (!moved) return;
        // he turns to face the way he walks, so scrolling back up never makes him moonwalk
        const way = Math.sign(moved);
        if (way !== facing) {
          facing = way;
          gsap.set(pish, { scaleX: way });
        }
        walked += Math.abs(moved);
        const next = Math.floor(walked / step) % FRAMES;
        if (next === frame) return;
        frame = next;
        gsap.set(sheet, { xPercent: (-100 / ACROSS) * (next % ACROSS), yPercent: (-100 / DOWN) * Math.floor(next / ACROSS) });
      };
      measure();
      tl.fromTo(fill, { scaleX: 0 }, { scaleX: 1, duration: end, ease: 'none' }, 0).fromTo(
        pish,
        { x: 0 },
        { x: () => progress.clientWidth - pish.offsetWidth, duration: end, ease: 'none', onUpdate: walk },
        0,
      );

      points = [sold / end, summoned / end, bossed / end];
      windows = { summon: [summonGo / end, summoned / end], bosses: [bossesGo / end, bossed / end] };
      trigger = ScrollTrigger.create({
        animation: tl,
        start: () => pinTrigger.start,
        end: () => pinTrigger.end,
        scrub: 0.8,
        // each beat in the direction you scroll, and the pin's two ends so leaving it never pulls you back in
        snap: {
          snapTo: [0, ...points, 1],
          duration: { min: 0.3, max: 0.8 },
          delay: 0.1,
          inertia: false,
          ease: EASE.move,
        },
        invalidateOnRefresh: true,
        onRefresh: measure,
        onLeaveBack: () => requestAnimationFrame(applyPending),
      });

      return () => {
        twin.remove();
        cashDigits.textContent = sale.cashTo;
        gsap.set([pish, sheet], { clearProps: 'transform' });
      };
    });
    // points: where each beat rests in the scrub, 0 to 1; windows: where the summon and bosses changes run
    return { trigger: () => trigger, points, windows, revert: () => context.revert() };
  }

  whenMotion(() => {
    const sizes = gsap.matchMedia();
    sizes.add(PINNABLE, pin);
    return () => sizes.revert();
  });

  // Pinned, the story's timing (see pin); null while it's stacked
  return { timing: () => pinned?.timing() ?? null };
}
