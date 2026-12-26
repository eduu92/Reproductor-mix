import { coverSeed } from '../utils/color';
import { useEffect, useRef, useState, type PointerEvent } from 'react';
import { ChevronLeft, Play, Square } from 'lucide-react';
import { AudioEngine } from '../audio/AudioEngine';
import { analyzeBands, POINTS_PER_SECOND, type Bands } from '../audio/bands';
import { volumes } from '../audio/curves';
import { planSync } from '../audio/sync';
import { formatTime } from '../format';
import { useBack } from '../hooks/useBack';
import type { Player } from '../hooks/usePlayer';
import { transitionKey, type Track, type TransitionType } from '../types';
import { Cover } from './Cover';

const TYPES: { value: TransitionType; label: string }[] = [
  { value: 'fade', label: 'Fade' },
  { value: 'bass', label: 'Bass Swap' },
  { value: 'cut', label: 'Cortes' },
  { value: 'echo', label: 'Eco' },
];
const BARS = [2, 4, 8, 16, 32];
const WIDTH = 720;
const HEIGHT = 520;
const LANE = HEIGHT / 2;

const beatOf = (t: Track) => 60 / (t.bpm ?? 120);
const snap = (t: Track, time: number) => {
  const beat = beatOf(t);
  const first = t.beatOffset % beat;
  const last = Math.max(first, t.duration - beat);
  return Math.min(last, Math.max(first, first + Math.round((time - first) / beat) * beat));
};

function TrackCard({ track }: { track: Track }) {
  return (
    <div className="flex items-center gap-3 px-4 py-2">
      <Cover blob={track.cover} seed={coverSeed(track)} />
      <div className="min-w-0 flex-1">
        <p className="truncate font-medium">{track.title}</p>
        <p className="truncate text-sm text-neutral-500">{track.artist}</p>
      </div>
      <div className="text-right text-xs text-neutral-300">
        <p>{track.bpm ? `${Math.round(track.bpm)} bpm` : '-- bpm'}</p>
        <p>
          <span className={`mr-1 rounded px-1 font-bold text-black ${track.camelot?.endsWith('A') ? 'bg-sky-300' : 'bg-violet-300'}`}>{track.camelot ?? '--'}</span>
          {formatTime(track.duration)}
        </p>
      </div>
    </div>
  );
}

interface Props {
  from: Track;
  to: Track;
  player: Player;
  onClose: () => void;
}

export function TransitionEditor({ from, to, player, onClose }: Props) {
  const saved = player.transitions[transitionKey(from.id, to.id)];
  const rate = planSync(from.bpm, to.bpm).rate;
  const secondsOf = (bars: number) => bars * 4 * beatOf(from);
  const [bars, setBars] = useState(saved?.bars ?? 4);
  const [type, setType] = useState<TransitionType>(saved?.type ?? 'bass');
  const [outStart, setOutStart] = useState(() => snap(from, saved?.outStart ?? from.duration - secondsOf(saved?.bars ?? 4)));
  const [inStart, setInStart] = useState(() => saved?.inStart ?? snap(to, 0));
  const [audio, setAudio] = useState<{ from: AudioBuffer; to: AudioBuffer; fromBands: Bands; toBands: Bands } | null>(null);
  const [error, setError] = useState('');
  const [head, setHead] = useState<number | null>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const preview = useRef<{ engine: AudioEngine; timer: number } | null>(null);
  const drag = useRef<{ x: number; value: number; top: boolean } | null>(null);
  useBack(onClose);

  const length = Math.min(secondsOf(bars), from.duration - outStart);
  // Ventana visible: la mezcla con un pequeño margen a cada lado
  const margin = length * 0.18;
  const viewStart = outStart - margin;
  const span = length + margin * 2;

  const stop = () => {
    if (!preview.current) return;
    window.clearInterval(preview.current.timer);
    preview.current.engine.dispose();
    preview.current = null;
    setHead(null);
  };

  useEffect(() => {
    let cancelled = false;
    Promise.all([player.decodeTrack(from), player.decodeTrack(to)])
      .then(([a, b]) => {
        if (!cancelled) setAudio({ from: a, to: b, fromBands: analyzeBands(a), toBands: analyzeBands(b) });
      })
      .catch(() => setError('No se pudo leer una de las canciones.'));
    return () => {
      cancelled = true;
      stop();
    };
  }, [from.id, to.id]);

  const listen = async () => {
    if (preview.current) return stop();
    if (!audio) return;
    const engine = new AudioEngine();
    engine.setEq(player.settings.eq);
    engine.setNormalizer(player.settings.normalize);
    preview.current = { engine, timer: 0 };
    await player.pause();
    const begin = Math.max(0, outStart - 2 * 4 * beatOf(from));
    await engine.load(from, audio.from, begin);
    engine.startMix(to, audio.to, type, length, { out: outStart, in: inStart });
    const started = engine.ctx.currentTime;
    const end = outStart - begin + length + 3;
    if (preview.current?.engine !== engine) return;
    preview.current.timer = window.setInterval(() => {
      const elapsed = engine.ctx.currentTime - started;
      engine.tick();
      setHead(begin + elapsed);
      if (elapsed > end) stop();
    }, 50);
  };

  useEffect(() => {
    const ctx = canvas.current?.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, WIDTH, HEIGHT);
    const x = (time: number) => ((time - viewStart) / span) * WIDTH;

    // Zona de mezcla y rejilla de beats
    ctx.fillStyle = 'rgba(255,255,255,.06)';
    ctx.fillRect(x(outStart), 0, x(outStart + length) - x(outStart), HEIGHT);
    const step = beatOf(from) * (bars > 8 ? 4 : 1);
    ctx.fillStyle = 'rgba(255,255,255,.10)';
    for (let t = outStart - Math.ceil(margin / step) * step; t < viewStart + span; t += step) ctx.fillRect(x(t), 0, 1, HEIGHT);

    const wave = (bands: Bands, lane: number, timeAt: (window: number) => number) => {
      const middle = lane * LANE + LANE / 2;
      const layers = [
        { data: bands.low, color: '#2838c8', gain: 1.15 },
        { data: bands.mid, color: '#b86a28', gain: 1 },
        { data: bands.high, color: '#f4e4c8', gain: 0.8 },
      ];
      for (const { data, color, gain } of layers) {
        ctx.fillStyle = color;
        for (let px = 0; px < WIDTH; px += 2) {
          const index = Math.floor(timeAt(viewStart + (px / WIDTH) * span) * POINTS_PER_SECOND);
          if (index < 0 || index >= data.length) continue;
          const h = Math.min(1, data[index] * gain) * LANE * 0.75;
          ctx.fillRect(px, middle - h / 2, 2, h);
        }
      }
    };
    if (audio) {
      wave(audio.fromBands, 0, (t) => t);
      wave(audio.toBands, 1, (t) => (t < outStart ? -1 : inStart + (t - outStart) * rate));
    }

    // Curvas de volumen
    const beats = Math.max(2, Math.round(length / beatOf(from)));
    (['out', 'in'] as const).forEach((side, lane) => {
      ctx.strokeStyle = '#6fd3ff';
      ctx.lineWidth = 4;
      ctx.beginPath();
      for (let px = 0; px <= WIDTH; px++) {
        const p = (viewStart + (px / WIDTH) * span - outStart) / length;
        const v = p < 0 ? (side === 'out' ? 1 : 0) : p > 1 ? (side === 'out' ? 0 : 1) : volumes(type, p, beats)[side];
        const y = lane * LANE + 16 + (1 - v) * (LANE - 32);
        if (px === 0) ctx.moveTo(px, y);
        else ctx.lineTo(px, y);
      }
      ctx.stroke();
    });

    if (head !== null) {
      ctx.fillStyle = '#22e55c';
      ctx.fillRect(x(head), 0, 5, HEIGHT);
    }
  }, [audio, bars, type, outStart, inStart, head, rate, length, margin, span, viewStart, from]);

  // Arrastrar la onda: arriba mueve el punto de salida, abajo el inicio de la siguiente
  const onDown = (e: PointerEvent<HTMLCanvasElement>) => {
    stop();
    const box = e.currentTarget.getBoundingClientRect();
    const top = e.clientY - box.top < box.height / 2;
    drag.current = { x: e.clientX, value: top ? outStart : inStart, top };
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const onMove = (e: PointerEvent<HTMLCanvasElement>) => {
    const d = drag.current;
    if (!d) return;
    const delta = ((d.x - e.clientX) / e.currentTarget.getBoundingClientRect().width) * span;
    if (d.top) setOutStart(Math.min(snap(from, d.value + delta), from.duration - beatOf(from) * 4));
    else setInStart(snap(to, d.value + delta * rate));
  };

  const save = (mode: 'auto' | 'custom') => {
    player.saveTransition({ key: transitionKey(from.id, to.id), mode, type, bars, seconds: length, outStart, inStart });
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex flex-col overflow-y-auto bg-[#121212] pt-[env(safe-area-inset-top)] pb-[max(1rem,env(safe-area-inset-bottom))] text-white">
      <header className="flex items-center justify-between px-3 py-2">
        <button type="button" onClick={onClose} aria-label="Volver"><ChevronLeft size={28} /></button>
        <span className="text-sm font-bold">Transición</span>
        <button type="button" onClick={() => save('custom')} className="rounded-full bg-white px-4 py-1.5 text-sm font-bold text-black">Guardar</button>
      </header>

      <TrackCard track={from} />
      <div className="relative mx-3 my-2">
        <canvas ref={canvas} width={WIDTH} height={HEIGHT} onPointerDown={onDown} onPointerMove={onMove} onPointerUp={() => (drag.current = null)} onPointerCancel={() => (drag.current = null)} className="w-full touch-none rounded-2xl bg-neutral-900" />
        <button type="button" onClick={listen} disabled={!audio} aria-label="Escuchar mezcla" className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 rounded-xl bg-neutral-700/95 px-5 py-2.5 disabled:opacity-40">
          {head === null ? <Play size={20} fill="currentColor" /> : <Square size={20} fill="currentColor" />}
        </button>
      </div>
      <p className="text-center text-xs text-neutral-500">{error || (audio ? 'Desliza cada onda para elegir dónde se unen' : 'Preparando ondas…')}</p>

      <div className="my-2 flex justify-center">
        <select value={bars} onChange={(e) => { stop(); const next = Number(e.target.value); setBars(next); setOutStart(snap(from, Math.min(outStart, from.duration - secondsOf(next)))); }} aria-label="Duración en barras" className="rounded-full bg-neutral-800 px-4 py-2 text-sm">
          {BARS.map((n) => <option key={n} value={n}>{n} barras</option>)}
        </select>
      </div>
      <TrackCard track={to} />

      <div className="mt-auto flex justify-center gap-2 px-3 pt-3">
        {TYPES.map((t) => (
          <button key={t.value} type="button" onClick={() => { stop(); setType(t.value); }} className={`rounded-full px-4 py-2 text-sm ${type === t.value ? 'bg-emerald-400 font-bold text-black' : 'bg-neutral-800'}`}>{t.label}</button>
        ))}
      </div>
      <button type="button" onClick={() => save('auto')} className="mt-3 text-xs text-neutral-500 underline">Volver a Auto-Mix</button>
    </div>
  );
}
