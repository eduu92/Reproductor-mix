import type { Track } from '../types';

// ---- Contraste ----
const SURFACE = 0.019; // luminancia de #262626, la superficie más clara de la app
const MIN_CONTRAST = 4.5;

function luminance(h: number, s: number, l: number): number {
  const a = s * Math.min(l, 1 - l);
  const channel = (n: number) => {
    const k = (n + h / 30) % 12;
    const c = l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1));
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * channel(0) + 0.7152 * channel(8) + 0.0722 * channel(4);
}

/** Color de acento con ese tono, aclarado hasta que el texto se lea sobre fondo oscuro. */
export function accentFor(hue: number): string {
  let light = 65;
  while (light < 90 && (luminance(hue, 0.8, light / 100) + 0.05) / (SURFACE + 0.05) < MIN_CONTRAST) light++;
  return `hsl(${hue} 80% ${light}%)`;
}

// ---- Gradiente sin carátula ----
const UNKNOWN = ['Artista desconocido', 'Álbum desconocido'];

/** Semilla por artista y álbum; sin esos datos usa el título para no repetir colores. */
export function coverSeed(track: Track | undefined): string {
  if (!track) return '';
  const known = [track.artist, track.album].filter((v) => v && !UNKNOWN.includes(v));
  return known.join('|') || track.title;
}

// ---- Caché en memoria ----
const cache = new WeakMap<Blob, number | null>();
const pending = new WeakMap<Blob, Promise<number | null>>();

export const cachedHue = (cover: Blob) => cache.get(cover);

/** Calcula el tono una sola vez por carátula. */
export function hueFromCover(cover: Blob, extract: (cover: Blob) => Promise<number | null>): Promise<number | null> {
  let job = pending.get(cover);
  if (!job) {
    job = extract(cover)
      .catch(() => null)
      .then((hue) => {
        cache.set(cover, hue);
        return hue;
      });
    pending.set(cover, job);
  }
  return job;
}
