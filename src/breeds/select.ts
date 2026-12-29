import { nearest } from '../create/analyze';
import { faceted } from '../design';
import type { Pet } from '../pets';
import { breeds, type Breed } from './catalog';

const searchKey = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');
export function findBreeds(species: Pet['species'], query: string) {
  const needle = searchKey(query);
  return breeds.filter((b) => b.species === species && searchKey(b.name).includes(needle));
}

export function keepCoatByDefault(pet: Pet) {
  const paint = pet.design?.paint;
  // Photo analysis uses Solid or Mask with sampled colors. A detached breed can
  // still have custom hex swatches, even when the user has switched species.
  return !!(
    paint &&
    (paint.patches.length ||
      paint.chest ||
      paint.tip ||
      (['Solid', 'Mask'].includes(pet.pattern) && paint.coat))
  );
}

// Always derive a preview from the pet that opened the picker. Switching cards
// or toggling Keep coat cannot erase edits on the original draft.
export function tryBreed(
  pet: Pet,
  breed: (Breed & { looseHair?: boolean }) | undefined,
  keepCoat: boolean,
  keepShape = false,
): Pet {
  if (!breed && !pet.breed) return pet;
  if (keepCoat && breed?.id === pet.breed) return pet;
  if (!breed)
    return { ...pet, breed: undefined, pattern: pet.pattern === 'Breed' ? 'Classic' : pet.pattern };
  const design = pet.design ?? faceted();
  const preview = {
    ...pet,
    design:
      breed.looseHair && design.looseHair === undefined ? { ...design, looseHair: true } : design,
    breed: breed.id,
    species: breed.species,
    shape: keepShape ? pet.shape : breed.shape,
  };
  if (keepCoat) return { ...preview, pattern: pet.pattern === 'Breed' ? 'Classic' : pet.pattern };
  return {
    ...preview,
    base: nearest(breed.coat),
    accent: nearest(breed.marks),
    pattern: 'Breed',
    design: { ...design, paint: { coat: breed.coat, marks: breed.marks, patches: [] } },
  };
}
