import { categories, designs, type Category, type DesignId, type PhotoId } from './wardrobe';

export type ItemCategory = Category;
export type ItemFamily = Category | 'Dresses';
export type PhotoItem = {
  id: PhotoId;
  name: string;
  category: ItemCategory;
  base: DesignId;
  revision: 1;
  colors: [string, string, string];
  pattern: 'Solid' | 'Stripes' | 'Dots';
  width: number;
  length: number;
  trim: number;
  pleats: number;
  bow: boolean;
};

export const strapped = [
  'Harness',
  'StepIn',
  'TrailVest',
  'ChestRig',
  'DayPack',
  'Saddlebags',
  'LifeVest',
];
const dresses = designs.Outfits.slice(0, 12);
const otherOutfits = designs.Outfits.slice(12);
export function itemBases(category: Category): readonly DesignId[] {
  return designs[category];
}
export function familyBases(family: ItemFamily): readonly DesignId[] {
  if (family === 'Dresses') return dresses;
  return family === 'Outfits' ? otherOutfits : designs[family];
}
export function itemFamily({ category, base }: PhotoItem): ItemFamily {
  return category === 'Outfits' && familyBases('Dresses').includes(base) ? 'Dresses' : category;
}

export function newItem(id: PhotoId, category: ItemCategory, base: DesignId): PhotoItem {
  return {
    id,
    category,
    base,
    revision: 1,
    name: base.replace(/([a-z])([A-Z])/g, '$1 $2'),
    colors: ['D64661', 'FFF2DA', 'EDAD40'],
    pattern: base === 'DotDress' ? 'Dots' : 'Solid',
    width: 100,
    length: 100,
    trim: 1,
    pleats: base === 'Pleats' ? 10 : 0,
    bow: base === 'BowDress',
  };
}

function bounded(n: number, min: number, max: number) {
  return Number.isInteger(n) && n >= min && n <= max;
}

export function validItem(item: PhotoItem) {
  return (
    !!item &&
    item.revision === 1 &&
    typeof item.id === 'string' &&
    /^item-[a-zA-Z0-9-]{1,64}$/.test(item.id) &&
    typeof item.name === 'string' &&
    !!item.name.trim() &&
    item.name.length <= 32 &&
    categories.includes(item.category) &&
    itemBases(item.category).includes(item.base) &&
    Array.isArray(item.colors) &&
    item.colors.length === 3 &&
    item.colors.every((c) => typeof c === 'string' && /^[0-9A-F]{6}$/.test(c)) &&
    ['Solid', 'Stripes', 'Dots'].includes(item.pattern) &&
    bounded(item.width, 70, 130) &&
    bounded(item.length, 75, 120) &&
    bounded(item.trim, 0, 2) &&
    bounded(item.pleats, 0, 12) &&
    typeof item.bow === 'boolean'
  );
}
