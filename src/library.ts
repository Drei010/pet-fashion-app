import { paint, width, height } from './coat';
import { checkLibrary, coatFile, firstLibrary, parseLibrary, type Coat, type Library } from './pets';

export const setup =
  'CREATE TABLE IF NOT EXISTS library (id INTEGER PRIMARY KEY CHECK(id=1), snapshot TEXT NOT NULL)';
export const select = 'SELECT snapshot FROM library WHERE id=1';
export const publish = 'INSERT OR REPLACE INTO library (id,snapshot) VALUES (1,?)';

export type Metadata = { read: () => string | null; write: (json: string) => void };
export type Files = {
  list: () => string[];
  read: (name: string) => Uint8Array | null;
  free: () => number;
  write: (name: string, data: Uint8Array) => void;
  move: (temp: string, name: string) => void;
  remove: (name: string) => void;
};

const lowSpace = 'Couldn’t save. Free some device storage and try again.';
const cleanup = 'Saved. Reopen FurBihis to retry cleaning up unused files.';
function matches(a: Uint8Array | null, b: Uint8Array) {
  return a?.length === b.length && b.every((byte, i) => a[i] === byte);
}

// Single writer. An interruption can leave a temporary or unreferenced file,
// but a newly committed snapshot never depends on an unfinished write.
export function libraryStore(db: Metadata, files?: Files) {
  const verified = new Set<string>();
  function prune(names: Set<string>) {
    if (!files) return;
    for (const name of files.list()) {
      if (!names.has(name) && /^v\d+-[A-Za-z0-9-]+\.rgba(\.tmp)?$/.test(name)) {
        verified.delete(name);
        files.remove(name);
      }
    }
  }
  function persist(lib: Library, writeSnapshot: boolean) {
    const names = new Set(lib.pets.map(coatFile));
    try {
      if (files)
        for (const pet of lib.pets) {
          const name = coatFile(pet);
          if (verified.has(name)) continue;
          const bytes = paint(pet);
          let cached = null;
          try {
            cached = files.read(name);
          } catch {
            // An unreadable derived file can be replaced from its recipe.
          }
          if (!matches(cached, bytes)) {
            if (files.free() < bytes.length + 65536) throw new Error(lowSpace);
            const temp = name + '.tmp';
            files.write(temp, bytes);
            if (!matches(files.read(temp), bytes)) throw new Error('Incomplete texture');
            files.move(temp, name);
          }
          verified.add(name);
        }
      if (writeSnapshot) db.write(JSON.stringify(lib));
    } catch {
      // Recover space for retry even if moving a coat succeeded but publishing failed.
      if (files && writeSnapshot) {
        verified.clear();
        try {
          const raw = db.read();
          if (raw !== null) prune(new Set(parseLibrary(raw).pets.map(coatFile)));
        } catch {
          // Leave files alone if we cannot determine the committed references.
        }
      }
      throw new Error(lowSpace);
    }
    try {
      prune(names);
    } catch {
      return cleanup;
    }
    return '';
  }
  function open() {
    const json = db.read();
    const lib = json === null ? firstLibrary() : parseLibrary(json);
    // Clear abandoned writes first to recover space, including after a kill.
    verified.clear();
    try {
      prune(new Set(lib.pets.map(coatFile)));
    } catch {
      /* retry after save */
    }
    let warning = '';
    try {
      if (json === null || files) warning = persist(lib, json === null);
    } catch {
      warning = 'Storage is low. Coats can still be previewed. Free space and retry saving.';
    }
    return { lib, warning };
  }
  function texture(coat: Coat) {
    const name = coatFile(coat);
    if (files && verified.has(name)) {
      try {
        const bytes = files.read(name);
        if (bytes?.length === width * height * 4) return bytes;
      } catch {
        /* The template and palette can always restore the preview. */
      }
      verified.delete(name);
    }
    return paint(coat);
  }
  function save(lib: Library) {
    checkLibrary(lib);
    return persist(lib, true);
  }
  return { open, save, texture };
}
