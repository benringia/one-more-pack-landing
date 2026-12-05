// Runs jobs one after another, each in a task of its own: the first now, each next one once the browser has painted
// (a frame, then a task after it), so a picture that just came in shows before the next job starts, a tap is answered
// between jobs, and starting the page never makes one long stall. scheduler.yield() was tried first: Chrome ran its
// continuations ahead of the frame, so the pack art waited for every job and the heavy layout they left behind.
const afterPaint = (job) => requestAnimationFrame(() => setTimeout(job, 0));

export function inTurn(jobs, { defer = afterPaint } = {}) {
  const [first, ...rest] = jobs;
  if (!first) return;
  first();
  if (rest.length) defer(() => inTurn(rest, { defer }));
}
