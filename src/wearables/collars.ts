import { Matrix4 } from 'three';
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
  tau,
} from './mesh';

type Collar = (typeof designs.Collars)[number];
const straps: Record<Collar, number> = {
  Buckle: jade,
  Leather: chocolate,
  Breakaway: 0xfd8d31,
  Reflective: 0xe6e831,
  Padded: blue,
  Studded: 0x943656,
  Spikes: ink,
  Woven: 0xca6d42,
  Bell: rose,
  TwinBells: lilac,
  Tracker: ink,
  Nameplate: chocolate,
  BoneTag: blue,
  HeartTag: rose,
  StarTag: jade,
  FishTag: lilac,
  Diamond: ink,
  Clover: 0x238456,
  Sunflower: jade,
  Rosette: 0xbe274f,
  Pearls: ivory,
  Beads: blue,
  Lei: jade,
  Ruffle: lilac,
  BowKnot: ink,
  Ribbon: 0xc62254,
  Necktie: ivory,
  Tuxedo: ink,
  Scout: 0x2d7963,
  Kerchief: 0xf85639,
  Fringe: 0xe09143,
  Bib: 0x91c7ff,
  Scarf: rose,
  Knit: 0x5f457e,
  Snood: blue,
  PomPoms: jade,
};

export function collar(m: MeshBuilder, id: Collar) {
  const {
    item,
    palette: [main, accent, detail],
  } = m;
  const c = main ?? straps[id];
  function strap(color: number, y: number, h: number, r = 0.684) {
    const l = y - h / 2,
      t = y + h / 2;
    m.ring(
      color,
      [
        [l, r - 0.055],
        [l, r - 0.018],
        [l + 0.012, r],
        [t - 0.012, r],
        [t, r - 0.018],
        [t, r - 0.055],
        [l, r - 0.055],
      ],
      1,
      -0.159,
      0,
      28,
    );
  }
  const beads = id === 'Pearls' || id === 'Beads';
  const height = (beads ? 0.05 : id === 'Leather' ? 0.208 : 0.154) * ((item?.width ?? 100) / 100);
  const radius = beads ? 0.65 : 0.684;
  strap(c, 0.046, height, radius);
  const scale = (item?.length ?? 100) / 100;
  if (item) {
    function stripe(offset: number, fraction: number) {
      const y = 0.046 + offset * height;
      const h = (height * fraction) / 2;
      m.ring(
        accent,
        [
          [y - h, radius + 0.004],
          [y + h, radius + 0.004],
        ],
        1,
        -0.159,
        0,
        28,
      );
    }
    if (item.trim) stripe(-0.32, 0.13);
    if (item.trim === 2) stripe(0.32, 0.13);
    if (item.pattern === 'Stripes') stripe(0, 0.26);
    if (id === 'Reflective') {
      for (const side of [-1, 1]) {
        m.surface(accent, 2, 5, (j, a) => {
          const angle = side * (0.36 + 0.085 * a);
          return [0.695 * sin(angle), 0.046 + (j - 0.5) * height * 0.8, 0.695 * cos(angle) - 0.159];
        });
      }
    }
    if (item.pattern === 'Dots') {
      for (let i = 0; i < 14; i++) {
        m.dot(accent, (u, v) => {
          const a = (tau * i) / 14 + (u * height * 0.2) / radius;
          return [
            (radius + 0.005) * sin(a),
            0.046 + v * height * 0.2,
            (radius + 0.005) * cos(a) - 0.159,
          ];
        });
      }
    }
    // Scale charms about the clasp. Wrapped details must retain the band's radius.
    const wrapped = [
      'Padded',
      'Studded',
      'Spikes',
      'Woven',
      'Knit',
      'Pearls',
      'Beads',
      'Lei',
      'Ruffle',
      'Scout',
      'Kerchief',
      'Fringe',
      'Bib',
      'Scarf',
      'Snood',
      'PomPoms',
    ].includes(id);
    const side = wrapped ? 1 : scale;
    m.transform = new Matrix4()
      .makeScale(side, scale, side)
      .setPosition(0, 0.046 * (1 - scale), 0.525 * (1 - side));
  }
  if (['BoneTag', 'HeartTag', 'StarTag', 'FishTag', 'Diamond', 'Clover', 'Bell'].includes(id))
    m.ball(accent ?? gold, 0, -0.056, 0.536, 0.046, 0.085, 0.024);
  switch (id) {
    case 'Buckle':
    case 'Leather':
    case 'Breakaway':
    case 'Reflective':
      if (!item && id === 'Reflective') strap(ivory, 0.044, 0.064, 0.697);
      if (!item && id === 'Leather')
        for (const y of [-0.032, 0.123]) strap(0xe18b4b, y, 0.026, 0.692);
      if (id === 'Breakaway') {
        m.box(detail ?? ink, 0, 0.043, 0.537, 0.351, 0.205, 0.067);
        m.box(c, 0.042, 0.043, 0.569, 0.142, 0.113, 0.031);
      } else {
        for (const s of [-1, 1]) {
          m.box(detail ?? gold, s * 0.14, 0.045, 0.54, 0.04, 0.222, 0.046);
          m.box(detail ?? gold, 0, 0.045 + s * 0.102, 0.54, 0.31, 0.041, 0.046);
        }
        m.box(detail ?? gold, 0.066, 0.04, 0.563, 0.177, 0.027, 0.033);
        if (id === 'Leather')
          for (let i = 0; i < 3; i++)
            m.ball(
              accent ?? ink,
              -0.24 - i * 0.072,
              0.046,
              0.542 - (0.24 + i * 0.072) ** 2 * 0.835,
              0.024,
            );
      }
      break;
    case 'Padded':
      for (const y of [-0.039, 0.133]) strap(accent ?? ink, y, 0.07, 0.707);
      m.box(detail ?? ivory, 0, 0.042, 0.53, 0.322, 0.098, 0.042);
      break;
    case 'Studded':
    case 'Spikes':
    case 'Woven':
    case 'Knit':
    case 'Pearls':
    case 'Beads': {
      const tip = 0.827 + 0.162 * (scale - 1);
      const n = id === 'Spikes' ? 12 : id === 'Knit' ? 32 : 20;
      for (let i = 0; i < n; i++) {
        const a = (tau * i) / n,
          x = sin(a),
          z = cos(a);
        if (beads)
          m.ball(
            item
              ? id === 'Pearls' || i % 2
                ? detail
                : accent
              : id === 'Pearls'
                ? ivory
                : [rose, blue, gold, jade][i % 4],
            0.664 * x,
            0.04,
            0.664 * z - 0.159,
            i % 2 && id === 'Beads' ? 0.086 : 0.11,
            undefined,
            undefined,
            0,
            6,
          );
        else if (id === 'Studded' || id === 'Spikes')
          m.bar(
            detail ?? (id === 'Spikes' ? 0xd9e1f3 : gold),
            [0.665 * x, 0.045, 0.665 * z - 0.159],
            [tip * x, 0.045, tip * z - 0.159],
            0.069,
            id === 'Spikes' ? 0.003 : 0.043,
            id === 'Spikes' ? 7 : 4,
          );
        else
          m.ball(
            i % 2 ? (detail ?? ivory) : c,
            0.684 * x,
            0.044,
            0.684 * z - 0.159,
            0.049,
            id === 'Knit' ? 0.16 : 0.12,
            0.054,
            i % 2 ? 0.58 : -0.58,
            6,
          );
      }
      break;
    }
    case 'Bell':
    case 'TwinBells':
      for (const x of id === 'Bell' ? [0] : [-0.127, 0.127]) {
        const r = x ? 0.118 : 0.154;
        if (item && x) m.bar(accent, [x, 0.046, 0.5], [x, -0.1, 0.55], 0.026);
        m.ball(detail ?? gold, x, -0.148, 0.55, r);
        m.ring(
          accent ?? 0xd88126,
          [
            [-0.155, r],
            [-0.144, r + 0.008],
            [-0.121, r],
          ],
          1,
          0.55,
          x,
          14,
        );
        m.ball(accent ?? ink, x, -0.196, 0.551 + r * 0.92, 0.024);
      }
      break;
    case 'Tracker':
      m.box(detail ?? ink, 0, 0.042, 0.534, 0.45, 0.263, 0.116);
      m.box(accent ?? jade, 0, 0.043, 0.601, 0.317, 0.152, 0.026);
      m.ball(main ?? 0x85e974, 0.139, 0.049, 0.625, 0.034);
      break;
    case 'Nameplate':
      m.box(detail ?? gold, 0, 0.048, 0.53, 0.447, 0.169, 0.036);
      for (const s of [-1, 1]) m.ball(accent ?? ink, s * 0.179, 0.043, 0.551, 0.022);
      for (const y of [0.024, 0.071]) m.box(accent ?? chocolate, 0, y, 0.55, 0.182, 0.012, 0.015);
      break;
    case 'BoneTag':
      m.box(detail ?? ivory, 0, -0.174, 0.552, 0.337, 0.109, 0.063);
      for (const s of [-1, 1])
        for (const y of [-0.23, -0.119]) m.ball(detail ?? ivory, s * 0.158, y, 0.55, 0.073);
      break;
    case 'HeartTag':
      for (const s of [-1, 1])
        m.ball(detail ?? 0xff6594, s * 0.061, -0.177, 0.564, 0.102, 0.184, 0.058, -s * 0.64);
      break;
    case 'StarTag':
    case 'Diamond':
      m.star(
        detail ?? (id === 'StarTag' ? gold : 0x4eebdb),
        0,
        -0.187,
        0.544,
        0.2,
        id === 'StarTag' ? 5 : 4,
      );
      break;
    case 'FishTag':
      m.ball(detail ?? 0x6dd3ec, 0.039, -0.164, 0.562, 0.161, 0.097, 0.04);
      m.bar(detail ?? blue, [-0.21, -0.164, 0.547], [-0.072, -0.164, 0.547], 0.113, 0.012, 3);
      m.ball(accent ?? ink, 0.116, -0.14, 0.599, 0.022);
      break;
    case 'Clover':
      m.flower(detail ?? 0x7acf57, 0, -0.177, 0.55, 0.173, 4, accent);
      break;
    case 'Sunflower':
      m.flower(detail ?? 0xffd538, 0, 0.015, 0.571, 0.259, 10, accent);
      m.ball(accent ?? chocolate, 0, 0.015, 0.627, 0.096);
      break;
    case 'Rosette':
      for (const s of [-1, 1])
        m.box(accent ?? rose, s * 0.084, -0.18, 0.546, 0.092, 0.317, 0.029, s * 0.32);
      m.flower(detail ?? rose, 0, 0.024, 0.587, 0.2, 8, accent);
      m.star(accent ?? ivory, 0, 0.024, 0.692, 0.064);
      break;
    case 'Lei':
      for (let i = -3; i <= 3; i++)
        m.flower(
          item ? (i % 2 ? accent : detail) : [rose, ivory, lilac, gold][(i + 3) % 4],
          0.675 * sin(i * 0.45),
          0.027,
          0.69 * cos(i * 0.45) - 0.159,
          0.162,
          5,
          main,
        );
      break;
    case 'Ruffle':
      m.surface(detail ?? 0xf8c7f4, 3, 72, (j, a) => {
        const r = 0.653 + j * 0.086;
        return [r * sin(a), 0.021 - 0.06 * j + 0.043 * j * cos(a * 12), r * cos(a) - 0.159];
      });
      break;
    case 'BowKnot':
    case 'Ribbon':
    case 'Necktie':
    case 'Tuxedo':
      if (id === 'Necktie') {
        m.ball(accent ?? blue, 0, 0.029, 0.564, 0.104, 0.109, 0.062);
        m.surface(detail ?? ink, 4, 8, (j, a) => [
          sin(a) * [0.05, 0.098, 0.119, 0][j],
          [-0.03, -0.277, -0.401, -0.49][j],
          0.535 + 0.046 * cos(a),
        ]);
      } else {
        if (id !== 'BowKnot')
          for (const s of [-1, 1])
            m.box(
              accent ?? (id === 'Ribbon' ? rose : ivory),
              s * 0.13,
              -0.119,
              0.546,
              0.155,
              0.345,
              0.029,
              s * 0.45,
            );
        m.bow(
          detail ?? (id === 'Tuxedo' ? ink : id === 'Ribbon' ? 0xff669f : gold),
          0,
          0.037,
          0.604,
          id === 'Ribbon' ? 0.433 : 0.307,
          accent ?? (id === 'Tuxedo' ? rose : c),
        );
      }
      break;
    case 'Scout':
    case 'Kerchief':
    case 'Fringe':
    case 'Bib': {
      const bib = id === 'Bib',
        length = id === 'Scout' ? 0.566 : id === 'Fringe' ? 0.34 : 0.444;
      m.surface(c, 4, 28, (j, a) => {
        const t = (a / tau) * 2 - 1,
          angle = t * (bib ? 0.69 : 1.22);
        const drop = (j / 3) * length * (bib ? Math.sqrt(1 - t * t) : 1 - Math.abs(t));
        return [0.701 * sin(angle), 0.097 - drop, 0.731 * cos(angle) - 0.146 - 0.27 * drop * drop];
      });
      if (id === 'Scout') m.ball(detail ?? gold, 0, -0.153, 0.587, 0.092, 0.065, 0.051);
      if (id === 'Kerchief')
        for (const x of [-0.125, 0, 0.125])
          m.ball(detail ?? ivory, x, x ? -0.055 : -0.164, 0.581, 0.032);
      if (id === 'Fringe')
        for (let i = -4; i <= 4; i++) {
          const a = i * 0.241,
            y = 0.1 - length * (1 - Math.abs(a) / 1.22),
            x = 0.7 * sin(a),
            z = 0.73 * cos(a) - 0.167;
          m.bar(detail ?? ivory, [x, y + 0.029, z], [x, y - 0.142, z], 0.019);
        }
      if (bib) m.flower(detail ?? ivory, 0, -0.104, 0.603, 0.133, 6, accent);
      break;
    }
    case 'Scarf':
    case 'Snood':
    case 'PomPoms':
      strap(c, -0.075, 0.136, 0.706);
      strap(id === 'Snood' ? (accent ?? 0x84baf0) : c, 0.151, 0.126, 0.697);
      if (id === 'Snood') strap(detail ?? ink, -0.151, 0.05, 0.715);
      else
        for (const s of [-1, 1]) {
          m.box(c, 0.121 * s, -0.228, 0.568, 0.172, 0.446, 0.087, s * 0.227);
          if (id === 'PomPoms') m.ball(detail ?? ivory, s * 0.171, -0.46, 0.574, 0.11);
          else m.box(detail ?? ivory, 0.153 * s, -0.364, 0.614, 0.172, 0.061, 0.014, s * 0.227);
        }
  }
}
