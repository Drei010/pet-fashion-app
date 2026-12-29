import { faceted, type Patch, type Zone } from '../design';
import { colors, withSpecies, type Color, type Pet } from '../pets';

export const views = ['Front', 'Right', 'Left', 'Top', 'Rear'] as const;
export type Angle = (typeof views)[number];
export type Point = { x: number; y: number };
export type Box = Point & { w: number; h: number };
export type Frame = {
  uri: string;
  aspect: number;
  pixels: number[];
  mask?: number[];
  animal?: 'Dog' | 'Cat' | 'Multiple' | 'None';
};
export type Shot = {
  frame: Frame;
  crop?: Box;
  region?: Box;
  coat?: string;
  marks?: string;
  belly?: number;
  faceOnly?: boolean;
  reverse?: boolean;
  legsHidden?: boolean;
  muzzle?: Box;
  tail?: Box;
};
export type Album = Partial<Record<Angle, Shot>>;
const n = 64;
const full = { x: 0, y: 0, w: 1, h: 1 };
const col = (i: number) => i % n,
  row = (i: number) => Math.floor(i / n);
const rgb = (c: number) => [(c >> 16) & 255, (c >> 8) & 255, c & 255];
export const distance = (a: number, b: number) =>
  ((a >> 16) - (b >> 16)) ** 2 +
  (((a >> 8) & 255) - ((b >> 8) & 255)) ** 2 +
  ((a & 255) - (b & 255)) ** 2;
export const hex = (c: number) => c.toString(16).padStart(6, '0').toUpperCase();
const luminance = (c: number) => 0.299 * (c >> 16) + 0.587 * ((c >> 8) & 255) + 0.114 * (c & 255);
export const limit = (x: number, min = 0, max = 1) => Math.max(min, Math.min(max, x));
export function nearest(value: string) {
  const c = parseInt(value, 16);
  return (Object.keys(colors) as Color[]).sort(
    (a, b) => distance(parseInt(colors[a], 16), c) - distance(parseInt(colors[b], 16), c),
  )[0];
}
function inside(i: number, b: Box) {
  const x = (col(i) + 0.5) / n,
    y = (row(i) + 0.5) / n;
  return x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h;
}
function bounds(region: number[]): Box {
  const xs = region.map(col),
    ys = region.map(row),
    x = Math.min(...xs),
    y = Math.min(...ys);
  return { x: x / n, y: y / n, w: (Math.max(...xs) - x + 1) / n, h: (Math.max(...ys) - y + 1) / n };
}
export function box(a: Point, b: Point) {
  return {
    x: Math.min(a.x, b.x),
    y: Math.min(a.y, b.y),
    w: Math.abs(a.x - b.x),
    h: Math.abs(a.y - b.y),
  };
}
export function median(list: number[]) {
  const values = list.map(rgb);
  return [0, 1, 2].reduce(
    (color, channel) =>
      color * 256 + (values.map((c) => c[channel]).sort((a, b) => a - b)[values.length >> 1] ?? 0),
    0,
  );
}
export function sample(frame: Frame, p: Point) {
  const x = limit(Math.floor(p.x * n), 1, n - 2),
    y = limit(Math.floor(p.y * n), 1, n - 2);
  return hex(median([-n, -1, 0, 1, n].map((d) => frame.pixels[x + y * n + d])));
}
export function groups(indices: number[], diagonal = false) {
  const steps = [-n, n, -1, 1];
  if (diagonal) steps.push(-n - 1, -n + 1, n - 1, n + 1);
  const pending = new Set(indices),
    groups: number[][] = [];
  for (const start of pending) {
    const group = [start];
    pending.delete(start);
    for (const i of group) {
      for (const step of steps) {
        const j = i + step;
        if (Math.abs(col(i) - col(j)) <= 1 && pending.delete(j)) group.push(j);
      }
    }
    groups.push(group);
  }
  return groups.sort((a, b) => b.length - a.length);
}

// Work on a 64×64 color grid. Prefer a system foreground mask. With no
// classifier available, a border estimate is a cue, never a species label.
export function inspect(shot: Shot, diagonal = false) {
  const { frame, crop = full } = shot;
  const pixels = frame.pixels;
  const all = pixels.map((_, i) => i).filter((i) => inside(i, crop));
  const edge = all.filter(
    (i) =>
      col(i) / n <= crop.x + 0.02 ||
      row(i) / n <= crop.y + 0.02 ||
      (col(i) + 1) / n >= crop.x + crop.w - 0.02 ||
      (row(i) + 1) / n >= crop.y + crop.h - 0.02,
  );
  const bg = median(edge.map((i) => pixels[i]));
  const mask = frame.mask?.some(Boolean) ? frame.mask : null;
  const pieces = groups(
    all.filter((i) => (mask ? mask[i] > 0 : distance(pixels[i], bg) > 38 ** 2)),
    diagonal,
  );
  const primary = pieces[0] ?? [];
  const area = primary.length / Math.max(1, all.length);
  const ambiguous = (pieces[1]?.length ?? 0) > primary.length * 0.42;
  const region = primary.length >= 20 ? primary : all;
  const rect = region.length ? bounds(region) : crop;
  const Y = pixels.map(luminance);
  let energy = 0,
    light = 0;
  for (const i of region) {
    light += Y[i];
    if (row(i) > 0 && row(i) < 63 && col(i) > 0 && col(i) < 63)
      energy += (4 * Y[i] - Y[i - 1] - Y[i + 1] - Y[i - n] - Y[i + n]) ** 2;
  }
  const sharp = Math.sqrt(energy / Math.max(1, region.length)),
    exposure = light / Math.max(1, region.length);
  const missing = area < 0.035 || (!shot.crop && frame.animal === 'None');
  const multiple = (!shot.crop && frame.animal === 'Multiple') || ambiguous;
  const warning =
    exposure < 35 || exposure > 244
      ? 'Poor light. Try an evenly lit photo.'
      : missing
        ? 'No clear dog or cat found. Crop around one pet or try another photo.'
        : multiple
          ? 'More than one subject may be visible. Crop around just one pet.'
          : sharp < 8
            ? 'This view looks blurry. Pick a sharper frame or retake it.'
            : '';
  const score =
    (warning ? -120 : 0) + Math.min(sharp, 100) + 40 * area - Math.abs(exposure - 136) * 0.32;
  // A filled rectangle gives the crop boundary, not a pet contour.
  const single =
    !missing &&
    !multiple &&
    primary.length >= 20 &&
    primary.length < Math.round(rect.w * rect.h * n * n);
  return { rect, warning, region, score, sharp, exposure, area, single };
}

export function rank(frames: Frame[]) {
  return frames
    .map((frame, index) => ({ frame, index, score: inspect({ frame }).score }))
    .sort((a, b) => b.score - a.score);
}
export const zoneFor = (angle: Angle): Zone =>
  angle === 'Front' ? 'Face' : angle === 'Top' ? 'Back' : angle;
const normalized = (i: number, b: Box) => ({
  x: ((col(i) + 0.5) / n - b.x) / b.w,
  y: ((row(i) + 0.5) / n - b.y) / b.h,
});

// A light blaze and two dark eye/ear regions can average to a color the
// pet doesn't have. Require contrast on both sides of a reviewed portrait.
function portraitMask(indices: number[], pixels: number[], rect: Box) {
  const at = (x: number, y: number) => {
    const cells = indices.filter((i) => {
      const p = normalized(i, rect);
      return Math.abs(p.x - x) < 0.085 && Math.abs(p.y - y) < 0.09;
    });
    return cells.length >= 8 ? median(cells.map((i) => pixels[i])) : undefined;
  };
  const forehead = at(0.5, 0.2);
  const chin = at(0.5, 0.87);
  const left = at(0.15, 0.48);
  const right = at(0.85, 0.48);
  if (forehead === undefined || chin === undefined || left === undefined || right === undefined)
    return;
  const light = Math.min(luminance(forehead), luminance(chin));
  if (distance(left, right) > 75 ** 2 || distance(forehead, chin) > 90 ** 2) return;
  for (const dark of [left, right, at(0.33, 0.43), at(0.67, 0.43)]) {
    if (dark === undefined || light - luminance(dark) < 60) return;
  }
  // Sample the lit side of the coat so portrait shadows aren't baked into
  // the surface and shaded again by the scene lights.
  const highlights = indices
    .filter((i) => distance(pixels[i], forehead) < 75 ** 2)
    .map((i) => pixels[i])
    .sort((a, b) => luminance(b) - luminance(a));
  return {
    coat: hex(median(highlights.slice(0, Math.ceil(highlights.length / 4))) || forehead),
    marks: hex(median([left, right])),
  };
}

export function analyze(shot: Shot, angle: Angle) {
  const { frame } = shot;
  const { rect, region } = inspect(shot);
  const pixels = frame.pixels;
  const box = shot.region ?? rect;
  // Resampling blends background into the outermost grid cells. Sample
  // inside the silhouette, keeping its original bounds for projection.
  const silhouette = new Set(region);
  const interior = region.filter(
    (i) =>
      col(i) > 0 &&
      col(i) < n - 1 &&
      silhouette.has(i - 1) &&
      silhouette.has(i + 1) &&
      silhouette.has(i - n) &&
      silhouette.has(i + n),
  );
  const coat = interior.length >= region.length / 3 ? interior : region;
  const marked = coat.filter((i) => inside(i, box));
  const sample = marked.length > 4 ? marked : coat;
  const mid = sample.filter((i) => {
    const y = luminance(pixels[i]);
    return y > 18 && y < 245;
  });
  const base = shot.coat
    ? parseInt(shot.coat, 16)
    : median((mid.length >= sample.length * 0.33 ? mid : sample).map((i) => pixels[i]));
  const contrasting = sample.filter((i) => distance(pixels[i], base) > 64 ** 2);
  const strong = new Set(contrasting);
  // A thin strip left by an imprecise mask has no solid interior.
  const clusters = groups(contrasting).filter((group) =>
    group.some(
      (i) => strong.has(i - 1) && strong.has(i + 1) && strong.has(i - n) && strong.has(i + n),
    ),
  );
  const accent =
    shot.marks ??
    (clusters[0]?.length > 4 ? hex(median(clusters[0].map((i) => pixels[i]))) : undefined);
  const patches: Patch[] = [];
  for (const group of clusters) {
    if (group.length < Math.max(4, sample.length * 0.012) || patches.length >= 4) break;
    const a = bounds(group);
    if (a.w > box.w * 0.94 && a.h > box.h * 0.94) continue;
    const x = limit((a.x + a.w / 2 - box.x) / box.w, 0.08, 0.92);
    patches.push({
      zone: zoneFor(angle),
      x: shot.reverse ? 1 - x : x,
      y: limit((a.y + a.h / 2 - box.y) / box.h, 0.08, 0.92),
      rx: limit((0.54 * a.w) / box.w, 0.06, 0.46),
      ry: limit((0.54 * a.h) / box.h, 0.06, 0.46),
      color: shot.marks ?? hex(median(group.map((i) => pixels[i]))),
    });
  }
  const bottom = (from: number, to: number) =>
    region
      .filter((i) => {
        const { x } = normalized(i, rect);
        return x >= from && x <= to;
      })
      .map((i) => normalized(i, rect).y);
  const belly =
    shot.belly !== undefined
      ? (shot.belly - rect.y) / rect.h
      : Math.max(0.42, ...bottom(0.43, 0.57));
  const legRatio = (limit(1 - belly) * rect.h) / (rect.w * frame.aspect);
  const shape: Pet['shape'] = legRatio < 0.14 ? 'Compact' : legRatio > 0.285 ? 'Tall' : 'Standard';
  const areaColor = (fn: (p: Point) => boolean) => {
    const part = coat.filter((i) => fn(normalized(i, rect)));
    return part.length > 4 ? hex(median(part.map((i) => pixels[i]))) : undefined;
  };
  const chest = areaColor((p) => p.y > 0.55 && p.y < 0.8 && Math.abs(p.x - 0.5) < 0.2);
  const tip = areaColor((p) => {
    const x = shot.reverse ? 1 - p.x : p.x;
    return angle === 'Left' ? x > 0.9 : angle === 'Right' && x < 0.1;
  });
  return {
    base: hex(base),
    mask: shot.faceOnly && angle === 'Front' ? portraitMask(sample, pixels, box) : undefined,
    accent,
    patches,
    shape,
    legRatio,
    chest,
    tip,
    ratio: (box.w * frame.aspect) / box.h,
    rect,
  };
}
export function suggest(
  album: Album,
  original: Pet,
  preferred: 'Left' | 'Right' = 'Right',
  confirmedSpecies?: Pet['species'],
) {
  const design = faceted(),
    { form, paint } = design;
  const shots = views.flatMap((angle) =>
    album[angle] ? [{ angle, shot: album[angle]!, cue: analyze(album[angle]!, angle) }] : [],
  );
  const profiles = shots.filter((x) => x.angle === 'Left' || x.angle === 'Right');
  const profile = profiles.find((x) => x.angle === preferred) ?? profiles[0];
  const front = shots.find((x) => x.angle === 'Front'),
    top = shots.find((x) => x.angle === 'Top');
  const main = profile ?? front ?? shots[0];
  if (!main) return { ...original, design };
  paint.coat = shots.find((x) => x.shot.coat)?.shot.coat ?? main.cue.base;
  paint.marks =
    shots.find((x) => x.shot.marks)?.shot.marks ??
    main.cue.accent ??
    front?.cue.accent ??
    paint.coat;
  paint.chest = front && !front.shot.faceOnly ? front.cue.chest : undefined;
  paint.tip = shots.find((x) => x.angle === 'Rear')?.cue.base ?? profile?.cue.tip;
  paint.patches = shots.flatMap((x) => x.cue.patches);
  const mask = shots.length === 1 && front?.cue.mask;
  if (mask && front) {
    paint.coat = front.shot.coat ?? mask.coat;
    paint.marks = front.shot.marks ?? mask.marks;
    paint.patches = [];
  }
  const step = (amount: number) => Math.round(limit(amount, -1, 1) * 4) / 4;
  if (front) {
    form.head = step((front.cue.ratio - (front.shot.faceOnly ? 1.1 : 0.65)) * 1.4);
    if (front.shot.region) form.ears = step((1 - front.cue.ratio) * 1.3);
  }
  if (profile) {
    const { cue, shot } = profile;
    form.length = step(((cue.rect.w * shot.frame.aspect) / cue.rect.h - 1.4) * 1.2);
    // A silhouette alone cannot reliably identify a muzzle or tail.
    // Use the user's profile boxes, measured relative to the whole pet.
    const muzzleView = shot.muzzle ? profile : profiles.find((x) => x.shot.muzzle);
    if (muzzleView?.shot.muzzle)
      form.muzzle = step((muzzleView.shot.muzzle.w / muzzleView.cue.rect.w - 0.115) * 7);
    const tailView = shot.tail ? profile : profiles.find((x) => x.shot.tail);
    if (tailView?.shot.tail) {
      const { tail, frame } = tailView.shot;
      form.tail = step(
        (Math.hypot(tail.w * frame.aspect, tail.h) / tailView.cue.rect.h - 0.48) * 2,
      );
    }
  }
  if (top) form.width = step((top.cue.ratio - 0.52) * 2);
  const animal = shots.map((x) => x.shot.frame.animal).find((a) => a === 'Dog' || a === 'Cat');
  return {
    ...withSpecies(original, confirmedSpecies ?? animal ?? original.species),
    design,
    shape: profile && !profile.shot.legsHidden ? profile.cue.shape : original.shape,
    base: nearest(paint.coat),
    accent: nearest(paint.marks),
    // Keep a one-sided mark local. Classic would repeat the sampled
    // accent on the entire muzzle, socks, chest and underside.
    pattern: mask ? ('Mask' as const) : ('Solid' as const),
  };
}
