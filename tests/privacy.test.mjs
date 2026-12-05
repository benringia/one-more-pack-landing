// This repo is public, and nothing private may go into it: an employer's name, a job site, a phone number, resume
// notes. The words to look for are private themselves, so they live outside every repo, one per line, in
// ~/.private-terms ('#' starts a comment). On a computer without that file the check is skipped, and says so.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { homedir } from 'node:os';
import { extname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const FOLDER = fileURLToPath(new URL('..', import.meta.url));
const TERMS = join(homedir(), '.private-terms');
const BINARY = new Set(['.avif', '.webp', '.jpg', '.jpeg', '.png', '.gif', '.ico', '.woff2', '.woff', '.ttf', '.mp4', '.webm']);

// Every text file this repo publishes (GitHub Pages serves them all); never git's own files
function published() {
  const files = [];
  const walk = (dir) => {
    for (const name of readdirSync(dir)) {
      if (name === '.git' || name === 'node_modules') continue;
      const path = join(dir, name);
      if (statSync(path).isDirectory()) walk(path);
      else if (!BINARY.has(extname(name).toLowerCase())) files.push(path);
    }
  };
  walk(FOLDER);
  return files;
}

const escape = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// A phone number matches however it's spaced (dashes, dots, brackets); a word whatever its case
function matcher(term) {
  const digits = term.replace(/[\s().+-]/g, '');
  if (/^\d{7,}$/.test(digits)) return new RegExp(digits.split('').join('[\\s().-]*'));
  return new RegExp(escape(term), 'i');
}

test('no published file holds a private term (from ~/.private-terms)', (t) => {
  if (!existsSync(TERMS)) {
    t.skip(`no ${TERMS} on this computer: the private terms aren't checked`);
    return;
  }
  const terms = readFileSync(TERMS, 'utf8')
    .split(/\r?\n/)
    .map((line, index) => ({ line: index + 1, text: line.trim() }))
    .filter(({ text }) => text && !text.startsWith('#'))
    .map(({ line, text }) => ({ line, match: matcher(text) }));
  assert.ok(terms.length > 0, `${TERMS} lists no terms`);
  // a hit names the file and the term's line in ~/.private-terms, never the term
  const hits = published().flatMap((file) => {
    const text = readFileSync(file, 'utf8');
    return terms.filter(({ match }) => match.test(text)).map(({ line }) => `${relative(FOLDER, file)}: term on line ${line}`);
  });
  assert.deepEqual(hits, []);
});

test('the pages and the README carry no resume notes', () => {
  for (const name of ['index.html', 'how-it-moves.html', 'README.md']) {
    assert.doesNotMatch(readFileSync(join(FOLDER, name), 'utf8'), /\br[eé]sum[eé]\b/i, name);
  }
});
