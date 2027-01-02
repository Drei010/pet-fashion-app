// Deterministic, offline thumbnail bake. Orthographic triangle rasterizer for the
// bind pose without runtime fur, with a depth buffer and 2x supersampling.
const { writeFileSync } = require('node:fs');
const { PNG } = require('pngjs');
const { Vector3, Matrix4, Box3, Color } = require('three');
const { build } = require('./breed-model.cjs');
const { breeds: catalog, breedById } = require('../.expo/breeds/breeds/catalog.js');
const { width, height } = require('../.expo/breeds/coat.js');

const wardrobe = process.argv.includes('--wardrobe');
const { sheetIds, designs } = require('../.expo/breeds/wardrobe.js');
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
  columns = wardrobe ? 8 : examples ? 5 : 10,
  w = columns * cell,
  h = Math.ceil((wardrobe ? sheetIds : breeds).length / columns) * cell;
const stride = w * 4;
const pixels = Buffer.alloc(h * stride);
const camera = new Matrix4().makeRotationX(0.16).multiply(new Matrix4().makeRotationY(-0.56));
const key = new Vector3(-4, 6, 4).normalize(),
  rim = new Vector3(2, 4, -4).normalize();

// The offline photo index uses the same projection with just the alpha channel.
function rasterize(
  { geometry, texture, bones },
  cameraView,
  size,
  headOnly = false,
  piece = wardrobe,
  minZ = -Infinity,
) {
  const tint = new Color();
  const { position, uv, skinIndex } = geometry.attributes;
  const bounds = new Box3();
  const projected = Array.from({ length: position.count }, (_, i) => {
    if (position.getZ(i) < minZ) return;
    if (headOnly) {
      if (!['Head', 'EarL', 'EarR'].includes(bones[skinIndex.getX(i)])) return;
      // The milk swatch is used by whiskers and tiny eye glints. A whisker
      // can set the portrait bounds even when it is thinner than one pixel.
      if (uv.getX(i) === 3.5 / 16 && uv.getY(i) === 1 - 6.5 / 8) return;
    }
    const p = new Vector3().fromBufferAttribute(position, i).applyMatrix4(cameraView);
    bounds.expandByPoint(p);
    return p;
  });
  const center = bounds.getCenter(new Vector3()),
    extent = bounds.getSize(new Vector3());
  const offset = new Vector3(size / 2, size / 2, 0);
  for (const p of projected)
    p?.sub(center)
      .multiplyScalar((size * 0.93) / Math.max(extent.x, extent.y))
      .add(offset);
  const depth = new Float32Array(size * size).fill(-Infinity);
  const colors = new Uint8ClampedArray(size * size * 4);
  const faces = geometry.index.array;
  const normal = new Vector3(),
    edge = new Vector3(),
    inverse = cameraView.clone().transpose();
  for (let f = 0; f < faces.length; f += 3) {
    const i = faces[f],
      j = faces[f + 1],
      k = faces[f + 2],
      a = projected[i],
      b = projected[j],
      c = projected[k];
    if (!a || !b || !c) continue;
    normal.crossVectors(normal.subVectors(b, a), edge.subVectors(c, a));
    const area = normal.z;
    if ((piece ? Math.abs(area) : area) < 0.0001) continue;
    if (area < 0) normal.negate();
    if (piece) tint.fromBufferAttribute(geometry.attributes.color, i).convertLinearToSRGB();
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
        if (!texture && !piece) {
          colors[at * 4 + 3] = 255;
          continue;
        } else if (piece) {
          colors[at * 4] = tint.r * 255 * gain;
          colors[at * 4 + 1] = tint.g * 255 * gain;
          colors[at * 4 + 2] = tint.b * 255 * gain;
        } else {
          const u = Math.floor(width * (l * uv.getX(i) + m * uv.getX(j) + n * uv.getX(k)));
          const v = Math.floor(height * (l * uv.getY(i) + m * uv.getY(j) + n * uv.getY(k)));
          for (let ch = 0; ch < 3; ch++)
            colors[at * 4 + ch] = texture[4 * (v * width + u) + ch] * gain;
        }
        colors[at * 4 + 3] = 255;
      }
  }
  return colors;
}

function render(model, id, cameraView = camera) {
  const colors = rasterize(model, cameraView, size);
  for (let y = 0; y < cell; y++)
    for (let x = 0; x < cell; x++) {
      const at = 2 * y * size + 2 * x;
      const out = (Math.floor(id / columns) * cell + y) * stride + ((id % columns) * cell + x) * 4;
      const samples = [at, at + 1, at + size, at + size + 1].filter((k) => colors[k * 4 + 3]);
      if (!samples.length) continue;
      for (let ch = 0; ch < 3; ch++)
        pixels[out + ch] = samples.reduce((sum, k) => sum + colors[4 * k + ch], 0) / samples.length;
      pixels[out + 3] = (255 * samples.length) / 4;
    }
}

async function bake() {
  if (wardrobe) {
    const { makePiece } = require('../.expo/breeds/wearables');
    for (const [index, id] of sheetIds.entries()) {
      const side = designs.Outfits.includes(id);
      const angle = new Matrix4()
        .makeRotationX(side ? 0.52 : designs.Collars.includes(id) ? 0.36 : 0.17)
        .multiply(new Matrix4().makeRotationY(side ? -1.17 : -0.28));
      render(makePiece(id), index, angle);
    }
  } else for (const [id, breed] of breeds.entries()) render(await build(breed), id);
  writeFileSync(
    wardrobe
      ? 'assets/wardrobe/designs.png'
      : examples
        ? 'docs/breed-examples.png'
        : 'assets/breeds.png',
    PNG.sync.write(
      { width: w, height: h, data: pixels },
      { filterType: 0, deflateLevel: 6, deflateStrategy: 0 },
    ),
  );
}
exports.rasterize = rasterize;
if (require.main === module) bake();
