import { hueOf } from '../hooks/useColors';
import type { Track } from '../types';
import { coverSeed } from './color';

const SIZE = 256;
const cache = new Map<string, { cover?: Blob; data: string }>();

/** Carátula pequeña en base64 para la notificación; sin carátula, el degradado de la app. */
export async function notificationArt(track: Track): Promise<string> {
  const saved = cache.get(track.id);
  if (saved && saved.cover === track.cover) return saved.data;

  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = SIZE;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';
  const hue = hueOf(coverSeed(track));
  const gradient = ctx.createLinearGradient(0, 0, SIZE, SIZE);
  gradient.addColorStop(0, `hsl(${hue}, 70%, 55%)`);
  gradient.addColorStop(1, `hsl(${(hue + 60) % 360}, 65%, 22%)`);
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, SIZE, SIZE);

  if (track.cover) {
    try {
      const image = await createImageBitmap(track.cover);
      // Recorte cuadrado centrado
      const side = Math.min(image.width, image.height);
      ctx.drawImage(image, (image.width - side) / 2, (image.height - side) / 2, side, side, 0, 0, SIZE, SIZE);
      image.close();
    } catch {
      // Imagen dañada: se queda el degradado
    }
  }

  const data = canvas.toDataURL('image/jpeg', 0.85).split(',')[1] ?? '';
  cache.set(track.id, { cover: track.cover, data });
  return data;
}
