import { colors, type Coat } from './pets';

export const width = 256,
  height = 128;

// UV layout shared with tools/mochi.py. The left and right tiles cover the
// face and body. Two rows of swatches color the smaller features.
function rgb(hex: string) {
  return [0, 2, 4].map((i) => 255 * (parseInt(hex.slice(i, i + 2), 16) / 255) ** 1.2);
}

export function paint({ base, accent, pattern }: Coat) {
  const solid = pattern === 'Solid';
  const primary = colors[base],
    secondary = solid ? primary : colors[accent];
  const tiles = [
    primary,
    'B45524',
    secondary,
    'FFFCF2',
    'F89983',
    '4C2721',
    '351E22',
    '231923',
    'FFFFFF',
    'FC6C79',
    'EA4C38',
    'B83328',
    'FFD14B',
    'FFD595',
    '37242A',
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
    '6FDEC2',
    '077367',
    'FFE890',
  ].map(rgb);
  const bytes = new Uint8Array(width * height * 4);
  const { PI, sin, cos, abs, max, min } = Math;
  for (let j = 0; j < height; j++) {
    const h = sin((j / 95 - 0.5) * PI);
    for (let i = 0; i < width; i++) {
      let shade: number[],
        light = 1;
      if (j >= 96) {
        shade = tiles[min(27, (i >> 4) + (j >= 112 ? 16 : 0))];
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
        shade = tiles[cheeks || mark ? 2 : 0];
        light = 0.78 + (0.21 * (h + 1)) / 2 + 0.015 * sin(17 * a + 4 * h) * cos(h * 29);
      }
      const pos = ((height - 1 - j) * width + i) * 4;
      for (let c = 0; c < 3; c++) bytes[pos + c] = min(255, Math.round(shade[c] * light));
      bytes[pos + 3] = 255;
    }
  }
  return bytes;
}
