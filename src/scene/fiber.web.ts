import { assets } from './models';
import type { Template } from '../pets';
import { Asset } from 'expo-asset';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
export { Canvas, useFrame, useLoader } from '@react-three/fiber';

export const loader = new GLTFLoader();
export const model = (key: Template) => Asset.fromModule(assets[key]).uri;
