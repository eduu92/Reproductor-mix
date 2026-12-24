import type { Track } from '../types';
import { camelotDistance } from './camelot';
import { bpmDistance } from './sync';

const cost = (a: Track, b: Track) =>
  bpmDistance(a.bpm, b.bpm) * 40 + camelotDistance(a.camelot, b.camelot);

/** Encadena siempre la canción más compatible con la anterior. */
export function smartSort(tracks: Track[], startId: string | null): Track[] {
  if (tracks.length < 3) return tracks;
  const rest = [...tracks];
  const first = Math.max(0, rest.findIndex((t) => t.id === startId));
  const result = rest.splice(first, 1);
  while (rest.length) {
    const last = result[result.length - 1];
    let best = 0;
    for (let i = 1; i < rest.length; i++) {
      if (cost(last, rest[i]) < cost(last, rest[best])) best = i;
    }
    result.push(...rest.splice(best, 1));
  }
  return result;
}
