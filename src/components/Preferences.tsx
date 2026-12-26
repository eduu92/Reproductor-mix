import { Car, PartyPopper } from 'lucide-react';
import type { Player } from '../hooks/usePlayer';
import { AlarmSettings } from './AlarmSettings';
import { Sheet } from './Sheet';

export type Mode = 'car' | 'party';

function Toggle({ label, hint, checked, onChange }: { label: string; hint: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="flex items-center justify-between gap-3 py-2">
      <span>
        <span className="block text-sm">{label}</span>
        <span className="block text-xs text-neutral-500">{hint}</span>
      </span>
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className="size-5 shrink-0 accent-[var(--accent)]" />
    </label>
  );
}

export function Preferences({ player, onMode, onClose }: { player: Player; onMode: (mode: Mode) => void; onClose: () => void }) {
  const { settings, updateSettings } = player;
  const open = (mode: Mode) => {
    onClose();
    // Espera a que el panel salga del historial antes de abrir la otra pantalla
    window.setTimeout(() => onMode(mode), 0);
  };

  return (
    <Sheet title="Ajustes" onClose={onClose}>
      <Toggle label="Auto-Mix" hint="Mezcla una canción con la siguiente" checked={settings.autoMix !== false} onChange={(autoMix) => updateSettings({ autoMix })} />
      <label className="block py-2 text-sm">
        Duración del crossfade: <b>{settings.crossfade} s</b>
        <input type="range" min={1} max={12} value={settings.crossfade} onChange={(e) => updateSettings({ crossfade: Number(e.target.value) })} className="w-full accent-[var(--accent)]" />
      </label>
      <Toggle label="Normalizar volumen" hint="Nivel parecido entre canciones" checked={settings.normalize} onChange={(normalize) => updateSettings({ normalize })} />
      <Toggle label="Agitar para cambiar" hint="Dos sacudidas pasan a la siguiente" checked={settings.shake ?? false} onChange={(shake) => updateSettings({ shake })} />

      <div className="my-3 grid grid-cols-2 gap-2 text-sm font-semibold">
        <button type="button" onClick={() => open('car')} className="flex items-center justify-center gap-2 rounded-2xl bg-neutral-800 py-4"><Car size={20} /> Modo auto</button>
        <button type="button" onClick={() => open('party')} className="flex items-center justify-center gap-2 rounded-2xl bg-neutral-800 py-4"><PartyPopper size={20} /> Modo fiesta</button>
      </div>

      <p className="mb-2 text-sm font-semibold">Alarma musical</p>
      <AlarmSettings player={player} />
    </Sheet>
  );
}
