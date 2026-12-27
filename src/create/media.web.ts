import type { Frame } from './analyze';
export type Source = 'import' | 'photo' | 'video';
function preview(image: HTMLVideoElement | HTMLImageElement, w: number, h: number): Frame {
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round((w * 512) / Math.max(w, h)));
  canvas.height = Math.max(1, Math.round((h * 512) / Math.max(w, h)));
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
  ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
  const uri = canvas.toDataURL('image/jpeg', 0.82);
  canvas.width = canvas.height = 64;
  ctx.drawImage(image, 0, 0, 64, 64);
  const data = ctx.getImageData(0, 0, 64, 64).data;
  const pixels = [];
  for (let i = 0; i < data.length; i += 4)
    pixels.push(data[i] * 65536 + data[i + 1] * 256 + data[i + 2]);
  return { uri, pixels, aspect: w / h };
}
async function decode(file: File) {
  const url = URL.createObjectURL(file);
  const media = document.createElement('video');
  try {
    if (!file.type.startsWith('video/')) {
      const image = new Image();
      image.src = url;
      await image.decode();
      return [preview(image, image.naturalWidth, image.naturalHeight)];
    }
    const once = (event: string) =>
      new Promise<void>((resolve, reject) => {
        const failed = () => finish(false),
          success = () => finish(true);
        const timer = setTimeout(failed, 8000);
        function finish(ok: boolean) {
          clearTimeout(timer);
          media.removeEventListener('error', failed);
          media.removeEventListener(event, success);
          if (ok) resolve();
          else reject(new Error('Couldn’t read this video. Choose another local file.'));
        }
        media.addEventListener('error', failed);
        media.addEventListener(event, success);
      });
    media.muted = true;
    media.preload = 'auto';
    const ready = once('loadeddata');
    media.src = url;
    await ready;
    if (!Number.isFinite(media.duration) || media.duration <= 0 || media.duration > 10.1)
      throw new Error('Choose a video up to 10 seconds long.');
    const frames = [];
    for (let i = 0; i < 5; i++) {
      const seek = once('seeked');
      media.currentTime = (media.duration * (i + 0.5)) / 5;
      await seek;
      frames.push(preview(media, media.videoWidth, media.videoHeight));
    }
    return frames;
  } finally {
    media.removeAttribute('src');
    media.load();
    URL.revokeObjectURL(url);
  }
}
export async function pick(source: Source): Promise<Frame[]> {
  const input = document.createElement('input');
  input.type = 'file';
  input.accept =
    source === 'video' ? 'video/*' : source === 'photo' ? 'image/*' : 'image/*,video/*';
  if (source !== 'import') input.capture = 'environment';
  const file = await new Promise<File | undefined>((resolve) => {
    input.onchange = () => resolve(input.files?.[0]);
    input.oncancel = () => resolve(undefined);
    input.click();
  });
  if (!file) return [];
  try {
    return await decode(file);
  } catch (e) {
    if (e instanceof Error && e.message.startsWith('Choose a video')) throw e;
    throw new Error('Can’t read this file. Pick a local photo or a short video.');
  }
}
