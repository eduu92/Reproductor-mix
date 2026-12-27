import { useEffect, useState } from 'react';
import { ChevronDown, Drum, Guitar, Mic, Music, Settings, Sparkles } from 'lucide-react';
import { useBack } from '../hooks/useBack';
import type { Player } from '../hooks/usePlayer';
import { getToken, saveToken } from '../services/stemSeparationService';
import type { Track } from '../types';

const ROWS = [
  { label: 'Voz', icon: Mic },
  { label: 'Batería', icon: Drum },
  { label: 'Bajo', icon: Guitar },
  { label: 'Melodía / Otros', icon: Music },
];
const NEON = '#22f5c8';

export function StemMixerPanel({ player, track, onClose }: { player: Player; track: Track; onClose: () => void }) {
  const { stems, state } = player;
  const [config, setConfig] = useState(false);
  const [token, setToken] = useState(getToken);
  const [message, setMessage] = useState('');
  useBack(onClose);

  const ready = stems.available[track.id];
  const playingStems = ready && stems.active;
  const mixer = stems.mixer.trackId === track.id && playingStems ? stems.mixer : stems.fresh(track.id);
  const job = stems.job;

  useEffect(() => {
    void stems.check(track.id);
  }, [track.id, stems.check]);

  useEffect(() => {
    if (ready && !state.mixing) void stems.activate(track);
  }, [ready, track.id, state.mixing, stems.activate]);

  const separate = () => {
    if (!getToken()) return setConfig(true);
    if (window.confirm('La canción se subirá a Replicate para separarla. Ese servicio cobra por uso. ¿Continuar?')) {
      void stems.start(track);
    }
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-[#000000] px-5 pt-[max(1rem,env(safe-area-inset-top))] pb-[max(1.5rem,env(safe-area-inset-bottom))] text-white">
      <div className="mx-auto max-w-md">
        <header className="flex items-center gap-3">
          <button type="button" onClick={onClose} aria-label="Cerrar mezclador"><ChevronDown size={28} /></button>
          <h2 className="flex-1 text-lg font-bold">Mezclador de Pistas</h2>
          <button type="button" onClick={separate} disabled={!!job || ready} aria-label="Separar en 4 pistas" className="p-2 disabled:opacity-30" style={{ color: NEON }}><Sparkles /></button>
          <button type="button" onClick={() => setConfig(!config)} aria-label="Ajustes de API" className="p-2"><Settings /></button>
        </header>
        <p className="mt-1 truncate text-sm text-neutral-500">{track.title} · {track.artist}</p>

        {config && (
          <form className="mt-4 rounded-2xl border border-neutral-800 p-4" onSubmit={(e) => { e.preventDefault(); saveToken(token); setConfig(false); setMessage('API Key guardada en este teléfono.'); }}>
            <label className="text-sm">API Key de Replicate
              <input type="password" value={token} onChange={(e) => setToken(e.target.value)} placeholder="r8_…" autoComplete="off" className="mt-2 w-full rounded-xl bg-neutral-900 px-3 py-2 outline-none" />
            </label>
            <button type="submit" className="mt-3 w-full rounded-full py-2 text-sm font-bold text-black" style={{ background: NEON }}>Guardar</button>
          </form>
        )}

        {job && (
          <div className="mt-5" role="status">
            <div className="h-2 overflow-hidden rounded-full bg-neutral-900">
              <div className="h-full transition-all duration-500" style={{ width: `${job.percent}%`, background: NEON }} />
            </div>
            <p className="mt-2 text-xs text-neutral-400">{job.label}{job.trackId !== track.id && ' (otra canción)'}</p>
          </div>
        )}
        {(stems.error || message) && <p className="mt-3 text-sm text-amber-300">{stems.error || message}</p>}

        {ready ? (
          <>
            {!playingStems && <p className="mt-6 text-sm text-neutral-400">{state.mixing ? 'Espera a que termine la mezcla.' : 'Cargando las 4 pistas…'}</p>}
            <ul className="mt-6 space-y-5">
              {ROWS.map(({ label, icon: Icon }, i) => {
                const silent = mixer.muted[i] || (mixer.solo !== null && mixer.solo !== i);
                return (
                  <li key={label} className="flex items-center gap-3">
                    <button type="button" disabled={!playingStems} aria-label={`Silenciar ${label}`} aria-pressed={mixer.muted[i]} onClick={() => stems.change({ ...mixer, muted: mixer.muted.map((m, k) => (k === i ? !m : m)) })} className="grid size-12 shrink-0 place-items-center rounded-full bg-neutral-900" style={{ color: silent ? '#525252' : NEON }}>
                      <Icon size={22} />
                    </button>
                    <label className="min-w-0 flex-1 text-sm">
                      <span className={silent ? 'text-neutral-600' : ''}>{label}</span>
                      <input type="range" min={0} max={1} step={0.01} disabled={!playingStems} value={mixer.levels[i]} aria-label={`Volumen ${label}`} onChange={(e) => stems.change({ ...mixer, levels: mixer.levels.map((v, k) => (k === i ? Number(e.target.value) : v)) })} className="w-full" style={{ accentColor: NEON }} />
                    </label>
                    <button type="button" disabled={!playingStems} aria-label={`Solo ${label}`} aria-pressed={mixer.solo === i} onClick={() => stems.change({ ...mixer, solo: mixer.solo === i ? null : i })} className="shrink-0 rounded-lg border px-2 py-1 text-xs font-bold" style={mixer.solo === i ? { background: NEON, borderColor: NEON, color: '#000' } : { borderColor: '#404040' }}>
                      SOLO
                    </button>
                  </li>
                );
              })}
            </ul>
            <button type="button" disabled={!playingStems} onClick={() => { setMessage('Exportando…'); void stems.exportMix(track).then(setMessage).catch(() => setMessage('No se pudo guardar la mezcla.')); }} className="mt-8 w-full rounded-full py-3 font-bold text-black disabled:opacity-30" style={{ background: NEON }}>
              Exportar mezcla
            </button>
          </>
        ) : (
          <div className="mt-8">
            <label className="block text-sm font-semibold">
              Enfoque Vocal en Vivo <span style={{ color: NEON }}>{Math.round(stems.focus * 100)}%</span>
              <input type="range" min={0} max={1} step={0.01} value={stems.focus} onChange={(e) => stems.setFocus(Number(e.target.value))} className="mt-3 w-full" style={{ accentColor: NEON }} />
              <span className="flex justify-between text-xs font-normal text-neutral-500"><span>Normal</span><span>Solo voz (aprox.)</span></span>
            </label>
            <button type="button" aria-pressed={state.karaoke} onClick={() => player.setKaraoke(!state.karaoke)} className="mt-6 w-full rounded-full border py-3 text-sm font-bold" style={state.karaoke ? { background: NEON, borderColor: NEON, color: '#000' } : { borderColor: NEON, color: NEON }}>
              Modo Karaoke (Quitar Voz)
            </button>
            <p className="mt-4 text-xs text-neutral-500">Funciona sin internet y es una aproximación. Para 4 pistas reales toca ✨.</p>
          </div>
        )}
      </div>
    </div>
  );
}
