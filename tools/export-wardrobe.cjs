// Optional standalone assets for art review. The phone only needs the recipes.
const { mkdirSync, writeFileSync } = require('node:fs');
const { join } = require('node:path');
const { MeshStandardMaterial, DoubleSide } = require('three');
const { GLTFExporter } = require('three/addons/exporters/GLTFExporter.js');
const { GLTFLoader } = require('three/addons/loaders/GLTFLoader.js');
const { designs, categories, anchors } = require('../.expo/breeds/wardrobe');
const { makePiece } = require('../.expo/breeds/wearables');

// Three's binary exporter expects the browser FileReader API for Blob data.
globalThis.FileReader ??= class {
  async readAsArrayBuffer(blob) {
    this.result = await blob.arrayBuffer();
    this.onloadend();
  }
};

async function exportWardrobe() {
  const exporter = new GLTFExporter();
  const loader = new GLTFLoader();
  let count = 0;
  for (const category of categories) {
    const dir = join('build', 'wardrobe-glb', category);
    mkdirSync(dir, { recursive: true });
    for (const id of designs[category]) {
      const piece = makePiece(id);
      piece.userData = { category, anchor: anchors[category] };
      piece.geometry = piece.geometry.toNonIndexed();
      piece.geometry.computeVertexNormals();
      piece.material = new MeshStandardMaterial({ vertexColors: true, side: DoubleSide });
      const glb = await exporter.parseAsync(piece, { binary: true });
      const loaded = (await loader.parseAsync(glb, '')).scene.getObjectByName(id);
      if (
        !loaded?.geometry.attributes.color ||
        loaded.geometry.attributes.position.count !== piece.geometry.attributes.position.count ||
        loaded.userData.anchor !== anchors[category]
      )
        throw new Error('Invalid GLB: ' + id);
      writeFileSync(join(dir, id + '.glb'), Buffer.from(glb));
      count++;
    }
  }
  console.log('Exported and reloaded ' + count + ' standalone accessories in build/wardrobe-glb/');
}
exportWardrobe();
