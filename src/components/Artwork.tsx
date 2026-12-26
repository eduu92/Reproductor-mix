import { coverSeed } from '../utils/color';
import type { Player } from '../hooks/usePlayer';
import type { Track } from '../types';
import { Cover } from './Cover';

export function Artwork({ player, track }: { player: Player; track: Track }) {
  const style = player.settings.coverStyle ?? 'square';
  const playing = player.state.playing;
  const spin = { animation: 'turn 4s linear infinite', animationPlayState: playing ? 'running' : 'paused' };

  if (style === 'vinyl') {
    return (
      <div className="grid aspect-square w-full max-w-[min(100%,40vh)] place-items-center rounded-full shadow-2xl" style={{ ...spin, background: 'repeating-radial-gradient(#111 0 3px, #262626 4px 5px)' }}>
        <Cover blob={track.cover} seed={coverSeed(track)} className="aspect-square w-1/2 rounded-full" />
      </div>
    );
  }
  if (style === 'cassette') {
    return (
      <div className="w-full max-w-sm rounded-2xl border border-white/10 bg-neutral-800 p-4 shadow-2xl">
        <Cover blob={track.cover} seed={coverSeed(track)} className="h-24 w-full rounded-lg" />
        <p className="mt-2 truncate text-center text-sm font-bold">{track.title}</p>
        <div className="mt-3 flex justify-center gap-12 rounded-full bg-black/60 py-3">
          {[0, 1].map((reel) => (
            <span key={reel} className="size-12 rounded-full border-8 border-dashed border-neutral-300" style={spin} />
          ))}
        </div>
      </div>
    );
  }
  return (
    <Cover blob={track.cover} seed={coverSeed(track)} className={`aspect-square w-full max-w-[min(100%,40vh)] rounded-3xl shadow-[0_30px_60px_-10px_rgba(0,0,0,.8)] transition-transform duration-500 ease-out ${playing ? 'scale-100' : 'scale-[.85]'}`} />
  );
}
