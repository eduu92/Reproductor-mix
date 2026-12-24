import { useState } from 'react';
import { ChevronDown, ChevronRight, ChevronUp, SlidersHorizontal, Wand2, X } from 'lucide-react';
import { EQ_BANDS, EQ_PRESETS } from '../audio/AudioEngine';
import { Cover } from '../components/Cover';
import { Sheet } from '../components/Sheet';
import { TransitionModal } from '../components/TransitionModal';
import type { Player } from '../hooks/usePlayer';
import { transitionKey, type Track } from '../types';

export function QueueView({ player }: { player: Player }) {
  const [audio, setAudio] = useState(false);
  const [editing, setEditing] = useState<{ from: Track; to: Track } | null>(null);
  const { state, settings } = player;
  const byId = new Map(player.tracks.map((t) => [t.id, t]));
  const upcoming = state.queue.map((id, position) => ({ track: byId.get(id), position })).slice(state.index);

  return (
    <>
      <h1 className="mb-4 text-3xl font-extrabold">Cola y audio</h1>
      <div className="mb-4 grid grid-cols-2 gap-2 text-sm font-semibold">
        <button type="button" onClick={() => setAudio(true)} className="flex items-center justify-center gap-2 rounded-2xl bg-neutral-900 p-3"><SlidersHorizontal size={18} /> Ecualizador</button>
        <button type="button" onClick={player.smartShuffle} disabled={state.mixing} className="flex items-center justify-center gap-2 rounded-2xl bg-neutral-900 p-3"><Wand2 size={18} /> Smart Shuffle</button>
      </div>

      {upcoming.length === 0 && <p className="mt-8 text-center text-neutral-500">Reproduce una canción para ver la cola.</p>}
      <ol>
        {upcoming.map(({ track, position }, i) => {
          if (!track) return null;
          const next = upcoming[i + 1]?.track;
          const custom = next && player.transitions[transitionKey(track.id, next.id)]?.mode === 'custom';
          return (
            <li key={`${track.id}-${position}`}>
              <div className={`flex items-center gap-2 rounded-2xl p-2 ${i === 0 ? 'bg-neutral-900' : ''}`}>
                <button type="button" onClick={() => player.playAt(position)} className="flex min-w-0 flex-1 items-center gap-3 text-left">
                  <Cover blob={track.cover} seed={track.title} />
                  <span className="min-w-0 flex-1">
                    <span className={`block truncate text-sm font-medium ${i === 0 ? 'text-[var(--accent)]' : ''}`}>{track.title}</span>
                    <span className="block truncate text-xs text-neutral-500">{track.bpm ? `${Math.round(track.bpm)} bpm` : '-- bpm'} · {track.artist}</span>
                  </span>
                </button>
                {track.camelot && (
                  <span className={`w-9 rounded-md py-0.5 text-center text-xs font-bold text-black ${track.camelot.endsWith('A') ? 'bg-sky-400' : 'bg-emerald-400'}`}>{track.camelot}</span>
                )}
                {i > 0 && (
                  <span className="flex text-neutral-500">
                    <button type="button" aria-label="Subir" onClick={() => player.move(position, position - 1)}><ChevronUp size={18} /></button>
                    <button type="button" aria-label="Bajar" onClick={() => player.move(position, position + 1)}><ChevronDown size={18} /></button>
                    <button type="button" aria-label="Quitar" onClick={() => player.removeAt(position)}><X size={18} /></button>
                  </span>
                )}
              </div>
              {next && (
                <div className="flex justify-center py-1">
                  <button type="button" onClick={() => setEditing({ from: track, to: next })} className={`flex items-center gap-1 rounded-full border px-3 py-1 text-xs ${custom ? 'border-[var(--accent)] text-[var(--accent)]' : 'border-neutral-800 text-neutral-400'}`}>
                    {custom ? 'Custom' : 'Auto-Mix'} <ChevronRight size={12} />
                  </button>
                </div>
              )}
            </li>
          );
        })}
      </ol>

      {audio && (
        <Sheet title="Ecualizador y mezcla" onClose={() => setAudio(false)}>
          <div className="mb-4 flex flex-wrap gap-2">
            {Object.entries(EQ_PRESETS).map(([name, eq]) => (
              <button key={name} type="button" onClick={() => player.updateSettings({ preset: name, eq })} className={`rounded-full px-3 py-1.5 text-xs ${settings.preset === name ? 'bg-[var(--accent)] font-bold text-black' : 'bg-neutral-800'}`}>{name}</button>
            ))}
          </div>
          <div className="flex justify-between">
            {EQ_BANDS.map((hz, band) => (
              <label key={hz} className="flex flex-col items-center gap-2 text-xs text-neutral-400">
                <span>{settings.eq[band] > 0 ? '+' : ''}{settings.eq[band]}</span>
                <input type="range" min={-12} max={12} value={settings.eq[band]} onChange={(e) => player.updateSettings({ preset: '', eq: settings.eq.map((v, i) => (i === band ? Number(e.target.value) : v)) })} className="h-36 accent-[var(--accent)] [direction:rtl] [writing-mode:vertical-lr]" />
                <span>{hz >= 1000 ? `${hz / 1000}k` : hz}</span>
              </label>
            ))}
          </div>
          <label className="mt-5 block text-sm">
            Crossfade: <b>{settings.crossfade} s</b>
            <input type="range" min={1} max={12} value={settings.crossfade} onChange={(e) => player.updateSettings({ crossfade: Number(e.target.value) })} className="w-full accent-[var(--accent)]" />
          </label>
          <label className="mt-3 flex items-center justify-between text-sm">
            Normalizar volumen
            <input type="checkbox" checked={settings.normalize} onChange={(e) => player.updateSettings({ normalize: e.target.checked })} className="size-5 accent-[var(--accent)]" />
          </label>
        </Sheet>
      )}
      {editing && (
        <TransitionModal
          {...editing}
          saved={player.transitions[transitionKey(editing.from.id, editing.to.id)]}
          onSave={player.saveTransition}
          onClose={() => setEditing(null)}
        />
      )}
    </>
  );
}
