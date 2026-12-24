// Perfiles de Krumhansl-Schmuckler
const MAJOR = [6.35, 2.23, 3.48, 2.33, 4.38, 4.09, 2.52, 5.19, 2.39, 3.66, 2.29, 2.88];
const MINOR = [6.33, 2.68, 3.52, 5.38, 2.6, 3.53, 2.54, 4.75, 3.98, 2.69, 3.34, 3.17];
const SIZE = 4096;

export function toCamelot(tonic: number, minor: boolean): string {
  const major = minor ? (tonic + 3) % 12 : tonic;
  return `${((major * 7 + 7) % 12) + 1}${minor ? 'A' : 'B'}`;
}

function fft(re: Float64Array, im: Float64Array) {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) {
      [re[i], re[j]] = [re[j], re[i]];
      [im[i], im[j]] = [im[j], im[i]];
    }
  }
  for (let len = 2; len <= n; len <<= 1) {
    const angle = (-2 * Math.PI) / len;
    for (let start = 0; start < n; start += len) {
      for (let k = 0; k < len / 2; k++) {
        const cos = Math.cos(angle * k);
        const sin = Math.sin(angle * k);
        const a = start + k;
        const b = a + len / 2;
        const r = re[b] * cos - im[b] * sin;
        const i = re[b] * sin + im[b] * cos;
        re[b] = re[a] - r;
        im[b] = im[a] - i;
        re[a] += r;
        im[a] += i;
      }
    }
  }
}

const mean = (v: number[]) => v.reduce((s, x) => s + x, 0) / v.length;

function correlation(a: number[], b: number[]): number {
  const ma = mean(a);
  const mb = mean(b);
  let num = 0;
  let da = 0;
  let db = 0;
  for (let i = 0; i < a.length; i++) {
    num += (a[i] - ma) * (b[i] - mb);
    da += (a[i] - ma) ** 2;
    db += (b[i] - mb) ** 2;
  }
  return num / Math.sqrt(da * db || 1);
}

/** Estimación ligera de tonalidad a partir del cromagrama (máximo 90 s centrales). */
export function detectCamelot(buffer: AudioBuffer): string | null {
  const data = buffer.getChannelData(0);
  const step = Math.max(1, Math.round(buffer.sampleRate / 11025));
  const rate = buffer.sampleRate / step;
  const total = Math.floor(data.length / step);
  const length = Math.min(total, Math.floor(rate * 90));
  const start = Math.floor((total - length) / 2);
  const chroma = new Array<number>(12).fill(0);
  const re = new Float64Array(SIZE);
  const im = new Float64Array(SIZE);

  for (let frame = start; frame + SIZE <= start + length; frame += SIZE) {
    for (let i = 0; i < SIZE; i++) {
      let sum = 0;
      for (let s = 0; s < step; s++) sum += data[(frame + i) * step + s];
      re[i] = (sum / step) * (0.5 - 0.5 * Math.cos((2 * Math.PI * i) / (SIZE - 1)));
      im[i] = 0;
    }
    fft(re, im);
    for (let bin = 1; bin < SIZE / 2; bin++) {
      const freq = (bin * rate) / SIZE;
      if (freq < 65 || freq > 2000) continue;
      const pitch = (((Math.round(12 * Math.log2(freq / 440)) + 69) % 12) + 12) % 12;
      chroma[pitch] += Math.hypot(re[bin], im[bin]);
    }
  }
  if (chroma.every((v) => v === 0)) return null;

  let best = { score: -Infinity, tonic: 0, minor: false };
  for (let tonic = 0; tonic < 12; tonic++) {
    const rotated = chroma.map((_, i) => chroma[(i + tonic) % 12]);
    for (const minor of [false, true]) {
      const score = correlation(rotated, minor ? MINOR : MAJOR);
      if (score > best.score) best = { score, tonic, minor };
    }
  }
  return toCamelot(best.tonic, best.minor);
}

/** 0 = misma clave; 1 = compatible (±1 o cambio A/B); más = peor. */
export function camelotDistance(a: string | null, b: string | null): number {
  if (!a || !b) return 3;
  const diff = Math.abs(parseInt(a, 10) - parseInt(b, 10));
  const steps = Math.min(diff, 12 - diff);
  return steps + (a.slice(-1) === b.slice(-1) ? 0 : 1);
}
