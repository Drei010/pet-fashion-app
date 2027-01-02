import { Box2, Vector2 } from 'three';
import type { Angle, Box, Shot } from './analyze';

export type Viewpoint = Angle | 'Three-quarter' | 'Face';
export type Outline = {
  ratio: number;
  columns: number[];
  rows: number[];
  leg?: number;
  fill?: number;
  ear?: number;
  muzzle?: number;
  looseHair?: boolean;
};

// Use the same 64 x 64 grid and quantized outer edges for photos and rig projections.
// Empty bands carry no evidence. Coordinates are percentages of the subject box.
const bands = 16;
export function outline(
  region: number[],
  rect: Box,
  aspect: number,
  view: Viewpoint,
  { reverse, belly, muzzle, legsHidden }: Partial<Shot> = {},
): Outline {
  const columns = Array.from({ length: bands }, () => new Box2());
  const rows = Array.from({ length: bands }, () => new Box2());
  const p = new Vector2();
  for (const i of region) {
    const x = (((i % 64) + 0.5) / 64 - rect.x) / rect.w;
    const y = ((Math.floor(i / 64) + 0.5) / 64 - rect.y) / rect.h;
    p.set(reverse ? 1 - x : x, y);
    columns[Math.floor(p.x * bands)].expandByPoint(p);
    rows[Math.floor(p.y * bands)].expandByPoint(p);
  }
  function edges(boxes: Box2[], axis: 'x' | 'y') {
    return boxes.flatMap((b) =>
      b.isEmpty() ? [-1, -1] : [Math.round(100 * b.min[axis]), Math.round(100 * b.max[axis])],
    );
  }
  const result: Outline = {
    ratio: Math.round((100 * rect.w * aspect) / rect.h),
    columns: edges(columns, 'y'),
    rows: edges(rows, 'x'),
  };
  if (view !== 'Left' && view !== 'Right') return result;

  // The leading peak and forehead step are only proxies for the visible ear and snout.
  const head = (view === 'Left' ? columns : columns.slice().reverse()).slice(0, bands / 2);
  const peak = Math.min(...head.map((b) => b.min.y));
  const tips = head.filter((b) => b.min.y <= peak + 0.02);
  if (tips.length && tips.length < head.length / 2) {
    const tip = new Box2();
    for (const b of tips) tip.union(b);
    const x = tip.getCenter(p).x;
    result.ear = Math.round(100 * (view === 'Left' ? x : 1 - x));
  }
  if (muzzle) result.muzzle = Math.round((100 * muzzle.w) / rect.w);
  else if (!legsHidden && !rows[3].isEmpty()) {
    const forehead = view === 'Left' ? rows[3].min.x : 1 - rows[3].max.x;
    result.muzzle = Math.round(100 * forehead);
  }
  if (!legsHidden) {
    // Similar smooth profiles can share all 16 outer edges, while gaps
    // between paws and the belly still change the occupied area.
    result.fill = Math.round((1000 * region.length) / (64 * 64 * rect.w * rect.h));
    const middle = columns.slice(7, 9);
    const back = Math.min(...middle.map((b) => b.min.y));
    const line =
      belly === undefined ? Math.min(...middle.map((b) => b.max.y)) : (belly - rect.y) / rect.h;
    if (line > back && line < 1) result.leg = Math.round((100 * (1 - line)) / (line - back));
  }
  return result;
}
