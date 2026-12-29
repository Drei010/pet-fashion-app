const { readFileSync } = require('node:fs');
const { Texture } = require('three');
const { GLTFLoader } = require('three/addons/loaders/GLTFLoader.js');
const { newPet, template } = require('../.expo/breeds/pets.js');
const { shapedGeometry } = require('../.expo/breeds/scene/shape.js');
const { tryBreed } = require('../.expo/breeds/breeds/select.js');
const { paint } = require('../.expo/breeds/coat.js');

// No DOM in Node. The stock embedded texture is replaced by paint() at runtime.
const loader = new GLTFLoader().register(() => ({
  name: 'Preview',
  loadTexture: async () => new Texture(),
}));
const cache = new Map();
exports.build = async (breed, shape = breed.shape, edits = {}, looseHair = false) => {
  const pet = tryBreed({ ...newPet('preview'), name: 'Preview' }, breed, false);
  pet.shape = shape;
  Object.assign(pet.design.form, edits);
  const key = template(pet).toLowerCase();
  if (!cache.has(key)) {
    const bytes = readFileSync('assets/pets/' + key + '.glb');
    cache.set(
      key,
      loader.parseAsync(
        bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength),
        '',
      ),
    );
  }
  const { scene, animations } = await cache.get(key);
  const mesh = scene.getObjectByName('Coat');
  const bones = mesh.skeleton.bones.map((b) => b.name);
  const geometry = shapedGeometry(mesh.geometry, mesh.morphTargetDictionary, pet.design.form, {
    breed,
    shape,
    bones,
    looseHair,
  });
  return { pet, mesh, bones, geometry, scene, animations, texture: paint(pet) };
};
