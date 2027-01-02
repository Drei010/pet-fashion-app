import type { Breed } from './catalog';
import type { Form } from '../design';
import type { Pet } from '../pets';

// Keep the authored joints in place. A slimmer, higher rib cage exposes more
// leg between shoulder and paw. The same transforms place the wardrobe.
export function buildFrame(shape: Pet['shape'], cat: boolean) {
  const compact = shape === 'Compact';
  if (cat)
    return {
      skull: compact ? 0.78 : shape === 'Standard' ? 0.69 : 0.64,
      crown: compact ? 1.72 : 1.825,
      reach: 0.868,
      girth: compact ? 0.95 : 0.86,
      depth: compact ? 0.91 : 0.8,
      rise: compact ? 0.052 : 0.113,
    };
  return {
    skull: compact ? 0.74 : shape === 'Standard' ? 0.64 : 0.61,
    crown: compact ? 1.74 : 1.89,
    reach: compact ? 0.85 : 0.93,
    girth: compact ? 0.91 : 0.83,
    depth: compact ? 0.89 : 0.78,
    rise: compact ? 0.067 : 0.133,
  };
}

type Loft = (
  bone: string,
  rows: number,
  segments: number,
  surface: (index: number, a: number) => [number, number, number],
  shade: (index: number, sector: number) => number,
  pawRows?: number,
) => void;

export function buildParts(
  loft: Loft,
  breed: Breed,
  shape: Pet['shape'],
  form: Form,
  hx: number,
  sx: number,
  sz: number,
  dy: number,
  length: number,
  loose: boolean,
) {
  const cat = breed.species === 'Cat';
  // Join the shoulders to the moving skull with a sloping neck.
  const neck = [
    [0.83, 0.39, 0],
    [1.03, 0.43, 0.48],
    [1.32, 0.54, 0.48],
    [1.59, 0.68, 0.405],
    [1.82, 0.79, 0.335],
    [1.99, 0.84, 0],
  ];
  loft(
    'Body',
    neck.length,
    12,
    (i, a) => {
      const [h, z, r] = neck[i];
      return [
        r * (cat ? 0.86 : 1) * sx * breed.width * (1 + 0.105 * form.width) * Math.sin(a),
        h + dy,
        (z + r * (cat ? 0.88 : 1) * Math.cos(a)) * sz,
      ];
    },
    (i, k) => (k === 0 || k === 11 || (i <= 3 && (k === 1 || k === 10)) ? 28 : 0),
  );

  // Separate shoulders, shins and hocks give a narrower leg below the elbow.
  // The paw and the first two ankle rings follow the counter-rotating foot bone.
  const thickness =
    (cat ? (breed.fur === 'plush' ? 1.07 : 0.91) : breed.fur === 'topknot' ? 1.21 : 1) *
    breed.legs *
    (1 + 0.13 * form.legs);
  for (const side of [-1, 1])
    for (const front of [true, false]) {
      const joint = (front ? 'Front' : 'Back') + (side > 0 ? 'L' : 'R');
      const x = side * 0.361 * sx * breed.width;
      const z = ((front ? 0.67 : -0.71) * length - 0.25) * sz;
      const leg = [
        [0.13, 0, 0],
        [0.175, 0, 0.105],
        [0.26, 0, 0.116],
        [0.36 + dy * 0.2, front ? 0 : -0.069, 0.095],
        [0.56 + dy * 0.62, front ? -0.043 : 0.041, 0.133],
        [0.83 + dy, front ? 0.016 : 0.013, front ? 0.184 : 0.236],
        [1.1 + dy, 0, front ? 0.204 : 0.24],
        [1.34 + dy, 0, 0],
      ];
      loft(
        joint,
        leg.length,
        9,
        (i, a) => {
          const [y, offset, r] = leg[i];
          return [
            x + r * sx * thickness * Math.sin(a),
            y,
            z + offset + r * thickness * (front ? 1.13 : 1.24) * Math.cos(a),
          ];
        },
        (i) =>
          i < 4
            ? 11
            : cat && ['tabby', 'silver', 'tiger'].includes(breed.pattern) && i === 5
              ? 2
              : 0,
        3,
      );
      const foot = [
        [0.008, 0.065, 0],
        [0.017, 0.067, 0.151],
        [0.095, 0.078, 0.165],
        [0.167, 0.042, 0.138],
        [0.225, 0.008, 0.112],
        [0.274, 0, 0],
      ];
      loft(
        joint + 'Paw',
        foot.length,
        10,
        (i, a) => {
          const [y, offset, r] = foot[i];
          return [
            x + r * sx * thickness * Math.sin(a),
            y,
            z + offset + r * thickness * 1.21 * Math.cos(a),
          ];
        },
        () => 11,
      );
    }

  if (cat) return;
  // Project a tapered upper jaw from the stop to the nose, then add a
  // separate lower jaw, mouth and tongue. Forward is positive Z.
  const end =
    1.43 + (breed.fur === 'topknot' ? 0.32 : 0.43) * breed.muzzle * (1 + 0.25 * form.muzzle);
  const width = 1 - 0.23 * (breed.muzzle - 1);
  function jaw(rows: number[][], shade: number) {
    loft(
      'Head',
      rows.length,
      10,
      (i, a) => {
        const [z, y, w, h] = rows[i];
        return [w * hx * width * Math.sin(a), y + dy - h * Math.cos(a), z * sz];
      },
      () => shade,
    );
  }
  jaw(
    [
      [1.01, 1.38, 0, 0],
      [1.17, 1.39, 0.58, 0.35],
      [1.41, 1.38, 0.473, 0.283],
      [end - 0.14, 1.36, 0.34, 0.215],
      [end, 1.36, 0.26, 0.162],
      [end + 0.048, 1.35, 0, 0],
    ],
    12,
  );
  jaw(
    [
      [1.16, 1.15, 0, 0],
      [1.33, 1.13, 0.389, 0.17],
      [end - 0.23, 1.05, 0.261, 0.123],
      [end - 0.12, 1.07, 0.174, 0.088],
      [end - 0.08, 1.09, 0, 0],
    ],
    12,
  );
  jaw(
    [
      [1.21, 1.18, 0, 0],
      [1.36, 1.156, 0.389, 0.122],
      [end - 0.15, 1.13, 0.262, 0.108],
      [end - 0.05, 1.14, 0, 0],
    ],
    5,
  );
  if (breed.fur !== 'topknot' || loose)
    jaw(
      [
        [1.29, 1.12, 0, 0],
        [end - 0.22, 1.085, 0.19, 0.064],
        [end - 0.015, 1.035, 0.163, 0.068],
        [end + 0.074, 1.013, 0, 0],
      ],
      9,
    );
  jaw(
    [
      [end - 0.2, 1.48, 0, 0],
      [end - 0.054, 1.482, 0.227, 0.15],
      [end + 0.057, 1.463, 0.201, 0.126],
      [end + 0.094, 1.45, 0, 0],
    ],
    14,
  );
}
