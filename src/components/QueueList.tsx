import { ChevronRight } from 'lucide-react';
import { transitionKey, type Track, type Transition } from '../types';
import { Cover } from './Cover';

interface Props {
  tracks: Track[];
  transitions: Record<string, Transition>;
  currentId: string | null;
  onPlay: (id: string) => void;
  onEdit: (from: Track, to: Track) => void;
}

export function QueueList({ tracks, transitions, currentId, onPlay, onEdit }: Props) {
  return (
    <ol>
      {tracks.map((track, i) => {
        const next = tracks[i + 1];
        const custom = next && transitions[transitionKey(track.id, next.id)]?.mode === 'custom';
        return (
          <li key={track.id}>
            <button type="button" onClick={() => onPlay(track.id)} className="flex w-full items-center gap-3 rounded-lg p-2 text-left hover:bg-neutral-900">
              <Cover blob={track.cover} />
              <span className="min-w-0 flex-1">
                <span className={`block truncate font-medium ${track.id === currentId ? 'text-green-500' : ''}`}>{track.title}</span>
                <span className="block truncate text-sm text-neutral-400">{track.artist}</span>
              </span>
              <span className="shrink-0 text-xs text-neutral-400">{track.bpm ? `${Math.round(track.bpm)} bpm` : '-- bpm'}</span>
              {track.camelot && (
                <span className={`w-10 shrink-0 rounded py-0.5 text-center text-xs font-bold text-black ${track.camelot.endsWith('A') ? 'bg-sky-400' : 'bg-emerald-400'}`}>
                  {track.camelot}
                </span>
              )}
            </button>
            {next && (
              <div className="flex justify-center py-0.5">
                <button type="button" onClick={() => onEdit(track, next)} className="flex items-center gap-1 rounded-full border border-neutral-700 px-3 py-1 text-xs text-neutral-300 hover:border-neutral-400">
                  {custom ? 'Custom' : 'Auto-Mix'}
                  <ChevronRight size={12} />
                </button>
              </div>
            )}
          </li>
        );
      })}
    </ol>
  );
}
