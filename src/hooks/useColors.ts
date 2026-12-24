import { useEffect, useState } from 'react';
import type { Track } from '../types';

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

/** Tono dominante de la carátula (ignora grises); sin carátula usa el título. */
export function useHue(track: Track | undefined): number {
  const [hue, setHue] = useState(150);

  useEffect(() => {
    if (!track) return;
    let cancelled = false;
    setHue(hueOf(track.title));
    if (track.cover) {
      void createImageBitmap(track.cover).then((image) => {
        const canvas = document.createElement('canvas');
        canvas.width = canvas.height = 24;
        const ctx = canvas.getContext('2d');
        if (!ctx || cancelled) return;
        ctx.drawImage(image, 0, 0, 24, 24);
        const { data } = ctx.getImageData(0, 0, 24, 24);
        const buckets = new Array<number>(36).fill(0);
        for (let i = 0; i < data.length; i += 4) {
          const [r, g, b] = [data[i], data[i + 1], data[i + 2]];
          const saturation = Math.max(r, g, b) - Math.min(r, g, b);
          if (saturation > 30) buckets[Math.floor(rgbToHue(r, g, b) / 10) % 36] += saturation;
        }
        const top = Math.max(...buckets);
        if (top) setHue(buckets.indexOf(top) * 10 + 5);
      });
    }
    return () => {
      cancelled = true;
    };
  }, [track?.id, track?.cover]);

  return hue;
}
