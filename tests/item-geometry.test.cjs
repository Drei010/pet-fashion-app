const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync, readdirSync } = require('node:fs');
const { AnimationMixer, Box3, Color, Texture, Vector3 } = require('three');
const { GLTFLoader } = require('three/addons/loaders/GLTFLoader.js');
const { makePiece, wardrobeFor } = require('../.expo/breeds/wearables');
const { anchors, embedded } = require('../.expo/breeds/wardrobe');
const { itemBases, itemFamily, newItem } = require('../.expo/breeds/items');
const { baseFit, fitKey, newPet } = require('../.expo/breeds/pets');
const { faceted } = require('../.expo/breeds/design');

const recipes = ['Collars', 'Outfits', 'Glasses', 'Hats'].flatMap((category) =>
  itemBases(category).map((base) => newItem('item-' + base, category, base)),
);

test('all photo designs produce one bounded mesh with sampled panel colors', (t) => {
  assert.equal(recipes.length, 112);
  let largest = 0;
  for (const item of recipes) {
    for (const changes of [
      { width: 70, length: 75, trim: 0, pleats: 0, bow: false, pattern: 'Solid' },
      { width: 130, length: 120, trim: 2, pleats: 12, bow: true, pattern: 'Dots' },
      { pattern: 'Stripes' },
    ]) {
      const recipe = { ...item, ...changes, colors: ['00FA42', 'E089B4', '1F128C'] };
      const { geometry: g, material, name } = makePiece(item.base, recipe);
      assert.equal(name, item.id);
      assert.equal(g.groups.length, 0);
      assert.ok(material.vertexColors);
      const { position, normal, color } = g.attributes;
      for (const attr of [position, normal, color]) {
        assert.equal(attr.count, position.count);
        assert.ok(attr.array.every(Number.isFinite), item.base);
      }
      const tint = new Color(),
        seen = new Set();
      for (let i = 0; i < color.count; i++)
        seen.add(tint.fromBufferAttribute(color, i).getHexString().toUpperCase());
      for (const hex of seen) assert.ok(recipe.colors.includes(hex), item.base);
      if (recipe.trim) assert.deepEqual(seen, new Set(recipe.colors), item.base);
      g.computeBoundingBox();
      assert.ok(g.boundingBox.min.y > -0.82, item.base);
      assert.ok(
        g.boundingBox
          .getSize(new Vector3())
          .toArray()
          .every((n) => n > 0.05 && n < 3),
      );
      assert.ok(g.index.count > 0 && g.index.count <= 3200 * 3, item.base);
      largest = Math.max(largest, g.index.count / 3);
      g.dispose();
      material.dispose();
    }
  }
  t.diagnostic(`Maximum ${largest} triangles in ${recipes.length * 3} tested variants.`);
});

test('individual controls change the mesh while paint changes only vertex colors', () => {
  for (const item of recipes) {
    const build = (patch) => makePiece(item.base, { ...item, ...patch }).geometry.attributes;
    const baseline = build({});
    const edits = [{ width: 85 }, { length: 90 }, { trim: 2 }, { pattern: 'Stripes' }];
    if (itemFamily(item) === 'Dresses') edits.push({ pleats: 7 }, { bow: !item.bow });
    for (const edit of edits)
      assert.notDeepEqual(
        build(edit).position.array,
        baseline.position.array,
        item.base + JSON.stringify(edit),
      );
    const recolored = build({ colors: ['101010', '606060', 'F0F0F0'] });
    assert.deepEqual(recolored.position.array, baseline.position.array);
    assert.notDeepEqual(recolored.color.array, baseline.color.array);
  }
});

test('every recipe follows the animated anchor on each original and current rig', async (t) => {
  const loader = new GLTFLoader().register(() => ({
    name: 'Materials',
    loadTexture: async () => new Texture(),
  }));
  const variants = recipes.flatMap((item) => [
    item,
    { ...item, width: 130, length: 120, trim: 2, pleats: 12, bow: true },
    { ...item, width: 70, length: 75, trim: 0 },
  ]);
  let pairs = 0;
  for (const file of readdirSync('assets/pets').filter((file) => file.endsWith('.glb'))) {
    const data = readFileSync('assets/pets/' + file);
    const { scene, animations } = await loader.parseAsync(
      data.buffer.slice(data.byteOffset, data.byteOffset + data.length),
      '',
    );
    const pet = {
      ...newPet('test'),
      species: file.includes('cat') ? 'Cat' : 'Dog',
      shape: file.includes('tall') ? 'Tall' : file.includes('standard') ? 'Standard' : 'Compact',
      design: file.startsWith('v2-') ? faceted() : undefined,
    };
    const wardrobe = wardrobeFor(scene);
    const mixer = new AnimationMixer(scene);
    const actions = animations.map((clip) => {
      clip.tracks = clip.tracks.filter((track) => !track.name.startsWith('anchor_'));
      return mixer.clipAction(clip);
    });
    assert.equal(actions.length, 4);
    for (const item of variants) {
      pet.outfit = { [item.category]: item.id };
      wardrobe.equip(pet, [item]);
      const mesh = scene.getObjectByName(item.id);
      assert.equal(mesh.parent.name, anchors[item.category]);
      assert.ok(embedded[item.category].every((id) => !scene.getObjectByName(id).visible));
      for (const action of actions) {
        action.reset().play();
        const [a, b] = [0.08, 0.39, 0.25, 0.55, 0.7, 0.9, 1].map((fraction) => {
          mixer.setTime(action.getClip().duration * fraction);
          scene.updateMatrixWorld(true);
          const bounds = new Box3().setFromObject(mesh, true);
          assert.ok(!bounds.isEmpty() && bounds.min.y > 0, file + ' ' + item.base);
          return bounds.getCenter(new Vector3());
        });
        assert.ok(a.distanceTo(b) > 1e-6, file + ' ' + item.base);
        action.stop();
      }
      pairs++;
    }
    const original = recipes[0];
    const copy = { ...original, id: 'item-copy' };
    const items = [original, copy];
    pet.outfit = { Collars: original.id };
    const key = fitKey(pet, 'Collars');
    wardrobe.equip(pet, items);
    const mesh = scene.getObjectByName(original.id);
    const rest = mesh.parent.position.y;
    pet.fits[key] = { ...baseFit, y: 5 };
    wardrobe.equip(pet, [{ ...original, name: 'Renamed' }]);
    assert.equal(scene.getObjectByName(original.id), mesh);
    assert.ok(Math.abs(mesh.parent.position.y - rest - 0.05) < 1e-6);
    let freed = 0;
    mesh.geometry.addEventListener('dispose', () => freed++);
    mesh.material.addEventListener('dispose', () => freed++);
    wardrobe.equip(pet, [{ ...original, width: 125 }]);
    assert.equal(freed, 2);
    assert.notEqual(scene.getObjectByName(original.id), mesh);
    assert.equal(mesh.parent, null);
    pet.outfit = { Collars: copy.id };
    wardrobe.equip(pet, items);
    assert.equal(scene.getObjectByName(copy.id).parent.position.y, rest);
    assert.equal(scene.getObjectByName(original.id), undefined);
    wardrobe.equip(pet, []);
    assert.equal(scene.getObjectByName(copy.id), undefined);
    wardrobe.dispose();
    mixer.uncacheRoot(scene);
  }
  assert.equal(pairs, 12 * variants.length);
  t.diagnostic(`${pairs} variant/rig pairs, four clips and seven poses per clip.`);
});
