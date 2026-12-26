import { libraryStore } from './library';

// Browser harness regenerates coats from the same palette and UV recipe.
const key = 'furbihis-library';
export const storage = libraryStore({
  read: () => localStorage.getItem(key),
  write: (json) => localStorage.setItem(key, json),
});
