// A pack opening keeps work that measures the page (ScrollTrigger's refresh, the story's rebuild) waiting until its
// cards settle, or until the visitor scrolls away first; then each job runs in a task of its own.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createSettle } from '../js/settle.js';

// A stand-in for the browser: tasks wait in a queue until run, and the scroll watcher can be fired by hand
function world() {
  const tasks = [];
  const scroll = { listener: null, stops: 0 };
  const settle = createSettle({
    defer: (job) => tasks.push(job),
    watchScroll: (listener) => {
      scroll.listener = listener;
      return () => {
        scroll.listener = null;
        scroll.stops += 1;
      };
    },
  });
  const runTasks = () => tasks.splice(0).forEach((job) => job());
  return { settle, tasks, scroll, runTasks };
}

test('with no pack opening, a job runs at once', () => {
  const { settle, tasks } = world();
  let ran = 0;
  settle.whenSettled(() => (ran += 1));
  assert.equal(ran, 1);
  assert.equal(tasks.length, 0);
});

test('while a pack opens, jobs wait; when it settles each runs in its own task, in order, once', () => {
  const { settle, tasks, runTasks } = world();
  const ran = [];
  const story = () => ran.push('story');
  const refresh = () => ran.push('refresh');
  settle.start();
  settle.whenSettled(story);
  settle.whenSettled(refresh);
  settle.whenSettled(story);
  assert.deepEqual(ran, []);
  settle.settle();
  assert.equal(tasks.length, 2, 'one task per job');
  runTasks();
  assert.deepEqual(ran, ['story', 'refresh']);
  settle.whenSettled(refresh);
  assert.deepEqual(ran, ['story', 'refresh', 'refresh'], 'settled: at once again');
});

test('a visitor who scrolls before the cards settle gets the jobs then', () => {
  const { settle, scroll, runTasks } = world();
  let ran = 0;
  settle.start();
  settle.whenSettled(() => (ran += 1));
  assert.equal(typeof scroll.listener, 'function', 'watching for a scroll');
  scroll.listener();
  runTasks();
  assert.equal(ran, 1);
  assert.equal(scroll.listener, null, 'no longer watching');
  settle.whenSettled(() => (ran += 1));
  assert.equal(ran, 2, 'the rest of that opening runs jobs at once');
});

test('a job whose task comes after the next pack has started waits for that pack too', () => {
  const { settle, runTasks } = world();
  let ran = 0;
  settle.start();
  settle.whenSettled(() => (ran += 1));
  settle.settle();
  // "Open one more", then the new pack torn before the job's task runs
  settle.start();
  runTasks();
  assert.equal(ran, 0, 'still waiting');
  settle.settle();
  runTasks();
  assert.equal(ran, 1);
});

test('the scroll watch is set once per opening and stops when the cards settle', () => {
  const { settle, scroll } = world();
  settle.start();
  settle.whenSettled(() => {});
  const first = scroll.listener;
  settle.whenSettled(() => {});
  assert.equal(scroll.listener, first);
  settle.settle();
  assert.equal(scroll.listener, null);
  assert.equal(scroll.stops, 1);
  settle.settle();
  assert.equal(scroll.stops, 1, 'settling twice is harmless');
});
