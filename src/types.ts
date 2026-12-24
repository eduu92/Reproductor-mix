export type DeckId = 'A' | 'B';
export type TransitionType = 'fade' | 'bass' | 'echo';

export interface Track {
  id: string;
  title: string;
  artist: string;
  duration: number;
  bpm: number | null;
  beatOffset: number;
  camelot: string | null;
  peaks: number[];
  cover?: Blob;
  /** Web: copia del audio guardada en IndexedDB */
  file?: Blob;
  /** Android: content:// de MediaStore (no se duplica el audio) */
  uri?: string;
}

export interface Transition {
  /** "idSaliente>idEntrante" */
  key: string;
  mode: 'auto' | 'custom';
  /** Segundos antes del final en que entra la siguiente */
  seconds: number;
  type: TransitionType;
}

export const transitionKey = (from: string, to: string) => `${from}>${to}`;
