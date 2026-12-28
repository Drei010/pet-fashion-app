const { test } = require('node:test');
const assert = require('node:assert/strict');
const { build } = require('../tools/breed-model.cjs');
const { indexBreeds, project } = require('../tools/index-breeds.cjs');
const { breeds, breedById } = require('../.expo/breeds/breeds/catalog');
const { matchBreeds } = require('../.expo/breeds/create/match');
const index = require('../assets/breed-outlines.json');

test('the bundled index matches every current rig, including separate portraits', async () => {
  assert.deepEqual(await indexBreeds(), index, 'Rebuild with npm run breeds:index');
  assert.equal(Object.keys(index).length, 120);
  for (const breed of breeds) {
    const model = await build(breed);
    for (const view of ['Front', 'Left', 'Right', 'Rear', 'Top', 'Three-quarter', 'Face']) {
      const frame = project(model, view);
      const choices = matchBreeds({ frame }, view, breed.species, index);
      assert.equal(choices[0]?.id, breed.id, breed.name + ' ' + view);
      assert.equal(new Set(choices).size, 3);
      assert.ok(choices.every((b) => b.species === breed.species));
    }
    model.geometry.dispose();
  }
});

test('only silhouette, angle and visible features influence suggestions', async () => {
  const model = await build(breedById('shih-tzu'));
  const frame = project(model, 'Left');
  const match = (shot, view = 'Left') => matchBreeds(shot, view, 'Dog', index);
  const choices = match({ frame });
  const recolored = frame.mask.map((a, i) => (a ? (i % 2 ? 0x321005 : 0xcacaca) : 0x929292));
  assert.deepEqual(match({ frame: { ...frame, pixels: recolored } }), choices);
  assert.deepEqual(match({ frame: { ...frame, mask: undefined } }), choices);
  const flip = (values) => values.map((_, i) => values[i ^ 63]);
  const mirrored = (f) => ({ ...f, mask: flip(f.mask), pixels: flip(f.pixels) });
  assert.deepEqual(match({ frame: mirrored(frame), reverse: true }), choices);
  const quarter = project(model, 'Three-quarter');
  assert.equal(match({ frame: mirrored(quarter) }, 'Three-quarter')[0], choices[0]);
  assert.deepEqual(
    match({ frame, legsHidden: true, belly: 0.45 }),
    match({ frame, legsHidden: true, belly: 0.95 }),
  );
  // Hold all other cues constant to isolate the effect of each manual reference.
  const left = index['shih-tzu'].Left[0];
  const pair = (key) => ({
    'shih-tzu': { Left: [{ ...left, [key]: 10 }] },
    dachshund: { Left: [{ ...left, [key]: key === 'leg' ? 100 : 23 }] },
  });
  const first = (key, marks) => matchBreeds({ frame, ...marks }, 'Left', 'Dog', pair(key))[0].id;
  assert.equal(first('leg', { belly: 0.61 }), 'dachshund');
  assert.equal(first('leg', { belly: 0.83 }), 'shih-tzu');
  assert.equal(first('muzzle', { muzzle: { w: 0.04 } }), 'shih-tzu');
  assert.equal(first('muzzle', { muzzle: { w: 0.2 } }), 'dachshund');
  assert.deepEqual(match({ frame: { ...frame, animal: 'Multiple' } }), []);
  assert.deepEqual(match({ frame: { ...frame, animal: 'None' } }), []);
  assert.deepEqual(match({ frame: { ...frame, aspect: NaN } }), []);
  model.geometry.dispose();
});

// A repeatable sensitivity check, not a measure of likeness on real pets.
for (const species of ['Dog', 'Cat']) {
  test(species + ' synthetic variations across the catalog', async (t) => {
    const counts = {};
    for (const [i, breed] of breeds.filter((b) => b.species === species).entries()) {
      const sign = i % 2 ? 1 : -1;
      const model = await build(breed, breed.shape, { head: sign * 0.25, length: -sign * 0.25 });
      for (const view of ['Left', 'Three-quarter', 'Face']) {
        const frame = project(model, view, (sign * Math.PI) / 36);
        const choices = matchBreeds({ frame }, view, species, index);
        const stats = (counts[view] ??= { first: 0, topThree: 0, abstained: 0 });
        if (choices[0] === breed) stats.first++;
        if (choices.includes(breed)) stats.topThree++;
        if (!choices.length) stats.abstained++;
      }
      model.geometry.dispose();
    }
    t.diagnostic(species + ' (60 per view) ' + JSON.stringify(counts));
    for (const stats of Object.values(counts)) {
      assert.equal(stats.abstained, 0);
      assert.ok(stats.topThree >= 48, 'Fewer than 80% of synthetic variants in the first three');
    }
  });
}
