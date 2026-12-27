const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync, readdirSync } = require('node:fs');
const { createHash } = require('node:crypto');
const { AnimationMixer, Box3, Texture, Vector3 } = require('three');
const { GLTFLoader } = require('three/addons/loaders/GLTFLoader.js');
const { PNG } = require('pngjs');
const {
  anchors,
  catalog,
  categories,
  designs,
  embedded,
  sheetIds,
} = require('../.expo/breeds/wardrobe');
const { makePiece, wardrobeFor } = require('../.expo/breeds/wearables');
const {
  baseFit,
  fitKey,
  firstLibrary,
  keep,
  parseLibrary,
  template,
} = require('../.expo/breeds/pets');
const { faceted } = require('../.expo/breeds/design');
const { breeds } = require('../.expo/breeds/breeds/catalog');
const { tryBreed } = require('../.expo/breeds/breeds/select');
const { libraryStore } = require('../.expo/breeds/library');

test('112 distinct 3D designs, one draw per piece and a nonempty thumbnail for each', (t) => {
  const ids = Object.values(catalog).flat();
  assert.equal(new Set(ids).size, 124);
  assert.equal(sheetIds.length, 112);
  const sheet = PNG.sync.read(readFileSync('assets/wardrobe/designs.png'));
  assert.equal(sheet.width, 8 * 128);
  assert.equal(sheet.height, 14 * 128);
  const unique = new Set(),
    tiles = new Set();
  let min = Infinity,
    max = 0,
    full = 0;
  for (const category of categories) {
    assert.deepEqual(catalog[category].slice(0, 3), embedded[category]);
    assert.equal((catalog[category].length + 1) % 4, 0);
    let worst = 0;
    for (const id of designs[category]) {
      const mesh = makePiece(id);
      const { geometry: g, material } = mesh;
      assert.ok(mesh.isMesh && !Array.isArray(material) && material.vertexColors);
      assert.equal(g.groups.length, 0);
      const { position, color, normal } = g.attributes;
      for (const a of [position, color, normal]) {
        assert.equal(a.count, position.count);
        assert.ok(a.array.every(Number.isFinite), id);
      }
      assert.ok(g.index.array.every((i) => i < position.count));
      const count = g.index.count / 3;
      assert.ok(count > 0 && count <= 3200, id);
      min = Math.min(min, count);
      max = Math.max(max, count);
      worst = Math.max(worst, count);
      g.computeBoundingBox();
      assert.ok(
        g.boundingBox
          .getSize(new Vector3())
          .toArray()
          .every((v) => v > 0.05 && v < 3),
        id,
      );
      unique.add(createHash('sha256').update(position.array).digest('hex'));
      const index = sheetIds.indexOf(id);
      const tile = new PNG({ width: 128, height: 128 });
      PNG.bitblt(sheet, tile, (index % 8) * 128, Math.floor(index / 8) * 128, 128, 128, 0, 0);
      assert.ok(
        tile.data.some((v, k) => k % 4 === 3 && v > 0),
        id,
      );
      tiles.add(createHash('sha256').update(tile.data).digest('hex'));
    }
    full += worst;
  }
  assert.equal(unique.size, 112);
  assert.equal(tiles.size, 112);
  t.diagnostic(`Triangles per new piece: ${min}–${max}. Largest set of four: ${full}.`);
});

test('original and new items and per-pet fits survive a library round trip, bad slot rejected', () => {
  let json = null;
  const store = libraryStore({
    read: () => json,
    write: (value) => {
      json = value;
    },
  });
  let lib = firstLibrary();
  const original = JSON.stringify(lib.pets[0]);
  for (const category of categories)
    for (const id of catalog[category]) {
      const pet = { ...lib.pets[0], id, fits: {}, outfit: { [category]: id } };
      pet.fits[fitKey(pet, category)] = { ...baseFit, scale: 105, rz: -15 };
      lib = keep(lib, pet);
    }
  assert.equal(store.save(lib), '');
  assert.deepEqual(store.open().lib, lib);
  assert.equal(JSON.stringify(lib.pets[0]), original);
  lib.pets[1].outfit.Hats = 'Tutu';
  assert.throws(() => parseLibrary(JSON.stringify(lib)), /Invalid/);
});

test('all 12 rigs equip and release every design, follow four motions and keep fits separate', async (t) => {
  const loader = new GLTFLoader().register(() => ({
    name: 'Materials',
    loadTexture: async () => new Texture(),
  }));
  const files = readdirSync('assets/pets').filter((name) => name.endsWith('.glb'));
  assert.equal(files.length, 12);
  let pairs = 0,
    profiles = 0;
  for (const file of files) {
    const data = readFileSync('assets/pets/' + file);
    const { scene, animations } = await loader.parseAsync(
      data.buffer.slice(data.byteOffset, data.byteOffset + data.length),
      '',
    );
    const [kind, size] = file
      .replace(/^v2-/, '')
      .replace('mochi', 'dog-compact')
      .slice(0, -4)
      .split('-');
    const pet = {
      ...firstLibrary().pets[0],
      species: kind === 'cat' ? 'Cat' : 'Dog',
      shape: size[0].toUpperCase() + size.slice(1),
      design: file.startsWith('v2-') ? faceted() : undefined,
      outfit: {},
    };
    const wardrobe = wardrobeFor(scene);
    const mixer = new AnimationMixer(scene);
    const actions = animations.map((clip) => {
      clip.tracks = clip.tracks.filter((track) => !track.name.startsWith('anchor_'));
      return mixer.clipAction(clip);
    });
    assert.equal(actions.length, 4);
    for (const category of categories) {
      const anchor = scene.getObjectByName(anchors[category]);
      for (const id of designs[category]) {
        pet.outfit = { [category]: id };
        wardrobe.equip(pet);
        const mesh = scene.getObjectByName(id);
        assert.equal(mesh.parent, anchor);
        assert.ok(embedded[category].every((old) => !scene.getObjectByName(old).visible));
        const originalY = anchor.position.y;
        const key = fitKey(pet, category);
        pet.fits[key] = { ...baseFit, y: 4, ry: 20, scale: 110 };
        wardrobe.equip(pet);
        assert.equal(mesh, scene.getObjectByName(id));
        assert.ok(Math.abs(anchor.position.y - originalY - 0.04) < 1e-6);
        assert.ok(Math.abs(anchor.scale.x - 1.1) < 1e-6);
        delete pet.fits[key];
        wardrobe.equip(pet);
        assert.equal(anchor.position.y, originalY);
        for (const action of actions) {
          action.reset().play();
          const positions = [];
          for (const fraction of [0.08, 0.39]) {
            mixer.setTime(action.getClip().duration * fraction);
            scene.updateMatrixWorld(true);
            const box = new Box3().setFromObject(mesh);
            const center = box.getCenter(new Vector3());
            assert.ok(center.length() < 5 && !box.isEmpty(), file + ' ' + id);
            positions.push(center);
          }
          assert.ok(
            positions[0].distanceTo(positions[1]) > 1e-6,
            file + ' ' + id + ' ' + action.getClip().name,
          );
          action.stop();
        }
        let freed = 0;
        mesh.geometry.addEventListener('dispose', () => freed++);
        mesh.material.addEventListener('dispose', () => freed++);
        pet.outfit = { [category]: embedded[category][0] };
        wardrobe.equip(pet);
        assert.ok(scene.getObjectByName(pet.outfit[category]).visible);
        assert.equal(scene.getObjectByName(id), undefined);
        assert.equal(freed, 2);
        pairs++;
      }
    }
    pet.outfit = { Hats: 'BallCap', Glasses: 'Aviator', Collars: 'BoneTag', Outfits: 'BowDress' };
    wardrobe.equip(pet);
    const visible = [];
    scene.traverseVisible((o) => {
      if (o.isMesh) visible.push(o.name);
    });
    assert.deepEqual(visible.sort(), ['Coat', ...Object.values(pet.outfit)].sort());
    const dress = scene.getObjectByName('BowDress');
    dress.geometry.computeBoundingBox();
    if (pet.shape === 'Tall')
      assert.ok(dress.geometry.boundingBox.min.y < -1, 'tall belly clearance');
    for (const breed of breeds) {
      const preset = tryBreed(pet, breed, false);
      if (template(preset) !== template(pet)) continue;
      const worn = new Set();
      // Cycle four occupied slots, including switches within a cached scene.
      const count = Math.max(...categories.map((category) => designs[category].length));
      for (let i = 0; i < count; i++) {
        preset.outfit = {};
        for (const category of categories) {
          const ids = designs[category];
          preset.outfit[category] = ids[i % ids.length];
        }
        wardrobe.equip(preset);
        scene.updateMatrixWorld(true);
        for (const id of Object.values(preset.outfit)) {
          const piece = scene.getObjectByName(id);
          assert.ok(piece.matrixWorld.determinant() > 0);
          const box = new Box3().setFromObject(piece);
          assert.ok(
            !box.isEmpty() && box.getCenter(new Vector3()).length() < 5,
            breed.id + ' ' + id,
          );
          worn.add(id);
        }
      }
      assert.equal(worn.size, sheetIds.length);
      profiles++;
    }
    wardrobe.dispose();
    for (const id of sheetIds) assert.equal(scene.getObjectByName(id), undefined);
    mixer.stopAllAction();
    mixer.uncacheRoot(scene);
  }
  assert.equal(profiles, 120);
  assert.equal(pairs, 1344);
  t.diagnostic(
    `${pairs} item/rig pairs, 4 clips each, plus ${profiles * sheetIds.length} item/breed transforms.`,
  );
});
