const test = require('node:test');
const assert = require('node:assert/strict');
const { createHash } = require('node:crypto');
const { readFileSync } = require('node:fs');
const { AnimationMixer, Vector3 } = require('three');
const { build } = require('../tools/breed-model.cjs');
const { breeds, breedById } = require('../.expo/breeds/breeds/catalog.js');
const { findBreeds, keepCoatByDefault, tryBreed } = require('../.expo/breeds/breeds/select.js');
const {
  withSpecies,
  firstLibrary,
  keep,
  parseLibrary,
  newPet,
  coatFile,
  template,
  baseFit,
  fitKey,
  shapes,
} = require('../.expo/breeds/pets.js');
const { faceted } = require('../.expo/breeds/design.js');
const { anchorShape } = require('../.expo/breeds/scene/shape.js');
const { groom } = require('../.expo/breeds/scene/fur.js');
const { paint } = require('../.expo/breeds/coat.js');
const { suggest } = require('../.expo/breeds/create/analyze.js');
const { libraryStore } = require('../.expo/breeds/library.js');
const { categories, embedded, anchors } = require('../.expo/breeds/wardrobe.js');
const hash = (bytes) => createHash('sha256').update(bytes).digest('hex');
const draft = { ...newPet('new'), name: 'Poppy', design: faceted() };

test('switching species from a preset shows the new breed colors, photo edits still opt in', () => {
  const shih = tryBreed(draft, breedById('shih-tzu'), false);
  const cat = withSpecies(shih, 'Cat');
  assert.equal(keepCoatByDefault(cat), false);
  const maine = tryBreed(cat, breedById('maine-coon'), keepCoatByDefault(cat));
  assert.equal(maine.pattern, 'Breed');
  assert.equal(maine.design.paint.coat, breedById('maine-coon').coat);
  assert.equal(keepCoatByDefault({ ...cat, pattern: 'Solid' }), true);
  cat.design.paint.patches.push({
    zone: 'Face',
    x: 0.42,
    y: 0.55,
    rx: 0.2,
    ry: 0.2,
    color: '123456',
  });
  assert.equal(keepCoatByDefault(cat), true);
  assert.deepEqual(tryBreed(cat, breedById('maine-coon'), true).design, cat.design);
});

test('catalog, sizes, search and offline preview atlas agree', () => {
  for (const species of ['Dog', 'Cat']) {
    const items = findBreeds(species, '');
    assert.equal(items.length, 60);
    assert.equal(new Set(items.map((b) => b.name)).size, 60);
  }
  for (const b of breeds) {
    assert.equal(breedById(b.id), b);
    assert.match(b.measure, /^(?:[<≤]?[0-9.]+(?:–[0-9.]+)? (lb|in)|Medium|Med–large)$/);
    for (const value of [b.coat, b.marks, b.iris]) assert.match(value, /^[\dA-F]{6}$/);
  }
  assert.equal(findBreeds('Cat', 'celeste')[0].name, 'Céleste');
  assert.equal(findBreeds('Dog', 'Husky')[0].id, 'siberian-husky');
  assert.deepEqual(findBreeds('Cat', 'husky'), []);
  const png = readFileSync('assets/breeds.png');
  assert.equal(png.readUInt32BE(16), 128 * 10);
  assert.equal(png.readUInt32BE(20), 128 * Math.ceil(breeds.length / 10));
});

test('original libraries and texture and fit keys are preserved, invalid profiles rejected', () => {
  const lib = firstLibrary(),
    mochi = lib.pets[0];
  assert.equal(template(mochi), 'Dog-Compact');
  assert.equal(fitKey(mochi, 'Hats'), 'v1/Dog-Compact/Hat');
  assert.equal(coatFile(mochi), 'v1-Honey-Cream-Classic.rgba');
  assert.equal(coatFile(draft), 'v2-de0633144d6b2cfa.rgba');
  const before = JSON.stringify(lib);
  const upgraded = tryBreed(mochi, breedById('pug'), false);
  assert.equal(template(upgraded), 'v2-Dog-Compact');
  assert.equal(fitKey(upgraded, 'Hats'), 'v2/Dog-Compact/pug/Hat');
  assert.equal(JSON.stringify(lib), before);
  assert.deepEqual(parseLibrary(before), lib);
  for (const edits of [
    { breed: 'nope' },
    { species: 'Cat' },
    { breed: undefined },
    { design: undefined },
  ]) {
    assert.throws(
      () => parseLibrary(JSON.stringify(keep(lib, { ...upgraded, ...edits }))),
      /Invalid/,
    );
  }
  const cat = withSpecies(upgraded, 'Cat');
  assert.equal(cat.breed, undefined);
  assert.equal(cat.pattern, 'Classic');
  assert.equal(tryBreed(upgraded, undefined, false).breed, undefined);
});

test('photo colors, manual patches, form, outfit and saved fits survive non-destructive previews', () => {
  const photo = {
    uri: 'data:test',
    animal: 'Dog',
    aspect: 1,
    pixels: Array.from({ length: 4096 }, (_, i) =>
      i % 64 > 10 && i % 64 < 54 ? 0xc37a34 : 0xeeeedd,
    ),
  };
  const pet = suggest({ Front: { frame: photo } }, draft);
  pet.design.paint.patches = [
    { zone: 'Left', x: 0.32, y: 0.45, rx: 0.2, ry: 0.2, color: '000000' },
  ];
  pet.outfit.Hats = 'Crown';
  pet.fits[fitKey(pet, 'Hats')] = { ...baseFit, x: 4 };
  const original = JSON.stringify(pet);
  const shiba = tryBreed(pet, breedById('shiba-inu'), true);
  assert.deepEqual(shiba.design, pet.design);
  assert.equal(shiba.pattern, 'Solid');
  const preset = tryBreed(pet, breedById('shiba-inu'), false);
  assert.equal(preset.pattern, 'Breed');
  assert.deepEqual(preset.design.form, pet.design.form);
  assert.notEqual(hash(paint(shiba)), hash(paint(preset)));
  assert.deepEqual(shiba.fits, pet.fits);
  assert.deepEqual(shiba.outfit, pet.outfit);
  assert.equal(suggest({ Front: { frame: photo } }, shiba).breed, shiba.breed);
  assert.equal(suggest({ Front: { frame: { ...photo, animal: 'Cat' } } }, shiba).breed, undefined);
  assert.equal(JSON.stringify(pet), original);
});

test('all breeds, fitted items and local files survive save, reload and cache loss', () => {
  let snapshot = null;
  const fs = new Map();
  const store = libraryStore(
    { write: (s) => (snapshot = s), read: () => snapshot },
    {
      list: () => [...fs.keys()],
      read: (k) => fs.get(k) ?? null,
      write: (k, v) => fs.set(k, v),
      remove: (k) => fs.delete(k),
      free: () => 1e9,
      move: (s, t) => {
        fs.set(t, fs.get(s));
        fs.delete(s);
      },
    },
  );
  let lib = firstLibrary();
  for (const breed of breeds) {
    const pet = tryBreed(
      { ...draft, id: breed.id, outfit: { Glasses: 'Round' }, fits: {} },
      breed,
      false,
    );
    pet.fits[fitKey(pet, 'Glasses')] = { ...baseFit, scale: 93 };
    lib = keep(lib, pet);
  }
  assert.equal(store.save(lib), '');
  assert.equal(fs.size, 121);
  const first = lib.pets[1],
    key = coatFile(first),
    expected = hash(fs.get(key));
  fs.delete(key);
  assert.deepEqual(store.open().lib, lib);
  assert.equal(hash(store.texture(first)), expected);
  assert.equal(hash(fs.get(key)), expected);
});

test('120 unique skinned meshes use the bundled clips, bones and all wardrobe anchors', async (t) => {
  const positions = new Set(),
    textures = new Set(),
    templates = new Set();
  let high = 0,
    low = Infinity;
  for (const breed of breeds) {
    const { pet, mesh, bones, scene, animations, geometry, texture } = await build(breed);
    const source = mesh.geometry;
    templates.add(template(pet));
    const { position, uv, skinIndex, skinWeight, normal } = geometry.attributes;
    positions.add(hash(position.array));
    textures.add(hash(texture));
    const triangles = geometry.index.count / 3;
    high = Math.max(high, triangles);
    low = Math.min(low, triangles);
    for (const attribute of [position, normal, uv, skinWeight, skinIndex]) {
      assert.equal(attribute.count, position.count, breed.id);
      assert.ok(attribute.array.every(Number.isFinite), breed.id);
    }
    assert.ok(
      geometry.index.array.every((i) => i < position.count),
      breed.id,
    );
    assert.ok(
      skinIndex.array.every((i) => i < bones.length),
      breed.id,
    );
    for (let i = 0; i < skinWeight.count; i++) {
      const sum = skinWeight.getX(i) + skinWeight.getY(i) + skinWeight.getZ(i) + skinWeight.getW(i);
      if (Math.abs(sum - 1) > 0.00001) assert.fail(breed.id + ' invalid skinning');
    }
    assert.ok(
      uv.array.every((v) => v >= 0 && v <= 1),
      breed.id,
    );
    const mixer = new AnimationMixer(scene);
    const saved = [];
    mesh.geometry = geometry;
    try {
      for (const category of categories) {
        const anchor = scene.getObjectByName(anchors[category]);
        saved.push([anchor, anchor.position.clone(), anchor.scale.clone()]);
        const fit = anchorShape(category, pet.design.form, breed);
        anchor.scale.set(fit.x, fit.y, fit.z);
        anchor.position.y += fit.up;
        anchor.position.z += fit.forward;
        for (const name of embedded[category]) {
          const piece = scene.getObjectByName(name);
          assert.ok(
            piece.parent === anchor || piece.skeleton?.bones.includes(anchor),
            breed.id + ' ' + name,
          );
        }
      }
      const p = new Vector3();
      for (const name of ['Idle', 'Walk', 'Sit', 'Play']) {
        const clip = animations.find((a) => a.name === name).clone();
        clip.tracks = clip.tracks.filter((track) => !track.name.startsWith('anchor_'));
        const action = mixer.clipAction(clip).play();
        const samples = [];
        for (const time of [0.08, 0.39]) {
          mixer.setTime(clip.duration * time);
          scene.updateMatrixWorld(true);
          mesh.skeleton.update();
          for (const [anchor] of saved)
            assert.ok(anchor.matrixWorld.elements.every(Number.isFinite));
          const points = [];
          for (let i = 0; i < position.count; i += 101) {
            mesh.getVertexPosition(i, p);
            if (!Number.isFinite(p.length()) || p.length() > 6) assert.fail(breed.id + ' ' + name);
            points.push(p.x, p.y, p.z);
          }
          samples.push(points);
        }
        assert.notDeepEqual(samples[0], samples[1], breed.id + ' ' + name);
        action.stop();
      }
    } finally {
      mixer.stopAllAction();
      mixer.uncacheRoot(scene);
      for (const [obj, pos, scale] of saved) {
        obj.position.copy(pos);
        obj.scale.copy(scale);
      }
      mesh.geometry = source;
      geometry.dispose();
    }
  }
  assert.equal(templates.size, 6);
  assert.equal(positions.size, 120);
  assert.equal(textures.size, 120);
  assert.ok(low >= 24000 && high <= 40000);
  t.diagnostic('Undressed triangle range ' + low + '–' + high);
});

test('grooming follows the rig without modifying the shared coat or covering bare skin', async () => {
  for (const id of ['british-shorthair', 'shih-tzu', 'golden-retriever', 'sphynx']) {
    const breed = breedById(id);
    const { geometry, bones, mesh } = await build(breed);
    for (const source of [geometry, mesh.geometry]) {
      const before = hash(source.attributes.position.array);
      const detailed = groom(source, bones, source === geometry ? breed : undefined);
      const bare = id === 'sphynx' && source === geometry;
      const { position, normal, skinWeight, skinIndex, color, uv } = detailed.attributes;
      assert.equal(detailed.index.count - source.index.count, bare ? 0 : 3 * 28000);
      assert.ok(detailed.index.array.every((i) => i < position.count));
      for (const a of [position, normal, color, uv, skinWeight, skinIndex]) {
        assert.equal(a.count, position.count);
        assert.ok(a.array.every(Number.isFinite));
      }
      assert.ok(color.array.every((v) => v >= 0));
      assert.ok(skinIndex.array.every((joint) => joint < bones.length));
      for (let i = source.attributes.position.count; i < position.count; i += 3) {
        assert.ok(Math.abs(skinWeight.getX(i) + skinWeight.getY(i) - 1) < 1e-5);
        assert.equal(skinWeight.getY(i), skinWeight.getY(i + 2));
        assert.equal(skinIndex.getX(i), skinIndex.getX(i + 2));
        assert.ok(position.getY(i + 2) >= 0);
      }
      if (source === geometry) {
        const again = groom(source, bones, breed);
        assert.equal(hash(position.array), hash(again.attributes.position.array));
        again.dispose();
      }
      detailed.dispose();
      assert.equal(hash(source.attributes.position.array), before);
    }
    geometry.dispose();
  }
});

test('form edits on every body type stay finite, no changes to cached template vertices', async () => {
  for (const id of ['basset-hound', 'whippet', 'persian', 'savannah', 'manx', 'american-curl']) {
    const b = breedById(id);
    for (const shape of shapes) {
      const { mesh, geometry } = await build(b, shape);
      const prior = hash(mesh.geometry.attributes.position.array);
      for (const amount of [-1, 1]) {
        const form = Object.fromEntries(Object.keys(faceted().form).map((k) => [k, amount]));
        const edited = await build(b, shape, form);
        assert.ok(edited.geometry.attributes.position.array.every(Number.isFinite));
        assert.notEqual(
          hash(edited.geometry.attributes.position.array),
          hash(geometry.attributes.position.array),
        );
        assert.equal(hash(mesh.geometry.attributes.position.array), prior);
      }
    }
  }
});

test('Shih Tzu has a tied crest that tucks under a hat and returns when removed', async () => {
  const { shapedGeometry } = require('../.expo/breeds/scene/shape.js');
  const breed = breedById('shih-tzu');
  const { mesh, geometry, pet, bones } = await build(breed);
  const regenerate = (covered) =>
    shapedGeometry(mesh.geometry, mesh.morphTargetDictionary, pet.design.form, {
      breed,
      shape: pet.shape,
      bones,
      covered,
    });
  const underHat = regenerate(true);
  geometry.computeBoundingBox();
  underHat.computeBoundingBox();
  assert.ok(geometry.boundingBox.max.y > underHat.boundingBox.max.y + 0.1);
  assert.equal(
    hash(geometry.attributes.position.array),
    hash(regenerate(false).attributes.position.array),
  );
  assert.equal(breed.measure, '9–16 lb');
});
