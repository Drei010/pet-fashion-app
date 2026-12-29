import { Matrix4 } from 'three';
import { itemFamily, strapped } from '../items';
import type { designs } from '../wardrobe';
import {
  MeshBuilder,
  type Point,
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

type OutfitId = (typeof designs.Outfits)[number];
const fabric: Record<OutfitId, number> = {
  SunDress: gold,
  Tutu: 0xff83bb,
  BowDress: rose,
  Ruffles: lilac,
  Pleats: 0x30578c,
  Gown: 0x7953b0,
  Apron: 0x6daada,
  PetalDress: 0xff765e,
  Pinafore: 0x2e868a,
  TierDress: 0xf68cb1,
  DotDress: 0xd83554,
  PartyDress: 0x3b90c5,
  Harness: rose,
  StepIn: jade,
  TrailVest: 0xe36c28,
  ChestRig: ink,
  DayPack: 0xc76b32,
  Saddlebags: chocolate,
  LifeVest: 0xff8521,
  Raincoat: 0xffc034,
  Tee: 0x51b7a9,
  Jersey: rose,
  Polo: jade,
  Tank: 0x5575cd,
  Sweater: lilac,
  CableKnit: ivory,
  Cardigan: 0xcf5563,
  Pullover: blue,
  Puffer: 0xe45034,
  Parka: 0x376957,
  Denim: 0x456ba3,
  Overalls: 0x5689bb,
  Cape: 0xbd2138,
  Tails: ink,
  Ladybug: rose,
  Dino: 0x5cb969,
};

// Back anchor is 8 cm behind the center of the ellipsoid in tools/mochi.py.
// Keep hems clear of the paws and flare skirts over the rump, away from the belly.
export function outfit(m: MeshBuilder, id: OutfitId) {
  const {
    item,
    palette: [main, accent, detail],
  } = m;
  const c = main ?? fabric[id];
  const garment = item && itemFamily(item) === 'Outfits' ? item : undefined;
  const harness = strapped.includes(id);
  const coverage = garment ? garment.length / 100 : 1;
  const spacing = garment ? garment.width / 100 : 1;
  if (garment) {
    // Keep the neck fixed and move every sewn-on detail with the back panel.
    m.transform = new Matrix4()
      .makeScale(harness ? 1 : 1 + 0.15 * (spacing - 1), 1, coverage)
      .setPosition(0, 0, 0.51 * (1 - coverage));
  }
  function section(z: number, a: number, pad: number): [number, number, number] {
    const profile = garment ? 0.51 + (z - 0.51) * coverage : z;
    const r = Math.sqrt(Math.max(0, 1 - ((profile - 0.08) / 1.21) ** 2));
    return [(0.692 * r + pad) * sin(a), (0.643 * r + pad) * cos(a), z];
  }
  // Open the underside on fitted dresses so the belly stays clear when seated.
  function shell(
    color: number,
    start: number,
    end: number,
    pad = 0.052,
    arc = garment ? 1.88 : item ? 2.14 : Math.PI,
  ) {
    const steps = Math.ceil((end - start) / 0.142);
    m.surface(color, steps + 1, 24, (j, a) =>
      section(start + ((end - start) * j) / steps, (a / Math.PI) * arc - arc, pad),
    );
  }
  function strap(color: number, angle: number, w: number, start: number, end: number, pad = 0.073) {
    m.surface(color, 10, 3, (j, a) =>
      section(start + ((end - start) * j) / 9, angle + w * (a / Math.PI - 1), pad),
    );
  }
  function studs(
    color: number,
    n: number,
    start: number,
    step: number,
    angle: number,
    r: number,
    pad = 0.062,
  ) {
    for (let i = 0; i < n; i++) {
      const p = section(start + step * i, angle, pad);
      m.ball(color, ...p, r, r, r, 0, 7);
    }
  }
  const belt = (color: number, z: number, pad = 0.073) => shell(color, z - 0.048, z + 0.048, pad);
  const loop = () => {
    m.bar(detail ?? ink, [0, 0.69, -0.36], [0, 0.819, -0.27], 0.034);
    m.bar(detail ?? ink, [0, 0.819, -0.27], [0, 0.841, 0.089], 0.034);
    m.bar(detail ?? ink, [0, 0.841, 0.089], [0, 0.69, 0.195], 0.034);
  };
  function pocket(color: number, z: number, size = 0.31) {
    for (const s of [-1, 1]) {
      m.box(color, s * 0.754, 0.072, z, 0.106, size, size * 1.13);
      m.box(detail ?? ink, s * 0.818, 0.13, z, 0.034, 0.027, size * 0.97);
      m.ball(main ?? gold, s * 0.843, 0.074, z, 0.023, 0.039, 0.039);
    }
  }
  function skirt(
    color: number,
    start: number,
    end: number,
    flare: number,
    pleats: number,
    scallop = 0,
  ) {
    const dress = garment ? undefined : item;
    const length = (end - start) * ((dress?.length ?? 100) / 100);
    const width = flare * ((dress?.width ?? 100) / 100);
    const folds = dress?.pleats ?? pleats;
    function point(t: number, a: number, offset = 0): Point {
      // Cut away the sides near the hind legs while keeping the full train at the back.
      const side = a / Math.PI - 1;
      const angle = side * (item ? 2.14 - 0.61 * t : 2.14);
      const reach = item ? 1 - 0.52 * side ** 4 : 1;
      const z = start + length * t * reach + scallop * t * cos(8 * angle);
      const extra = (width + (folds ? 0.056 * cos(folds * angle) : 0)) * t;
      const [x, y] = section(start, angle, 0.063 + offset);
      return [x + sin(angle) * extra, y + (cos(angle) * 0.5 - 0.49) * extra, z];
    }
    m.surface(color, 6, 48, (j, a) => point(j / 5, a));
    if (!item) return;
    // Follow the same flared profile so trim and dots stay attached across edits.
    const band = (t: number, w: number) =>
      m.surface(color === accent ? c : accent, 2, 48, (j, a) => point(t + j * w, a, 0.006));
    if (item.trim) band(1 - 0.06 * item.trim, 0.06 * item.trim);
    if (item.pattern === 'Stripes') {
      band(0.27, 0.09);
      band(0.6, 0.09);
    }
    if (item.pattern === 'Dots')
      for (let i = 1; i < 12; i++)
        m.dot(color === accent ? c : accent, (u, v) =>
          point((i % 2 ? 0.7 : 0.43) + (v * 0.04) / length, (Math.PI * i) / 6 + u * 0.07, 0.009),
        );
  }
  if (garment) {
    const neck = harness ? 0.384 : id === 'Cape' ? 0.468 : 0.531;
    const pad = harness ? 0.122 : id === 'Cape' ? 0.108 : 0.089;
    if (garment.trim) {
      shell(accent, neck - 0.045, neck + 0.045, pad);
      shell(detail, neck - 0.045, neck - 0.045 + 0.019 * garment.trim, pad + 0.006);
    }
    if (garment.pattern === 'Stripes') {
      if (harness) shell(accent, neck, neck + 0.037, pad + 0.012);
      else if (id !== 'Cape') {
        for (const z of [-0.32, -0.09, 0.14]) shell(accent, z, z + 0.083, 0.079);
      }
    }
    if (garment.pattern === 'Dots' && id !== 'Cape') {
      for (const z of harness ? [neck] : [-0.31, -0.061, 0.19])
        for (let i = -4; i <= 4; i++)
          m.dot(harness ? detail : accent, (u, v) =>
            section(
              z + u * (harness ? 0.029 : 0.055),
              0.41 * i + v * 0.075,
              harness ? pad + 0.01 : 0.063,
            ),
          );
    }
  }
  switch (id) {
    case 'SunDress':
    case 'Tutu':
    case 'BowDress':
    case 'Ruffles':
    case 'Pleats':
    case 'Gown':
    case 'Apron':
    case 'PetalDress':
    case 'Pinafore':
    case 'TierDress':
    case 'DotDress':
    case 'PartyDress': {
      const waist = id === 'Gown' ? -0.111 : id === 'Tutu' ? -0.232 : -0.172;
      const trim =
        accent ?? (id === 'PartyDress' || id === 'Gown' ? gold : id === 'Pleats' ? rose : ivory);
      shell(c, waist - 0.085, 0.54);
      if (!item || item.trim) {
        belt(detail ?? trim, waist, 0.088);
        belt(trim, 0.523);
      }
      if (item?.pattern === 'Stripes') {
        belt(accent, 0.065);
        belt(accent, 0.29);
      }
      if (id === 'Tutu' || id === 'TierDress' || id === 'Ruffles') {
        const tiers = id === 'Ruffles' ? 3 : 2;
        for (let i = 0; i < tiers; i++)
          skirt(
            i % 2 ? trim : c,
            waist + i * 0.035,
            (id === 'Tutu' ? -0.731 : -0.991) + i * 0.201,
            (id === 'Tutu' ? 0.351 : 0.233) + i * 0.031,
            14,
            0.037,
          );
      } else {
        skirt(
          c,
          waist,
          id === 'Gown' ? -1.16 : id === 'SunDress' ? -0.783 : -0.92,
          id === 'Pleats' ? 0.138 : 0.221,
          id === 'Pleats' ? 16 : 9,
          id === 'PetalDress' ? 0.127 : 0,
        );
      }
      if (id === 'Apron' || id === 'Pinafore') {
        shell(accent ?? ivory, waist, 0.541, 0.085, id === 'Apron' ? 1.75 : 0.736);
        for (const s of [-1, 1])
          strap(detail ?? (id === 'Apron' ? rose : ink), s * 0.581, 0.088, waist, 0.58, 0.107);
        if (id === 'Apron') pocket(accent ?? ivory, 0.075, 0.223);
      }
      if (id === 'SunDress' || id === 'PetalDress' || id === 'PartyDress') {
        for (const s of [-1, 1]) {
          const count = id === 'PetalDress' ? 4 : id === 'PartyDress' ? 3 : 2;
          studs(trim, count, -0.02, 0.129, s * 1.38, 0.062);
        }
        if (!item?.bow) m.flower(trim, 0, 0.752, waist, 0.147, id === 'PetalDress' ? 8 : 5, detail);
      }
      if (item?.pattern === 'Dots') {
        for (const side of [-1, 1])
          for (const angle of [0.43, 1.04, 1.65])
            for (const z of [-0.036, 0.184, 0.404])
              m.dot(accent, (u, v) => section(z + v * 0.055, side * angle + u * 0.08, 0.059));
      } else if (!item && id === 'DotDress')
        for (const s of [-1, 1])
          for (const a of [0.43, 1.04, 1.65]) studs(accent ?? ivory, 3, -0.036, 0.22, s * a, 0.066);
      if (item ? item.bow : id === 'BowDress' || id === 'Gown' || id === 'PartyDress')
        m.bow(detail ?? trim, 0, 0.787, waist + 0.044, id === 'Gown' ? 0.51 : 0.387, c);
      if (id === 'Pleats')
        for (const s of [-1, 1]) strap(accent ?? ivory, s * 1.31, 0.05, waist, 0.544);
      break;
    }
    case 'Harness':
    case 'StepIn':
    case 'TrailVest':
    case 'ChestRig':
    case 'DayPack':
    case 'Saddlebags':
    case 'LifeVest':
      if (id === 'LifeVest' || id === 'TrailVest') shell(c, -0.694, 0.51, 0.095);
      if (id === 'ChestRig') shell(main ?? 0x535367, -0.392, 0.567, 0.057);
      for (const z of [id === 'StepIn' ? -0.213 : -0.497, 0.384]) {
        belt(garment ? c : id === 'LifeVest' || id === 'TrailVest' ? ink : c, z, 0.114);
        for (const s of [-1, 1])
          m.box(
            detail ?? (id === 'Harness' ? ink : gold),
            s * section(z, Math.PI / 2, 0.119)[0],
            0.066,
            z,
            0.076,
            0.196,
            0.169,
          );
      }
      for (const s of [-1, 1]) {
        if (id === 'StepIn')
          m.surface(c, 12, 3, (j, a) =>
            section(
              -0.21 + j * 0.056,
              s * spacing * ((j / 11) * 3.14 - 1.57) + 0.088 * (a / Math.PI - 1),
              0.105,
            ),
          );
        else
          strap(
            id === 'TrailVest' ? (accent ?? ivory) : c,
            s * spacing * (id === 'Harness' ? 0.084 : 0.74),
            0.11,
            -0.49,
            0.41,
            0.105,
          );
      }
      if (id === 'DayPack') {
        m.box(c, 0, 0.8, -0.089, 0.794, 0.373, 0.8);
        m.box(accent ?? 0xda9451, 0, 0.994, -0.167, 0.572, 0.095, 0.43);
        for (const s of [-1, 1])
          m.box(detail ?? ink, s * 0.243, 0.995, -0.104, 0.075, 0.117, 0.742);
      } else loop();
      if (id === 'Saddlebags' || id === 'ChestRig')
        pocket(
          accent ?? (id === 'ChestRig' ? ink : 0xb47039),
          -0.071,
          id === 'Saddlebags' ? 0.539 : 0.342,
        );
      if (id === 'LifeVest')
        for (const s of [-1, 1]) m.ball(detail ?? gold, s * 0.784, 0.089, -0.09, 0.127, 0.17, 0.62);
      break;
    case 'Cape':
      skirt(c, 0.45, -1.178, 0.331, 5);
      if (!item) belt(gold, 0.468, 0.101);
      break;
    default: {
      const short = id === 'Tank' || id === 'Tee' || id === 'Polo';
      const rear = short ? -0.565 : id === 'Raincoat' ? -0.956 : -0.822;
      const trim =
        accent ??
        (id === 'Parka' || id === 'Cardigan'
          ? 0xf6d7a4
          : id === 'Raincoat' || id === 'Denim'
            ? ink
            : ivory);
      shell(
        c,
        rear,
        0.55,
        0.055,
        item ? 1.88 : id === 'Raincoat' || id === 'Tails' ? 2.177 : Math.PI,
      );
      if (!item || item.trim) belt(trim, rear, 0.078);
      if (!item) belt(trim, 0.531, 0.082);
      switch (id) {
        case 'Tee':
          belt(c, 0.408);
          break;
        case 'Tank':
          for (const s of [-1, 1]) strap(trim, s * 1.65, 0.059, rear, 0.52);
          break;
        case 'Polo':
          shell(accent ?? ivory, 0.27, 0.484, 0.108);
          studs(detail ?? ink, 2, 0.12, 0.114, 0, 0.044);
          break;
        case 'Jersey':
          for (const z of [-0.533, -0.368, 0.349]) belt(accent ?? ivory, z);
          for (const s of [-1, 1]) m.box(detail ?? ivory, s * 0.757, 0.081, 0, 0.047, 0.349, 0.098);
          break;
        case 'Sweater':
        case 'CableKnit':
        case 'Cardigan':
        case 'Pullover':
          shell(c, 0.405, 0.65, 0.107);
          if (id === 'CableKnit')
            for (let i = -4; i <= 4; i++)
              strap(accent ?? 0xe4b88b, 0.391 * i, 0.065, rear, 0.44, 0.091);
          if (id === 'Cardigan') {
            strap(trim, 0, 0.104, rear, 0.432, 0.086);
            studs(detail ?? chocolate, 5, -0.627, 0.217, 0, 0.059, 0.101);
          }
          if (id === 'Sweater')
            for (const z of [-0.616, -0.426, 0.1, 0.25])
              belt(z > 0 ? (accent ?? ivory) : (detail ?? ink), z);
          if (id === 'Pullover') pocket(accent ?? 0x193b76, -0.226, 0.368);
          break;
        case 'Puffer':
          for (let i = 0; i < 6; i++) {
            const z = rear + 0.224 * i;
            m.surface(c, 6, 24, (j, a) =>
              section(
                z + j * 0.045,
                item ? (a / Math.PI - 1) * 1.88 : a,
                0.064 + 0.118 * sin((Math.PI * j) / 5),
              ),
            );
          }
          break;
        case 'Raincoat':
        case 'Parka':
          m.ball(c, 0, 0.625, 0.267, 0.602, 0.23, 0.394);
          m.ball(trim, 0, 0.728, 0.264, 0.457, 0.146, 0.312);
          if (id === 'Parka') pocket(c, -0.314);
          else for (const s of [-1, 1]) strap(accent ?? ivory, s * 1.404, 0.068, rear, 0.462);
          break;
        case 'Denim':
        case 'Overalls':
          if (id === 'Overalls') shell(accent ?? ivory, -0.12, 0.564, 0.088);
          for (const s of [-1, 1]) {
            strap(
              id === 'Denim' ? (detail ?? gold) : c,
              s * 0.731,
              id === 'Denim' ? 0.022 : 0.153,
              rear,
              0.527,
              0.114,
            );
            studs(detail ?? gold, 1, -0.016, 0, s * 0.731, 0.065, 0.13);
          }
          pocket(c, -0.296, id === 'Denim' ? 0.324 : 0.215);
          break;
        case 'Tails':
          skirt(detail ?? ink, -0.354, -1.06, 0.107, 3);
          strap(accent ?? ivory, 0, 0.241, -0.26, 0.538, 0.087);
          m.bow(detail ?? rose, 0, 0.767, 0.29, 0.22, main);
          break;
        case 'Ladybug':
          strap(detail ?? ink, 0, 0.066, rear, 0.55);
          for (const s of [-1, 1])
            for (const a of [0.63, 1.37])
              studs(detail ?? ink, 3, a === 0.63 ? -0.59 : -0.39, 0.353, s * a, 0.124);
          break;
        case 'Dino':
          for (let i = 0; i < 6; i++) {
            const [x, y, z] = section(-0.688 + i * 0.204, 0, 0.041);
            m.bar(detail ?? gold, [x, y, z], [x, y + 0.239, z - 0.054], 0.144, 0.005, 5);
          }
      }
    }
  }
}
