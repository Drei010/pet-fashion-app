import { assets } from './models';
import type { Template } from '../pets';
import { File, Paths } from 'expo-file-system';
import { MeshLambertMaterial, SRGBColorSpace, TextureLoader } from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
export { Canvas, useFrame, useLoader } from '@react-three/fiber/native';

// Three r180 checks navigator.userAgent.match before choosing a texture loader.
// Hermes exposes navigator without a browser user agent.
if (typeof navigator !== 'undefined' && navigator.userAgent == null) {
  Object.defineProperty(navigator, 'userAgent', { value: 'ReactNative', configurable: true });
}

// Avoid DOM blob URLs on React Native. Expo GL accepts an on-device image URI.
// The GLB is the source, so an evicted cache file is safe to recreate.
export const loader = new GLTFLoader().register((parser) => ({
  name: 'MochiCoat',
  // The coat and hat are matte. Skip the more expensive PBR shader on mobile.
  getMaterialType: () => MeshLambertMaterial,
  extendMaterialParams(_index, params) {
    delete params.metalness;
    delete params.roughness;
    return null;
  },
  async loadTexture(index: number) {
    const image = parser.json.images[parser.json.textures[index].source];
    const bytes = await parser.getDependency('bufferView', image.bufferView);
    const file = new File(Paths.cache, 'furbihis-atlas-v1.png');
    if (!file.exists || file.size !== bytes.byteLength) file.writeSync(new Uint8Array(bytes));
    const texture = await new TextureLoader().loadAsync(file.uri);
    texture.flipY = false;
    texture.colorSpace = SRGBColorSpace;
    return texture;
  },
}));

// Fiber handles Metro asset IDs in its native FileLoader, despite its web-only input type.
export const model = (key: Template) => assets[key] as unknown as string;
