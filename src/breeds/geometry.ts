import {
  BufferGeometry,
  CatmullRomCurve3,
  Float32BufferAttribute,
  Uint16BufferAttribute,
  Vector3,
} from 'three';
import type { Form } from '../design';
import type { Pet } from '../pets';
import type { Breed } from './catalog';
import { ears, looseEars, tails } from './profiles';
import { buildFrame, buildParts } from './anatomy';

type Point = [number, number, number];
type Swatch = [number, number];
const uvFor = (n: number): Swatch => [((n % 16) + 0.5) / 16, 1 - (6.5 + Math.floor(n / 16)) / 8];
const tilt = (i: number, n: number) => (Math.PI * 2 * i) / n;

// Consume a private copy of the shaped bind pose. The skeleton, original geometry,
// clips and accessory meshes in the GLB loader cache stay untouched.
export function breedGeometry(
  source: BufferGeometry,
  bones: string[],
  breed: Breed,
  shape: Pet['shape'],
  form: Form,
  covered = false,
  looseHair = false,
) {
  const loose = breed.fur === 'topknot' && looseHair;
  const cat = breed.species === 'Cat';
  const frame = buildFrame(shape, cat);
  // Same axes and body scales as tools/mochi.py.
  const sx = { Compact: 1, Standard: 0.94, Tall: 0.82 }[shape] * (cat ? 0.91 : 1);
  const sz = { Compact: 1, Standard: 1.04, Tall: 0.95 }[shape] * (cat ? 0.91 : 1);
  const dy = { Compact: 0, Standard: 0.17, Tall: 0.38 }[shape] + (cat ? 0.06 : 0);
  const hx = sx * breed.head * (1 + 0.12 * form.head);
  const length = breed.length * (1 + 0.085 * form.length);
  const xyz: number[] = [],
    uvs: number[] = [],
    indices: number[] = [],
    joints: number[] = [],
    weights: number[] = [];
  const { position, uv, skinIndex, skinWeight } = source.attributes;
  const map = new Int32Array(position.count).fill(-1);
  for (let i = 0; i < position.count; i++) {
    const bone = bones[skinIndex.getX(i)];
    if (bone !== 'Head' && bone !== 'Body') continue;
    let x = position.getX(i),
      y = position.getY(i),
      z = position.getZ(i);
    const u = uv.getX(i),
      v = uv.getY(i);
    let tile = v > 0.25 ? -1 : Math.floor(u * 16) + 16 * (Math.floor((1 - v) * 8) - 6);
    if (bone === 'Head') {
      x *= breed.head;
      if (!cat) {
        if (tile !== -1) {
          if (![3, 6, 7, 8].includes(tile)) continue;
          const eye = Math.sign(x) * 0.403 * hx;
          x = eye + (x - eye) * 0.9;
          y = 1.75 + dy + (y - 1.74 - dy) * (breed.fur === 'topknot' ? 0.94 : 0.67);
          z = 1.39 * sz + (z - 1.39 * sz) * 0.85;
        } else {
          // The loose crown follows the skull and tucks flat under hats.
          if (loose && !covered) y += 0.43 * Math.max(0, y - dy - 1.86);
          const lower = Math.max(0, Math.min(1, (1.76 + dy - y) * 1.7));
          x *= 1 - 0.26 * lower;
          z -= 0.14 * lower * Math.max(0, z - 0.68 * sz);
        }
      } else {
        const whisker = tile === 3 && y < 1.6 + dy;
        if (!whisker && [3, 7, 8, 25].includes(tile)) {
          const eye = Math.sign(x) * 0.403 * hx;
          x = eye + (x - eye) * (tile === 25 ? 1.04 : 0.97);
          y = 1.763 + dy + (y - 1.74 - dy) * (tile === 25 ? 0.98 : 0.92);
          z -= 0.024 * sz;
        }
        // Stretch the lip, nose, whisker pads and highlights together. Flatten
        // the lower face behind short muzzles so the smile stays outside it.
        const snout = whisker || [2, 5, 9, 10, 14].includes(tile);
        const depth = breed.muzzle - 1;
        if (snout) {
          if (tile === 14) x *= 0.81;
          z += depth * Math.max(0, z - 1.27 * sz) * 0.95;
          x *= 1 - 0.18 * depth;
          if (tile === 2) tile = 12;
        } else if (tile === -1) {
          const lower = Math.max(0, Math.min(1, (1.76 + dy - y) * 3.8));
          z += Math.min(0, depth) * Math.max(0, z - 1.08 * sz) * lower;
          x *= 1 - 0.17 * Math.max(0, depth) * lower;
          // Sculpt the plush cheeks into the UV surface so markings follow
          // the face without a separate unpainted sphere on either side.
          if (breed.fur === 'plush') {
            const cheek = Math.exp(-(((y - dy - 1.42) / 0.25) ** 2));
            x *= 1 + 0.075 * cheek;
          }
        }
      }
    } else if (bone === 'Body') {
      x *= breed.width;
      z = (z + 0.25 * sz) * breed.length - 0.25 * sz;
      x *= frame.girth;
      y = 0.9 + dy + frame.rise + (y - 0.9 - dy) * frame.depth;
    }
    map[i] = xyz.length / 3;
    xyz.push(x, y, z);
    if (tile === 12) uvs.push(...uvFor(tile));
    else uvs.push(u, v);
    for (let k = 0; k < 4; k++) {
      joints.push(skinIndex.getComponent(i, k));
      weights.push(skinWeight.getComponent(i, k));
    }
  }
  const original = source.getIndex()!;
  for (let i = 0; i < original.count; i += 3) {
    const first = map[original.getX(i)];
    if (first !== -1) indices.push(first, map[original.getX(i + 1)], map[original.getX(i + 2)]);
  }

  // Keep the authored profiles and color boundaries. Sample each longitudinal
  // curve between control rings and share corners for smooth vertex normals.
  function loft(
    bone: string,
    rows: number,
    segments: number,
    surface: (row: number, a: number) => Point,
    color: (row: number, sector: number) => number,
    pawRows = 0,
  ) {
    if (!rows) return;
    const joint = bones.indexOf(bone);
    const paw = pawRows ? bones.indexOf(bone + 'Paw') : joint;
    const sides = segments * 2;
    const steps = 3;
    const last = (rows - 1) * steps;
    const strips = Array.from({ length: sides }, (_, i) => {
      const angle = tilt(i, sides);
      const points = Array.from({ length: rows }, (_, j) => new Vector3(...surface(j, angle)));
      return new CatmullRomCurve3(points).getPoints(last);
    });
    const vertices = new Map<number, number>();
    function vertex(row: number, side: number, shade: number) {
      // Collapse the two poles. The root of the tail is an open ring.
      if (row === last || (row === 0 && bone !== 'Tail')) side = 0;
      const key = (row * sides + side) * 32 + shade;
      const existing = vertices.get(key);
      if (existing !== undefined) return existing;
      const id = xyz.length / 3;
      vertices.set(key, id);
      const { x, y, z } = strips[side][row];
      xyz.push(x, y, z);
      uvs.push(...uvFor(shade));
      const blend = Math.max(0, Math.min(1, pawRows - row / steps));
      joints.push(joint, paw, 0, 0);
      weights.push(1 - blend, blend, 0, 0);
      return id;
    }
    for (let j = 1; j <= last; j++) {
      for (let i = 0; i < sides; i++) {
        const shade = color(Math.ceil(j / steps), Math.floor(i / 2));
        const next = (i + 1) % sides;
        const a = vertex(j - 1, i, shade);
        const c = vertex(j, next, shade);
        if (j > 1 || bone === 'Tail') indices.push(a, vertex(j - 1, next, shade), c);
        if (j < last) indices.push(a, c, vertex(j, i, shade));
      }
    }
  }

  function tuft(
    x: number,
    y: number,
    z: number,
    rx: number,
    ry: number,
    rz: number,
    tile: number,
    joint = 'Head',
  ) {
    loft(
      joint,
      5,
      7,
      (i, a) => {
        const t = (i * Math.PI) / 4,
          r = Math.sin(t);
        return [
          (x + rx * r * Math.sin(a)) * hx,
          y - ry * Math.cos(t) + dy,
          (z + rz * r * Math.cos(a)) * sz,
        ];
      },
      () => tile,
    );
  }

  for (const side of [-1, 1]) {
    const joint = side === 1 ? 'EarL' : 'EarR';
    const profile = loose ? looseEars : ears[breed.ears];
    const earScale = breed.earSize * (1 + 0.26 * form.ears);
    function ear(inner: boolean) {
      const shrink = inner ? 0.65 : 1;
      loft(
        joint,
        profile.length,
        10,
        (j, a) => {
          const [x, y, z, rx, rz] = profile[j];
          const cx = inner ? 0.74 + (x - 0.74) * shrink : x;
          const cy = inner ? 2.33 + (y - 2.33) * shrink : y;
          return [
            (side * cx + rx * shrink * Math.sin(a)) * hx,
            2.03 + (cy - 2.03) * earScale + dy,
            (z + (inner ? 0.111 : 0) + rz * shrink * Math.cos(a)) * sz,
          ];
        },
        () => (inner ? (cat ? 4 : 1) : 30),
      );
    }
    ear(false);
    if (
      ['bat', 'prick', 'pointed', 'round', 'lynx', 'tiny', 'wide', 'butterfly', 'curl'].includes(
        breed.ears,
      )
    )
      ear(true);
    if (breed.ears === 'spaniel' || breed.ears === 'butterfly') {
      const high = breed.ears === 'butterfly';
      for (let i = 0; i < 3; i++)
        tuft(
          side * (loose ? 0.73 + i * 0.09 : (high ? 1 : 0.85) + i * 0.12),
          2.03 - (high ? 0.12 : 0.77) * earScale + i * 0.05,
          high ? 0.73 : 1.16,
          0.127,
          0.35 - i * 0.036,
          0.13,
          30,
          joint,
        );
    }
    switch (breed.fur) {
      case 'ruff':
      case 'mane':
      case 'feather': {
        const volume = breed.fur === 'mane' ? 1.2 : breed.fur === 'ruff' ? 1 : 0.76;
        for (let i = 0; i < 3; i++) {
          tuft(
            side * (0.79 - i * 0.11),
            1.55 - i * 0.19,
            0.77 + i * 0.12,
            (0.28 + i * 0.031) * volume,
            0.31 * volume,
            0.26 * volume,
            i === 2 ? 28 : 0,
          );
        }
        if (breed.fur === 'mane') tuft(side * 0.48, 1, 0.85, 0.32, 0.44, 0.32, 28);
        break;
      }
      case 'topknot':
        if (loose) {
          tuft(side * 0.29, 1.33, 1.48, 0.29, 0.21, 0.18, 12);
          tuft(side * 0.42, 1.04, 1.16, 0.32, 0.31, 0.29, 12);
          tuft(side * 0.72, 1.35, 1.06, 0.18, 0.37, 0.2, 30);
          break;
        }
        // White divided moustache, chin fringe and pale arcs above the eyes.
        tuft(side * 0.265, 1.324, 1.492, 0.265, 0.262, 0.18, 12);
        tuft(side * 0.398, 1.127, 1.257, 0.205, 0.326, 0.222, 12);
        tuft(side * 0.406, 1.981, 1.298, 0.267, 0.119, 0.112, 12);
        tuft(side * 0.708, 1.27, 1.068, 0.208, 0.414, 0.174, 30);
        break;
      case 'beard':
        tuft(side * 0.37, 1.28, 1.34, 0.21, 0.33, 0.16, 12);
        tuft(side * 0.58, 1.26, 1.13, 0.15, 0.41, 0.2, 12);
        tuft(side * 0.4, 2, 1.3, 0.24, 0.09, 0.11, 12);
        break;
      case 'curls':
        for (let i = 0; i < 4; i++)
          tuft(side * (0.66 + 0.15 * Math.sin(i)), 1.23 + i * 0.23, 0.95, 0.21, 0.22, 0.22, 0);
        break;
      case 'plush':
        if (!cat) tuft(side * 0.64, 1.43, 1.04, 0.255, 0.24, 0.22, 0);
        break;
      case 'wave':
        for (let i = 0; i < 3; i++)
          tuft(side * (0.84 - i * 0.07), 1.6 - i * 0.13, 0.84, 0.11, 0.115, 0.13, 0);
        break;
      case 'folds':
        if (!cat) tuft(side * 0.28, 1.41, 1.39, 0.22, 0.186, 0.113, 12);
        break;
    }
  }
  if (breed.fur === 'curls') {
    for (let i = -2; i <= 2; i++) tuft(i * 0.22, 2.44 - i * i * 0.048, 0.76, 0.25, 0.2, 0.31, 0);
  }

  if (breed.fur === 'topknot') {
    if (loose) tuft(0, 0.91, 1.26, 0.48, 0.26, 0.18, 12);
    else tuft(0, 1.028, 1.304, 0.327, 0.24, 0.17, 12);
    if (!covered && !loose) {
      const hair = [
        [2.28, 0.86, 0],
        [2.396, 0.91, 0.186],
        [2.475, 0.895, 0.104],
        [2.697, 0.927, 0.383],
        [2.82, 0.817, 0.271],
        [2.92, 0.799, 0],
      ];
      loft(
        'Head',
        hair.length,
        8,
        (j, a) => {
          const [y, z, r] = hair[j];
          return [
            hx * r * Math.sin(a),
            y + dy + r * 0.33 * Math.cos(a),
            (z + r * 0.78 * Math.cos(a)) * sz,
          ];
        },
        (j, i) => (j === 2 || i === 0 || i === 7 ? 3 : j > 3 ? 0 : 30),
      );
    }
  }
  buildParts(loft, breed, shape, form, hx, sx, sz, dy, length, loose);
  const { skull, crown, reach } = frame;
  for (let i = 0; i < xyz.length; i += 3) {
    const bone = bones[joints[(i / 3) * 4]];
    if (bone !== 'Head' && !bone.startsWith('Ear')) continue;
    xyz[i] *= skull;
    xyz[i + 1] = crown + dy + (xyz[i + 1] - 1.67 - dy) * skull;
    xyz[i + 2] = reach * sz + (xyz[i + 2] - 0.7 * sz) * skull;
  }
  const path = tails[breed.tail];
  const radius =
    breed.fur === 'topknot' ? 1.42 : breed.fur === 'mane' ? 1.17 : breed.fur === 'sleek' ? 0.91 : 1;
  const scale = (breed.fur === 'topknot' ? 0.86 : 1) * (1 + 0.23 * form.tail);
  loft(
    'Tail',
    path.length,
    9,
    (j, a) => {
      const [up, back, r] = path[j],
        prev = path[Math.max(0, j - 1)],
        next = path[Math.min(path.length - 1, j + 1)];
      const angle = Math.atan2(next[1] - prev[1], next[0] - prev[0]);
      const v = r * radius * Math.cos(a);
      return [
        r * radius * sx * Math.sin(a),
        1.05 + dy + scale * up + v * Math.sin(angle),
        (-1.24 - 0.99 * (length - 1) - scale * back + v * Math.cos(angle)) * sz,
      ];
    },
    (j) =>
      cat && ['tabby', 'tiger', 'silver', 'marbled'].includes(breed.pattern) && j % 2 === 0
        ? 2
        : j >= path.length - (breed.fur === 'topknot' ? 4 : 2)
          ? 29
          : ['point', 'bicolor', 'gloves', 'van', 'sepia'].includes(breed.pattern)
            ? 30
            : 0,
  );
  const out = new BufferGeometry();
  out.setAttribute('position', new Float32BufferAttribute(xyz, 3));
  out.setAttribute('uv', new Float32BufferAttribute(uvs, 2));
  out.setAttribute('skinIndex', new Uint16BufferAttribute(joints, 4));
  out.setAttribute('skinWeight', new Float32BufferAttribute(weights, 4));
  out.setIndex(indices);
  out.computeVertexNormals();
  out.computeBoundingSphere();
  return out;
}
