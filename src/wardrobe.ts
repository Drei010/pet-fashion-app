export const catalog = {
  Hats: ['Hat', 'Beanie', 'Crown'],
  Glasses: ['Round', 'Shades', 'Hearts'],
  Collars: ['Tag', 'Bow', 'Bandana'],
  Outfits: ['Hoodie', 'Sailor', 'Bee'],
} as const;

export type Category = keyof typeof catalog;
export type Outfit = { [K in Category]?: (typeof catalog)[K][number] };
export const categories = Object.keys(catalog) as Category[];

export const anchors = {
  Hats: 'anchor_head',
  Glasses: 'anchor_eyes',
  Collars: 'anchor_neck',
  Outfits: 'anchor_back',
} as const;
