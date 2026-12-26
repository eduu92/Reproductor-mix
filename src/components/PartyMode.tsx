import { coverSeed } from '../utils/color';
import { useEffect, useRef } from 'react';
import { X } from 'lucide-react';
import { useAwake } from '../hooks/useAwake';
import { useBack } from '../hooks/useBack';
import type { Player } from '../hooks/usePlayer';
import { Cover } from './Cover';

export function PartyMode({ player, hue, onClose }: { player: Player; hue: number; onClose: () => void }) {
  useAwake();
  useBack(onClose);
  const lights = useRef<HTMLDivElement>(null);
  const art = useRef<HTMLDivElement>(null);
  const track = player.tracks.find((t) => t.id === player.state.currentId);

  useEffect(() => {
    let frame = 0;
    let level = 0;
    const data = new Uint8Array(128);
    const draw = (time: number) => {
      frame = requestAnimationFrame(draw);
      player.getAnalyser()?.getByteFrequencyData(data);
      const bass = (data[0] + data[1] + data[2] + data[3]) / 1020;
      // Cambios suaves para que las luces no parpadeen de golpe
      level += (bass - level) * 0.15;
      const turn = (hue + time / 60) % 360;
      if (lights.current) {
        lights.current.style.background = `radial-gradient(circle at 20% 25%, hsl(${turn} 90% 55% / ${0.25 + level * 0.6}), transparent 55%), radial-gradient(circle at 80% 70%, hsl(${(turn + 140) % 360} 90% 55% / ${0.25 + level * 0.6}), transparent 55%)`;
      }
      if (art.current) art.current.style.transform = `scale(${1 + level * 0.08})`;
    };
    frame = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(frame);
  }, [hue, player.getAnalyser]);

  return (
    <div className="fixed inset-0 z-50 flex flex-col items-center justify-center gap-6 bg-black p-8 text-center text-white">
      <div ref={lights} className="absolute inset-0" />
      <button type="button" onClick={onClose} aria-label="Salir" className="absolute top-[max(1rem,env(safe-area-inset-top))] right-4 rounded-full bg-black/50 p-3"><X /></button>
      <div ref={art} className="relative w-full max-w-xs">
        <Cover blob={track?.cover} seed={coverSeed(track)} className="aspect-square w-full rounded-3xl shadow-2xl" />
      </div>
      <div className="relative w-full">
        <p className="truncate text-3xl font-extrabold">{track?.title ?? 'Reproduce una canción'}</p>
        <p className="truncate text-white/60">{track?.artist}</p>
      </div>
    </div>
  );
}
