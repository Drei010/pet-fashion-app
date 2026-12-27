import type { Breed } from './catalog';

// Atlas swatches: 0 coat, 2 accent, 3 ivory, 12 muzzle, 28 bib,
// 29 tail tip, 30 outer ear, 31 dark contrast. Clothing uses its own atlas.
export function swatches(breed: Breed, coat: string, marks: string) {
  const p = breed.pattern;
  const white = 'FFF8E9',
    dark = '302B34';
  const is = (...options: Breed['pattern'][]) => options.includes(p);
  const pale = is(
    'mantle',
    'pied',
    'bicolor',
    'gloves',
    'van',
    'calico',
    'fleck',
    'brindle',
    'harlequin',
    'spots',
  );
  const ear = is(
    'mantle',
    'saddle',
    'mask',
    'point',
    'gloves',
    'bicolor',
    'pied',
    'fleck',
    'van',
    'calico',
    'sepia',
    'brindle',
    'harlequin',
    'tiger',
    'rosette',
  )
    ? marks
    : is('merle', 'tricolor', 'roan')
      ? dark
      : coat;
  const muzzle = is('mask', 'saddle', 'point', 'tan', 'gloves', 'sepia', 'brindle', 'wolf', 'salt')
    ? marks
    : is('plain', 'wrinkle', 'ridge')
      ? coat
      : is('gold', 'urajiro')
        ? marks
        : white;
  const bib = is('tan')
    ? coat
    : is('plain', 'wrinkle', 'mask', 'saddle', 'point', 'sepia', 'ridge', 'wolf')
      ? coat
      : is('gold', 'urajiro')
        ? marks
        : white;
  const paws = is('tan', 'point', 'sepia')
    ? marks
    : pale && (breed.species === 'Dog' || is('bicolor', 'gloves', 'van', 'calico'))
      ? white
      : is('tux', 'blaze', 'merle', 'swiss', 'tricolor', 'husky', 'urajiro', 'gold', 'salt')
        ? marks
        : coat;
  const tail =
    p === 'mantle'
      ? white
      : is(
            'point',
            'gloves',
            'bicolor',
            'van',
            'tiger',
            'tabby',
            'silver',
            'ticked',
            'rosette',
            'marbled',
            'sepia',
          )
        ? marks
        : is('blaze', 'pied', 'tricolor', 'merle', 'gold', 'urajiro', 'tux', 'swiss', 'fleck')
          ? white
          : coat;
  return { ear, muzzle, bib, paws, tail, dark };
}

// Longitude from the nose, latitude as a signed height. Low frequency shapes
// stay legible on the small mobile texture. Break symmetry for individual patches.
export function marking(p: Breed['pattern'], face: boolean, a: number, h: number, left: boolean) {
  const { cos, sin, abs } = Math;
  const blaze = (a < 0.12 + 0.55 * Math.max(0, 0.28 - h) && h < 0.87) || (h < -0.17 && a < 1.67);
  const bib = a < 0.84 || h < -0.47;
  const eye = (a - 0.6) ** 2 + (h - 0.09) ** 2;
  const noise = sin(11 * a + 1.4 * sin(5 * h)) + cos(12 * h + a * 2.4 + (left ? 1 : 0));
  const stripe = cos(a * (face ? 12 : 13) + 1.5 * sin(4 * h));
  switch (p) {
    case 'mantle':
      if (!face) return bib ? 3 : 0;
      if (blaze || h < -0.26) return 3;
      return eye < 0.13 || a > 1.42 ? 2 : 0;
    case 'plain':
      return 0;
    case 'gold':
      return (face ? h < -0.2 && a < 1.85 : bib) ? 2 : 0;
    case 'tan':
      return (
        face
          ? (a - 0.52) ** 2 + 3 * (h - 0.42) ** 2 < 0.031 || (a < 1.32 && h < -0.23)
          : bib && h < 0.31
      )
        ? 2
        : 0;
    case 'mask':
      return face && (eye < 0.18 || (a < 0.64 - h * 0.74 && h < 0.23)) ? 2 : 0;
    case 'brindle':
      return (face ? eye < 0.14 || (a < 0.64 - h * 0.7 && h < 0.2) : stripe > 0.52) ? 2 : 0;
    case 'saddle':
      return (
        face
          ? eye < 0.115 || (a < 0.53 && h < 0.3) || a > 1.8
          : a > 1.18 && h > -0.38 + 0.12 * cos(4 * a)
      )
        ? 2
        : 0;
    case 'urajiro':
      return (face ? (h < -0.32 + 0.18 * sin(2 * a) && a < 2.3) || eye < 0.025 : bib) ? 2 : 0;
    case 'husky':
      return (face ? blaze || eye < 0.19 || h < -0.3 : bib) ? 2 : 0;
    case 'tux':
      return (face ? a < 0.57 && h < -0.13 : bib && h < 0.4) ? 2 : 0;
    case 'blaze':
      return (face ? blaze : bib) ? 2 : 0;
    case 'swiss':
    case 'tricolor':
      return (face ? blaze : bib)
        ? 2
        : face && eye < 0.055 && h > 0.18
          ? 15
          : p === 'tricolor' && (face ? a > 1.67 : a > 1 && h > -0.04)
            ? 31
            : 0;
    case 'pied':
      return (face ? !blaze && (a < 1.47 || left) : sin(3 * a + 2 * h) + cos(6 * h) > 0.59) ? 2 : 0;
    case 'fleck':
      return (face ? !blaze : noise > 1.55 || (a - 2.33) ** 2 + (h - 0.28) ** 2 < 0.26) ? 2 : 0;
    case 'merle':
      return (face ? blaze : bib) ? 3 : noise > 0.76 || (eye < 0.1 && left) ? 31 : 0;
    case 'salt':
      return (face ? h < -0.13 || eye < 0.03 : h < -0.42 || noise > 1.42) ? 2 : 0;
    case 'harlequin':
      return (
        face
          ? (eye < 0.17 && left) || (a > 1.56 && noise > 0.4)
          : noise > 0.64 || cos(a * 6 + h * 3) > 0.77
      )
        ? 2
        : 0;
    case 'roan':
      return face && eye < 0.36 ? 2 : noise > 0.83 ? 2 : noise < -0.89 ? 3 : 0;
    case 'ridge':
      return !face && a > 1.77 && h > 0.91 ? 2 : 0;
    case 'spots':
      return face && a < 1.08 && h < 0.4 ? 0 : noise > 1.12 ? 2 : 0;
    case 'point':
    case 'gloves':
    case 'bicolor':
      return face && p === 'bicolor' && blaze
        ? 3
        : face && (a / 1.15) ** 2 + ((h + 0.06) / 0.76) ** 2 < 1
          ? 2
          : 0;
    case 'van':
      return face && h > 0.39 && a < 1.94 && a > 0.08 ? 2 : 0;
    case 'calico':
      return (face ? blaze : bib) ? 0 : noise > 0 ? (left ? 31 : 2) : 0;
    case 'wrinkle':
      return face && a < 0.99 && h > 0.32 && cos(h * 31 + a * 1.15) > 0.55 ? 2 : 0;
    case 'wolf':
      return face && (eye < 0.135 || (a < 0.3 && h < 0)) ? 2 : noise > 1.2 ? 31 : 0;
    case 'rosette':
      return face && a < 1.05
        ? h > 0.4 && stripe > 0.33
          ? 2
          : 0
        : noise > 0.6 && noise < 1.48
          ? 2
          : 0;
    case 'ticked':
      return h < -0.43 ? 3 : h > 0.53 || noise > 1.42 ? 2 : 0;
    case 'shaded':
      return h > 0.34 + 0.07 * cos(6 * a) ? 2 : 0;
    case 'sepia':
      return face && ((a < 0.78 && h < 0.15) || eye < 0.12) ? 2 : 0;
    case 'marbled':
      return (face ? h > 0.35 && stripe > 0.2 : cos(6 * a + 3 * sin(h * 5)) > 0.05) ? 2 : 0;
    case 'tabby':
    case 'tiger':
    case 'silver':
      if (face && a > 0.72 && a < 1.72 && h < 0.16 && abs(cos(14 * h + 3 * a)) > 0.85) return 2;
      if (face && h > 0.38 && h < 0.87 && a < 0.76 && abs(a - 0.48 * (h - 0.38)) < 0.058) return 2;
      return face && h < -0.27
        ? 3
        : (face ? h > 0.34 || a > 1.13 : h > -0.53) &&
            stripe > (p === 'tiger' ? 0 : p === 'silver' ? 0.57 : 0.32)
          ? 2
          : 0;
  }
}
