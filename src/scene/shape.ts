import type { BufferAttribute, BufferGeometry } from 'three';
import type { Form, Dimension } from '../design';
import type { Category } from '../wardrobe';
import type { Breed } from '../breeds/catalog';
import { breedGeometry } from '../breeds/geometry';
import { buildFrame } from '../breeds/anatomy';
import type { Pet } from '../pets';

// Bake the authored bind-pose deltas only on edit. This avoids a floating
// point texture array for the seven targets on mobile GL implementations.
export function shapedGeometry(
  source: BufferGeometry,
  targets: Record<string, number>,
  form: Form,
  profile?: {
    breed: Breed;
    bones: string[];
    shape: Pet['shape'];
    covered?: boolean;
    looseHair?: boolean;
  },
) {
  const result = source.clone();
  result.morphAttributes = {};
  const position = result.getAttribute('position') as BufferAttribute;
  for (const key of Object.keys(form) as Dimension[]) {
    const amount = form[key];
    if (!amount) continue;
    const delta = source.morphAttributes.position![targets[key]];
    for (let i = 0; i < position.count; i++)
      position.setXYZ(
        i,
        position.getX(i) + delta.getX(i) * amount,
        position.getY(i) + delta.getY(i) * amount,
        position.getZ(i) + delta.getZ(i) * amount,
      );
  }
  if (profile)
    return breedGeometry(
      result,
      profile.bones,
      profile.breed,
      profile.shape,
      form,
      profile.covered,
      profile.looseHair,
    );
  result.computeVertexNormals();
  result.computeBoundingSphere();
  return result;
}

export function anchorShape(slot: Category, form?: Form, breed?: Breed, shape = breed?.shape) {
  const neutral = { x: 1, y: 1, z: 1, forward: 0, up: 0 };
  if (!form) return neutral;
  const head = (1 + 0.12 * form.head) * (breed?.head ?? 1),
    width = (1 + 0.105 * form.width) * (breed?.width ?? 1),
    length = (1 + 0.085 * form.length) * (breed?.length ?? 1);
  if (breed && shape) {
    const frame = buildFrame(shape, breed.species === 'Cat');
    const sz =
      { Compact: 1, Standard: 1.04, Tall: 0.95 }[shape] * (breed.species === 'Cat' ? 0.91 : 1);
    if (slot === 'Hats' || slot === 'Glasses') {
      const eyes = slot === 'Glasses';
      return {
        x: head * frame.skull,
        y: frame.skull,
        z: frame.skull,
        up: frame.crown - 1.67 + (eyes ? 0.1 : 0.73) * (frame.skull - 1),
        forward: sz * (frame.reach - 0.7 + (eyes ? 0.84 : 0.005) * (frame.skull - 1)),
      };
    }
    if (slot === 'Collars') {
      if (breed.species === 'Cat') {
        // The lower edge of the round jaw hides a band at mid-neck.
        // Fit the chest instead and follow its depth as the torso stretches.
        return {
          x: width * frame.girth,
          y: 0.9,
          z: 0.92,
          up: shape === 'Compact' ? 0.15 : 0.24,
          forward: sz * Math.max(0.07, 0.085 + 1.245 * (length - 1)),
        };
      }
      // A compact, fringed jaw meets the chest. Wrap the band around the
      // wider neck base and keep the clasp just outside the breastbone.
      if (breed.fur === 'topknot' && shape === 'Compact')
        return { x: width * 0.94, y: 0.9, z: 0.9, up: 0.12, forward: 0.08 * sz };
      return {
        x: width * 0.85,
        y: 0.9,
        z: 0.84,
        up: 0.52,
        forward: 0.12 * sz,
      };
    }
    return {
      x: width * frame.girth,
      y: frame.depth,
      z: length,
      up: frame.rise,
      forward: -0.08 * (length - 1) * sz,
    };
  }
  switch (slot) {
    case 'Hats':
      return { ...neutral, x: head };
    case 'Glasses':
      return { ...neutral, x: head, forward: 0.045 * Math.max(0, form.muzzle) };
    case 'Collars':
      return { ...neutral, x: width, forward: 0.044 * form.length };
    case 'Outfits':
      return {
        ...neutral,
        x: width,
        z: length,
        forward: -0.0068 * form.length - 0.08 * ((breed?.length ?? 1) - 1),
      };
  }
}
