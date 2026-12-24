import { useState } from 'react';
import { Search } from 'lucide-react';
import type { Track } from '../types';
import { Cover } from './Cover';

interface Props {
  tracks: Track[];
  currentId: string | null;
  onPlay: (id: string) => void;
}

export function LibraryList({ tracks, currentId, onPlay }: Props) {
  const [query, setQuery] = useState('');
  const wanted = query.trim().toLowerCase();
  const visible = [...tracks]
    .filter((t) => `${t.title} ${t.artist}`.toLowerCase().includes(wanted))
    .sort((a, b) => a.title.localeCompare(b.title));

  return (
    <>
      <label className="mb-3 flex items-center gap-2 rounded-lg bg-neutral-900 px-3 py-2">
        <Search size={18} className="text-neutral-500" />
        <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Buscar canciones o artistas" className="w-full bg-transparent text-sm outline-none" />
      </label>
      <ul>
        {visible.map((track) => (
          <li key={track.id}>
            <button type="button" onClick={() => onPlay(track.id)} className="flex w-full items-center gap-3 rounded-lg p-2 text-left hover:bg-neutral-900">
              <Cover blob={track.cover} />
              <span className="min-w-0 flex-1">
                <span className={`block truncate font-medium ${track.id === currentId ? 'text-emerald-400' : ''}`}>{track.title}</span>
                <span className="block truncate text-sm text-neutral-400">{track.artist}</span>
              </span>
            </button>
          </li>
        ))}
      </ul>
    </>
  );
}
