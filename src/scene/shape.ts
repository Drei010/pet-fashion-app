import type { BufferAttribute, BufferGeometry } from 'three';
import type { Form, Dimension } from '../design';
import type { Category } from '../wardrobe';

// Bake the authored bind-pose deltas only on edit. This avoids a floating
// point texture array for the seven targets on mobile GL implementations.
export function shapedGeometry(
  source: BufferGeometry,
  targets: Record<string, number>,
  form: Form,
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
  result.computeVertexNormals();
  result.computeBoundingSphere();
  return result;
}

export function anchorShape(slot: Category, form?: Form) {
  if (!form) return { x: 1, z: 1, forward: 0 };
  const head = 1 + 0.12 * form.head,
    width = 1 + 0.105 * form.width;
  switch (slot) {
    case 'Hats':
      return { x: head, z: 1, forward: 0 };
    case 'Glasses':
      return { x: head, z: 1, forward: 0.045 * Math.max(0, form.muzzle) };
    case 'Collars':
      return { x: width, z: 1, forward: 0.044 * form.length };
    case 'Outfits':
      return { x: width, z: 1 + 0.085 * form.length, forward: -0.0068 * form.length };
  }
}
