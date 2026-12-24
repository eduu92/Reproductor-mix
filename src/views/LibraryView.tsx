import { useState } from 'react';
import { ArrowLeft, Search } from 'lucide-react';
import { AddMusic } from '../components/AddMusic';
import { Cover } from '../components/Cover';
import { TrackList } from '../components/TrackList';
import type { Player } from '../hooks/usePlayer';
import type { Track } from '../types';

const TABS = ['Canciones', 'Álbumes', 'Artistas', 'Carpetas'] as const;
type Tab = (typeof TABS)[number];

const groupName: Record<Exclude<Tab, 'Canciones'>, (t: Track) => string> = {
  Álbumes: (t) => t.album ?? 'Álbum desconocido',
  Artistas: (t) => t.artist,
  Carpetas: (t) => t.folder ?? 'Importadas',
};

export function LibraryView({ player }: { player: Player }) {
  const [tab, setTab] = useState<Tab>('Canciones');
  const [group, setGroup] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const wanted = query.trim().toLowerCase();
  const visible = player.tracks
    .filter((t) => `${t.title} ${t.artist} ${t.album ?? ''}`.toLowerCase().includes(wanted))
    .sort((a, b) => a.title.localeCompare(b.title));

  const groups = new Map<string, Track[]>();
  if (tab !== 'Canciones') {
    for (const t of visible) {
      const name = groupName[tab](t);
      groups.set(name, [...(groups.get(name) ?? []), t]);
    }
  }

  return (
    <>
      <h1 className="mb-4 text-3xl font-extrabold">Biblioteca</h1>
      <label className="mb-3 flex items-center gap-2 rounded-2xl bg-neutral-900 px-4 py-3">
        <Search size={18} className="text-neutral-500" />
        <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Buscar en tu música" className="w-full bg-transparent text-sm outline-none" />
      </label>
      <div className="mb-3 flex gap-2 overflow-x-auto">
        {TABS.map((name) => (
          <button key={name} type="button" onClick={() => { setTab(name); setGroup(null); }} className={`rounded-full px-4 py-1.5 text-sm ${tab === name ? 'bg-[var(--accent)] font-bold text-black' : 'bg-neutral-900'}`}>
            {name}
          </button>
        ))}
      </div>

      {tab === 'Canciones' ? (
        <TrackList tracks={visible} player={player} />
      ) : group && groups.has(group) ? (
        <>
          <button type="button" onClick={() => setGroup(null)} className="mb-2 flex items-center gap-2 font-bold"><ArrowLeft size={18} /> {group}</button>
          <TrackList tracks={groups.get(group) ?? []} player={player} />
        </>
      ) : (
        <div className="grid grid-cols-2 gap-4">
          {[...groups].sort(([a], [b]) => a.localeCompare(b)).map(([name, list]) => (
            <button key={name} type="button" onClick={() => setGroup(name)} className="min-w-0 text-left">
              <Cover blob={list.find((t) => t.cover)?.cover} seed={name} className={`aspect-square w-full ${tab === 'Artistas' ? 'rounded-full' : 'rounded-2xl'}`} />
              <span className="mt-2 block truncate text-sm font-medium">{name}</span>
              <span className="block text-xs text-neutral-500">{list.length} canciones</span>
            </button>
          ))}
        </div>
      )}
      {player.tracks.length === 0 && <div className="mt-6"><AddMusic player={player} /></div>}
    </>
  );
}
