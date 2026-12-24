import { ChevronDown, Pause, Play, Shuffle, SkipBack, SkipForward } from 'lucide-react';
import { formatTime } from '../format';
import type { Player } from '../hooks/usePlayer';
import { Cover } from './Cover';

export function NowPlaying({ player, onClose }: { player: Player; onClose: () => void }) {
  const { state, tracks, toggle, skip, seek, setFader, mixNow } = player;
  const index = tracks.findIndex((t) => t.id === state.currentId);
  const track = tracks[index];
  if (!track) return null;
  const next = tracks[index + 1];
  const played = state.position / track.duration;

  return (
    <div className="fixed inset-0 z-10 overflow-y-auto bg-gradient-to-b from-emerald-950 via-neutral-950 to-black px-6 pt-[max(1rem,env(safe-area-inset-top))] pb-8 text-white">
      <div className="mx-auto flex max-w-md flex-col gap-4">
        <button type="button" onClick={onClose} aria-label="Cerrar reproductor" className="self-start">
          <ChevronDown size={28} />
        </button>
        <Cover blob={track.cover} className="mx-auto aspect-square w-full max-w-[min(100%,45vh)] rounded-xl shadow-2xl" />

        <div>
          <h2 className="truncate text-2xl font-bold">{track.title}</h2>
          <p className="truncate text-neutral-400">{track.artist}</p>
          <p className="mt-1 text-xs text-emerald-400">
            {track.bpm ? `${Math.round(track.bpm)} bpm` : '-- bpm'} · {track.camelot ?? '--'}
          </p>
        </div>

        <div>
          <div className="relative flex h-14 items-center gap-px">
            {track.peaks.filter((_, i) => i % 6 === 0).map((peak, i, all) => (
              <span key={i} className={`flex-1 rounded-full ${i / all.length < played ? 'bg-emerald-400' : 'bg-neutral-700'}`} style={{ height: `${Math.max(6, peak * 100)}%` }} />
            ))}
            <input type="range" min={0} max={track.duration} step={1} value={state.position} disabled={state.mixing} onChange={(e) => seek(Number(e.target.value))} aria-label="Posición" className="absolute inset-0 h-full w-full opacity-0" />
          </div>
          <div className="flex justify-between text-xs text-neutral-400">
            <span>{formatTime(state.position)}</span>
            <span>{formatTime(track.duration)}</span>
          </div>
        </div>

        <div className="flex items-center justify-center gap-10">
          <button type="button" aria-label="Canción anterior" onClick={() => skip(-1)}><SkipBack size={32} /></button>
          <button type="button" aria-label={state.playing ? 'Pausa' : 'Play'} onClick={toggle} className="rounded-full bg-white p-5 text-black">
            {state.playing ? <Pause size={32} /> : <Play size={32} />}
          </button>
          <button type="button" aria-label="Canción siguiente" onClick={() => skip(1)}><SkipForward size={32} /></button>
        </div>

        {state.mixing ? (
          <label className="flex items-center gap-3 rounded-xl bg-neutral-900 p-3 text-sm">
            <span className="animate-pulse text-emerald-400">Mezclando</span>
            <input type="range" min={0} max={1} step={0.01} value={state.fader} onChange={(e) => setFader(Number(e.target.value))} aria-label="Mezcla manual" className="flex-1 accent-emerald-500" />
          </label>
        ) : (
          next && (
            <div className="flex items-center gap-3 rounded-xl bg-neutral-900 p-3">
              <Cover blob={next.cover} />
              <div className="min-w-0 flex-1">
                <p className="text-xs text-neutral-500">A continuación</p>
                <p className="truncate text-sm">{next.title}</p>
              </div>
              <button type="button" onClick={mixNow} className="flex items-center gap-1 rounded-full bg-emerald-500 px-3 py-2 text-xs font-bold text-black">
                <Shuffle size={14} /> Mezclar
              </button>
            </div>
          )
        )}
      </div>
    </div>
  );
}
