import { useState, type CSSProperties } from 'react';
import { Home, Library, ListMusic, SlidersHorizontal } from 'lucide-react';
import { CarMode } from './components/CarMode';
import { PartyMode } from './components/PartyMode';
import type { Mode } from './components/Preferences';
import { useShake } from './hooks/useShake';
import { MiniPlayer } from './components/MiniPlayer';
import { NowPlaying } from './components/NowPlaying';
import { useHue } from './hooks/useColors';
import { accentFor } from './utils/color';
import { usePlayer } from './hooks/usePlayer';
import { HomeView } from './views/HomeView';
import { LibraryView } from './views/LibraryView';
import { PlaylistsView } from './views/PlaylistsView';
import { QueueView } from './views/QueueView';

const TABS = [
  { id: 'home', label: 'Inicio', icon: Home, view: HomeView },
  { id: 'library', label: 'Biblioteca', icon: Library, view: LibraryView },
  { id: 'playlists', label: 'Playlists', icon: ListMusic, view: PlaylistsView },
  { id: 'queue', label: 'Cola y Audio', icon: SlidersHorizontal, view: QueueView },
];

export default function App() {
  const player = usePlayer();
  const [mode, setMode] = useState<Mode | null>(null);
  useShake(player.settings.shake ?? false, () => player.skip(1));
  const [tab, setTab] = useState('home');
  const [expanded, setExpanded] = useState(false);
  const current = player.tracks.find((t) => t.id === player.state.currentId);
  const coverHue = useHue(current);
  const hue = player.settings.accent ?? coverHue;
  const View = TABS.find((t) => t.id === tab)?.view ?? HomeView;

  return (
    <div className="min-h-screen bg-black text-white select-none" style={{ '--accent': accentFor(hue) } as CSSProperties}>
      {!player.settings.pureBlack && (
        <div className="pointer-events-none fixed inset-x-0 top-0 h-64 transition-colors duration-700" style={{ background: `linear-gradient(hsl(${hue} 70% 30% / .45), transparent)` }} />
      )}
      <main className="relative mx-auto max-w-lg px-4 pt-[max(1.5rem,env(safe-area-inset-top))] pb-44">
        <p role="status" className="min-h-5 truncate text-xs text-neutral-400">{player.status}</p>
        <View player={player} onMode={setMode} />
      </main>

      <div className="fixed inset-x-0 bottom-0 z-20 mx-auto max-w-lg">
        <MiniPlayer player={player} onExpand={() => setExpanded(true)} />
        <nav className="grid grid-cols-4 bg-black/90 pt-2 pb-[max(.5rem,env(safe-area-inset-bottom))] backdrop-blur-xl">
          {TABS.map(({ id, label, icon: Icon }) => (
            <button key={id} type="button" onClick={() => setTab(id)} className={`flex flex-col items-center gap-1 text-[11px] ${tab === id ? 'font-bold text-white' : 'text-neutral-500'}`}>
              <Icon size={22} className={tab === id ? 'text-[var(--accent)]' : ''} />
              {label}
            </button>
          ))}
        </nav>
      </div>
      {mode === 'car' && <CarMode player={player} onClose={() => setMode(null)} />}
      {mode === 'party' && <PartyMode player={player} hue={hue} onClose={() => setMode(null)} />}
      {expanded && <NowPlaying player={player} hue={hue} onClose={() => setExpanded(false)} />}
    </div>
  );
}
