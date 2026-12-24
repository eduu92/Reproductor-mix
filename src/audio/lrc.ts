export interface LyricLine {
  time: number;
  text: string;
}

export function parseLrc(source: string): LyricLine[] {
  const lines: LyricLine[] = [];
  for (const row of source.split(/\r?\n/)) {
    const stamps = [...row.matchAll(/\[(\d+):(\d+(?:\.\d+)?)\]/g)];
    const text = row.replace(/\[[^\]]*\]/g, '').trim();
    for (const [, min, sec] of stamps) lines.push({ time: Number(min) * 60 + Number(sec), text });
  }
  return lines.sort((a, b) => a.time - b.time);
}
