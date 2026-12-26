import { coverSeed } from '../utils/color';
import { useState } from 'react';
import { Heart, Image, ListEnd, ListPlus, ListStart, MoreVertical, Scissors } from 'lucide-react';
import type { Player } from '../hooks/usePlayer';
import type { Track } from '../types';
import { Cover } from './Cover';
import { ToneCutter } from './ToneCutter';
import { Sheet } from './Sheet';

const item = 'flex w-full items-center gap-3 rounded-xl px-2 py-3 text-left text-sm active:bg-neutral-800';

export function TrackList({ tracks, player }: { tracks: Track[]; player: Player }) {
  const [menu, setMenu] = useState<string | null>(null);
  const [cutting, setCutting] = useState<Track | null>(null);
  const selected = player.tracks.find((t) => t.id === menu);
  const ids = tracks.map((t) => t.id);
  const close = () => setMenu(null);

  return (
    <>
      <ul>
        {tracks.map((track) => (
          <li key={track.id} className="flex items-center">
            <button type="button" onClick={() => player.playList(ids, track.id)} className="flex min-w-0 flex-1 items-center gap-3 rounded-xl py-2 text-left active:bg-white/5">
              <Cover blob={track.cover} seed={coverSeed(track)} />
              <span className="min-w-0 flex-1">
                <span className={`block truncate font-medium ${track.id === player.state.currentId ? 'text-[var(--accent)]' : ''}`}>{track.title}</span>
                <span className="block truncate text-sm text-neutral-500">{track.artist}</span>
              </span>
            </button>
            <button type="button" aria-label={`Opciones de ${track.title}`} onClick={() => setMenu(track.id)} className="p-2 text-neutral-500">
              <MoreVertical size={18} />
            </button>
          </li>
        ))}
      </ul>
      {cutting && <ToneCutter track={cutting} player={player} onClose={() => setCutting(null)} />}
      {selected && (
        <Sheet title={selected.title} onClose={close}>
          <button type="button" className={item} onClick={() => { player.addToQueue(selected.id, true); close(); }}>
            <ListStart size={18} /> Reproducir a continuación
          </button>
          <button type="button" className={item} onClick={() => { player.addToQueue(selected.id, false); close(); }}>
            <ListEnd size={18} /> Añadir a la cola
          </button>
          <button type="button" className={item} onClick={() => { player.patchTrack(selected.id, { favorite: !selected.favorite }); close(); }}>
            <Heart size={18} fill={selected.favorite ? 'currentColor' : 'none'} /> {selected.favorite ? 'Quitar de favoritas' : 'Marcar como favorita'}
          </button>
          <label className={`${item} cursor-pointer`}>
            <Image size={18} /> Cambiar carátula
            <input type="file" accept="image/*" className="hidden" onChange={(e) => { const file = e.target.files?.[0]; if (file) player.patchTrack(selected.id, { cover: file }); close(); }} />
          </label>
          <button type="button" className={item} onClick={() => { setCutting(selected); close(); }}>
            <Scissors size={18} /> Crear tono
          </button>
          {player.playlists.map((list) => {
            const has = list.trackIds.includes(selected.id);
            return (
              <button key={list.id} type="button" className={item} onClick={() => {
                player.savePlaylist({ ...list, trackIds: has ? list.trackIds.filter((i) => i !== selected.id) : [...list.trackIds, selected.id] });
                close();
              }}>
                <ListPlus size={18} /> {has ? 'Quitar de' : 'Añadir a'} {list.name}
              </button>
            );
          })}
        </Sheet>
      )}
    </>
  );
}
