import { useT, type Lang } from '@/i18n/i18n';
import { cn } from '@/lib/cn';

export function LanguageSwitch() {
  const { lang, setLang, t } = useT();
  const option = (value: Lang, label: string) => (
    <button
      type="button"
      onClick={() => setLang(value)}
      aria-pressed={lang === value}
      className={cn(
        'rounded-full px-2.5 py-1 text-xs font-semibold tracking-wide transition-colors',
        lang === value ? 'bg-ink text-paper' : 'text-muted hover:text-ink',
      )}
    >
      {label}
    </button>
  );
  return (
    <div role="group" aria-label={t('language')} className="inline-flex rounded-full border border-line bg-card p-0.5">
      {option('bg', 'БГ')}
      {option('en', 'EN')}
    </div>
  );
}
