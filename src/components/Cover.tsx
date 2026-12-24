import { useEffect, useState } from 'react';
import { Music2 } from 'lucide-react';
import { hueOf } from '../hooks/useColors';

interface Props {
  blob?: Blob;
  seed?: string;
  className?: string;
}

export function useCoverUrl(blob?: Blob) {
  const [url, setUrl] = useState<string>();
  useEffect(() => {
    if (!blob) return setUrl(undefined);
    const next = URL.createObjectURL(blob);
    setUrl(next);
    return () => URL.revokeObjectURL(next);
  }, [blob]);
  return url;
}

export function Cover({ blob, seed = '', className = 'size-12 rounded-lg' }: Props) {
  const url = useCoverUrl(blob);
  if (url) return <img src={url} alt="" className={`shrink-0 object-cover ${className}`} />;
  const hue = hueOf(seed);
  return (
    <div
      className={`grid shrink-0 place-items-center text-white/80 ${className}`}
      style={{ background: `linear-gradient(135deg, hsl(${hue} 70% 55%), hsl(${(hue + 60) % 360} 65% 22%))` }}
    >
      <Music2 className="size-2/5" />
    </div>
  );
}
