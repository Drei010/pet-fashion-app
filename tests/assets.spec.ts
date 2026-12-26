import { readFileSync } from 'node:fs';
import { test, expect } from '@playwright/test';
import { FrameMeter } from '../src/scene/metrics';
import { anchors, catalog, categories } from '../src/wardrobe';

for (const file of [
  'mochi',
  'dog-standard',
  'dog-tall',
  'cat-compact',
  'cat-standard',
  'cat-tall',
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
