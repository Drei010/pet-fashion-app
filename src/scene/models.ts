import type { Template } from '../pets';
export const assets: Record<Template, number> = {
  'Dog-Compact': require('../../assets/pets/mochi.glb'),
  'Dog-Standard': require('../../assets/pets/dog-standard.glb'),
  'Dog-Tall': require('../../assets/pets/dog-tall.glb'),
  'Cat-Compact': require('../../assets/pets/cat-compact.glb'),
  'Cat-Standard': require('../../assets/pets/cat-standard.glb'),
  'Cat-Tall': require('../../assets/pets/cat-tall.glb'),
};
