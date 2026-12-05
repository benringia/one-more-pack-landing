// The display font is cut to what the pages use (base.css says how): on a slow phone it shares the line with the
// pack art. These read the font file itself, so a re-cut or a new heading can't quietly fall back to another font.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { brotliDecompressSync } from 'node:zlib';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = (file) => readFileSync(join(root, file), 'utf8');

// WOFF2's numbered table tags (the spec's "known tags" list, in order)
const KNOWN_TAGS = [
  'cmap', 'head', 'hhea', 'hmtx', 'maxp', 'name', 'OS/2', 'post', 'cvt ', 'fpgm', 'glyf', 'loca', 'prep', 'CFF ',
  'VORG', 'EBDT', 'EBLC', 'gasp', 'hdmx', 'kern', 'LTSH', 'PCLT', 'VDMX', 'vhea', 'vmtx', 'BASE', 'GDEF', 'GPOS',
  'GSUB', 'EBSC', 'JSTF', 'MATH', 'CBDT', 'CBLC', 'COLR', 'CPAL', 'SVG ', 'sbix', 'acnt', 'avar', 'bdat', 'bloc',
  'bsln', 'cvar', 'fdsc', 'feat', 'fmtx', 'fvar', 'gvar', 'hsty', 'just', 'lcar', 'mort', 'morx', 'opbd', 'prop',
  'trak', 'Zapf', 'Silf', 'Glat', 'Gloc', 'Feat', 'Sill',
];

// The untransformed tables of a single-font WOFF2 file, by tag
function woff2Tables(file) {
  const buf = readFileSync(join(root, file));
  assert.equal(buf.toString('latin1', 0, 4), 'wOF2', `${file} is not WOFF2`);
  assert.notEqual(buf.toString('latin1', 4, 8), 'ttcf', `${file} is a collection`);
  const numTables = buf.readUInt16BE(12);
  const compressedSize = buf.readUInt32BE(20);
  let at = 48;
  const base128 = () => {
    let value = 0;
    for (let i = 0; i < 5; i++) {
      const byte = buf[at++];
      value = value * 128 + (byte & 0x7f);
      if (!(byte & 0x80)) return value;
    }
    throw new Error(`${file}: bad UIntBase128`);
  };
  const directory = [];
  for (let i = 0; i < numTables; i++) {
    const flags = buf[at++];
    let tag = KNOWN_TAGS[flags & 0x3f];
    if ((flags & 0x3f) === 63) {
      tag = buf.toString('latin1', at, at + 4);
      at += 4;
    }
    const version = flags >> 6;
    const origLength = base128();
    // glyf and loca are transformed at version 0, every other table at any version but 0
    const transformed = tag === 'glyf' || tag === 'loca' ? version === 0 : version !== 0;
    directory.push({ tag, transformed, length: transformed ? base128() : origLength });
  }
  const data = brotliDecompressSync(buf.subarray(at, at + compressedSize));
  const tables = {};
  let offset = 0;
  for (const { tag, transformed, length } of directory) {
    if (!transformed) tables[tag] = data.subarray(offset, offset + length);
    offset += length;
  }
  return tables;
}

// fvar: each axis's min, default and max
function axesOf({ fvar }) {
  const axes = {};
  const first = fvar.readUInt16BE(4);
  const count = fvar.readUInt16BE(8);
  const size = fvar.readUInt16BE(10);
  const fixed = (at) => fvar.readInt32BE(at) / 65536;
  for (let i = 0; i < count; i++) {
    const at = first + i * size;
    axes[fvar.toString('latin1', at, at + 4)] = { min: fixed(at + 4), default: fixed(at + 8), max: fixed(at + 12) };
  }
  return axes;
}

// cmap: every character the font has a glyph for (its Unicode format 4 and format 12 subtables)
function charactersOf({ cmap }) {
  const chars = new Set();
  const count = cmap.readUInt16BE(2);
  for (let i = 0; i < count; i++) {
    const platform = cmap.readUInt16BE(4 + i * 8);
    const at = cmap.readUInt32BE(8 + i * 8);
    if (platform !== 0 && platform !== 3) continue;
    const format = cmap.readUInt16BE(at);
    if (format === 4) {
      const segments = cmap.readUInt16BE(at + 6) / 2;
      const ends = at + 14;
      const starts = ends + segments * 2 + 2;
      const deltas = starts + segments * 2;
      const rangeOffsets = deltas + segments * 2;
      for (let s = 0; s < segments; s++) {
        const end = cmap.readUInt16BE(ends + s * 2);
        const start = cmap.readUInt16BE(starts + s * 2);
        const delta = cmap.readUInt16BE(deltas + s * 2);
        const rangeOffset = cmap.readUInt16BE(rangeOffsets + s * 2);
        for (let c = start; c <= end && c !== 0xffff; c++) {
          const glyph = rangeOffset
            ? cmap.readUInt16BE(rangeOffsets + s * 2 + rangeOffset + (c - start) * 2)
            : (c + delta) & 0xffff;
          if (glyph) chars.add(c);
        }
      }
    } else if (format === 12) {
      const groups = cmap.readUInt32BE(at + 12);
      for (let g = 0; g < groups; g++) {
        const start = cmap.readUInt32BE(at + 16 + g * 12);
        const end = cmap.readUInt32BE(at + 20 + g * 12);
        for (let c = start; c <= end; c++) chars.add(c);
      }
    }
  }
  return chars;
}

const CSS = ['css/base.css', 'css/home.css', 'css/case.css'];
const fredoka = woff2Tables('fonts/fredoka.woff2');
const face = read('css/base.css').match(/@font-face\s*\{[^}]*font-family: "Fredoka";[^}]*\}/)?.[0];

test('the display font carries only the widths the pages use: normal and the 112% headings', () => {
  const asked = CSS.flatMap((file) => [...read(file).matchAll(/font-stretch:\s*(\d+(?:\.\d+)?)%;/g)].map((m) => Number(m[1])));
  const used = [100, ...asked];
  const { wdth } = axesOf(fredoka);
  assert.deepEqual([wdth.min, wdth.max], [Math.min(...used), Math.max(...used)]);
});

test("its @font-face declares the file's own weights and widths", () => {
  assert.ok(face, 'no @font-face for Fredoka in base.css');
  const { wght, wdth } = axesOf(fredoka);
  assert.match(face, new RegExp(`font-weight: ${wght.min} ${wght.max};`));
  assert.match(face, new RegExp(`font-stretch: ${wdth.min}% ${wdth.max}%;`));
});

test('it has a glyph for every character the pages and their scripts can show', () => {
  const chars = charactersOf(fredoka);
  const text = [
    ...['index.html', 'how-it-moves.html'].map((file) => read(file).replace(/<!--[\s\S]*?-->/g, '')),
    ...['js/cards.js', 'js/odds.js', 'js/pull-words.js', 'js/sale.js', 'js/opening.js', 'js/story.js', 'js/case.js'].map(
      (file) => read(file).replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '').replace(/\s\/\/ .*$/gm, ''),
    ),
  ].join('');
  const missing = [...new Set(text)].filter((c) => c >= ' ' && !chars.has(c.codePointAt(0)));
  assert.deepEqual(missing, []);
});
