import { requireOptionalNativeModule } from 'expo';
import { Paths } from 'expo-file-system';
import type { Frame } from './analyze';

export type Source = 'import' | 'photo' | 'video';
const moduleApi = requireOptionalNativeModule<{ pick: (source: Source) => Promise<Frame[]> }>(
  'FurMedia',
);
export async function pick(source: Source) {
  if (!moduleApi)
    throw new Error('Camera and import require the M3 native build. Manual setup is available.');
  if (Paths.availableDiskSpace < (source === 'video' ? 32 : 8) * 1024 * 1024)
    throw new Error('Free some device storage before adding media.');
  const frames = await moduleApi.pick(source);
  if (frames.some((f) => !f.uri || f.pixels?.length !== 4096))
    throw new Error('Couldn’t read this file. Choose a different view.');
  return frames;
}
