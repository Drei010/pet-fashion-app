import { textureKey, validDesign, type Design } from './design';
import { breedById } from './breeds/catalog';
import { catalog, categories, type Outfit, type Category } from './wardrobe';

export const species = ['Dog', 'Cat'] as const;
export const shapes = ['Compact', 'Standard', 'Tall'] as const;
export const patterns = ['Classic', 'Solid', 'Spots', 'Tabby'] as const;
export const colors = {
  Honey: 'F09540',
  Toffee: 'B46943',
  Cocoa: '754538',
  Ink: '413844',
  Slate: '76808E',
  Ash: 'B5AFAC',
  Sand: 'E5C592',
  Cream: 'FFF3D8',
  Snow: 'FFFCFC',
};
export type Color = keyof typeof colors;
export type Coat = {
  design?: Design;
  breed?: string;
  base: Color;
  accent: Color;
  pattern: (typeof patterns)[number] | 'Breed';
};
export const baseFit = { x: 0, y: 0, z: 0, rx: 0, ry: 0, rz: 0, scale: 100 };
export type Fit = typeof baseFit;
export type Pet = Coat & {
  id: string;
  name: string;
  species: (typeof species)[number];
  shape: (typeof shapes)[number];
  outfit: Outfit;
  fits: Record<string, Fit>;
};
export type Template = `${'' | 'v2-'}${Pet['species']}-${Pet['shape']}`;
export const template = (pet: Pet): Template =>
  `${pet.design ? 'v2-' : ''}${pet.species}-${pet.shape}`;
export const fitKey = (pet: Pet, category: Category) =>
  `v${pet.design?.revision ?? 1}/${pet.species}-${pet.shape}/${pet.breed ? pet.breed + '/' : ''}${pet.outfit[category]}`;
export const coatFile = (p: Coat) =>
  p.design
    ? `v2-${textureKey(JSON.stringify([p.design.revision, p.base, p.accent, p.pattern, p.design.paint, ...(p.breed ? [p.breed] : [])]))}.rgba`
    : `v1-${p.base}-${p.accent}-${p.pattern}.rgba`;
export const newPet = (id: string): Pet => ({
  id,
  name: '',
  species: 'Dog',
  shape: 'Compact',
  base: 'Honey',
  accent: 'Cream',
  pattern: 'Classic',
  outfit: {},
  fits: {},
});

export type Library = { version: 1; pets: Pet[]; active: string | null };
export function firstLibrary(): Library {
  const mochi = newPet('mochi');
  mochi.name = 'Mochi';
  mochi.outfit.Hats = 'Hat';
  return { version: 1, pets: [mochi], active: mochi.id };
}
export function keep(lib: Library, pet: Pet): Library {
  const pets = lib.pets.some((p) => p.id === pet.id)
    ? lib.pets.map((p) => (p.id === pet.id ? pet : p))
    : [...lib.pets, pet];
  return { ...lib, pets, active: pet.id };
}
export function remove(lib: Library, id: string): Library {
  const pets = lib.pets.filter((p) => p.id !== id);
  return { ...lib, pets, active: lib.active === id ? (pets[0]?.id ?? null) : lib.active };
}

export function withSpecies(pet: Pet, species: Pet['species']): Pet {
  if (pet.species === species) return pet;
  return {
    ...pet,
    species,
    breed: undefined,
    pattern: pet.pattern === 'Breed' ? 'Classic' : pet.pattern,
  };
}

// Reject unreadable snapshots before saving or pruning any files.
export function parseLibrary(raw: string): Library {
  const lib: Library = JSON.parse(raw);
  if (
    lib.version !== 1 ||
    !Array.isArray(lib.pets) ||
    (lib.pets.length ? !lib.pets.some((p) => p.id === lib.active) : lib.active !== null) ||
    new Set(lib.pets.map((p) => p.id)).size !== lib.pets.length ||
    !lib.pets.every(
      (p) =>
        typeof p.id === 'string' &&
        p.id &&
        typeof p.name === 'string' &&
        p.name.trim() &&
        species.includes(p.species) &&
        shapes.includes(p.shape) &&
        (p.breed === undefined || (p.design && breedById(p.breed)?.species === p.species)) &&
        (p.pattern === 'Breed' ? !!p.breed : patterns.includes(p.pattern)) &&
        (p.design === undefined || validDesign(p.design)) &&
        Object.hasOwn(colors, p.base) &&
        Object.hasOwn(colors, p.accent) &&
        categories.every(
          (c) => p.outfit[c] === undefined || catalog[c].some((item) => item === p.outfit[c]),
        ) &&
        Object.values(p.fits).every((f) =>
          Object.keys(baseFit).every((k) => Number.isFinite(f[k as keyof Fit])),
        ),
    )
  ) {
    throw new Error('Invalid pet library');
  }
  return lib;
}
