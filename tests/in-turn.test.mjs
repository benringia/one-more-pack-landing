import { test } from 'node:test';
import assert from 'node:assert/strict';
import { inTurn } from '../js/in-turn.js';

// A task queue the test runs by hand
function tasks() {
  const queue = [];
  return {
    defer: (job) => queue.push(job),
    runNext: () => queue.shift()?.(),
    get waiting() {
      return queue.length;
    },
  };
}

test('the first job runs now, and each next one in a task of its own, in order', () => {
  const { defer, runNext } = tasks();
  const ran = [];
  inTurn([() => ran.push('hero'), () => ran.push('story'), () => ran.push('footer')], { defer });
  assert.deepEqual(ran, ['hero']);
  runNext();
  assert.deepEqual(ran, ['hero', 'story']);
  runNext();
  assert.deepEqual(ran, ['hero', 'story', 'footer']);
});

test('the browser gets its turn only between jobs: none queued after the last', () => {
  const queue = tasks();
  inTurn([() => {}, () => {}], { defer: queue.defer });
  assert.equal(queue.waiting, 1);
  queue.runNext();
  assert.equal(queue.waiting, 0);
});

test('on its own, each next job waits until the browser has painted: a frame, then a task after it', () => {
  const frames = [];
  const timers = [];
  const had = 'requestAnimationFrame' in globalThis;
  const { requestAnimationFrame: frame, setTimeout: timeout } = globalThis;
  globalThis.requestAnimationFrame = (job) => frames.push(job);
  globalThis.setTimeout = (job) => timers.push(job);
  try {
    const ran = [];
    inTurn([() => ran.push('hero'), () => ran.push('story')]);
    assert.deepEqual({ ran, frames: frames.length, timers: timers.length }, { ran: ['hero'], frames: 1, timers: 0 });
    frames.shift()();
    assert.deepEqual({ ran, timers: timers.length }, { ran: ['hero'], timers: 1 });
    timers.shift()();
    assert.deepEqual(ran, ['hero', 'story']);
  } finally {
    globalThis.setTimeout = timeout;
    if (had) globalThis.requestAnimationFrame = frame;
    else delete globalThis.requestAnimationFrame;
  }
});

test('no jobs, nothing to do', () => {
  const queue = tasks();
  inTurn([], { defer: queue.defer });
  assert.equal(queue.waiting, 0);
});
