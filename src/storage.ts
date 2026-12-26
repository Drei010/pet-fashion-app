import { Directory, File, Paths } from 'expo-file-system';
import { openDatabaseSync } from 'expo-sqlite';
import { libraryStore, setup, select, publish } from './library';

let database: ReturnType<typeof openDatabaseSync> | undefined;
function db() {
  if (!database) {
    const connection = openDatabaseSync('furbihis.db');
    connection.execSync(setup);
    database = connection;
  }
  return database;
}
const coats = new Directory(Paths.document, 'coats');
const file = (name: string) => new File(coats, name);
export const storage = libraryStore(
  {
    read: () => db().getFirstSync<{ snapshot: string }>(select)?.snapshot ?? null,
    write: (json) => {
      db().runSync(publish, json);
    },
  },
  {
    list: () => (coats.exists ? coats.list().map((f) => f.name) : []),
    free: () => Paths.availableDiskSpace,
    read: (name) => {
      const f = file(name);
      return f.exists ? f.bytesSync() : null;
    },
    write: (name, data) => {
      if (!coats.exists) coats.create({ idempotent: true });
      const tmp = file(name);
      tmp.create({ overwrite: true });
      tmp.writeSync(data);
    },
    move: (temp, name) => file(temp).moveSync(file(name), { overwrite: true }),
    remove: (name) => file(name).delete(),
  },
);
