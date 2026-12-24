import { useState, type FormEvent } from 'react';
import { ArrowLeft, Heart, ListMusic, Pencil, Play, Plus, Trash2, TrendingUp } from 'lucide-react';
import { Sheet } from '../components/Sheet';
import { TrackList } from '../components/TrackList';
import type { Player } from '../hooks/usePlayer';
import type { Track } from '../types';

export function PlaylistsView({ player }: { player: Player }) {
  const [open, setOpen] = useState<string | null>(null);
  const [editing, setEditing] = useState<{ id: string; name: string } | null>(null);

  const byId = new Map(player.tracks.map((t) => [t.id, t]));
  const lists = [
    { id: 'fav', name: 'Favoritas', icon: Heart, smart: true, tracks: player.tracks.filter((t) => t.favorite) },
    { id: 'top', name: 'Más escuchadas', icon: TrendingUp, smart: true, tracks: player.tracks.filter((t) => t.plays).sort((a, b) => (b.plays ?? 0) - (a.plays ?? 0)).slice(0, 50) },
    ...player.playlists.map((p) => ({ id: p.id, name: p.name, icon: ListMusic, smart: false, tracks: p.trackIds.map((i) => byId.get(i)).filter((t): t is Track => !!t) })),
  ];
  const current = lists.find((l) => l.id === open);

  const save = (e: FormEvent) => {
    e.preventDefault();
    const name = editing?.name.trim();
    if (!editing || !name) return;
    const existing = player.playlists.find((p) => p.id === editing.id);
    player.savePlaylist({ id: editing.id || `p${Date.now()}`, name, trackIds: existing?.trackIds ?? [] });
    setEditing(null);
  };

  return (
    <>
      {current ? (
        <>
          <button type="button" onClick={() => setOpen(null)} className="mb-3 flex items-center gap-2 text-sm text-neutral-400"><ArrowLeft size={18} /> Playlists</button>
          <h1 className="truncate text-3xl font-extrabold">{current.name}</h1>
          <div className="my-3 flex items-center gap-4">
            <button type="button" disabled={!current.tracks.length} onClick={() => player.playList(current.tracks.map((t) => t.id))} className="flex items-center gap-2 rounded-full bg-[var(--accent)] px-5 py-2 text-sm font-bold text-black disabled:opacity-40"><Play size={16} fill="currentColor" /> Reproducir</button>
            {!current.smart && (
              <>
                <button type="button" aria-label="Renombrar" onClick={() => setEditing({ id: current.id, name: current.name })}><Pencil size={18} /></button>
                <button type="button" aria-label="Eliminar playlist" onClick={() => { if (confirm(`¿Eliminar "${current.name}"?`)) { player.deletePlaylist(current.id); setOpen(null); } }}><Trash2 size={18} /></button>
              </>
            )}
          </div>
          {current.tracks.length === 0 && <p className="text-sm text-neutral-500">Añade canciones desde el menú ⋮ de cada tema.</p>}
          <TrackList tracks={current.tracks} player={player} />
        </>
      ) : (
        <>
          <h1 className="mb-4 text-3xl font-extrabold">Playlists</h1>
          <button type="button" onClick={() => setEditing({ id: '', name: '' })} className="mb-4 flex items-center gap-2 rounded-full bg-white/10 px-4 py-2 text-sm"><Plus size={16} /> Nueva playlist</button>
          {lists.map(({ id, name, icon: Icon, tracks }) => (
            <button key={id} type="button" onClick={() => setOpen(id)} className="flex w-full items-center gap-4 py-2 text-left">
              <span className="grid size-14 place-items-center rounded-2xl bg-neutral-900 text-[var(--accent)]"><Icon size={24} /></span>
              <span>
                <span className="block font-semibold">{name}</span>
                <span className="block text-sm text-neutral-500">{tracks.length} canciones</span>
              </span>
            </button>
          ))}
        </>
      )}
      {editing && (
        <Sheet title={editing.id ? 'Renombrar playlist' : 'Nueva playlist'} onClose={() => setEditing(null)}>
          <form onSubmit={save} className="flex gap-2">
            <input autoFocus value={editing.name} onChange={(e) => setEditing({ ...editing, name: e.target.value })} placeholder="Nombre" className="min-w-0 flex-1 rounded-xl bg-neutral-800 px-4 py-3 outline-none" />
            <button type="submit" className="rounded-xl bg-[var(--accent)] px-4 font-bold text-black">Guardar</button>
          </form>
        </Sheet>
      )}
    </>
  );
}
