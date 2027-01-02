import { readFileSync } from 'node:fs';
import { test, expect } from '@playwright/test';
import { FrameMeter } from '../src/scene/metrics';
import { anchors, embedded as catalog, categories } from '../src/wardrobe';
import { dimensions } from '../src/design';

for (const file of [
  'mochi',
  'dog-standard',
  'dog-tall',
  'cat-compact',
  'cat-standard',
  'cat-tall',
  ...['dog', 'cat'].flatMap((species) =>
    ['compact', 'standard', 'tall'].map((shape) => 'v2-' + species + '-' + shape),
  ),
]) {
  test(
    file + ' contains the rig, motion, texture and all 12 wearable meshes and thumbnails',
    () => {
      const data = readFileSync('assets/pets/' + file + '.glb');
      expect(data.subarray(0, 4).toString()).toBe('glTF');
      expect(data.readUInt32LE(8)).toBe(data.length);
      const gltf = JSON.parse(data.subarray(20, 20 + data.readUInt32LE(12)).toString());
      const nodes = gltf.nodes.map((node: { name: string }) => node.name);
      const head = nodes.indexOf('Head');
      expect(new Set(Object.values(catalog).flat()).size).toBe(12);
      for (const category of categories) {
        const joint = category === 'Hats' || category === 'Glasses' ? 'Head' : 'Body';
        const anchor = nodes.indexOf(anchors[category]);
        expect(gltf.nodes[nodes.indexOf(joint)].children).toContain(anchor);
        const parent = gltf.nodes[anchor];
        for (const id of catalog[category]) {
          const child = nodes.indexOf(id);
          if (category === 'Outfits') {
            expect(gltf.skins[gltf.nodes[child].skin].joints).toContain(anchor);
            expect(gltf.meshes[gltf.nodes[child].mesh].primitives[0].attributes.WEIGHTS_0).toEqual(
              expect.any(Number),
            );
          } else expect(parent.children, id).toContain(child);
          const mesh = gltf.meshes[gltf.nodes[child].mesh];
          expect(gltf.accessors[mesh.primitives[0].indices].count).toBeGreaterThan(0);
          const thumbnail = readFileSync(`assets/wardrobe/${id.toLowerCase()}.png`);
          expect(thumbnail.subarray(1, 4).toString()).toBe('PNG');
        }
      }
      expect(gltf.skins[0].joints).toContain(head);
      const coat = gltf.meshes[gltf.nodes[nodes.indexOf('Coat')].mesh];
      const primitive = coat.primitives[0];
      const triangles = gltf.accessors[primitive.indices].count / 3;
      expect(triangles).toBeGreaterThanOrEqual(35000);
      expect(triangles).toBeLessThanOrEqual(40000);
      expect(gltf.accessors[primitive.attributes.POSITION].count).toBeLessThan(triangles);
      if (file.startsWith('v2-')) {
        expect(coat.extras.targetNames.sort()).toEqual(Object.keys(dimensions).sort());
        for (const delta of primitive.targets)
          expect(gltf.accessors[delta.POSITION].count).toEqual(
            gltf.accessors[primitive.attributes.POSITION].count,
          );
      }
      expect(coat.primitives[0].attributes).toMatchObject({
        JOINTS_0: expect.any(Number),
        WEIGHTS_0: expect.any(Number),
        TEXCOORD_0: expect.any(Number),
      });
      expect(gltf.images).toEqual([
        expect.objectContaining({ mimeType: 'image/png', bufferView: expect.any(Number) }),
      ]);
      expect(gltf.buffers[0].uri).toBeUndefined();
      expect(gltf.animations.map((a: { name: string }) => a.name).sort()).toEqual([
        'Idle',
        'Play',
        'Sit',
        'Walk',
      ]);
      for (const clip of gltf.animations) {
        const channel = clip.channels.find(
          (c: { target: { node: number; path: string } }) =>
            c.target.node === head && c.target.path === 'rotation',
        );
        const rotation = gltf.accessors[clip.samplers[channel.sampler].output];
        expect(rotation.count).toBeGreaterThan(2);
      }
    },
  );
}
test('minute report includes stalled frames and clears on interruption', () => {
  const meter = new FrameMeter();
  meter.start();
  for (let t = 1; t < 60001; t += 20) {
    if (t < 2001 || t >= 3001 || t % 40 === 1) meter.tick(t);
  }
  const summary = meter.tick(60001);
  expect(summary?.run).toEqual({ seconds: 60, fps: 50, lowest: 25, p95: 20 });
  expect(meter.running).toBe(false);
  meter.start();
  meter.tick(1);
  meter.reset();
  expect(meter.tick(90000)).toBeUndefined();
  expect(meter.running).toBe(false);
});

test('editable bodies keep feet planted and wearable anchors attached at shape limits', async () => {
  const { GLTFLoader } = await import('three/examples/jsm/loaders/GLTFLoader.js');
  const { AnimationMixer, Vector3, Texture } = await import('three');
  const { shapedGeometry, anchorShape } = await import('../src/scene/shape');
  const { faceted } = await import('../src/design');
  // The Node rig check needs no PNG decoder. The browser suite renders
  // the real embedded textures with the same GLTF loader.
  const loader = new GLTFLoader().register(() => ({
    name: 'RigCheck',
    loadTexture: async () => new Texture(),
  }));
  for (const species of ['dog', 'cat'])
    for (const size of ['compact', 'standard', 'tall']) {
      const file = 'v2-' + species + '-' + size;
      const bytes = readFileSync('assets/pets/' + file + '.glb');
      const { scene, animations } = await loader.parseAsync(
        bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.length) as ArrayBuffer,
        '',
      );
      const coat = scene.getObjectByName('Coat') as import('three').SkinnedMesh;
      const source = coat.geometry;
      const pos = source.attributes.position,
        joints = source.attributes.skinIndex;
      const pawIndices = coat.skeleton.bones.flatMap((b, i) => (b.name.endsWith('Paw') ? [i] : []));
      expect(pawIndices.length).toBe(4);
      const pawVertices = pawIndices.map((joint) => {
        let best = -1;
        for (let i = 0; i < pos.count; i++)
          if (joints.getX(i) === joint && (best === -1 || pos.getY(i) < pos.getY(best))) best = i;
        expect(best).toBeGreaterThanOrEqual(0);
        return best;
      });
      const mixer = new AnimationMixer(scene);
      for (const sign of [-1, 1]) {
        const { form } = faceted();
        for (const field of Object.keys(form) as (keyof typeof form)[]) form[field] = sign;
        const edited = shapedGeometry(source, coat.morphTargetDictionary!, form);
        expect(Number.isFinite(edited.boundingSphere!.radius)).toBe(true);
        const originals = categories.map((slot) => {
          const anchor = scene.getObjectByName(anchors[slot])!;
          const { x, z, forward } = anchorShape(slot, form);
          anchor.position.z += forward;
          anchor.scale.set(x, 1, z);
          return anchor.position.clone();
        });
        for (const clip of animations) {
          const motion = clip.clone();
          motion.tracks = motion.tracks.filter((t) => !t.name.startsWith('anchor_'));
          mixer.clipAction(motion).play();
          for (const fraction of [0, 0.25, 0.5, 0.75]) {
            mixer.setTime(clip.duration * fraction);
            scene.updateMatrixWorld(true);
            for (const i of pawVertices) {
              coat.geometry = source;
              const before = coat.getVertexPosition(i, new Vector3());
              coat.geometry = edited;
              const after = coat.getVertexPosition(i, new Vector3());
              expect(after.y, file + ' ' + clip.name).toBeCloseTo(before.y, 4);
              expect(after.z).toBeCloseTo(before.z, 4);
            }
            categories.forEach((slot, i) => {
              const anchor = scene.getObjectByName(anchors[slot])!;
              expect(anchor.position.distanceTo(originals[i])).toBeLessThan(0.0001);
              expect(anchor.matrixWorld.determinant()).toBeGreaterThan(0);
            });
          }
          mixer.stopAllAction();
        }
        for (const slot of categories)
          scene.getObjectByName(anchors[slot])!.position.z -= anchorShape(slot, form).forward;
        coat.geometry = source;
        edited.dispose();
      }
    }
});

test('Android listing matches the offline app and ships the same privacy text', () => {
  const { readFileSync } = require('node:fs');
  const { PNG } = require('pngjs');
  const { android } = require('../app.json').expo;
  expect(android.allowBackup).toBe(false);
  expect(android.package).toBe('com.dreihidalgo.furbihis');
  expect(android.blockedPermissions).toContain('android.permission.INTERNET');
  for (const [name, width, height] of [
    [android.icon, 1024, 1024],
    [android.adaptiveIcon.foregroundImage, 1024, 1024],
    ['docs/play/icon.png', 512, 512],
    ['docs/play/feature.png', 1024, 500],
  ]) {
    const bytes = readFileSync(name);
    const image = PNG.sync.read(bytes);
    expect([image.width, image.height]).toEqual([width, height]);
    if (name === 'docs/play/icon.png') {
      expect([image.depth, image.colorType]).toEqual([8, 6]); // 32-bit RGBA
      expect(bytes.length).toBeLessThanOrEqual(1024 * 1024);
    }
    if (name === 'docs/play/feature.png') {
      expect([image.depth, image.colorType]).toEqual([8, 2]); // 24-bit RGB
    }
  }
  const page = readFileSync('docs/play/privacy.html', 'utf8');
  for (const [title, text] of require('../src/privacy.json')) {
    expect(page).toContain('<h2>' + title + '</h2>');
    expect(page).toContain('<p>' + text + '</p>');
  }
});
