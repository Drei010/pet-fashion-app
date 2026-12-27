import type { designs } from '../wardrobe';
import {
  MeshBuilder,
  blue,
  chocolate,
  cos,
  gold,
  ink,
  ivory,
  jade,
  lilac,
  rose,
  sin,
} from './mesh';

const frames = {
  // width, height, rim, segment count, color, sunglass lens
  Aviator: [0.291, 0.236, 0.024, 24, gold, true],
  Pilot: [0.295, 0.216, 0.031, 24, ink, false],
  Square: [0.268, 0.218, 0.042, 24, ink, false],
  Readers: [0.26, 0.143, 0.027, 24, chocolate, false],
  CatEye: [0.269, 0.18, 0.041, 24, rose, false],
  Butterfly: [0.29, 0.222, 0.048, 24, lilac, true],
  Oval: [0.283, 0.15, 0.029, 24, gold, false],
  Retro: [0.259, 0.243, 0.058, 20, ivory, true],
  Hexagon: [0.28, 0.248, 0.031, 6, jade, false],
  Octagon: [0.279, 0.226, 0.034, 8, rose, true],
  Stars: [0.301, 0.287, 0.033, 20, gold, true],
  Flowers: [0.26, 0.251, 0.042, 48, 0xff9ab5, false],
  Goggles: [0.254, 0.241, 0.076, 18, blue, true],
  Sport: [0.282, 0.176, 0.053, 24, 0xff643b, true],
  Shield: [0.318, 0.21, 0.064, 24, ink, true],
  Ski: [0.309, 0.214, 0.078, 24, jade, true],
} as const;

export function glasses(m: MeshBuilder, id: (typeof designs.Glasses)[number]) {
  const [w, h, r, n, color, tinted] = frames[id];
  const goggles = ['Goggles', 'Sport', 'Ski', 'Shield'].includes(id);
  const squared = ['Square', 'Readers', 'Sport', 'Shield', 'Ski'].includes(id);
  const power = (x: number) => (squared ? Math.sign(x) * Math.abs(x) ** 0.48 : x);
  for (const s of [-1, 1]) {
    const x = s * 0.403;
    const point = (a: number, scale: number, z: number): [number, number, number] => {
      const stretch =
        id === 'Stars' ? 0.84 + 0.22 * cos(5 * a) : id === 'Flowers' ? 1 + 0.119 * cos(8 * a) : 1;
      const u = power(sin(a)) * stretch * scale,
        v = power(cos(a)) * stretch * scale;
      const lift =
        id === 'CatEye' || id === 'Butterfly'
          ? 0.169 * Math.max(0, u) ** 2
          : id === 'Aviator' || id === 'Pilot'
            ? -0.068 * u
            : id === 'Sport'
              ? 0.067 * u
              : 0;
      return [x + s * u * w, v * h + lift, 0.041 + z - 0.035 * u * u];
    };
    m.surface(color, 7, n, (j, a) =>
      point(
        a,
        1 + (cos((j * Math.PI) / 3) * r) / w,
        r * sin((j * Math.PI) / 3) * (goggles ? 1.7 : 1),
      ),
    );
    if (tinted) {
      m.surface(goggles ? 0x315189 : 0x383450, 3, n, (j, a) =>
        point(a, [0, 1, 0][j], [0.014, 0, -0.048][j]),
      );
      m.ball(0x80c9fc, x - 0.06, 0.041, 0.063, 0.026, h * 0.36, 0.009, -0.39);
      m.ball(ivory, x + 0.002, 0.08, 0.063, 0.013, 0.034, 0.009, -0.39);
    }
    const thickness = goggles ? 0.067 : 0.03;
    m.bar(color, [s * 0.637, 0.017, 0.009], [s * 0.829, 0.029, -0.167], thickness);
    m.bar(color, [s * 0.829, 0.029, -0.167], [s * 0.924, -0.031, -0.803], thickness);
    m.ball(goggles ? ivory : gold, s * 0.674, 0.036, 0.044, 0.032);
  }
  m.bar(color, [-0.167, 0.018, 0.025], [0.167, 0.018, 0.025], goggles ? 0.075 : 0.032);
  if (id === 'Aviator' || id === 'Pilot')
    m.bar(color, [-0.266, 0.18, 0.025], [0.266, 0.18, 0.025], 0.02);
  if (id === 'Shield' || id === 'Ski') m.box(color, 0, 0.195, 0.067, 0.64, 0.068, 0.115);
}
