import { useRef, useState, type ChangeEvent } from 'react';
import { AudioLines, ChevronDown, Disc3, Heart, MicVocal, Moon, Pause, Play, Repeat, Repeat1, Shuffle, SkipBack, SkipForward, Sparkles } from 'lucide-react';
import { parseLrc } from '../audio/lrc';
import { formatTime } from '../format';
import { useBack } from '../hooks/useBack';
import type { Player } from '../hooks/usePlayer';
import { Artwork } from './Artwork';
import { useCoverUrl } from './Cover';
import { StemMixerPanel } from './StemMixerPanel';
import { DjPanel } from './DjPanel';
import { Sheet } from './Sheet';
import { Visualizer } from './Visualizer';

export function NowPlaying({ player, hue, onClose }: { player: Player; hue: number; onClose: () => void }) {
  const { state, tracks, toggle, skip, seek, setFader, mixNow } = player;
  const track = tracks.find((t) => t.id === state.currentId);
  const art = useCoverUrl(track?.cover);
  const [lyrics, setLyrics] = useState(false);
  const [sleep, setSleep] = useState(false);
  useBack(onClose);
  const [dj, setDj] = useState(false);
  const [mixer, setMixer] = useState(false);
  const touch = useRef({ x: 0, y: 0 });
  if (!track) return null;

  const percent = (state.position / track.duration) * 100;
  const lines = track.lyrics ? parseLrc(track.lyrics) : [];
  const activeLine = lines.reduce((found, line, i) => (line.time <= state.position ? i : found), 0);
  const active = 'text-[var(--accent)]';

  const loadLyrics = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) void file.text().then((text) => player.patchTrack(track.id, { lyrics: text }));
    e.target.value = '';
  };

  return (
    <div className="fixed inset-0 z-30 animate-[rise_.3s_ease-out] overflow-hidden bg-black text-white">
      {/* Fondo: carátula desenfocada o degradado con su color dominante */}
      {!player.settings.pureBlack && art && <img src={art} alt="" className="absolute inset-0 size-full scale-150 object-cover opacity-50 blur-3xl" />}
      {!player.settings.pureBlack && (
        <div className="absolute inset-0" style={{ background: `radial-gradient(at 15% 10%, hsl(${hue} 75% 40% / .7), transparent 55%), radial-gradient(at 90% 40%, hsl(${(hue + 70) % 360} 70% 35% / .5), transparent 55%), linear-gradient(transparent 40%, #000 95%)` }} />
      )}

      <div className="relative mx-auto flex h-full max-w-md flex-col justify-between gap-3 overflow-y-auto px-7 pt-[max(1rem,env(safe-area-inset-top))] pb-[max(1.5rem,env(safe-area-inset-bottom))]">
        <header className="flex items-center justify-between">
          <button type="button" onClick={onClose} aria-label="Cerrar reproductor"><ChevronDown size={28} /></button>
          <span className="text-xs font-semibold tracking-widest text-white/60 uppercase">{state.mixing ? 'Mezclando' : 'Reproduciendo'}</span>
          <div className="flex gap-4">
            <button type="button" onClick={() => setMixer(true)} aria-label="Mezclador de pistas"><AudioLines size={22} /></button>
            <button type="button" onClick={() => setSleep(true)} aria-label="Temporizador de apagado" className={state.sleepLeft ? active : ''}><Moon size={22} /></button>
          </div>
        </header>

        {lyrics ? (
          <div className="min-h-0 flex-1 space-y-4 overflow-y-auto py-6 text-2xl font-bold">
            {lines.length === 0 && (
              <label className="block cursor-pointer text-base text-white/70">
                Sin letra. <span className="underline">Cargar archivo .lrc</span>
                <input type="file" accept=".lrc,text/plain" className="hidden" onChange={loadLyrics} />
              </label>
            )}
            {lines.map((line, i) => (
              <p key={i} ref={i === activeLine ? (el) => el?.scrollIntoView({ block: 'center', behavior: 'smooth' }) : undefined} className={i === activeLine ? 'text-white' : 'text-white/30'}>
                {line.text || '♪'}
              </p>
            ))}
          </div>
        ) : (
          <div
            className="flex flex-1 touch-none flex-col items-center justify-center gap-3"
            onTouchStart={(e) => (touch.current = { x: e.touches[0].clientX, y: e.touches[0].clientY })}
            onTouchEnd={(e) => {
              // Deslizar a los lados cambia de canción; hacia abajo cierra
              const dx = e.changedTouches[0].clientX - touch.current.x;
              const dy = e.changedTouches[0].clientY - touch.current.y;
              if (Math.abs(dx) > 70 && Math.abs(dx) > Math.abs(dy)) skip(dx < 0 ? 1 : -1);
              else if (dy > 90) onClose();
            }}
          >
            <Artwork player={player} track={track} />
            {(player.settings.visualizer ?? 'off') !== 'off' && <Visualizer player={player} hue={hue} />}
          </div>
        )}

        <div className="flex items-center gap-3">
          <div className="min-w-0 flex-1">
            <h2 className="truncate text-2xl font-extrabold">{track.title}</h2>
            <p className="truncate text-white/60">{track.artist}</p>
            <p className={`mt-1 text-xs font-semibold ${active}`}>
              {track.bpm ? `${Math.round(track.bpm)} BPM` : 'Sin BPM'} · {track.camelot ?? '--'}
            </p>
          </div>
          <button type="button" aria-label="Favorita" onClick={() => player.patchTrack(track.id, { favorite: !track.favorite })} className={track.favorite ? active : ''}>
            <Heart size={28} fill={track.favorite ? 'currentColor' : 'none'} />
          </button>
        </div>

        <div>
          <input type="range" min={0} max={track.duration} step={1} value={state.position} disabled={state.mixing} onChange={(e) => seek(Number(e.target.value))} aria-label="Posición" className="seek w-full" style={{ '--fill': `${percent}%`, '--seek': player.settings.pureBlack ? 'var(--accent)' : '#fff' } as React.CSSProperties} />
          <div className="flex justify-between text-xs text-white/50 tabular-nums">
            <span>{formatTime(state.position)}</span>
            <span>-{formatTime(Math.max(0, track.duration - state.position))}</span>
          </div>
        </div>

        <div className="flex items-center justify-between">
          <button type="button" aria-label="Aleatorio" onClick={player.toggleShuffle} className={state.shuffle ? active : 'text-white/60'}><Shuffle /></button>
          <button type="button" aria-label="Canción anterior" onClick={() => skip(-1)}><SkipBack size={34} fill="currentColor" /></button>
          <button type="button" aria-label={state.playing ? 'Pausa' : 'Play'} onClick={toggle} className="grid size-20 place-items-center rounded-full bg-white text-black shadow-xl transition-transform active:scale-90">
            {state.playing ? <Pause size={34} fill="currentColor" /> : <Play size={34} fill="currentColor" className="ml-1" />}
          </button>
          <button type="button" aria-label="Canción siguiente" onClick={() => skip(1)}><SkipForward size={34} fill="currentColor" /></button>
          <button type="button" aria-label="Repetir" onClick={player.cycleRepeat} className={state.repeat !== 'off' ? active : 'text-white/60'}>
            {state.repeat === 'one' ? <Repeat1 /> : <Repeat />}
          </button>
        </div>

        {state.mixing ? (
          <label className="flex items-center gap-3 rounded-2xl bg-white/10 p-3 text-xs">
            A
            <input type="range" min={0} max={1} step={0.01} value={state.fader} onChange={(e) => setFader(Number(e.target.value))} aria-label="Mezcla manual" className="flex-1 accent-[var(--accent)]" />
            B
          </label>
        ) : (
          <div className="flex justify-center gap-2 text-sm whitespace-nowrap">
            <button type="button" onClick={mixNow} className="flex items-center gap-2 rounded-full bg-white/10 px-4 py-2"><Sparkles size={16} /> Mezclar ahora</button>
            <button type="button" onClick={() => setLyrics(!lyrics)} className={`flex items-center gap-2 rounded-full bg-white/10 px-4 py-2 ${lyrics ? active : ''}`}><MicVocal size={16} /> Letra</button>
            <button type="button" onClick={() => setDj(true)} className="flex items-center gap-2 rounded-full bg-white/10 px-4 py-2"><Disc3 size={16} /> DJ</button>
          </div>
        )}
      </div>

      {mixer && <StemMixerPanel player={player} track={track} onClose={() => setMixer(false)} />}
      {dj && <DjPanel player={player} onClose={() => setDj(false)} />}
      {sleep && (
        <Sheet title={state.sleepLeft ? `Se apaga en ${formatTime(state.sleepLeft)}` : 'Temporizador de apagado'} onClose={() => setSleep(false)}>
          {[15, 30, 45, 60, 0].map((minutes) => (
            <button key={minutes} type="button" onClick={() => { player.setSleep(minutes); setSleep(false); }} className="block w-full rounded-xl px-2 py-3 text-left">
              {minutes ? `${minutes} minutos` : 'Desactivar'}
            </button>
          ))}
        </Sheet>
      )}
    </div>
  );
}
