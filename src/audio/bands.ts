export const POINTS_PER_SECOND = 40;

export interface Bands {
  low: Float32Array;
  mid: Float32Array;
  high: Float32Array;
}

/** Onda separada en graves, medios y agudos para pintarla a colores. */
export function analyzeBands(buffer: AudioBuffer): Bands {
  const data = buffer.getChannelData(0);
  const block = Math.floor(buffer.sampleRate / POINTS_PER_SECOND);
  const size = Math.ceil(data.length / block);
  const bands = { low: new Float32Array(size), mid: new Float32Array(size), high: new Float32Array(size) };
  const coefficient = (hz: number) => 1 - Math.exp((-2 * Math.PI * hz) / buffer.sampleRate);
  const a = coefficient(200);
  const b = coefficient(3000);
  let slow = 0;
  let fast = 0;
  for (let i = 0; i < data.length; i++) {
    slow += a * (data[i] - slow);
    fast += b * (data[i] - fast);
    const k = (i / block) | 0;
    bands.low[k] = Math.max(bands.low[k], Math.abs(slow));
    bands.mid[k] = Math.max(bands.mid[k], Math.abs(fast - slow));
    bands.high[k] = Math.max(bands.high[k], Math.abs(data[i] - fast));
  }
  return bands;
}
