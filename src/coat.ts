import { colors, type Coat } from './pets';
import { breedById } from './breeds/catalog';
import { marking, swatches } from './breeds/pattern';

export const width = 256,
  height = 128;

// UV layout shared with tools/mochi.py. The left and right tiles cover the
// face and body. Two rows of swatches color the smaller features.
function rgb(hex: string) {
  return [0, 2, 4].map((i) => 255 * (parseInt(hex.slice(i, i + 2), 16) / 255) ** 1.2);
}

export function paint({ base, accent, pattern, design, breed }: Coat) {
  const solid = pattern === 'Solid';
  const masked = pattern === 'Mask';
  const custom = design?.paint;
  const primary = custom?.coat ?? colors[base],
    secondary = solid ? primary : (custom?.marks ?? colors[accent]);
  const profile = breedById(breed);
  const style = pattern === 'Breed' ? profile : undefined;
  const trim = style && swatches(style, primary, secondary);
  const tiles = [
    primary,
    profile?.species === 'Dog'
      ? style?.pattern === 'tan' || style?.pattern === 'saddle'
        ? 'C7753C'
        : 'DBAE8A'
      : 'B45524',
    masked ? primary : secondary,
    'FFFCF2',
    'F89983',
    '4C2721',
    profile?.species === 'Dog' ? profile.iris : '351E22',
    '231923',
    'FFFFFF',
    'FC6C79',
    'EA4C38',
    trim?.paws ?? 'B83328',
    trim?.muzzle ?? 'FFD14B',
    'FFD595',
    profile?.species === 'Dog' ? '17131B' : '37242A',
    'EF9524',
    'A583EC',
    '7550B1',
    'CFACFF',
    '14998B',
    '175FAD',
    '50BCF0',
    '253450',
    'FB6391',
    'B63060',
    profile?.iris ?? '6FDEC2',
    '077367',
    'FFE890',
    custom?.chest ?? trim?.bib ?? (masked ? primary : secondary),
    custom?.tip ?? trim?.tail ?? (masked ? primary : secondary),
    masked ? secondary : (trim?.ear ?? primary),
    trim?.dark ?? primary,
  ].map(rgb);
  const patches = custom?.patches.map((p) => ({ ...p, rgb: rgb(p.color) })) ?? [];
  const bytes = new Uint8Array(width * height * 4);
  const { PI, sin, cos, abs, max, min } = Math;
  for (let j = 0; j < height; j++) {
    const h = sin((j / 95 - 0.5) * PI);
    for (let i = 0; i < width; i++) {
      let shade: number[],
        light = 1;
      if (j >= 96) {
        const tile = min(profile ? 31 : design ? 29 : 27, (i >> 4) + (j >= 112 ? 16 : 0));
        shade = tiles[profile && !trim && (tile === 11 || tile === 12) ? 2 : tile];
      } else {
        const face = i < 128;
        const a = abs((i % 128) / 127 - 0.5) * 2 * PI;
        const cheeks = face && h < -0.06 - 0.115 * min(1, a) + 0.035 * cos(7 * a) && a < 1.98;
        let mark = face
          ? a < 0.14 + 0.57 * max(0, 0.25 - h) + 0.03 * sin(8 * h) && h < 0.91
          : a < 0.88 + 0.13 * cos(5 * h) || h < -0.46;
        if (pattern === 'Tabby') {
          mark = face
            ? h > 0.33 + 0.09 * cos(a * 10) && cos(a * 12 + h * 2) > 0.22
            : cos(a * 10 + sin(h * 6)) > 0.22 || h < -0.56;
        }
        if (pattern === 'Spots') {
          mark = face
            ? ((a - 0.55) ** 2 + (h - 0.18) ** 2 < 0.16 && i < 64) ||
              (a - 1.82) ** 2 + (h - 0.44) ** 2 < 0.12
            : sin(8 * a + 1.35 * sin(h * 5)) + cos(h * 10 + a * 1.6) > 1.08 || h < -0.57;
        }
        shade =
          tiles[style ? marking(style.pattern, face, a, h, i % 128 < 64) : cheeks || mark ? 2 : 0];
        if (masked) {
          // Leave the forehead, blaze, muzzle and unseen body in the coat color.
          const eye = ((a - 0.72) / 0.56) ** 2 + ((h - 0.1) / 0.39) ** 2;
          shade = tiles[face && eye < 1 ? 30 : 0];
        }
        if (patches.length) {
          // Project the two UV spheres onto the reviewed camera planes.
          // Pet left is +X. The nose (+Z) points up in a top view.
          const theta = ((i % 128) / 127 - 0.5) * 2 * PI,
            radius = Math.sqrt(max(0, 1 - h * h));
          const x = sin(theta) * radius,
            z = cos(theta) * radius;
          for (const patch of patches) {
            if (face !== (patch.zone === 'Face')) continue;
            let u = x,
              v = -h,
              depth = z;
            switch (patch.zone) {
              case 'Left':
                u = -z;
                depth = x;
                break;
              case 'Right':
                u = z;
                depth = -x;
                break;
              case 'Back':
                u = -x;
                v = -z;
                depth = h;
                break;
              case 'Rear':
                u = -x;
                depth = -z;
                break;
            }
            if (depth <= 0) continue;
            const d =
              (((1 + u) * 0.5 - patch.x) / patch.rx) ** 2 +
              (((1 + v) * 0.5 - patch.y) / patch.ry) ** 2;
            if (d >= 1) continue;
            const coverage = min(1, (1 - d) * 5, depth * 7);
            shade = shade.map((channel, c) => channel * (1 - coverage) + patch.rgb[c] * coverage);
          }
        }
        light = 0.78 + (0.21 * (h + 1)) / 2 + 0.015 * sin(17 * a + 4 * h) * cos(h * 29);
      }
      const pos = ((height - 1 - j) * width + i) * 4;
      for (let c = 0; c < 3; c++) bytes[pos + c] = min(255, Math.round(shade[c] * light));
      bytes[pos + 3] = 255;
    }
  }
  return bytes;
}
