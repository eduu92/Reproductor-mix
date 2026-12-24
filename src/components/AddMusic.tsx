import type { ChangeEvent } from 'react';
import { FolderOpen, Plus, Smartphone } from 'lucide-react';
import type { Player } from '../hooks/usePlayer';
import { isAndroid } from '../native/music';

const button = 'flex cursor-pointer items-center gap-2 rounded-full bg-white/10 px-4 py-2 text-sm active:bg-white/20';

export function AddMusic({ player }: { player: Player }) {
  const pick = (e: ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) player.addFiles(e.target.files);
    e.target.value = '';
  };
  return (
    <div className="flex flex-wrap gap-2">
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
    </div>
  );
}
