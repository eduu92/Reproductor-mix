import { useEffect, useRef, useState } from 'react';
import { planSync } from '../audio/sync';
import { transitionKey, type Track, type Transition, type TransitionType } from '../types';

const TYPES: { value: TransitionType; label: string }[] = [
  { value: 'fade', label: 'Suave / Fade' },
  { value: 'bass', label: 'Bass Swap' },
  { value: 'echo', label: 'Filtro Eco' },
];
const WINDOW = 30;
const WIDTH = 600;
const HEIGHT = 160;

function drawWave(ctx: CanvasRenderingContext2D, track: Track, from: number, at: number, color: string) {
  // Dibuja la pista desde el segundo `from`, colocada en el segundo `at` de la ventana
  ctx.fillStyle = color;
  for (let x = 0; x < WIDTH; x += 3) {
    const time = from + (x / WIDTH) * WINDOW - at;
    if (time < from || time >= track.duration) continue;
    const peak = track.peaks[Math.floor((time / track.duration) * track.peaks.length)] ?? 0;
    const h = Math.max(2, peak * HEIGHT * 0.9);
    ctx.fillRect(x, (HEIGHT - h) / 2, 2, h);
  }
}

interface Props {
  from: Track;
  to: Track;
  saved?: Transition;
  onSave: (t: Transition) => void;
  onClose: () => void;
}

export function TransitionModal({ from, to, saved, onSave, onClose }: Props) {
  const [seconds, setSeconds] = useState(Math.min(12, saved?.seconds ?? 8));
  const [type, setType] = useState<TransitionType>(saved?.type ?? (planSync(from.bpm, to.bpm).synced ? 'bass' : 'fade'));
  const canvas = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const ctx = canvas.current?.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, WIDTH, HEIGHT);
    const start = Math.max(0, from.duration - WINDOW);
    const entry = from.duration - seconds - start;
    drawWave(ctx, from, start, 0, 'rgba(34,197,94,0.8)');
    // La entrante empieza en su segundo 0, desplazada hasta el punto de entrada
    ctx.fillStyle = 'rgba(56,189,248,0.7)';
    for (let x = 0; x < WIDTH; x += 3) {
      const time = (x / WIDTH) * WINDOW - entry;
      if (time < 0 || time >= to.duration) continue;
      const h = Math.max(2, (to.peaks[Math.floor((time / to.duration) * to.peaks.length)] ?? 0) * HEIGHT * 0.9);
      ctx.fillRect(x, (HEIGHT - h) / 2, 2, h);
    }
    ctx.fillStyle = '#fff';
    ctx.fillRect((entry / WINDOW) * WIDTH, 0, 2, HEIGHT);
  }, [from, to, seconds]);

  const save = (mode: Transition['mode']) => {
    onSave({ key: transitionKey(from.id, to.id), mode, seconds, type });
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/80 p-3 sm:items-center" onClick={onClose}>
      <div role="dialog" aria-modal="true" className="w-full max-w-xl rounded-2xl bg-neutral-900 p-4" onClick={(e) => e.stopPropagation()}>
        <p className="truncate text-sm text-green-400">{from.title}</p>
        <p className="mb-3 truncate text-sm text-sky-400">→ {to.title}</p>
        <canvas ref={canvas} width={WIDTH} height={HEIGHT} className="w-full rounded-lg bg-black" />

        <label className="mt-4 block text-sm">
          La siguiente entra <b>{seconds} s</b> antes del final
          <input type="range" min={1} max={12} value={seconds} onChange={(e) => setSeconds(Number(e.target.value))} className="w-full accent-green-500" />
        </label>

        <div className="my-3 flex gap-2">
          {TYPES.map((t) => (
            <button key={t.value} type="button" onClick={() => setType(t.value)} className={`flex-1 rounded-full border px-2 py-2 text-xs ${type === t.value ? 'border-green-500 bg-green-500 text-black' : 'border-neutral-700'}`}>
              {t.label}
            </button>
          ))}
        </div>

        <div className="flex gap-2">
          <button type="button" onClick={() => save('auto')} className="flex-1 rounded-full border border-neutral-700 py-2 text-sm">Usar Auto-Mix</button>
          <button type="button" onClick={() => save('custom')} className="flex-1 rounded-full bg-white py-2 text-sm font-bold text-black">Guardar Custom</button>
        </div>
      </div>
    </div>
  );
}
