// Run npm run breeds:index after changing the rigs, geometry or photo measurements.
const { writeFileSync } = require('node:fs');
const { Matrix4 } = require('three');
const { build } = require('./breed-model.cjs');
const { rasterize } = require('./render-breeds.cjs');
const { breeds } = require('../.expo/breeds/breeds/catalog');
const { inspect } = require('../.expo/breeds/create/analyze');
const { outline } = require('../.expo/breeds/create/outline');

const angles = {
  Front: [0, 0],
  Right: [Math.PI / 2, 0],
  Left: [-Math.PI / 2, 0],
  Top: [0, -Math.PI / 2],
  Rear: [Math.PI, 0],
  'Three-quarter': [Math.PI / 4, 0.14],
  Face: [0, 0],
};

function project({ geometry, bones }, view, offset = 0) {
  const [yaw, pitch] = angles[view];
  const rotation = new Matrix4()
    .makeRotationX(pitch)
    .multiply(new Matrix4().makeRotationY(yaw + offset));
  const pixels = rasterize({ geometry, bones }, rotation, 64, view === 'Face');
  const mask = Array.from({ length: 4096 }, (_, i) => pixels[4 * i + 3]);
  return { aspect: 1, mask, pixels: mask.map((a) => (a ? 0xbb7744 : 0xffffff)) };
}

async function indexBreeds() {
  const index = {};
  for (const breed of breeds) {
    const model = await build(breed);
    const views = {};
    for (const view of Object.keys(angles)) {
      // Small turns can hide a leg or change the outline of a cat's cheeks.
      let turns = [0];
      if (view === 'Three-quarter') turns = [-2, -1, 0, 1, 2];
      if (view === 'Face' && breed.species === 'Cat') turns = [0, -1, 1];
      views[view] = turns.map((turn) => {
        const offset = (turn * Math.PI) / 24;
        const { region, rect, single } = inspect({ frame: project(model, view, offset) });
        if (!single) throw new Error('Invalid projection for ' + breed.id + ' ' + view);
        return outline(region, rect, 1, view);
      });
    }
    if (breed.fur === 'topknot') {
      const loose = await build(breed, breed.shape, {}, true);
      const { region, rect, single } = inspect({ frame: project(loose, 'Face') });
      if (!single) throw new Error('Invalid loose hair projection for ' + breed.id);
      views.Face.push({ ...outline(region, rect, 1, 'Face'), looseHair: true });
      loose.geometry.dispose();
    }
    index[breed.id] = views;
    model.geometry.dispose();
  }
  return index;
}

exports.indexBreeds = indexBreeds;
exports.project = project;
if (require.main === module)
  indexBreeds().then((index) => {
    const lines = Object.entries(index).map(
      ([id, views]) => JSON.stringify(id) + ':' + JSON.stringify(views),
    );
    writeFileSync('assets/breed-outlines.json', '{\n' + lines.join(',\n') + '\n}\n');
    console.log('Indexed %d designs in %d views', breeds.length, Object.keys(angles).length);
  });
