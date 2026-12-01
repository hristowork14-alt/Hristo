import { Loader2 } from 'lucide-react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { Toaster } from 'sonner';
import { Layout } from '@/components/Layout';
import { useT } from '@/i18n/i18n';
import { AuthProvider, useAuth } from '@/lib/auth';
import { isConfigured } from '@/lib/supabase';
import { WishlistProvider } from '@/lib/wishlist';
import { LoginPage } from '@/pages/LoginPage';
import { SearchPage } from '@/pages/SearchPage';
import { WishlistPage } from '@/pages/WishlistPage';

export function App() {
  return (
    <>
      {isConfigured ? (
        <AuthProvider>
          <Gate />
        </AuthProvider>
      ) : (
        <SetupNeeded />
      )}
      {/* Top: the bottom-right corner is taken by Netlify's floating site badge. */}
      <Toaster position="top-center" richColors closeButton theme="system" />
    </>
  );
}

function Gate() {
  const { session, loading } = useAuth();
  if (loading) return <Loader2 className="mx-auto mt-32 h-6 w-6 animate-spin text-muted" aria-label="…" />;
  if (!session) return <LoginPage />;
  return (
    <WishlistProvider key={session.user.id} userId={session.user.id}>
      <Layout>
        <Routes>
          <Route path="/" element={<WishlistPage />} />
          <Route path="/search" element={<SearchPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Layout>
    </WishlistProvider>
  );
}

function SetupNeeded() {
  const { t } = useT();
  return (
    <div className="mx-auto max-w-md px-4 pt-32">
      <h1 className="font-serif text-2xl font-semibold">{t('setupTitle')}</h1>
      <p className="mt-2 text-muted">{t('setupText')}</p>
    </div>
  );
}
