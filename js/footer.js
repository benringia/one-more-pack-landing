// The footer. Pish's bubble pops up and his line comes in word by word the first time it is well on screen (with
// reduced motion it is simply there), and "Copy code" puts the gift code on the clipboard.
import { EASE, labelOf, streamWords, swapText, whenMotion } from './motion.js';

const { gsap } = window;

// How much of the bubble is on screen when he starts
const IN_VIEW = 0.6;
// How long "Copied" stays before the button reads "Copy code" again
const SHOWN_FOR = 2000;

export function initFooter(footer) {
  const line = footer.querySelector('.pish__line');
  if (line && 'IntersectionObserver' in window) sayOnce(line);
  const copy = footer.querySelector('.copy-code');
  const code = footer.querySelector('.gift-code');
  if (copy && code && navigator.clipboard?.writeText) initCopy(copy, code);
}

function sayOnce(line) {
  let said = false;
  whenMotion((context) => {
    if (said) return undefined;
    // The bubble waits out of sight, so its words can't vanish as they come on screen
    gsap.set(line, { opacity: 0 });
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.intersectionRatio < IN_VIEW) return;
        observer.disconnect();
        said = true;
        context.add(() => {
          gsap.fromTo(
            line,
            { opacity: 0, scale: 0.92 },
            {
              opacity: 1,
              scale: 1,
              duration: 0.5,
              ease: EASE.pop,
              transformOrigin: 'left top',
              clearProps: 'opacity,transform,transformOrigin',
            },
          );
        });
        streamWords(line);
      },
      { threshold: IN_VIEW },
    );
    observer.observe(line);
    return () => observer.disconnect();
  });
}

function initCopy(button, code) {
  const label = labelOf(button);
  const idle = label.textContent;
  let timer = 0;
  const say = (text) => {
    swapText(label, text);
    clearTimeout(timer);
    timer = setTimeout(() => swapText(label, idle), SHOWN_FOR);
  };
  button.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(code.textContent.trim());
      say('Copied');
    } catch {
      // Refused (no permission, or the page lost focus): the code is selected, ready to copy by hand
      getSelection()?.selectAllChildren(code);
      say("Couldn't copy");
    }
  });
  // Screen readers hear "Copied" too
  label.setAttribute('aria-live', 'polite');
  button.hidden = false;
}
