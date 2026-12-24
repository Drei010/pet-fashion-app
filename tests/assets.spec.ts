import { readFileSync } from 'node:fs';
import { test, expect } from '@playwright/test';
import { FrameMeter } from '../src/scene/metrics';

test('bundle contains rig, motion channels, texture and a head-mounted hat', () => {
  const data = readFileSync('assets/pets/mochi.glb');
  expect(data.subarray(0, 4).toString()).toBe('glTF');
  expect(data.readUInt32LE(8)).toBe(data.length);
  const gltf = JSON.parse(data.subarray(20, 20 + data.readUInt32LE(12)).toString());
  const nodes = gltf.nodes.map((node: { name: string }) => node.name);
  const head = nodes.indexOf('Head');
  expect(gltf.nodes[head].children).toContain(nodes.indexOf('Hat'));
  expect(gltf.skins[0].joints).toContain(head);
  expect(gltf.meshes[0].primitives[0].attributes).toMatchObject({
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
});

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
