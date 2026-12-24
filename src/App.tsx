import { useState, type ChangeEvent } from 'react';
import { FolderOpen, Plus, Smartphone, Wand2 } from 'lucide-react';
import { LibraryList } from './components/LibraryList';
import { NowPlaying } from './components/NowPlaying';
import { PlayerBar } from './components/PlayerBar';
import { QueueList } from './components/QueueList';
import { TransitionModal } from './components/TransitionModal';
import { usePlayer } from './hooks/usePlayer';
import { isAndroid } from './native/music';
import { transitionKey, type Track } from './types';

const button = 'flex cursor-pointer items-center gap-2 rounded-full border border-neutral-700 px-4 py-2 text-sm hover:border-neutral-400';

export default function App() {
  const player = usePlayer();
  const [editing, setEditing] = useState<{ from: Track; to: Track } | null>(null);

  const [tab, setTab] = useState<'library' | 'queue'>('library');
  const [expanded, setExpanded] = useState(false);

  const pick = (e: ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) player.addFiles(e.target.files);
    e.target.value = '';
  };

  return (
    <main className="min-h-screen bg-black px-4 pt-[max(1rem,env(safe-area-inset-top))] pb-40 text-white">
      <div className="mx-auto max-w-3xl">
        <h1 className="mb-3 text-2xl font-bold">Tu música</h1>
        <nav className="mb-3 flex gap-2">
          {([['library', 'Biblioteca'], ['queue', 'Cola y Mix']] as const).map(([value, label]) => (
            <button key={value} type="button" onClick={() => setTab(value)} className={`rounded-full px-4 py-1.5 text-sm ${tab === value ? 'bg-emerald-500 font-bold text-black' : 'bg-neutral-900'}`}>
              {label}
            </button>
          ))}
        </nav>
        <div className="mb-3 flex flex-wrap gap-2">
          {isAndroid && (
            <button type="button" className={button} onClick={player.scanPhone} disabled={player.busy}>
              <Smartphone size={16} /> Escanear teléfono
            </button>
          )}
          <label className={button}>
            <Plus size={16} /> Canciones
            <input type="file" multiple accept="audio/*" className="hidden" disabled={player.busy} onChange={pick} />
          </label>
          {!isAndroid && (
            <label className={button}>
              <FolderOpen size={16} /> Carpeta
              <input type="file" multiple className="hidden" disabled={player.busy} onChange={pick} ref={(el) => el?.setAttribute('webkitdirectory', '')} />
            </label>
          )}
          <button type="button" className={button} onClick={player.sort} disabled={player.busy || player.state.mixing}>
            <Wand2 size={16} /> Smart Sort
          </button>
        </div>
        <p role="status" className="mb-2 min-h-5 text-sm text-neutral-400">{player.status}</p>
        {player.tracks.length === 0 && !player.busy && <p className="text-neutral-500">Agrega canciones para empezar.</p>}
        {tab === 'library' ? (
          <LibraryList tracks={player.tracks} currentId={player.state.currentId} onPlay={player.playTrack} />
        ) : (
          <QueueList
            tracks={player.tracks}
            transitions={player.transitions}
            currentId={player.state.currentId}
            onPlay={player.playTrack}
            onEdit={(from, to) => setEditing({ from, to })}
          />
        )}
      </div>
      <PlayerBar player={player} onExpand={() => setExpanded(true)} />
      {expanded && <NowPlaying player={player} onClose={() => setExpanded(false)} />}
      {editing && (
        <TransitionModal
          {...editing}
          saved={player.transitions[transitionKey(editing.from.id, editing.to.id)]}
          onSave={player.saveTransition}
          onClose={() => setEditing(null)}
        />
      )}
    </main>
  );
}
