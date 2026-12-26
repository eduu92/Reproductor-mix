import { coverSeed } from '../utils/color';
import { useState } from 'react';
import { Flame, Gauge, Heart, Leaf, Palette, Settings, Shuffle } from 'lucide-react';
import { Preferences, type Mode } from '../components/Preferences';
import { Personalize } from '../components/Personalize';
import { shuffled } from '../audio/sort';
import { AddMusic } from '../components/AddMusic';
import { Cover } from '../components/Cover';
import type { Player } from '../hooks/usePlayer';

export function HomeView({ player, onMode }: { player: Player; onMode: (mode: Mode) => void }) {
  const [settingsOpen, setSettingsOpen] = useState(false);
  const { tracks } = player;
  const [customizing, setCustomizing] = useState(false);
  const name = player.settings.userName?.trim();
  const hour = new Date().getHours();
  const greeting = hour < 12 ? 'Buenos días' : hour < 19 ? 'Buenas tardes' : 'Buenas noches';
  const recent = [...tracks].sort((a, b) => (b.addedAt ?? 0) - (a.addedAt ?? 0)).slice(0, 10);
  const byEnergy = [...tracks].sort((a, b) => (a.energy ?? 0) - (b.energy ?? 0));
  // Reparte en tercios sin dejar un mix vacío cuando hay pocas canciones
  const cut = (i: number) => Math.round((byEnergy.length * i) / 3);
  const mixes = [
    { name: 'Mix Relax', icon: Leaf, color: 'from-teal-500 to-cyan-900', list: byEnergy.slice(0, cut(1)) },
    { name: 'Mix Flow', icon: Gauge, color: 'from-violet-500 to-indigo-900', list: byEnergy.slice(cut(1), cut(2)) },
    { name: 'Mix Energía', icon: Flame, color: 'from-orange-500 to-rose-900', list: byEnergy.slice(cut(2)) },
  ];
  const quick = [
    { name: 'Aleatorio', icon: Shuffle, list: shuffled(tracks) },
    { name: 'Favoritas', icon: Heart, list: tracks.filter((t) => t.favorite) },
  ];

  return (
    <>
      <div className="mb-4 flex items-start justify-between gap-3">
        <h1 className="min-w-0 text-3xl font-extrabold break-words">{greeting}{name ? `, ${name}` : ''}</h1>
        <div className="flex gap-2">
          <button type="button" aria-label="Personalizar" onClick={() => setCustomizing(true)} className="rounded-full bg-white/10 p-2"><Palette size={20} /></button>
          <button type="button" aria-label="Ajustes" onClick={() => setSettingsOpen(true)} className="rounded-full bg-white/10 p-2"><Settings size={20} /></button>
        </div>
      </div>
      {settingsOpen && <Preferences player={player} onMode={onMode} onClose={() => setSettingsOpen(false)} />}
      {customizing && <Personalize player={player} onClose={() => setCustomizing(false)} />}
      <AddMusic player={player} />
      {tracks.length === 0 ? (
        <p className="mt-10 text-center text-neutral-500">Tu biblioteca está vacía.<br />Agrega canciones para empezar.</p>
      ) : (
        <>
          <div className="mt-5 grid grid-cols-2 gap-2">
            {quick.map(({ name, icon: Icon, list }) => (
              <button key={name} type="button" disabled={!list.length} onClick={() => player.playList(list.map((t) => t.id))} className="flex items-center gap-3 rounded-2xl bg-neutral-900 p-4 text-sm font-semibold disabled:opacity-40">
                <Icon size={20} className="text-[var(--accent)]" /> {name}
              </button>
            ))}
          </div>

          <h2 className="mt-6 mb-3 text-lg font-bold">Mixes para ti</h2>
          <div className="grid grid-cols-3 gap-3">
            {mixes.map(({ name, icon: Icon, color, list }) => (
              <button key={name} type="button" disabled={!list.length} onClick={() => player.playList(list.map((t) => t.id))} className={`flex aspect-square flex-col justify-between rounded-2xl bg-gradient-to-br p-3 text-left disabled:opacity-40 ${color}`}>
                <Icon size={22} />
                <span className="text-sm leading-tight font-bold">{name}<span className="block text-xs font-normal text-white/70">{list.length} temas</span></span>
              </button>
            ))}
          </div>

          <h2 className="mt-6 mb-3 text-lg font-bold">Añadidas recientemente</h2>
          <div className="-mx-4 flex gap-3 overflow-x-auto px-4 pb-2">
            {recent.map((track) => (
              <button key={track.id} type="button" onClick={() => player.playList(recent.map((t) => t.id), track.id)} className="w-32 shrink-0 text-left">
                <Cover blob={track.cover} seed={coverSeed(track)} className="size-32 rounded-2xl" />
                <span className="mt-2 block truncate text-sm font-medium">{track.title}</span>
                <span className="block truncate text-xs text-neutral-500">{track.artist}</span>
              </button>
            ))}
          </div>
        </>
      )}
    </>
  );
}
