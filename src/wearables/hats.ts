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

export function hat(m: MeshBuilder, id: (typeof designs.Hats)[number]) {
  const {
    item,
    palette: [main, accent, detail],
  } = m;
  const width = item ? (item.width - 100) / 100 : 0;
  if (item) {
    const height = item.length / 100;
    m.transform = new Matrix4()
      .makeScale(1 + width * 0.35, height, 1)
      .setPosition(0, 0.11 * (height - 1), 0);
  }
  function brim(c: number, r: number, lift = 0) {
    r += (r - 0.5) * width;
    m.surface(c, 5, 32, (j, a) => {
      const radius = [0.46, r - 0.04, r, r - 0.04, 0.46][j];
      return [
        radius * sin(a),
        -0.13 + [0, 0, 0.025, 0.05, 0.05][j] + lift * radius ** 2 * sin(a) ** 2,
        1.1 * radius * cos(a),
      ];
    });
  }
  function band(c: number, r = 0.54) {
    m.ring(
      item ? (item.trim ? accent : main) : c,
      [
        [-0.11, r],
        [-0.088, r + 0.02],
        [0.003, r + 0.02],
        [0.02, r],
      ],
      1.11,
    );
    if (!item) return;
    const stripe = (y: number, h: number) =>
      m.ring(
        detail,
        [
          [y, r + 0.024],
          [y + h, r + 0.024],
        ],
        1.11,
      );
    if (item.trim) stripe(-0.088, 0.018);
    if (item.trim === 2) stripe(-0.018, 0.018);
    if (item.pattern === 'Stripes') stripe(-0.058, 0.026);
    if (item.pattern === 'Dots')
      for (let i = 0; i < 16; i++)
        m.dot(detail, (u, v) => {
          const a = (tau * i) / 16 + u * 0.038;
          return [(r + 0.024) * sin(a), -0.044 + v * 0.024, (r + 0.024) * 1.11 * cos(a)];
        });
  }
  const dome = (c: number, h = 0.32) =>
    m.ring(
      c,
      [
        [-0.12, 0.59],
        [0.02, 0.57],
        [h * 0.64, 0.45],
        [h * 0.91, 0.26],
        [h, 0],
      ],
      1.1,
    );
  switch (id) {
    case 'BallCap':
    case 'Trucker':
    case 'Visor': {
      const c = main ?? (id === 'Visor' ? jade : id === 'Trucker' ? ink : blue);
      if (id !== 'Visor') {
        dome(id === 'Trucker' ? (accent ?? ivory) : c);
        m.ball(detail ?? c, 0, 0.32, 0, 0.061, 0.039, 0.061);
        m.star(detail ?? (id === 'Trucker' ? rose : ivory), 0, 0.055, 0.62, 0.117);
      }
      band(c, 0.597);
      m.ball(c, 0, -0.112, 0.58, 0.61 + 0.23 * width, 0.061, id === 'Visor' ? 0.48 : 0.38, 0, 24);
      if (id === 'Trucker')
        for (const s of [-1, 1]) m.ball(main ?? ink, s * 0.36, 0.079, -0.072, 0.206, 0.155, 0.373);
      break;
    }
    case 'SunHat':
    case 'StrawHat':
    case 'RainHat':
      brim(
        main ?? (id === 'SunHat' ? ivory : gold),
        id === 'StrawHat' ? 0.91 : 0.82,
        id === 'RainHat' ? -0.11 : 0.025,
      );
      if (id === 'RainHat')
        m.ring(
          main ?? gold,
          [
            [-0.11, 0.67],
            [0.25, 0.45],
            [0.31, 0.34],
            [0.31, 0],
          ],
          1.1,
        );
      else dome(main ?? (id === 'SunHat' ? ivory : 0xedac55), 0.24);
      band(
        id === 'RainHat' ? ink : id === 'StrawHat' ? chocolate : rose,
        id === 'RainHat' ? 0.65 : 0.59,
      );
      if (id === 'SunHat') m.bow(detail ?? rose, 0.09, 0.008, 0.708, 0.28, accent ?? ivory);
      if (id === 'StrawHat') m.flower(detail ?? ivory, 0.27, 0.024, 0.595, 0.144, 6, accent);
      break;
    case 'Cowboy':
    case 'Fedora':
    case 'Bowler':
    case 'TopHat': {
      const c = main ?? (id === 'Cowboy' ? 0xbd713f : id === 'Fedora' ? 0xc99e72 : ink);
      brim(
        c,
        id === 'Cowboy' ? 0.92 : 0.714,
        id === 'Cowboy' ? 0.34 : id === 'Fedora' ? -0.036 : 0.084,
      );
      if (id === 'Bowler') dome(c, 0.36);
      else if (id === 'TopHat')
        m.ring(
          c,
          [
            [-0.1, 0.5],
            [0.32, 0.51],
            [0.43, 0.59],
            [0.5, 0.57],
            [0.5, 0],
          ],
          1.09,
        );
      else
        m.ring(
          c,
          [
            [-0.1, 0.54],
            [0.08, 0.5],
            [id === 'Cowboy' ? 0.37 : 0.29, 0.43],
            [0.32, 0.32],
            [0.225, 0.2],
            [0.225, 0],
          ],
          1.11,
        );
      band(
        id === 'TopHat' ? rose : id === 'Bowler' ? lilac : chocolate,
        id === 'Bowler' ? 0.59 : 0.53,
      );
      if (id === 'Cowboy') m.star(detail ?? gold, 0, -0.012, 0.625, 0.126);
      break;
    }
    case 'Beret':
    case 'FlatCap':
      band(id === 'Beret' ? rose : chocolate, 0.585);
      m.ball(
        main ?? (id === 'Beret' ? 0xd22651 : 0xa26d47),
        -0.055,
        0.038,
        id === 'Beret' ? 0 : 0.11,
        0.69,
        0.226,
        0.723,
        id === 'Beret' ? 0.18 : 0,
        24,
      );
      if (id === 'Beret') m.bar(detail ?? ink, [-0.08, 0.19, 0], [-0.14, 0.33, 0], 0.033);
      else m.ball(detail ?? chocolate, 0, -0.109, 0.519, 0.59, 0.048, 0.41);
      break;
    case 'PartyHat':
    case 'Santa':
    case 'Witch': {
      const santa = id === 'Santa',
        party = id === 'PartyHat';
      if (!santa && !party) brim(main ?? ink, 0.88, 0.11);
      m.surface(main ?? (santa ? rose : party ? lilac : ink), 5, 24, (j, a) => {
        const r = [0.56, 0.48, 0.31, 0.149, 0][j];
        return [
          (party ? 0 : [0, 0, 0.03, 0.17, 0.435][j]) + r * sin(a),
          [-0.125, 0.055, 0.32, 0.487, santa ? 0.43 : party ? 0.72 : 0.59][j],
          r * cos(a) * 1.15,
        ];
      });
      band(santa ? ivory : party ? jade : 0x982ccc, 0.557);
      if (santa || party)
        m.ball(
          detail ?? (santa ? ivory : gold),
          santa ? 0.428 : 0,
          santa ? 0.42 : 0.719,
          0,
          santa ? 0.173 : 0.106,
        );
      if (party)
        for (let i = 0; i < 6; i++)
          m.star(
            item ? (i % 2 ? detail : accent) : i % 2 ? ivory : gold,
            ((i % 3) - 1) * 0.196,
            0.12 + 0.17 * Math.floor(i / 3),
            0.496 - 0.122 * Math.floor(i / 3) - 0.055 * Math.abs((i % 3) - 1),
            0.072,
          );
      if (!santa && !party) m.box(detail ?? gold, 0, -0.04, 0.65, 0.186, 0.129, 0.04);
      break;
    }
    case 'Chef':
      if (item) band(accent, 0.566);
      m.ring(
        main ?? ivory,
        [
          [-0.145, 0.565],
          [0.253, 0.52],
          [0.274, 0],
        ],
        1.12,
      );
      for (let i = 0; i < 6; i++)
        m.ball(
          main ?? 0xfffaf1,
          0.379 * sin((i * tau) / 6),
          0.278,
          0.4 * cos((i * tau) / 6),
          0.325,
          0.3,
          0.327,
        );
      m.ball(main ?? ivory, 0, 0.36, 0, 0.45, 0.32, 0.45);
      break;
    case 'HeadBow':
    case 'Daisies':
    case 'Tiara':
    case 'Halo':
      band(id === 'HeadBow' ? rose : id === 'Daisies' ? jade : gold, 0.59);
      if (id === 'HeadBow') m.bow(main ?? rose, 0, 0.115, 0.49, 0.53, detail ?? 0xfba8cc);
      if (id === 'Daisies')
        for (let i = -2; i <= 2; i++)
          m.flower(
            item ? (i % 2 ? accent : main) : i % 2 ? ivory : 0xffac99,
            0.6 * sin(i * 0.56),
            0.011,
            0.68 * cos(i * 0.56),
            0.176,
            6,
            detail,
          );
      if (id === 'Tiara')
        for (let i = -2; i <= 2; i++) {
          const x = i * 0.193,
            z = 0.65 - 0.77 * x * x,
            h = 0.39 - 0.094 * Math.abs(i);
          m.bar(main ?? gold, [x, -0.052, z], [x, h, z], 0.12, 0.022, 5);
          m.ball(detail ?? (i === 0 ? rose : ivory), x, h, z, 0.061);
        }
      if (id === 'Halo') {
        m.bar(main ?? gold, [0, -0.07, -0.57], [0, 0.429, -0.57], 0.026);
        m.ring(main ?? 0xffdb51, [
          [0.39, 0.51],
          [0.42, 0.59],
          [0.473, 0.56],
          [0.47, 0.49],
          [0.39, 0.51],
        ]);
      }
      break;
    case 'Bunny':
    case 'Bear':
    case 'Frog':
    case 'Reindeer':
      if (item) band(accent, 0.59);
      dome(main ?? (id === 'Frog' ? 0x72b94a : id === 'Bunny' ? ivory : 0xb27146), 0.238);
      for (const s of [-1, 1]) {
        const x = s * 0.376;
        if (id === 'Reindeer') {
          m.bar(detail ?? chocolate, [x, 0.063, 0], [s * 0.66, 0.698, 0], 0.075, 0.044);
          for (let i = 0; i < 2; i++)
            m.bar(
              detail ?? chocolate,
              [x + s * (0.053 + i * 0.095), 0.215 + i * 0.2, 0],
              [x + s * (0.31 + i * 0.081), 0.39 + i * 0.205, 0],
              0.055,
              0.026,
            );
        } else if (id === 'Frog') {
          m.ball(main ?? 0x72b94a, s * 0.25, 0.236, 0.226, 0.205);
          m.ball(accent ?? ivory, s * 0.25, 0.262, 0.309, 0.16);
          m.ball(detail ?? ink, s * 0.25, 0.266, 0.419, 0.087);
        } else {
          const rabbit = id === 'Bunny',
            y = rabbit ? 0.383 : 0.192,
            h = rabbit ? 0.409 : 0.218;
          m.ball(main ?? (rabbit ? ivory : chocolate), x, y, 0, 0.202, h, 0.14, -s * 0.25);
          m.ball(detail ?? 0xff9f98, x, y, 0.073, 0.133, h * 0.82, 0.08, -s * 0.25);
        }
      }
  }
}
