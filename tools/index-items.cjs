// npm run items:index projects the same recipes that the viewer attaches to pets.
const { writeFileSync } = require('node:fs');
const { Matrix4 } = require('three');
const { PNG } = require('pngjs');
const { rasterize } = require('./render-breeds.cjs');
const { makePiece } = require('../.expo/breeds/wearables');
const { familyBases, itemBases } = require('../.expo/breeds/items');
const { measureItem } = require('../.expo/breeds/create/itemMatch');

function project(id, pitch = 0, yaw = 0, width = 1, frontOnly = false) {
  const mesh = makePiece(id);
  const view = new Matrix4().makeRotationX(pitch).multiply(new Matrix4().makeRotationY(yaw));
  if (itemBases('Outfits').includes(id)) {
    // Look down on the back panel. Flatten depth, keeping +Z (neck) at the top.
    view
      .multiply(new Matrix4().makeScale(width, 1, -1))
      .multiply(new Matrix4().makeRotationX(-Math.PI / 2));
  }
  // Straight-on glasses can hide both temple arms behind the rims.
  const rgba = rasterize(mesh, view, 64, false, true, frontOnly ? -0.14 : -Infinity);
  mesh.geometry.dispose();
  mesh.material.dispose();
  const mask = Array.from({ length: 4096 }, (_, i) => rgba[4 * i + 3]);
  const pixels = mask.map((a, i) =>
    a ? (rgba[i * 4] << 16) + (rgba[i * 4 + 1] << 8) + rgba[i * 4 + 2] : 0xffffff,
  );
  return { aspect: 1, pixels, mask, uri: '' };
}

const views = {
  Collars: [0, 0.2, 0.55, 1, 1.32].map((pitch) => [pitch, 0]),
  Dresses: [
    [0, 0],
    [0, 0, 0.7],
  ],
  Outfits: [
    [0, 0],
    [0, 0, 0.7],
  ],
  Hats: [
    [0, 0],
    [0.24, 0],
  ],
  Glasses: [
    [0, 0],
    [0, 0, 1, true],
  ],
};
// A slight turn keeps harness straps connected in the side projection.
const extra = [
  [0, Math.PI * 0.44],
  [0, Math.PI],
];

function indexItems(sheet) {
  const index = {};
  let n = 0;
  for (const family of Object.keys(views)) {
    for (const id of familyBases(family)) {
      // A collar shot can show just the front hardware, or the whole opening.
      index[id] = [...views[family], ...extra].map((angle) => {
        const frame = project(id, ...angle);
        if (sheet) {
          frame.pixels.forEach((rgb, i) => {
            const x = (n % 8) * 64 + (i % 64);
            const y = Math.floor(n / 8) * 64 + Math.floor(i / 64);
            sheet.data.writeUInt32BE(rgb * 256 + frame.mask[i], 4 * (y * sheet.width + x));
          });
          n++;
        }
        const { shape } = measureItem({ frame }, family);
        if (!shape) throw new Error('Invalid projection for ' + id + ' at ' + angle);
        return shape;
      });
    }
  }
  return index;
}

exports.project = project;
exports.indexItems = indexItems;
if (require.main === module) {
  const count = Object.keys(views).reduce(
    (n, family) => n + familyBases(family).length * (views[family].length + extra.length),
    0,
  );
  const sheet = new PNG({ width: 8 * 64, height: Math.ceil(count / 8) * 64 });
  const index = indexItems(sheet);
  const lines = Object.entries(index).map(
    ([id, views]) => JSON.stringify(id) + ':' + JSON.stringify(views),
  );
  writeFileSync('assets/item-outlines.json', '{\n' + lines.join(',\n') + '\n}\n');
  writeFileSync('assets/wardrobe/item-views.png', PNG.sync.write(sheet));
  console.log('Indexed %d accessories for local photo matching', lines.length);
}
