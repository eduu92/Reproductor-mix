import { Pause, Play, Shuffle, SkipBack, SkipForward } from 'lucide-react';
import type { Player } from '../hooks/usePlayer';
import { Cover } from './Cover';

import { formatTime as time } from '../format';

export function PlayerBar({ player, onExpand }: { player: Player; onExpand: () => void }) {
  const { state, tracks, toggle, skip, seek, setFader, mixNow } = player;
  const track = tracks.find((t) => t.id === state.currentId);
  if (!track) return null;

  return (
    <footer className="fixed inset-x-0 bottom-0 z-10 border-t border-neutral-800 bg-neutral-950 px-4 pt-2 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
      <div className="mx-auto max-w-3xl">
        {state.mixing && (
          <label className="flex items-center gap-2 text-xs text-green-400">
            <span className="animate-pulse">● Mezclando</span>
            A
            <input type="range" min={0} max={1} step={0.01} value={state.fader} onChange={(e) => setFader(Number(e.target.value))} aria-label="Crossfader" className="flex-1 accent-green-500" />
            B
          </label>
        )}
        <div className="flex items-center gap-3">
          <button type="button" onClick={onExpand} aria-label="Abrir reproductor" className="flex min-w-0 flex-1 items-center gap-3 text-left">
            <Cover blob={track.cover} />
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-medium">{track.title}</span>
              <span className="block truncate text-xs text-neutral-400">{track.artist}</span>
            </span>
          </button>
          <button type="button" aria-label="Anterior" onClick={() => skip(-1)}><SkipBack size={20} /></button>
          <button type="button" aria-label={state.playing ? 'Pausar' : 'Reproducir'} onClick={toggle} className="rounded-full bg-white p-2 text-black">
            {state.playing ? <Pause size={20} /> : <Play size={20} />}
          </button>
          <button type="button" aria-label="Siguiente" onClick={() => skip(1)}><SkipForward size={20} /></button>
          <button type="button" aria-label="Mezclar ahora" onClick={mixNow} disabled={state.mixing} className="text-green-500 disabled:opacity-30"><Shuffle size={20} /></button>
        </div>
        <div className="flex items-center gap-2 text-xs text-neutral-500">
          <span>{time(state.position)}</span>
          <input type="range" min={0} max={track.duration} step={1} value={state.position} disabled={state.mixing} onChange={(e) => seek(Number(e.target.value))} aria-label="Progreso" className="flex-1 accent-white" />
          <span>{time(track.duration)}</span>
        </div>
      </div>
    </footer>
  );
}
