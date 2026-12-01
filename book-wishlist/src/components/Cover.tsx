import { BookOpen } from 'lucide-react';
import { useState } from 'react';
import { useT } from '@/i18n/i18n';
import { cn } from '@/lib/cn';

/** Book cover with a typographic placeholder when the image is missing or fails to load. */
export function Cover({ src, title, className }: { src: string | null; title: string; className?: string }) {
  const { t } = useT();
  const [failed, setFailed] = useState(false);
  return (
    <div className={cn('relative aspect-[4/5] shrink-0 overflow-hidden rounded-sm bg-accent-soft shadow-sm ring-1 ring-line', className)}>
      {src && !failed ? (
        <img
          src={src}
          alt=""
          loading="lazy"
          decoding="async"
          referrerPolicy="no-referrer"
          onError={() => setFailed(true)}
          className="h-full w-full object-cover"
        />
      ) : (
        <div
          className="flex h-full w-full flex-col items-center justify-center gap-1 p-1 text-center text-accent"
          title={t('coverMissing')}
        >
          <BookOpen className="h-1/3 w-1/3" aria-hidden />
          <span className="line-clamp-3 font-serif text-[10px] leading-tight">{title}</span>
        </div>
      )}
    </div>
  );
}
