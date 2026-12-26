/** Recorta un tramo con entrada y salida suaves y lo convierte a WAV de 16 bits. */
export function cutToWav(buffer: AudioBuffer, start: number, seconds: number): Blob {
  const rate = buffer.sampleRate;
  const channels = Math.min(2, buffer.numberOfChannels);
  const first = Math.floor(start * rate);
  const frames = Math.min(buffer.length - first, Math.floor(seconds * rate));
  const view = new DataView(new ArrayBuffer(44 + frames * channels * 2));
  const text = (at: number, value: string) => [...value].forEach((c, i) => view.setUint8(at + i, c.charCodeAt(0)));

  text(0, 'RIFF');
  view.setUint32(4, view.byteLength - 8, true);
  text(8, 'WAVEfmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, channels, true);
  view.setUint32(24, rate, true);
  view.setUint32(28, rate * channels * 2, true);
  view.setUint16(32, channels * 2, true);
  view.setUint16(34, 16, true);
  text(36, 'data');
  view.setUint32(40, frames * channels * 2, true);

  const fade = Math.min(rate / 2, frames / 2);
  for (let c = 0; c < channels; c++) {
    const data = buffer.getChannelData(c);
    for (let i = 0; i < frames; i++) {
      const gain = Math.min(1, i / fade, (frames - i) / fade);
      const sample = Math.max(-1, Math.min(1, data[first + i] * gain));
      view.setInt16(44 + (i * channels + c) * 2, sample * 0x7fff, true);
    }
  }
  return new Blob([view], { type: 'audio/wav' });
}
