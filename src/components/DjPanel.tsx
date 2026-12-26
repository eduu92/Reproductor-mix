import { useState } from 'react';
import { PADS } from '../audio/pads';
import type { Player } from '../hooks/usePlayer';
import { Sheet } from './Sheet';

const LOOPS = [1, 2, 4, 8];

export function DjPanel({ player, onClose }: { player: Player; onClose: () => void }) {
  const { state } = player;
  const [filter, setFilter] = useState(0);
  const apply = (value: number) => {
    setFilter(value);
    player.setFilter(value);
  };
  // Al cerrar el panel se quitan loop, filtro y cambio de velocidad
  const close = () => {
    player.setLoop(null);
    player.setSpeed(1);
    player.setFilter(0);
    onClose();
  };

  return (
    <Sheet title="Modo DJ" onClose={close}>
      <p className="mb-2 text-sm font-semibold">Loop</p>
      <div className="grid grid-cols-4 gap-2">
        {LOOPS.map((beats) => (
          <button key={beats} type="button" aria-label={`${beats} golpes`} onClick={() => player.setLoop(state.loopBeats === beats ? null : beats)} className={`aspect-square rounded-2xl text-lg font-bold ${state.loopBeats === beats ? 'bg-[var(--accent)] text-black' : 'bg-neutral-800'}`}>
            {beats}
          </button>
        ))}
      </div>

      <label className="mt-5 block text-sm">
        Velocidad: <b>x{state.speed.toFixed(2)}</b>
        <input type="range" min={0.8} max={1.2} step={0.01} value={state.speed} onChange={(e) => player.setSpeed(Number(e.target.value))} className="w-full accent-[var(--accent)]" />
      </label>

      <label className="mt-4 block text-sm">
        Filtro
        <input type="range" min={-1} max={1} step={0.02} value={filter} onChange={(e) => apply(Number(e.target.value))} className="w-full accent-[var(--accent)]" />
        <span className="flex justify-between text-xs text-neutral-500"><span>Solo graves</span><span>Normal</span><span>Solo agudos</span></span>
      </label>
      <p className="mt-5 mb-2 text-sm font-semibold">Pads</p>
      <div className="grid grid-cols-3 gap-2">
        {PADS.map(({ name, label }) => (
          <button key={name} type="button" onClick={() => player.pad(name)} className="rounded-2xl bg-neutral-800 py-4 text-sm font-bold active:bg-[var(--accent)] active:text-black">{label}</button>
        ))}
      </div>

      <label className="mt-4 flex items-center justify-between text-sm">
        <span>Karaoke <span className="text-neutral-500">(baja la voz, solo estéreo)</span></span>
        <input type="checkbox" checked={state.karaoke} onChange={(e) => player.setKaraoke(e.target.checked)} className="size-5 accent-[var(--accent)]" />
      </label>

      <button type="button" onClick={() => { apply(0); player.setSpeed(1); player.setLoop(null); player.setKaraoke(false); }} className="mt-4 w-full rounded-full bg-neutral-800 py-2 text-sm">Restablecer</button>
    </Sheet>
  );
}
