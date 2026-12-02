import { useEffect, useState } from 'react';
import { ImageOff } from 'lucide-react';

interface ResilientImageProps {
  src?: string | null;
  alt: string;
  className?: string;
  emptyLabel?: string;
  errorLabel?: string;
}

export function ResilientImage({
  src,
  alt,
  className = 'w-full h-40',
  emptyLabel = 'ไม่มีรูปภาพแนบ',
  errorLabel = 'ไม่สามารถโหลดรูปภาพได้',
}: ResilientImageProps) {
  const [hasError, setHasError] = useState(false);

  useEffect(() => {
    setHasError(false);
  }, [src]);

  if (!src) {
    return (
      <div
        className={`flex flex-col items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-slate-100/80 px-3 py-4 text-center text-slate-500 ${className}`}
      >
        <ImageOff className="h-5 w-5 text-slate-400" aria-hidden="true" />
        <span className="text-xs font-medium">{emptyLabel}</span>
      </div>
    );
  }

  if (hasError) {
    return (
      <div
        role="alert"
        className={`flex flex-col items-center justify-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50/70 px-3 py-4 text-center text-rose-700 ${className}`}
      >
        <ImageOff className="h-5 w-5 text-rose-500" aria-hidden="true" />
        <span className="text-xs font-medium">{errorLabel}</span>
        <span className="max-w-full truncate text-[11px] text-rose-600">{alt}</span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setHasError(true)}
      className={`rounded-lg border border-slate-200 object-cover bg-slate-100 ${className}`}
    />
  );
}
