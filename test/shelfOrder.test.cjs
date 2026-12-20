const assert = require('node:assert/strict');
const { test } = require('node:test');
const fs = require('node:fs');
const path = require('node:path');
const ts = require('typescript');
const matter = require('gray-matter');
const root = path.resolve(__dirname, '..');
const { outputText } = ts.transpileModule(fs.readFileSync(path.join(root, 'src/utils/shelfOrder.ts'), 'utf8'), {
  compilerOptions: { module: ts.ModuleKind.CommonJS },
});
const loaded = { exports: {} };
new Function('exports', outputText)(loaded.exports);
const { orderShelfItems, shelfKind, SHELF_LATER_SLUGS, SHELF_COLUMN_GAP, SHELF_ITEM_GAP } = loaded.exports;
const dimensions = require('../config/image-dimensions.json');
const items = fs.readdirSync(path.join(root, 'content/shelf')).filter(f => f.endsWith('.md')).sort().map(file => {
  const { data } = matter(fs.readFileSync(path.join(root, 'content/shelf', file), 'utf8'));
  const [width, height] = dimensions[data.heroImage];
  return { ...data, slug: file.slice(0, -3), imageDimensions: { width, height } };
});
const isBook = item => shelfKind(item) === 'other' && item.slug !== 'patternlanguage';

test('shelf albums and films have no same-kind neighbors at every responsive width', () => {
  // Sweep every pixel, including all one-to-five-column breakpoints and the max-width cap.
  for (let viewport = 320; viewport <= 1920; viewport++) {
    const count = Math.max(1, Math.min(5, Math.floor((viewport - 48) / 200)));
    // Homepage has px-4; the standalone shelf increases padding at larger breakpoints.
    for (const padding of new Set([32, viewport >= 1024 ? 64 : viewport >= 640 ? 48 : 32])) {
      const width = (Math.min(1280, viewport) - padding - (count - 1) * SHELF_COLUMN_GAP) / count;
      const ordered = orderShelfItems(items, count, width);
      assert.equal(ordered[0].slug, 'patternlanguage');
      assert.deepEqual(ordered.map(i => i.slug).sort(), items.map(i => i.slug).sort());
      // Books keep their relative order, apart from the requested first item.
      assert.deepEqual(ordered.filter(isBook), items.filter(isBook));
      const heights = Array(count).fill(0), last = Array(count).fill(null), placed = [];
      ordered.forEach((item, index) => {
        const column = index % count, top = heights[column], kind = shelfKind(item);
        const bottom = top + width * item.imageDimensions.height / item.imageDimensions.width;
        if (kind !== 'other') {
          assert.ok(!last[column] || shelfKind(last[column]) !== kind, `vertical ${kind}s at ${viewport}px`);
          for (const other of placed) {
            if (other.kind === kind && Math.abs(other.column - column) === 1) {
              assert.ok(top >= other.bottom + SHELF_COLUMN_GAP || bottom + SHELF_COLUMN_GAP <= other.top,
                `horizontal ${kind}s at ${viewport}px: ${item.slug} and ${other.slug}`);
            }
          }
          placed.push({ kind, column, top, bottom, slug: item.slug });
        }
        heights[column] = bottom + SHELF_ITEM_GAP;
        last[column] = item;
      });
    }
  }
});

test('albums and films are spread through the whole shelf at every column count', () => {
  for (let count = 1; count <= 5; count++) {
    const ordered = orderShelfItems(items, count, 230);
    for (const kind of ['album', 'film']) {
      const total = ordered.filter(item => shelfKind(item) === kind).length;
      // No quarter of the shelf may hold much more than its even share of one kind.
      for (let quarter = 0; quarter < 4; quarter++) {
        const slice = ordered.slice(Math.floor(quarter * ordered.length / 4), Math.floor((quarter + 1) * ordered.length / 4));
        const held = slice.filter(item => shelfKind(item) === kind).length;
        assert.ok(held <= Math.ceil(total / 4) + 1 && held >= Math.floor(total / 4) - 1,
          `${held} of ${total} ${kind}s in quarter ${quarter + 1} at ${count} columns`);
      }
    }
  }
});

test('lighter entertainment sits in the lower half of the shelf at every column count', () => {
  for (let count = 1; count <= 5; count++) {
    const ordered = orderShelfItems(items, count, 230);
    for (const slug of SHELF_LATER_SLUGS) {
      const index = ordered.findIndex(item => item.slug === slug);
      assert.ok(index >= ordered.length / 2, `${slug} is item ${index + 1} of ${ordered.length} at ${count} columns`);
    }
  }
});

test('ordering does not mutate the source and preserves an already separated shelf', () => {
  const original = [...items];
  const ordered = orderShelfItems(items, 1, 320);
  assert.deepEqual(items, original);
  assert.deepEqual(orderShelfItems(ordered, 1, 320), ordered);
  assert.deepEqual(orderShelfItems([], 1, 320), []);
});
