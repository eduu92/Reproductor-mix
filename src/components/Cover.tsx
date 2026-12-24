import { useEffect, useState } from 'react';
import { Music2 } from 'lucide-react';

export function Cover({ blob }: { blob?: Blob }) {
  const [url, setUrl] = useState<string>();

  useEffect(() => {
    if (!blob) return setUrl(undefined);
    const next = URL.createObjectURL(blob);
    setUrl(next);
    return () => URL.revokeObjectURL(next);
  }, [blob]);

  return url ? (
    <img src={url} alt="" className="size-12 shrink-0 rounded object-cover" />
  ) : (
    <div className="grid size-12 shrink-0 place-items-center rounded bg-neutral-800 text-neutral-500">
      <Music2 size={20} />
    </div>
  );
}
