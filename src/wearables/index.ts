import { DoubleSide, Euler, MathUtils, Mesh, MeshLambertMaterial, type Object3D } from 'three';
import { breedById } from '../breeds/catalog';
import type { PhotoItem } from '../items';
import { anchorShape } from '../scene/shape';
import { baseFit, fitKey, type Pet } from '../pets';
import { anchors, categories, designs, embedded, type DesignId } from '../wardrobe';
import { collar } from './collars';
import { glasses } from './glasses';
import { hat } from './hats';
import { MeshBuilder } from './mesh';
import { outfit } from './outfits';

const builders = new Map<DesignId, (mesh: MeshBuilder) => void>();
for (const id of designs.Hats) builders.set(id, (m) => hat(m, id));
for (const id of designs.Glasses) builders.set(id, (m) => glasses(m, id));
for (const id of designs.Collars) builders.set(id, (m) => collar(m, id));
for (const id of designs.Outfits) builders.set(id, (m) => outfit(m, id));

export function makePiece(id: DesignId, item?: PhotoItem) {
  const m = new MeshBuilder(item);
  builders.get(id)!(m);
  const mesh = new Mesh(
    m.finish(),
    new MeshLambertMaterial({
      vertexColors: true,
      flatShading: true,
      side: DoubleSide,
    }),
  );
  mesh.name = item?.id ?? id;
  return mesh;
}

// One live mesh per occupied slot. Fit edits only move the anchor and never
// rebuild geometry. Dispose owned pieces before returning a cached GLB.
export function wardrobeFor(scene: Object3D) {
  const slots = categories.map((category) => {
    const anchor = scene.getObjectByName(anchors[category])!;
    const originals = embedded[category].map((id) => scene.getObjectByName(id)!);
    let current: ReturnType<typeof makePiece> | undefined;
    let recipe = '';
    function clear() {
      if (!current) return;
      current.removeFromParent();
      current.geometry.dispose();
      current.material.dispose();
      current = undefined;
    }
    function equip(pet: Pet, items: readonly PhotoItem[]) {
      const breed = breedById(pet.breed);
      const origin = (anchor.userData.origin ??= anchor.position.clone());
      const fit = pet.fits[fitKey(pet, category)] ?? baseFit;
      const rest = anchorShape(category, pet.design?.form, breed, pet.shape);
      anchor.position.set(
        origin.x + fit.x / 100,
        origin.y + rest.up + fit.y / 100,
        origin.z + rest.forward + fit.z / 100,
      );
      anchor.quaternion.setFromEuler(
        new Euler(
          MathUtils.degToRad(fit.rx),
          MathUtils.degToRad(fit.ry),
          MathUtils.degToRad(fit.rz),
        ),
      );
      anchor.scale.set(rest.x, rest.y, rest.z).multiplyScalar(fit.scale / 100);
      const id = pet.outfit[category];
      for (const mesh of originals) mesh.visible = mesh.name === id;
      const custom = id?.startsWith('item-');
      const item = custom ? items.find((i) => i.id === id && i.category === category) : undefined;
      // Renaming a draft, switching pets or changing a fit needn't regenerate the mesh.
      const next = item
        ? JSON.stringify([
            item.base,
            item.colors,
            item.pattern,
            item.width,
            item.length,
            item.trim,
            item.pleats,
            item.bow,
          ])
        : '';
      if (current?.name !== id || next !== recipe) clear();
      if (!id || (custom && !item) || originals.some((obj) => obj.visible)) return;
      if (!current) {
        current = makePiece(item?.base ?? (id as DesignId), item);
        recipe = next;
        // Match the bind-pose scales from tools/mochi.py. The anchor adds
        // breed, form, user translation, rotation and scale independently.
        const cat = pet.species === 'Cat' ? 0.91 : 1;
        current.scale.set(
          { Compact: 1, Standard: 0.94, Tall: 0.82 }[pet.shape] * cat,
          1,
          { Compact: 1, Standard: 1.04, Tall: 0.95 }[pet.shape] * cat,
        );
        if (category === 'Outfits') {
          // Match xyz() in tools/mochi.py. The feet stay planted while the
          // shoulders rise, so a rigid vertical translation cuts into the belly.
          const extra =
            { Compact: 0, Standard: 0.17, Tall: 0.38 }[pet.shape] +
            (pet.species === 'Cat' ? 0.06 : 0);
          const position = current.geometry.attributes.position;
          for (let i = 0; i < position.count; i++) {
            const y = position.getY(i);
            position.setY(i, y - extra * MathUtils.clamp((-0.15 - y) / 0.45, 0, 1));
          }
          current.geometry.computeVertexNormals();
        }
        anchor.add(current);
      }
      // Lower charms past the shorter jaw on compact breed presets.
      if (category === 'Collars')
        current.position.y =
          breed?.species === 'Dog' && breed.fur !== 'topknot' && pet.shape === 'Compact' ? -0.153 : 0;
    }
    return { equip, clear };
  });
  return {
    equip(pet: Pet, items: readonly PhotoItem[] = []) {
      for (const slot of slots) slot.equip(pet, items);
    },
    dispose() {
      for (const slot of slots) slot.clear();
    },
  };
}
