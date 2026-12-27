// Deterministic, offline thumbnail bake. Orthographic triangle rasterizer for the
// faceted bind pose, with a depth buffer and 2x supersampling. No native tooling.
const { writeFileSync } = require('node:fs');
const { deflateSync, crc32 } = require('node:zlib');
const { Vector3, Matrix4, Box3 } = require('three');
const { build } = require('./breed-model.cjs');
const { breeds: catalog, breedById } = require('../.expo/breeds/breeds/catalog.js');
const { width, height } = require('../.expo/breeds/coat.js');

const examples = process.argv.includes('--examples');
const breeds = examples
  ? [
      'shih-tzu',
      'doberman-pinscher',
      'siberian-husky',
      'golden-retriever',
      'shiba-inu',
      'maine-coon',
      'british-shorthair',
      'siamese',
      'toyger',
      'scottish-fold',
    ].map(breedById)
  : catalog;
const cell = examples ? 280 : 128,
  size = cell * 2,
  columns = examples ? 5 : 10,
  w = columns * cell,
  h = Math.ceil(breeds.length / columns) * cell;
const stride = w * 4 + 1;
const pixels = Buffer.alloc(h * stride);
const camera = new Matrix4().makeRotationX(0.16).multiply(new Matrix4().makeRotationY(-0.56));
const key = new Vector3(-4, 6, 4).normalize(),
  rim = new Vector3(2, 4, -4).normalize();

function render({ geometry, texture }, id) {
  const { position, uv } = geometry.attributes;
  const projected = Array.from({ length: position.count }, (_, i) =>
    new Vector3().fromBufferAttribute(position, i).applyMatrix4(camera),
  );
  const bounds = new Box3().setFromPoints(projected);
  const center = bounds.getCenter(new Vector3()),
    extent = bounds.getSize(new Vector3());
  const offset = new Vector3(size / 2, size / 2, 0);
  for (const p of projected)
    p.sub(center)
      .multiplyScalar((size * 0.93) / Math.max(extent.x, extent.y))
      .add(offset);
  const depth = new Float32Array(size * size).fill(-Infinity);
  const colors = new Uint8ClampedArray(size * size * 4);
  const faces = geometry.index.array;
  const normal = new Vector3(),
    edge = new Vector3(),
    inverse = camera.clone().transpose();
  for (let f = 0; f < faces.length; f += 3) {
    const i = faces[f],
      j = faces[f + 1],
      k = faces[f + 2],
      a = projected[i],
      b = projected[j],
      c = projected[k];
    normal.crossVectors(normal.subVectors(b, a), edge.subVectors(c, a));
    const area = normal.z;
    if (area < 0.0001) continue;
    normal.normalize().applyMatrix4(inverse);
    const gain = Math.sqrt(
      0.68 + 0.56 * Math.max(0, normal.dot(key)) + 0.57 * Math.max(0, normal.dot(rim)),
    );
    const x0 = Math.max(0, Math.ceil(Math.min(a.x, b.x, c.x))),
      x1 = Math.min(size - 1, Math.floor(Math.max(a.x, b.x, c.x)));
    const y0 = Math.max(0, Math.ceil(Math.min(a.y, b.y, c.y))),
      y1 = Math.min(size - 1, Math.floor(Math.max(a.y, b.y, c.y)));
    for (let y = y0; y <= y1; y++)
      for (let x = x0; x <= x1; x++) {
        const m = ((x - a.x) * (c.y - a.y) - (y - a.y) * (c.x - a.x)) / area,
          n = ((y - a.y) * (b.x - a.x) - (x - a.x) * (b.y - a.y)) / area;
        const l = 1 - m - n;
        if (l < 0 || m < 0 || n < 0) continue;
        const z = a.z * l + b.z * m + c.z * n,
          at = (size - 1 - y) * size + x;
        if (z <= depth[at]) continue;
        depth[at] = z;
        const u = Math.floor(width * (l * uv.getX(i) + m * uv.getX(j) + n * uv.getX(k)));
        const v = Math.floor(height * (l * uv.getY(i) + m * uv.getY(j) + n * uv.getY(k)));
        for (let ch = 0; ch < 3; ch++)
          colors[at * 4 + ch] = texture[4 * (v * width + u) + ch] * gain;
        colors[at * 4 + 3] = 255;
      }
  }
  for (let y = 0; y < cell; y++)
    for (let x = 0; x < cell; x++) {
      const at = 2 * y * size + 2 * x;
      const out =
        (Math.floor(id / columns) * cell + y) * stride + 1 + ((id % columns) * cell + x) * 4;
      const samples = [at, at + 1, at + size, at + size + 1].filter((k) => colors[k * 4 + 3]);
      if (!samples.length) continue;
      for (let ch = 0; ch < 3; ch++)
        pixels[out + ch] = samples.reduce((sum, k) => sum + colors[4 * k + ch], 0) / samples.length;
      pixels[out + 3] = (255 * samples.length) / 4;
    }
}

function uint(n) {
  const b = Buffer.alloc(4);
  b.writeUInt32BE(n);
  return b;
}
function chunk(type, data) {
  const contents = Buffer.concat([Buffer.from(type), data]);
  return Buffer.concat([uint(data.length), contents, uint(crc32(contents))]);
}
async function bake() {
  for (const [id, breed] of breeds.entries()) render(await build(breed), id);
  const header = Buffer.concat([uint(w), uint(h), Buffer.from([8, 6, 0, 0, 0])]);
  writeFileSync(
    examples ? 'docs/breed-examples.png' : 'assets/breeds.png',
    Buffer.concat([
      Buffer.from('89504e470d0a1a0a', 'hex'),
      chunk('IHDR', header),
      chunk('IDAT', deflateSync(pixels)),
      chunk('IEND', Buffer.alloc(0)),
    ]),
  );
}
bake();
