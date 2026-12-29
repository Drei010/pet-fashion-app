const { test } = require('node:test');
const assert = require('node:assert/strict');
const { indexItems, project } = require('../tools/index-items.cjs');
const { suggestItems } = require('../.expo/breeds/create/itemMatch');
const { familyBases, newItem, validItem } = require('../.expo/breeds/items');
const index = require('../assets/item-outlines.json');

const families = ['Collars', 'Dresses', 'Outfits', 'Hats', 'Glasses'];
const match = (category, photo, detail, extra) =>
  suggestItems(category, photo, detail, extra, index);
function grid(paint) {
  const pixels = Array.from({ length: 4096 }, (_, i) => paint(i % 64, i >> 6) || 0xffffff);
  return { frame: { aspect: 1, pixels, uri: 'data:image/test' } };
}

test('item references match the real meshes and rank within the chosen family', () => {
  assert.deepEqual(indexItems(), index, 'Run npm run items:index');
  assert.equal(Object.keys(index).length, 112);
  for (const family of families) {
    for (const id of familyBases(family)) {
      const photo = { frame: { ...project(id), animal: 'None' } };
      const { choices, changes } = match(family, photo);
      assert.equal(choices[0], id);
      assert.equal(new Set(choices).size, 3);
      assert.ok(choices.every((base) => familyBases(family).includes(base)));
      const category = family === 'Dresses' ? 'Outfits' : family;
      assert.ok(validItem({ ...newItem('item-test', category, id), ...changes }));
      assert.deepEqual([changes.width, changes.length], [100, 100]);
    }
  }
});

test('off-angle projections with an estimated foreground remain usable', (t) => {
  for (const family of families) {
    const ids = familyBases(family);
    let first = 0,
      topThree = 0,
      skipped = 0;
    for (const id of ids) {
      const frame = project(id, family === 'Collars' ? 0.7 : 0.12);
      delete frame.mask;
      const { choices, warning } = match(family, { frame });
      if (choices[0] === id) first++;
      if (choices.includes(id)) topThree++;
      if (!choices.length) {
        assert.ok(warning);
        skipped++;
      }
    }
    t.diagnostic(
      family + ' synthetic ' + JSON.stringify({ count: ids.length, first, topThree, skipped }),
    );
    assert.ok(topThree >= ids.length * 0.8);
  }
});

test('a crop isolates one accessory, honors its opening and samples detail and alternate views', () => {
  const pair = grid((x, y) => {
    const r = Math.hypot(Math.abs(x - 32) - 16, y - 32);
    return r < 13 && r > 9 && (x < 32 ? 0x147058 : 0xef4561);
  });
  assert.deepEqual(match('Collars', pair).choices, []);
  const left = { ...pair, crop: { x: 0, y: 0.25, w: 0.5, h: 0.5 } };
  const right = { ...left, crop: { ...left.crop, x: 0.5 } };
  const { choices, changes } = match('Collars', left, undefined, right);
  assert.equal(choices.length, 3);
  assert.deepEqual(changes.colors, ['147058', 'FFF2DA', 'EF4561']);
  const detail = grid(() => 0xf8ab13);
  const result = match('Collars', left, detail, right);
  assert.equal(result.changes.colors[2], 'F8AB13');
  assert.ok(!JSON.stringify(result).includes('data:image'));
});

test('panel colors and repeated markings remain editable independently of the dress shape', () => {
  for (const pattern of ['Solid', 'Stripes', 'Dots']) {
    const shot = grid((x, y) => {
      if (y < 6 || y > 57 || Math.abs(x - 32) >= 12 + Math.max(0, y - 28) * 0.43) return;
      const dot = Math.hypot((x % 10) - 5, (y % 10) - 5) < 2.3;
      const mark = pattern === 'Stripes' ? y % 11 < 3 : pattern === 'Dots' && dot;
      return mark ? 0xfed430 : 0x2741ae;
    });
    const { choices, changes, warning } = match('Dresses', shot);
    assert.equal(choices.length, 3);
    assert.ok(warning);
    assert.equal(changes.pattern, pattern);
    assert.equal(changes.colors[0], '2741AE');
    if (pattern !== 'Solid') assert.equal(changes.colors[1], 'FED430');
    assert.notEqual(changes.width, 100);
    assert.ok(validItem({ ...newItem('item-test', 'Outfits', choices[0]), ...changes }));
  }
});

test('tinted lenses, thin frames and crossed straps keep their separate features', () => {
  const { changes } = match('Glasses', { frame: project('Aviator') });
  const [frame, , lens] = changes.colors;
  assert.ok(parseInt(frame.slice(0, 2), 16) > 180);
  assert.ok(parseInt(lens.slice(0, 2), 16) < 120);
  for (const [family, base] of [
    ['Glasses', 'Oval'],
    ['Outfits', 'StepIn'],
  ]) {
    const { choices } = match(family, { frame: project(base) });
    assert.equal(choices[0], base);
  }
});

test('blank, invalid and incompatible shapes offer manual selection without a spurious result', () => {
  const examples = [
    grid(() => 0xffffff),
    { frame: { ...project('Bell'), aspect: NaN } },
    { frame: { ...project('Bell'), animal: 'Dog' } },
    grid((x, y) => Math.hypot(x - 32, y - 32) < 25 && 0xec2345),
    grid((x, y) => x > 4 && x < 60 && y > 30 && y < 34 && 0x2312ec),
    grid((x, y) => x >= 6 && x <= 58 && y >= (x < 28 ? 15 : 34) && y <= 48 && 0x2312ec),
  ];
  for (const family of families) {
    for (const shot of examples) {
      const { choices, warning } = match(family, shot);
      assert.deepEqual(choices, []);
      assert.match(warning, /choose a design/);
    }
  }
});
