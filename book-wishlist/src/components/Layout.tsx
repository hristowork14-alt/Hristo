import { BookHeart, LogOut, Search } from 'lucide-react';
import type { ReactNode } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import { useT } from '@/i18n/i18n';
import { useAuth } from '@/lib/auth';
import { cn } from '@/lib/cn';
import { LanguageSwitch } from './LanguageSwitch';

export function Layout({ children }: { children: ReactNode }) {
  const { t } = useT();
  const navigate = useNavigate();
  const { signOut } = useAuth();
  // Go back to the list's address first, so the next sign-in opens the list.
  const handleSignOut = () => {
    navigate('/', { replace: true });
    void signOut();
  };
  const tab = ({ isActive }: { isActive: boolean }) =>
    cn(
      'inline-flex items-center gap-2 rounded-full px-3.5 py-2 text-sm font-medium transition-colors',
      isActive ? 'bg-accent text-accent-ink' : 'text-muted hover:bg-accent-soft hover:text-ink',
    );

  return (
    // pb-28: extra bottom space so the last row can scroll clear of Netlify's floating site badge.
    <div className="mx-auto flex min-h-dvh max-w-3xl flex-col px-4 pb-28">
      <header className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3 pt-5 pb-4">
        <NavLink to="/" className="font-serif text-2xl font-semibold tracking-tight text-ink">
          {t('appName')}
        </NavLink>
        <div className="flex items-center gap-1">
          <LanguageSwitch />
          <button
            type="button"
            onClick={handleSignOut}
            className="inline-flex h-9 w-9 items-center justify-center rounded-full text-muted hover:bg-accent-soft hover:text-ink"
            title={t('signOut')}
            aria-label={t('signOut')}
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
        <nav className="flex w-full gap-1 border-b border-line pb-3" aria-label={t('appName')}>
          <NavLink to="/" end className={tab}>
            <BookHeart className="h-4 w-4" aria-hidden />
            {t('navWishlist')}
          </NavLink>
          <NavLink to="/search" className={tab}>
            <Search className="h-4 w-4" aria-hidden />
            {t('navSearch')}
          </NavLink>
        </nav>
      </header>
      <main className="flex-1">{children}</main>
    </div>
  );
}
