import type { ReactNode } from 'react';
import { useBack } from '../hooks/useBack';

export function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  useBack(onClose);
  return (
    <div className="fixed inset-0 z-40 flex items-end justify-center bg-black/70 backdrop-blur-sm" onClick={onClose}>
      <div role="dialog" aria-label={title} className="max-h-[75vh] w-full max-w-lg overflow-y-auto rounded-t-3xl bg-neutral-900 p-5 pb-[max(1.5rem,env(safe-area-inset-bottom))]" onClick={(e) => e.stopPropagation()}>
        <div className="mx-auto mb-4 h-1 w-10 rounded-full bg-neutral-700" />
        <h3 className="mb-3 truncate text-lg font-bold">{title}</h3>
        {children}
      </div>
    </div>
  );
}
