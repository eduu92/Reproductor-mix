// Sonidos sintetizados en el momento: no usan archivos
export type PadName = 'horn' | 'claps' | 'scratch' | 'kick' | 'laser' | 'roll';

export const PADS: { name: PadName; label: string }[] = [
  { name: 'horn', label: 'Bocina' },
  { name: 'claps', label: 'Aplausos' },
  { name: 'scratch', label: 'Scratch' },
  { name: 'kick', label: 'Bombo' },
  { name: 'laser', label: 'Láser' },
  { name: 'roll', label: 'Redoble' },
];

function envelope(ctx: AudioContext, out: AudioNode, at: number, length: number, level: number) {
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.0001, at);
  gain.gain.exponentialRampToValueAtTime(level, at + 0.01);
  gain.gain.exponentialRampToValueAtTime(0.0001, at + length);
  gain.connect(out);
  return gain;
}

function tone(ctx: AudioContext, out: AudioNode, type: OscillatorType, from: number, to: number, at: number, length: number, level: number) {
  const osc = ctx.createOscillator();
  osc.type = type;
  osc.frequency.setValueAtTime(from, at);
  osc.frequency.exponentialRampToValueAtTime(to, at + length);
  osc.connect(envelope(ctx, out, at, length, level));
  osc.start(at);
  osc.stop(at + length);
}

function noise(ctx: AudioContext, out: AudioNode, from: number, to: number, at: number, length: number, level: number) {
  const buffer = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * length), ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  const source = ctx.createBufferSource();
  const filter = ctx.createBiquadFilter();
  source.buffer = buffer;
  filter.type = 'bandpass';
  filter.Q.value = 2;
  filter.frequency.setValueAtTime(from, at);
  filter.frequency.exponentialRampToValueAtTime(to, at + length);
  source.connect(filter).connect(envelope(ctx, out, at, length, level));
  source.start(at);
}

export function playPad(ctx: AudioContext, out: AudioNode, name: PadName) {
  const now = ctx.currentTime;
  if (name === 'horn') {
    for (const start of [0, 0.18, 0.36]) {
      for (const hz of [370, 466, 554]) tone(ctx, out, 'sawtooth', hz, hz * 0.98, now + start, start === 0.36 ? 0.7 : 0.14, 0.12);
    }
  } else if (name === 'claps') {
    for (let i = 0; i < 40; i++) noise(ctx, out, 1500, 1200, now + Math.random() * 1.2, 0.06, 0.35);
  } else if (name === 'scratch') {
    [[600, 3000], [3000, 500], [800, 2500]].forEach(([a, b], i) => noise(ctx, out, a, b, now + i * 0.11, 0.11, 0.9));
  } else if (name === 'kick') {
    tone(ctx, out, 'sine', 160, 40, now, 0.35, 0.9);
  } else if (name === 'laser') {
    tone(ctx, out, 'square', 1800, 120, now, 0.4, 0.2);
  } else {
    for (let i = 0; i < 16; i++) noise(ctx, out, 2200, 1800, now + i * 0.06, 0.05, 0.15 + i * 0.03);
  }
}
