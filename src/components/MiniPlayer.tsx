import { coverSeed } from '../utils/color';
import { Pause, Play, SkipForward } from 'lucide-react';
import type { Player } from '../hooks/usePlayer';
import { Cover } from './Cover';

export function MiniPlayer({ player, onExpand }: { player: Player; onExpand: () => void }) {
  const { state, tracks, toggle, skip } = player;
  const track = tracks.find((t) => t.id === state.currentId);
  if (!track) return null;
  return (
    <div className="mx-2 mb-1 overflow-hidden rounded-2xl border border-white/10 bg-neutral-900/90 shadow-2xl backdrop-blur-xl">
      <div className="flex items-center gap-3 p-2">
        <button type="button" onClick={onExpand} aria-label="Abrir reproductor" className="flex min-w-0 flex-1 items-center gap-3 text-left">
          <Cover blob={track.cover} seed={coverSeed(track)} className="size-11 rounded-xl" />
          <span className="min-w-0 flex-1">
            <span className="block truncate text-sm font-semibold">{track.title}</span>
            <span className={`block truncate text-xs ${state.mixing ? 'animate-pulse text-[var(--accent)]' : 'text-neutral-400'}`}>
              {state.mixing ? 'Mezclando…' : track.artist}
            </span>
          </span>
        </button>
        <button type="button" aria-label={state.playing ? 'Pausar' : 'Reproducir'} onClick={toggle} className="p-2">
          {state.playing ? <Pause fill="currentColor" /> : <Play fill="currentColor" />}
        </button>
        <button type="button" aria-label="Siguiente" onClick={() => skip(1)} className="p-2">
          <SkipForward fill="currentColor" />
        </button>
      </div>
      <div className="h-0.5 bg-white/10">
        <div className="h-full bg-[var(--accent)]" style={{ width: `${(state.position / track.duration) * 100}%` }} />
      </div>
    </div>
  );
}
