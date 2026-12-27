import { faceted } from '../src/design';
import { DatabaseSync } from 'node:sqlite';
import { expect, test } from '@playwright/test';
import { libraryStore, setup, select, publish, type Files } from '../src/library';
import {
  newPet,
  keep,
  remove,
  parseLibrary,
  coatFile,
  fitKey,
  baseFit,
  type Pet,
} from '../src/pets';
import { paint } from '../src/coat';

function setupStore() {
  const db = new DatabaseSync(':memory:');
  db.exec(setup);
  const meta = {
    read: () => (db.prepare(select).get()?.snapshot as string) ?? null,
    write: (json: string) => db.prepare(publish).run(json),
  };
  const disk = new Map<string, Uint8Array>();
  const files: Files = {
    list: () => [...disk.keys()],
    free: () => 1e7,
    read: (name) => disk.get(name) ?? null,
    write: (name, data) => disk.set(name, data),
    move: (temp, name) => {
      disk.set(name, disk.get(temp)!);
      disk.delete(temp);
    },
    remove: (name) => disk.delete(name),
  };
  const start = () => libraryStore(meta, files);
  const store = start(),
    initial = store.open().lib;
  const cat: Pet = {
    ...newPet('cat'),
    name: 'Bao',
    species: 'Cat',
    pattern: 'Tabby',
    base: 'Ink',
    outfit: { Hats: 'Hat' },
  };
  return { db, meta, disk, files, start, store, initial, cat };
}

test('SQLite persists model-specific fits and removes only unreferenced textures', () => {
  const { start, initial, cat, store, disk } = setupStore();
  const key = fitKey(cat, 'Hats');
  cat.fits[key] = { ...baseFit, y: 8, rx: -10, scale: 120 };
  expect(fitKey({ ...cat, shape: 'Tall' }, 'Hats')).not.toBe(key);
  expect(fitKey({ ...cat, outfit: { Hats: 'Crown' } }, 'Hats')).not.toBe(key);
  const next = keep(keep(initial, cat), { ...cat, id: 'kitten' });
  store.save(next);
  expect(start().open().lib).toEqual(next);
  expect(disk.size).toBe(2);
  store.save(remove(next, cat.id));
  expect(disk.size).toBe(2);
  store.save(initial);
  expect(disk.size).toBe(1);
  store.save(remove(initial, 'mochi'));
  expect(disk.size).toBe(0);
  expect(start().open().lib.pets).toEqual([]);
});

test('an incomplete file, a failed move and a rolled-back SQLite commit leave the old pet intact', () => {
  const { db, files, initial, cat, store, start, disk } = setupStore();
  const next = keep(initial, cat);
  const write = files.write,
    move = files.move;
  files.write = (name, data) => write(name, data.slice(1));
  expect(() => store.save(next)).toThrow();
  expect(start().open().lib).toEqual(initial);
  expect(disk.size).toBe(1);
  files.write = write;
  files.move = () => {
    throw new Error('interrupted');
  };
  expect(() => store.save(next)).toThrow();
  expect(start().open().lib).toEqual(initial);
  files.move = move;
  db.exec('BEGIN');
  store.save(next);
  db.exec('ROLLBACK');
  expect(disk.size).toBe(2);
  expect(start().open().lib).toEqual(initial);
  expect(disk.size).toBe(1);
});

test('missing and damaged coats repair offline, low space preserves the saved pet', () => {
  const { files, initial, cat, store, start, disk } = setupStore();
  const pet = initial.pets[0],
    name = coatFile(pet);
  disk.delete(name);
  files.free = () => 0;
  const low = start();
  expect(low.open().warning).toContain('Storage');
  expect(Buffer.from(low.texture(pet)).equals(Buffer.from(paint(pet)))).toBe(true);
  expect(() => store.save(keep(initial, cat))).toThrow(/storage/);
  files.free = () => 1e7;
  expect(start().open().lib).toEqual(initial);
  expect(disk.get(name)?.byteLength).toBe(paint(pet).byteLength);
  disk.get(name)!.fill(0);
  expect(start().open().warning).toBe('');
  expect(Buffer.from(disk.get(name)!).equals(Buffer.from(paint(pet)))).toBe(true);
});

test('a corrupted or newer snapshot never resets the library or deletes files', () => {
  const { meta, start, disk } = setupStore();
  for (const invalid of [
    '{',
    '{"version":2,"pets":[],"active":null}',
    '{"version":1,"pets":[{}]}',
  ]) {
    meta.write(invalid);
    expect(() => start().open()).toThrow();
    expect(meta.read()).toBe(invalid);
    expect(disk.size).toBe(1);
  }
});

test('v2 recipe survives repair, rollback and cleanup alongside an M2 pet', () => {
  const { start, initial, cat, store, disk, files } = setupStore();
  const design = faceted();
  design.form.head = 0.5;
  design.paint.patches.push({ zone: 'Right', x: 0.3, y: 0.4, rx: 0.15, ry: 0.25, color: '125482' });
  const next = { ...cat, design };
  const key = fitKey(next, 'Hats');
  expect(key).not.toBe(fitKey(cat, 'Hats'));
  next.fits = { [key]: { ...baseFit, x: 7 } };
  const lib = keep(initial, next),
    file = coatFile(next);
  store.save(lib);
  expect(file).not.toBe(coatFile(cat));
  disk.delete(file);
  expect(start().open().lib).toEqual(lib);
  expect(disk.get(file)).toEqual(paint(next));
  const edited = { ...next, design: { ...design, paint: { ...design.paint, patches: [] } } };
  expect(coatFile(edited)).not.toBe(file);
  files.free = () => 0;
  expect(() => store.save(keep(lib, edited))).toThrow(/storage/);
  expect(start().open().lib).toEqual(lib);
  expect(() =>
    parseLibrary(
      JSON.stringify(
        keep(lib, { ...next, design: { ...design, form: { ...design.form, ears: 7 } } }),
      ),
    ),
  ).toThrow();
  store.save(initial);
  expect([...disk.keys()]).toEqual([coatFile(initial.pets[0])]);
});
