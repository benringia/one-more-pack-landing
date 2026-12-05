// A pack opening is busy from the tear until its cards settle. Work that measures the page (ScrollTrigger's refresh,
// the story's rebuild) takes a phone a good part of a frame or more, so while a pack opens it waits: until the cards
// settle, or until the visitor scrolls away first (then the page must be measured before the story arrives). Each
// waiting job then runs in a task of its own, so two of them never make one long stall, and a job whose task comes
// after the next pack has started (Open one more, then a quick tear) waits for that pack too.

const nextTask = (job) => setTimeout(job, 0);

function watchScrollOnce(listener) {
  addEventListener('scroll', listener, { passive: true, once: true });
  return () => removeEventListener('scroll', listener);
}

export function createSettle({ defer = nextTask, watchScroll = watchScrollOnce } = {}) {
  const waiting = new Set();
  let busy = false;
  let unwatch = null;

  const settle = () => {
    busy = false;
    unwatch?.();
    unwatch = null;
    const jobs = [...waiting];
    waiting.clear();
    jobs.forEach((job) => defer(() => whenSettled(job)));
  };

  function whenSettled(job) {
    if (!busy) {
      job();
      return;
    }
    waiting.add(job);
    unwatch ??= watchScroll(settle);
  }

  return {
    start() {
      busy = true;
    },
    settle,
    whenSettled,
  };
}
