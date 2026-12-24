import { useEffect, useState } from 'react';
import { Music2 } from 'lucide-react';

export function Cover({ blob, className = 'size-12 rounded' }: { blob?: Blob; className?: string }) {
  const [url, setUrl] = useState<string>();

  useEffect(() => {
    if (!blob) return setUrl(undefined);
    const next = URL.createObjectURL(blob);
    setUrl(next);
    return () => URL.revokeObjectURL(next);
  }, [blob]);

  return url ? (
    <img src={url} alt="" className={`shrink-0 object-cover ${className}`} />
  ) : (
    <div className={`grid shrink-0 place-items-center bg-gradient-to-br from-emerald-900 to-neutral-800 text-neutral-400 ${className}`}>
      <Music2 className="size-2/5" />
    </div>
  );
}
