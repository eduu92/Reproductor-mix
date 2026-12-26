import { Pause, Play, SkipBack, SkipForward, X } from 'lucide-react';
import { useAwake } from '../hooks/useAwake';
import { useBack } from '../hooks/useBack';
import type { Player } from '../hooks/usePlayer';

export function CarMode({ player, onClose }: { player: Player; onClose: () => void }) {
  useAwake();
  useBack(onClose);
  const track = player.tracks.find((t) => t.id === player.state.currentId);
  const big = 'grid place-items-center rounded-3xl bg-neutral-900 active:bg-neutral-700';

  return (
    <div className="fixed inset-0 z-50 flex flex-col gap-4 bg-black p-4 pt-[max(1rem,env(safe-area-inset-top))] text-white">
      <button type="button" onClick={onClose} className="flex items-center gap-2 self-end rounded-full bg-neutral-900 px-5 py-3"><X /> Salir</button>
      <div className="flex min-h-0 flex-1 flex-col justify-center text-center">
        <p className="line-clamp-2 text-4xl font-extrabold">{track?.title ?? 'Toca play'}</p>
        <p className="mt-2 truncate text-xl text-neutral-400">{track?.artist}</p>
      </div>
      <button type="button" aria-label={player.state.playing ? 'Pausar' : 'Reproducir'} onClick={player.toggle} className="grid h-2/6 place-items-center rounded-3xl bg-[var(--accent)] text-black">
        {player.state.playing ? <Pause size={96} fill="currentColor" /> : <Play size={96} fill="currentColor" />}
      </button>
      <div className="grid h-1/5 grid-cols-2 gap-4">
        <button type="button" aria-label="Anterior" onClick={() => player.skip(-1)} className={big}><SkipBack size={56} fill="currentColor" /></button>
        <button type="button" aria-label="Siguiente" onClick={() => player.skip(1)} className={big}><SkipForward size={56} fill="currentColor" /></button>
      </div>
    </div>
  );
}
