// The six original rigs have no design property. Revision 2 is opt-in.
export const zones = ['Face', 'Left', 'Right', 'Back', 'Rear'] as const;
export type Zone = (typeof zones)[number];
export const dimensions = {
  head: 'Head width',
  ears: 'Ear height',
  muzzle: 'Muzzle',
  width: 'Body width',
  length: 'Body length',
  legs: 'Leg build',
  tail: 'Tail length',
};
export type Dimension = keyof typeof dimensions;
export type Form = Record<Dimension, number>;
export type Patch = { zone: Zone; x: number; y: number; rx: number; ry: number; color: string };
export type Markings = {
  coat?: string;
  marks?: string;
  chest?: string;
  tip?: string;
  patches: Patch[];
};
export type Design = { revision: 2; form: Form; paint: Markings; looseHair?: boolean };
export const faceted = (): Design => ({
  revision: 2,
  form: { head: 0, ears: 0, muzzle: 0, width: 0, length: 0, legs: 0, tail: 0 },
  paint: { patches: [] },
});
const hex = (value: unknown) => typeof value === 'string' && /^[0-9A-Fa-f]{6}$/.test(value);
const between = (v: number, lo: number, hi: number) => Number.isFinite(v) && v >= lo && v <= hi;
export function validDesign(d: Design) {
  return (
    d.revision === 2 &&
    (d.looseHair === undefined || typeof d.looseHair === 'boolean') &&
    Object.keys(dimensions).every((k) => between(d.form[k as Dimension], -1, 1)) &&
    [d.paint.coat, d.paint.marks, d.paint.chest, d.paint.tip].every(
      (c) => c === undefined || hex(c),
    ) &&
    Array.isArray(d.paint.patches) &&
    d.paint.patches.length <= 24 &&
    d.paint.patches.every(
      (p) =>
        zones.includes(p.zone) &&
        hex(p.color) &&
        between(p.x, 0, 1) &&
        between(p.y, 0, 1) &&
        between(p.rx, 0.03, 0.6) &&
        between(p.ry, 0.03, 0.6),
    )
  );
}

// Compact deterministic key for the local texture cache. Geometry and
// clothing have no effect on the atlas.
export function textureKey(input: string) {
  let a = 2166136261,
    b = 5381;
  for (let i = 0; i < input.length; i++) {
    a = Math.imul(a ^ input.charCodeAt(i), 16777619);
    b = Math.imul(b, 33) ^ input.charCodeAt(i);
  }
  return (a >>> 0).toString(16).padStart(8, '0') + (b >>> 0).toString(16).padStart(8, '0');
}
