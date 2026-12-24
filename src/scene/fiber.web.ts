import { Asset } from 'expo-asset';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
export { Canvas, useFrame, useLoader } from '@react-three/fiber';

export const loader = new GLTFLoader();
export const model = Asset.fromModule(require('../../assets/pets/mochi.glb')).uri;
