import { useState } from 'react';
import { Watch } from 'lucide-react';
import { resolveAssetUrl } from '../data/watches';

interface WatchImageProps {
  src: string;
  alt: string;
  title: string;
  className?: string;
  priority?: boolean;
}

export function WatchImage({
  src,
  alt,
  title,
  className = '',
  priority = false,
}: WatchImageProps) {
  const [failed, setFailed] = useState(false);

  if (failed) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-[#f3f3f1] text-[#6b6b68] select-none ${className}`}
        role="img"
        aria-label={alt}
      >
        <div className="flex h-16 w-16 items-center justify-center rounded-full border border-[#dcdcd7] bg-white/70 mb-3">
          <Watch className="h-7 w-7 stroke-[1.25] text-[#4a4d52]" aria-hidden="true" />
        </div>
        <span className="font-display text-lg tracking-wide text-[#141413]">{title}</span>
      </div>
    );
  }

  return (
    <img
      src={resolveAssetUrl(src)}
      alt={alt}
      loading={priority ? 'eager' : 'lazy'}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={`object-cover object-center ${className}`}
    />
  );
}
