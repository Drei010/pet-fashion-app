import { Vector2 } from 'three';
import { breeds, type Breed } from '../breeds/catalog';
import type { Pet } from '../pets';
import { inspect, type Shot } from './analyze';
import { outline, type Outline, type Viewpoint } from './outline';

export type BreedIndex = Record<string, Record<Viewpoint, Outline[]>>;
type Match = Breed & { looseHair?: boolean };
export type Suggestions = {
  choices: Match[];
  keepShape: boolean;
  review: boolean;
};

// Each pair records the two ends of a contour slice. Omit unavailable cues
// from both the distance and its denominator.
function distance(photo: Outline, model: Outline, hidden: boolean) {
  let sum = 0,
    weight = 0;
  function add(value: number, importance: number) {
    sum += value * importance;
    weight += importance;
  }
  const a = new Vector2(),
    b = new Vector2();
  function compare(p: number[], m: number[]) {
    let total = 0,
      count = 0;
    for (let i = 0; i < p.length; i += 2) {
      if (p[i] === -1 || m[i] === -1) continue;
      // A cropped profile has no reliable ground line. Compare just its upper
      // edge in units of body width, independent of how much leg is visible.
      total += hidden
        ? Math.abs(p[i] / photo.ratio - m[i] / model.ratio)
        : a.fromArray(p, i).distanceTo(b.fromArray(m, i)) / 100;
      count++;
    }
    if (count) add(total / count, 3);
  }
  compare(photo.columns, model.columns);
  if (!hidden) {
    compare(photo.rows, model.rows);
    add(Math.abs(Math.log(photo.ratio / model.ratio)), 2);
    if (photo.fill !== undefined && model.fill !== undefined)
      add(Math.abs(photo.fill - model.fill) / 1000, 1);
    if (photo.leg !== undefined && model.leg !== undefined)
      add(Math.abs(Math.log((100 + photo.leg) / (100 + model.leg))), 1);
  }
  for (const key of ['ear', 'muzzle'] as const) {
    if (photo[key] !== undefined && model[key] !== undefined)
      add(Math.abs(photo[key] - model[key]) / 100, 2);
  }
  return weight ? sum / weight : Infinity;
}

export function matchBreeds(
  shot: Shot,
  view: Viewpoint,
  species: Pet['species'],
  index: BreedIndex,
  analysis = inspect(shot),
): Match[] {
  const { rect, region, single } = analysis;
  const { aspect } = shot.frame;
  if (!single || !Number.isFinite(aspect) || aspect <= 0) return [];
  const photo = outline(region, rect, aspect, view, shot);
  if (!photo.ratio) return [];
  // Either side can face the camera in a three-quarter shot. Only mirror
  // the comparison, never the original pixels or the user's markings.
  const flipped =
    view === 'Three-quarter' ? outline(region, rect, aspect, view, { reverse: true }) : undefined;
  const scores = [];
  for (const breed of breeds) {
    if (breed.species !== species) continue;
    let score = Infinity;
    let choice: Match = breed;
    for (const model of index[breed.id]?.[view] ?? []) {
      const d = Math.min(
        distance(photo, model, !!shot.legsHidden),
        flipped ? distance(flipped, model, false) : Infinity,
      );
      if (d < score) {
        score = d;
        choice = model.looseHair ? { ...breed, looseHair: true } : breed;
      }
    }
    if (Number.isFinite(score)) scores.push({ breed: choice, score });
  }
  return scores
    .sort((a, b) => a.score - b.score)
    .slice(0, 3)
    .map((s) => s.breed);
}
