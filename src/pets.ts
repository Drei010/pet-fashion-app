import { dimensions, textureKey, validDesign, type Design } from './design';
import { breedById } from './breeds/catalog';
import { validItem, type PhotoItem } from './items';
import { catalog, categories, type Outfit, type Category } from './wardrobe';

export const species = ['Dog', 'Cat'] as const;
export const shapes = ['Compact', 'Standard', 'Tall'] as const;
export const patterns = ['Classic', 'Solid', 'Spots', 'Tabby', 'Mask'] as const;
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

export type Library = { version: 2; items: PhotoItem[]; pets: Pet[]; active: string | null };
export function firstLibrary(): Library {
  const mochi = newPet('mochi');
  mochi.name = 'Mochi';
  mochi.outfit.Hats = 'Hat';
  return { version: 2, items: [], pets: [mochi], active: mochi.id };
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

export function saveItem(lib: Library, item: PhotoItem, pet: Pet): Library {
  if (!validItem(item)) throw new Error('Invalid item');
  return {
    ...keep(lib, pet),
    items: [item, ...lib.items.filter((i) => i.id !== item.id)],
  };
}

export function removeItem(lib: Library, { id, category }: PhotoItem): Library {
  return {
    ...lib,
    items: lib.items.filter((item) => item.id !== id),
    pets: lib.pets.map((p) => {
      const outfit = { ...p.outfit };
      if (outfit[category] === id) delete outfit[category];
      const fits = Object.fromEntries(
        Object.entries(p.fits).filter(([key]) => !key.endsWith('/' + id)),
      );
      return { ...p, outfit, fits };
    }),
  };
}

// Reject unreadable snapshots before saving or pruning any files.
export function parseLibrary(raw: string): Library {
  const data = JSON.parse(raw);
  // Upgrade in memory. The next successful single-row write publishes the whole migration.
  const lib: Library =
    data?.version === 1 && data.items === undefined ? { ...data, version: 2, items: [] } : data;
  checkLibrary(lib);
  return lib;
}

function record(value: unknown) {
  return !!value && typeof value === 'object' && !Array.isArray(value);
}

// Match the move, rotation and scale limits in FitControls for both rig revisions.
function validFit(fit: Fit) {
  if (!record(fit)) return false;
  const within = (n: number, max: number) => Number.isFinite(n) && Math.abs(n) <= max;
  return (
    [fit.x, fit.y, fit.z].every((n) => within(n, 40)) &&
    [fit.rx, fit.ry, fit.rz].every((n) => within(n, 180)) &&
    Number.isFinite(fit.scale) && fit.scale >= 60 && fit.scale <= 150
  );
}

export function checkLibrary(lib: Library) {
  if (
    lib?.version !== 2 ||
    !Array.isArray(lib.items) ||
    !lib.items.every(validItem) ||
    new Set(lib.items.map((i) => i.id)).size !== lib.items.length ||
    !Array.isArray(lib.pets) ||
    !lib.pets.every(record) ||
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
        (p.design === undefined ||
          (record(p.design) && record(p.design.form) && record(p.design.paint) &&
            // Each form key drives a real GLB morph target.
            Object.keys(p.design.form).every((k) => Object.hasOwn(dimensions, k)) &&
            validDesign(p.design))) &&
        Object.hasOwn(colors, p.base) &&
        Object.hasOwn(colors, p.accent) &&
        record(p.outfit) &&
        Object.keys(p.outfit).every((key) => Object.hasOwn(catalog, key)) &&
        categories.every(
          (c) =>
            p.outfit[c] === undefined ||
            catalog[c].some((item) => item === p.outfit[c]) ||
            lib.items.some((item) => item.category === c && item.id === p.outfit[c]),
        ) &&
        record(p.fits) &&
        Object.values(p.fits).every(validFit),
    )
  ) {
    throw new Error('Invalid pet library');
  }
}
