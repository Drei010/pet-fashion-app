import { familyBases, type ItemFamily, type PhotoItem } from '../items';
import type { DesignId } from '../wardrobe';
import { distance, groups, hex, inspect, limit, median, sample, type Shot } from './analyze';
import { outline, type Outline } from './outline';

type ItemShape = Outline & {
  gaps: number[];
  panel: number;
  accent?: number;
  pattern: PhotoItem['pattern'];
};
type ItemIndex = Record<string, ItemShape[]>;
type Changes = Partial<Pick<PhotoItem, 'colors' | 'pattern' | 'width' | 'length'>>;
export type ItemSuggestions = { choices: DesignId[]; warning: string; changes: Changes };

// Outer edges alone make an open collar look like a solid disc. Measure empty
// space between each row's edges, grouped in eighths of the item's height.
function openings(region: number[]) {
  const rows = Array.from({ length: 64 }, () => ({ left: 64, right: -1, count: 0 }));
  for (const i of region) {
    const row = rows[i >> 6];
    row.left = Math.min(row.left, i % 64);
    row.right = Math.max(row.right, i % 64);
    row.count++;
  }
  const visible = rows.filter((row) => row.count);
  const gaps = Array<number>(8).fill(0),
    spans = Array<number>(8).fill(0);
  visible.forEach(({ left, right, count }, i) => {
    const band = Math.floor((8 * i) / visible.length);
    spans[band] += right - left + 1;
    gaps[band] += right - left + 1 - count;
  });
  return gaps.map((gap, i) => Math.round((100 * gap) / Math.max(1, spans[i])));
}

export function measureItem(input: Shot, family: ItemFamily) {
  // iOS reports 'None' when there isn't an animal in the frame.
  if (!input.crop && input.frame.animal && input.frame.animal !== 'None') return {};
  const shot = { ...input, frame: { ...input.frame, animal: undefined } };
  const { aspect, pixels } = shot.frame;
  if (!Number.isFinite(aspect) || aspect <= 0 || pixels.length !== 4096) return {};
  // Narrow straps and eyeglass rims can meet only at corners on the 64x64 grid.
  const { region, rect, single, warning, area } = inspect(shot, true);
  // A buckle photographed straight on can be a complete rectangle.
  if (!single && (warning || area > 0.94)) return {};
  const edges = outline(region, rect, aspect, 'Front');
  if (!edges.ratio) return {};
  // Avoid background colors blended into the edges during image downsampling.
  const mask = new Set(region);
  const inside = region.filter(
    (i) => mask.has(i + 1) && mask.has(i - 1) && mask.has(i + 64) && mask.has(i - 64),
  );
  const swatch = inside.length > region.length / 3 ? inside : region;
  const color = (cells: number[]) => median(cells.map((i) => pixels[i]));
  // For tinted glasses, the lenses can cover most of the foreground. Sample
  // the outside edges of the rims and the two lens centers independently.
  let panel = color(swatch);
  let lens: number | undefined;
  if (family === 'Glasses') {
    const edge: number[] = [],
      center: number[] = [];
    for (const i of region) {
      const x = Math.abs((((i % 64) + 0.5) / 64 - rect.x) / rect.w - 0.5);
      const y = Math.abs((((i >> 6) + 0.5) / 64 - rect.y) / rect.h - 0.5);
      if (x > 0.35) edge.push(i);
      if (Math.abs(x - 0.21) < 0.06 && y < 0.14) center.push(i);
    }
    if (edge.length) panel = color(edge);
    if (center.length >= 4) lens = color(center);
  }
  const marks = groups(swatch.filter((i) => distance(panel, pixels[i]) > 68 ** 2)).filter(
    (part) => part.length >= 4,
  );
  let stripes = 0,
    dots = 0;
  for (const part of marks) {
    const xs = part.map((i) => i % 64),
      ys = part.map((i) => i >> 6);
    const w = (Math.max(...xs) - Math.min(...xs) + 1) / (rect.w * 64);
    const h = (Math.max(...ys) - Math.min(...ys) + 1) / (rect.h * 64);
    if (w < 0.18 && h < 0.18) dots++;
    if ((w > 0.55 && h < 0.18) || (h > 0.55 && w < 0.18)) stripes++;
  }
  const shape: ItemShape = {
    ...edges,
    gaps: openings(region),
    panel,
    ...(marks.length ? { accent: color(marks[0]) } : {}),
    pattern: dots >= 3 ? 'Dots' : stripes >= 3 ? 'Stripes' : 'Solid',
  };
  return { shape, warning, lens };
}

function difference(photo: ItemShape, model: ItemShape, hardware?: number) {
  // Thin bands often cover fewer than 16 scan lines. Skip unsampled rows.
  function mean(a: number[], b: number[]) {
    let total = 0,
      seen = 0;
    for (let i = 0; i < a.length; i++) {
      if (a[i] < 0 || b[i] < 0) continue;
      total += Math.abs(a[i] - b[i]);
      seen++;
    }
    return total / Math.max(seen, 1);
  }
  const contour = mean(photo.rows, model.rows) + mean(photo.columns, model.columns);
  const ratio = Math.abs(Math.log(photo.ratio / model.ratio));
  const trim = hardware ?? photo.accent;
  const pigment = Math.sqrt(distance(photo.panel, model.panel)) / 255;
  const detail =
    trim !== undefined && model.accent !== undefined
      ? Math.sqrt(distance(trim, model.accent)) / 255
      : Number(trim !== model.accent);
  return (
    contour +
    0.45 * mean(photo.gaps, model.gaps) +
    27 * ratio +
    pigment +
    detail +
    (photo.pattern === model.pattern ? 0 : 1)
  );
}

export function suggestItems(
  family: ItemFamily,
  front: Shot,
  detail?: Shot,
  extra?: Shot,
  index: ItemIndex = require('../../assets/item-outlines.json'),
): ItemSuggestions {
  const { shape, warning, lens } = measureItem(front, family);
  if (!shape)
    return {
      choices: [],
      changes: {},
      warning: 'Crop around one item on a contrasting surface, or choose a design.',
    };
  // A close-up can fill the entire crop, leaving no background to segment.
  let hardware = detail && measureItem(detail, family).shape?.panel;
  if (hardware === undefined && detail?.frame.pixels.length === 4096) {
    const { x, y, w, h } = detail.crop ?? { x: 0, y: 0, w: 1, h: 1 };
    hardware = parseInt(sample(detail.frame, { x: x + w / 2, y: y + h / 2 }), 16);
  }
  const alternate = extra && measureItem(extra, family).shape;
  const changes: Changes = {
    colors: [
      hex(shape.panel),
      hex(shape.accent ?? alternate?.accent ?? 0xfff2da),
      hex(hardware ?? lens ?? shape.accent ?? alternate?.panel ?? 0xedad40),
    ],
    pattern: shape.pattern,
  };
  const ranked = familyBases(family)
    .map((id) => {
      const views = index[id];
      // The last two projections show the side and back. A supporting shot can
      // resolve ties without taking over from the reviewed front view.
      const matches = views.slice(0, -2).map((view) => ({
        view,
        score: difference(shape, view, hardware),
      }));
      const best = matches.sort((a, b) => a.score - b.score)[0];
      const second = alternate
        ? Math.min(...views.slice(-2).map((view) => difference(alternate, view)))
        : 0;
      return { id, view: best.view, score: best.score + Math.min(second, 40) * 0.15 };
    })
    .sort((a, b) => a.score - b.score);
  const { view, score } = ranked[0];
  // shortcut: coarse rejection of incompatible silhouettes until a real-photo pilot.
  const span = (s: ItemShape, i: number) => s.rows[i * 2 + 1] - s.rows[i * 2];
  const gap = Math.max(...shape.gaps);
  const roundSolid =
    shape.ratio <= 130 &&
    gap < 15 &&
    Math.max(span(shape, 1), span(shape, 14)) < 0.72 * span(shape, 7);
  const compatible =
    family === 'Collars'
      ? shape.ratio < 1300 && (shape.ratio > 145 || gap > 30)
      : family !== 'Dresses' || span(shape, 14) >= 0.8 * span(shape, 6);
  if (roundSolid || !compatible || score > 29)
    return {
      choices: [],
      changes,
      warning: 'No close shape. Try another category, retake the photo or choose a design.',
    };
  const fraction = (a: number, b: number) => (a > 0 && b > 0 ? a / b : 1);
  function width(s: ItemShape) {
    switch (family) {
      case 'Collars':
        return (s.columns[5] - s.columns[4]) / s.ratio;
      case 'Hats':
        return fraction(span(s, 14), span(s, 6));
      case 'Glasses':
        return span(s, 4);
      case 'Outfits':
        return fraction(span(s, 7), span(s, 1));
      case 'Dresses':
        return fraction(span(s, 14), span(s, 4));
    }
  }
  changes.width = Math.round(limit(100 * fraction(width(shape), width(view)), 70, 130));
  changes.length = Math.round(limit((100 * view.ratio) / shape.ratio, 75, 120));
  return {
    choices: ranked.slice(0, 3).map(({ id }) => id),
    changes,
    warning: warning || (score > 17 ? 'Check the shape. You can choose any design.' : ''),
  };
}
