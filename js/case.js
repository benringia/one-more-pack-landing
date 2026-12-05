// How this page moves: the Motion switch, the pack opening's timeline played back, and the text specimens. Nothing
// here moves until it's pressed.
import { ready, initMotionSwitch, popNumber, streamWords, swapText, textIn, whenMotion } from './motion.js';
import { CARDS } from './cards.js';
import { ALL, countText } from './set-filter.js';

const { gsap } = window;

// The timeline's Play: every bar empties, then each of its lines fills in real time, from its own start and with
// its step's own ease, while a playhead crosses the chart. Full motion only.
function initTimeline(figure) {
  const chart = figure.querySelector('.timeline__chart');
  const button = figure.querySelector('.timeline__play');
  const total = Number(figure.dataset.total);
  if (!chart || !button || !(total > 0)) return;
  const steps = [...figure.querySelectorAll('.tween')].map((step) => ({
    ease: step.dataset.ease,
    lines: [...step.querySelectorAll('.tween__bar rect')],
  }));
  const overlay = document.createElement('div');
  overlay.className = 'timeline__overlay';
  overlay.setAttribute('aria-hidden', 'true');
  const playhead = document.createElement('span');
  playhead.className = 'timeline__playhead';
  overlay.append(playhead);
  chart.append(overlay);
  let tl = null;
  let ghosts = false;

  // A faint copy behind each line shows where it will reach
  const addGhosts = () => {
    if (ghosts) return;
    ghosts = true;
    for (const line of steps.flatMap((step) => step.lines)) {
      const ghost = line.cloneNode();
      ghost.classList.add('tween__ghost');
      line.before(ghost);
    }
  };

  const play = () => {
    addGhosts();
    tl?.kill();
    tl = gsap.timeline({
      onComplete: () => {
        tl = null;
      },
    });
    tl.fromTo(
      playhead,
      { x: 0, opacity: 1 },
      { x: () => overlay.clientWidth - playhead.offsetWidth, duration: total, ease: 'none' },
      0,
    ).to(playhead, { opacity: 0, duration: 0.3, ease: 'none' });
    for (const { ease, lines } of steps) {
      for (const line of lines) {
        const start = Number(line.getAttribute('x'));
        const length = Number(line.getAttribute('width'));
        tl.fromTo(line, { scaleX: 0 }, { scaleX: 1, transformOrigin: '0% 50%', duration: length, ease }, start);
      }
    }
  };

  button.addEventListener('click', play);
  whenMotion(() => {
    button.hidden = false;
    // Motion turned down: the bars land full and the button goes
    return () => {
      tl?.progress(1);
      button.hidden = true;
    };
  });
}

// Each specimen's Play runs the home page's own function on its sample. With reduced motion they fade, as there.
function initSpecimens(list) {
  const all = countText(ALL, CARDS.length);
  const fire = countText('Ember', CARDS.filter((card) => card.element === 'Ember').length);
  let showingAll = true;
  const effects = {
    lines: (el) => textIn(el),
    label: (el) => {
      showingAll = !showingAll;
      swapText(el, showingAll ? all : fire);
    },
    number: (el) => popNumber(el, el.textContent),
    words: (el) => streamWords(el),
  };
  for (const specimen of list.querySelectorAll('.specimen')) {
    const sample = specimen.querySelector('.specimen__sample');
    const button = specimen.querySelector('.specimen__play');
    const effect = effects[sample?.dataset.effect];
    if (!button || !effect) continue;
    button.addEventListener('click', () => effect(sample));
    button.hidden = false;
  }
}

if (ready) {
  initMotionSwitch(document.querySelector('.motion-switch'));
  const timeline = document.querySelector('.timeline');
  if (timeline) initTimeline(timeline);
  const specimens = document.querySelector('.specimens');
  if (specimens) initSpecimens(specimens);
}
