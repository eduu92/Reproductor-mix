import { cutToWav } from './wav';

export const STEMS = ['vocals', 'drums', 'bass', 'other'] as const;
export type StemName = (typeof STEMS)[number];
export type StemFiles = Record<StemName, Blob>;

export const STEM_CHANNELS = STEMS.length * 2;
const RATE = 32000; // reduce la memoria en el celular

/**
 * Une las 4 pistas en un solo buffer de 8 canales. Al sonar con una sola fuente
 * es imposible que se desfasen con pausa, salto, velocidad o loop.
 */
export async function combineStems(files: StemFiles): Promise<AudioBuffer> {
  const decoder = new OfflineAudioContext(2, 1, RATE);
  let combined: AudioBuffer | null = null;
  // De una en una para no tener todas decodificadas a la vez
  for (const [index, name] of STEMS.entries()) {
    const stem = await decoder.decodeAudioData(await files[name].arrayBuffer());
    combined ??= new AudioBuffer({ numberOfChannels: STEM_CHANNELS, length: stem.length, sampleRate: RATE });
    for (let side = 0; side < 2; side++) {
      const data = stem.getChannelData(Math.min(side, stem.numberOfChannels - 1));
      combined.getChannelData(index * 2 + side).set(data.subarray(0, combined.length));
    }
  }
  return combined as AudioBuffer;
}

/** Mezcla las pistas con los volúmenes elegidos y devuelve un WAV estéreo. */
export function renderMix(buffer: AudioBuffer, gains: number[]): Blob {
  const mix = new AudioBuffer({ numberOfChannels: 2, length: buffer.length, sampleRate: buffer.sampleRate });
  for (let side = 0; side < 2; side++) {
    const out = mix.getChannelData(side);
    gains.forEach((gain, stem) => {
      const data = buffer.getChannelData(stem * 2 + side);
      for (let i = 0; i < out.length; i++) out[i] += data[i] * gain;
    });
  }
  return cutToWav(mix, 0, mix.duration);
}
