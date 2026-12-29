import { test, expect } from '@playwright/test';
import {
  analyze,
  inspect,
  rank,
  suggest,
  sample,
  type Frame,
  type Album,
} from '../src/create/analyze';
import { newPet } from '../src/pets';
import { paint } from '../src/coat';
import { faceted, validDesign } from '../src/design';

const frame = (fn: (x: number, y: number) => number): Frame => ({
  uri: 'data:test',
  aspect: 1,
  pixels: Array.from({ length: 4096 }, (_, i) => fn(i % 64, Math.floor(i / 64))),
});
const white = 0xf9f9f9,
  tan = 0xc87856,
  dark = 0x482622;
const body = (patch: boolean) =>
  frame((x, y) =>
    x >= 6 && x < 58 && y >= 10 && y < 52
      ? patch && x >= 12 && x < 22 && y >= 28 && y < 38
        ? dark
        : tan
      : white,
  );

test('a face mask requires paired markings and respects manual swatches', () => {
  const shot = (paired: boolean) => ({
    faceOnly: true,
    frame: frame((x, y) =>
      (x - 32) ** 2 + (y - 32) ** 2 > 28 ** 2
        ? white
        : y >= 21 && y <= 35 && (x < 27 || (paired && x > 37))
          ? dark
          : tan,
    ),
  });
  const pet = newPet('mask');
  expect(suggest({ Front: shot(false) }, pet).pattern).toBe('Solid');
  const manual = suggest({ Front: { ...shot(true), coat: 'FEFEFE', marks: '231800' } }, pet);
  expect(manual.pattern).toBe('Mask');
  expect(manual.design.paint).toMatchObject({ coat: 'FEFEFE', marks: '231800', patches: [] });
  expect(validDesign({ ...manual.design, looseHair: 'yes' as never })).toBe(false);
});

test('local quality checks, crop recovery and sharp frame ranking without a classifier', () => {
  const empty = frame(() => 0x999999),
    night = frame(() => 0x050505);
  const soft = frame((x, y) => {
    const t = Math.round(210 - 100 * Math.exp(-((x - 32) ** 2 + (y - 32) ** 2) / 260));
    return t * 65793;
  });
  expect(inspect({ frame: night }).warning).toContain('light');
  expect(inspect({ frame: empty }).warning).toContain('No clear');
  expect(inspect({ frame: soft }).warning).toContain('blurry');
  const pair = frame((x, y) =>
    y > 8 && y < 55 && ((x > 3 && x < 26) || (x > 36 && x < 60)) ? tan : white,
  );
  expect(inspect({ frame: pair }).warning).toContain('one subject');
  expect(inspect({ frame: pair, crop: { x: 0, y: 0, w: 0.5, h: 1 } }).warning).toBe('');
  expect(inspect({ frame: { ...body(false), animal: 'None' } }).warning).toContain('No clear');
  expect(rank([night, empty, body(true), soft, pair])[0].index).toBe(2);
  expect(sample(body(true), { x: 0.25, y: 0.5 })).toBe('482622');
});

for (const animal of ['Dog', 'Cat'] as const)
  test(
    animal + ' • partial and detailed sets keep the reviewed side, back and manual corrections',
    () => {
      const pet = newPet('a');
      const Front = { frame: { ...body(false), animal }, faceOnly: true };
      const quick = suggest({ Front }, pet);
      expect(quick.species).toBe(animal);
      expect(quick.design.paint.patches).toEqual([]);
      expect(quick.design.paint.chest).toBeUndefined();
      const album: Album = {
        Front,
        Left: { frame: body(true), belly: 0.48 },
        Right: { frame: body(false), belly: 0.74 },
      };
      const partial = suggest(album, pet, 'Left');
      expect(partial.shape).toBe('Tall');
      expect(suggest(album, pet, 'Right').shape).toBe('Compact');
      expect(partial.design.paint.patches.map((p) => p.zone)).toEqual(['Left']);
      const full = suggest({ ...album, Top: { frame: body(true) } }, pet, 'Left');
      expect(full.design.paint.patches.map((p) => p.zone)).toEqual(['Left', 'Back']);
      expect(full.design.paint.patches[0].x).toBeCloseTo(0.212, 2);
      const fixed = analyze({ ...album.Left!, reverse: true, marks: '332211' }, 'Right');
      expect(fixed.patches[0].x).toBeCloseTo(0.788, 2);
      expect(fixed.patches[0].color).toBe('332211');
      expect(validDesign(full.design)).toBeTruthy();
      expect(JSON.stringify(full)).not.toContain('data:test');
      expect(pet.design).toBeUndefined();
    },
  );

test('correcting an incorrect species cue retains the original breed and fits', () => {
  const original = { ...newPet('a'), design: faceted(), breed: 'shih-tzu' };
  const album: Album = { Front: { frame: { ...body(true), animal: 'Cat' } } };
  expect(suggest(album, original).breed).toBeUndefined();
  const reviewed = suggest(album, original, 'Right', 'Dog');
  expect(reviewed.breed).toBe(original.breed);
  expect(reviewed.fits).toBe(original.fits);
  expect(reviewed.design.paint.patches).toHaveLength(1);
});

test('coat projection is single-sided, respects the spine and preserves accessory colors', () => {
  const pet = { ...newPet('x'), design: faceted() };
  const before = paint(pet);
  pet.design.paint.patches.push({
    zone: 'Left',
    rx: 0.23,
    ry: 0.17,
    x: 0.5,
    y: 0.5,
    color: '222222',
  });
  const left = paint(pet);
  const pixel = (x: number, y: number) => ((127 - y) * 256 + x) * 4;
  expect(left[pixel(223, 47)]).not.toBe(before[pixel(223, 47)]);
  expect(left[pixel(160, 47)]).toBe(before[pixel(160, 47)]);
  expect(left.slice(0, 32 * 256 * 4)).toEqual(before.slice(0, 32 * 256 * 4));
  pet.design.paint.patches[0].zone = 'Back';
  const back = paint(pet);
  expect(back[pixel(179, 94)]).not.toBe(before[pixel(179, 94)]);
  expect(back[pixel(179, 1)]).toBe(before[pixel(179, 1)]);
});

test('background blending on a mask boundary does not create extra patches', () => {
  const shot = body(true);
  const mask = shot.pixels.map((c) => (c === white ? 0 : 1));
  shot.pixels = shot.pixels.map((c, i) =>
    mask[i] && [10, 11, 50, 51].includes(Math.floor(i / 64)) ? 0xeed5c4 : c,
  );
  const result = analyze({ frame: { ...shot, mask } }, 'Left');
  expect(result.patches).toHaveLength(1);
  expect(result.patches[0].color).toBe('482622');
  expect(result.base).toBe('C87856');
});

test('review boxes inform the profile while hidden legs preserve the chosen height', () => {
  const pet = { ...newPet('k'), shape: 'Standard' as const };
  const view = {
    frame: body(true),
    legsHidden: true,
    tail: { x: 0.72, y: 0.08, w: 0.16, h: 0.5 },
    muzzle: { x: 0.05, y: 0.47, w: 0.17, h: 0.1 },
  };
  const result = suggest({ Left: view }, pet);
  expect(result.shape).toBe('Standard');
  expect(result.design.form.muzzle).toBeGreaterThan(0);
  expect(result.design.form.tail).toBeGreaterThan(0);
  const frameWithMask = {
    ...view.frame,
    mask: view.frame.pixels.map((c) => (c === white ? 0 : 1)),
  };
  expect(analyze({ frame: frameWithMask }, 'Left').patches).toEqual(result.design.paint.patches);
});
