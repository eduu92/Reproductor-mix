import { parseBlob, selectCover } from 'music-metadata';
import { analyze, guess } from 'web-audio-beat-detector';
import type { Track } from '../types';
import { detectCamelot } from './camelot';

const PEAKS = 600;

function extractPeaks(buffer: AudioBuffer): number[] {
  const data = buffer.getChannelData(0);
  const block = Math.max(1, Math.floor(data.length / PEAKS));
  const peaks = Array.from({ length: PEAKS }, (_, i) => {
    let max = 0;
    for (let j = i * block; j < Math.min((i + 1) * block, data.length); j += 8) {
      max = Math.max(max, Math.abs(data[j]));
    }
    return max;
  });
  const top = Math.max(...peaks) || 1;
  return peaks.map((p) => Math.round((p / top) * 100) / 100);
}

function measureEnergy(buffer: AudioBuffer): number {
  const data = buffer.getChannelData(0);
  let sum = 0;
  for (let i = 0; i < data.length; i += 64) sum += data[i] * data[i];
  return Math.sqrt(sum / Math.ceil(data.length / 64));
}

export async function analyzeTrack(id: string, name: string, blob: Blob): Promise<Track> {
  let title = name.replace(/\.[^.]+$/, '');
  let artist = 'Artista desconocido';
  let cover: Blob | undefined;
  let album = 'Álbum desconocido';
  try {
    const { common } = await parseBlob(blob);
    title = common.title || title;
    artist = common.artist || artist;
    album = common.album || album;
    const picture = selectCover(common.picture);
    if (picture) cover = new Blob([new Uint8Array(picture.data)], { type: picture.format });
  } catch {
    // Sin etiquetas legibles: se usa el nombre del archivo
  }

  const decoder = new OfflineAudioContext(1, 1, 44100);
  const buffer = await decoder.decodeAudioData(await blob.arrayBuffer());

  let bpm: number | null = null;
  let beatOffset = 0;
  try {
    // analyze() da el tempo con decimales; guess() da el primer beat
    bpm = await analyze(buffer);
    beatOffset = (await guess(buffer)).offset;
  } catch {
    // Pistas sin ritmo claro quedan sin BPM
  }

  return {
    id,
    title,
    artist,
    cover,
    album,
    energy: measureEnergy(buffer),
    addedAt: Date.now(),
    plays: 0,
    bpm,
    beatOffset,
    duration: buffer.duration,
    camelot: detectCamelot(buffer),
    peaks: extractPeaks(buffer),
  };
}
