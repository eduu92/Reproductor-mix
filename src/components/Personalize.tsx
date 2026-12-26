import type { Player } from '../hooks/usePlayer';
import type { Settings } from '../types';
import { Sheet } from './Sheet';

const COLORS = [145, 205, 265, 320, 355, 40];
const STYLES: [NonNullable<Settings['coverStyle']>, string][] = [['square', 'Carátula'], ['vinyl', 'Vinilo'], ['cassette', 'Casete']];
const VISUALS: [NonNullable<Settings['visualizer']>, string][] = [['off', 'Ninguno'], ['bars', 'Barras'], ['wave', 'Onda'], ['circle', 'Círculo']];

const chip = (on: boolean) => `rounded-full px-3 py-1.5 text-xs ${on ? 'bg-[var(--accent)] font-bold text-black' : 'bg-neutral-800'}`;

export function Personalize({ player, onClose }: { player: Player; onClose: () => void }) {
  const { settings, updateSettings } = player;
  return (
    <Sheet title="Personalizar" onClose={onClose}>
      <input value={settings.userName ?? ''} onChange={(e) => updateSettings({ userName: e.target.value })} maxLength={20} placeholder="Tu nombre" className="w-full rounded-xl bg-neutral-800 px-4 py-3 outline-none" />

      <p className="mt-4 mb-2 text-sm font-semibold">Color</p>
      <div className="flex flex-wrap items-center gap-3">
        <button type="button" onClick={() => updateSettings({ accent: null })} className={chip(settings.accent == null)}>Según carátula</button>
        {COLORS.map((hue) => (
          <button key={hue} type="button" aria-label={`Color ${hue}`} onClick={() => updateSettings({ accent: hue })} className={`size-8 rounded-full ${settings.accent === hue ? 'ring-2 ring-white' : ''}`} style={{ background: `hsl(${hue} 80% 65%)` }} />
        ))}
      </div>
      <label className="mt-4 flex items-center justify-between text-sm">
        Fondo negro puro
        <input type="checkbox" checked={settings.pureBlack ?? false} onChange={(e) => updateSettings({ pureBlack: e.target.checked })} className="size-5 accent-[var(--accent)]" />
      </label>

      <p className="mt-4 mb-2 text-sm font-semibold">Estilo del reproductor</p>
      <div className="flex gap-2">
        {STYLES.map(([value, label]) => (
          <button key={value} type="button" onClick={() => updateSettings({ coverStyle: value })} className={chip((settings.coverStyle ?? 'square') === value)}>{label}</button>
        ))}
      </div>

      <p className="mt-4 mb-2 text-sm font-semibold">Visualizador</p>
      <div className="flex flex-wrap gap-2">
        {VISUALS.map(([value, label]) => (
          <button key={value} type="button" onClick={() => updateSettings({ visualizer: value })} className={chip((settings.visualizer ?? 'off') === value)}>{label}</button>
        ))}
      </div>
    </Sheet>
  );
}
