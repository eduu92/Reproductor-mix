import { useEffect, useState } from 'react';
import type { Track } from '../types';
import { cachedHue, coverSeed, hueFromCover } from '../utils/color';

export function hueOf(text: string): number {
  let hash = 0;
  for (const char of text) hash = (hash * 31 + char.charCodeAt(0)) % 360;
  return hash;
}

function rgbToHue(r: number, g: number, b: number): number {
  const max = Math.max(r, g, b);
  const d = max - Math.min(r, g, b);
  if (!d) return 0;
  const h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return Math.round((h * 60 + 360) % 360);
}

async function extractHue(cover: Blob): Promise<number | null> {
  const image = await createImageBitmap(cover);
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 24;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  ctx.drawImage(image, 0, 0, 24, 24);
  image.close();
  const { data } = ctx.getImageData(0, 0, 24, 24);
  const buckets = new Array<number>(36).fill(0);
  for (let i = 0; i < data.length; i += 4) {
    const [r, g, b] = [data[i], data[i + 1], data[i + 2]];
    const saturation = Math.max(r, g, b) - Math.min(r, g, b);
    if (saturation > 30) buckets[Math.floor(rgbToHue(r, g, b) / 10) % 36] += saturation;
  }
  const top = Math.max(...buckets);
  return top ? buckets.indexOf(top) * 10 + 5 : null;
}

/** Tono dominante de la carátula (ignora grises); sin carátula usa artista y álbum. */
export function useHue(track: Track | undefined): number {
  const [hue, setHue] = useState(150);

  useEffect(() => {
    if (!track) return;
    let cancelled = false;
    const cover = track.cover;
    const known = cover ? cachedHue(cover) : null;
    setHue(known ?? hueOf(coverSeed(track)));
    if (cover && known === undefined) {
      void hueFromCover(cover, extractHue).then((found) => {
        if (!cancelled && found !== null) setHue(found);
      });
    }
    return () => {
      cancelled = true;
    };
  }, [track?.id, track?.cover]);

  return hue;
}
