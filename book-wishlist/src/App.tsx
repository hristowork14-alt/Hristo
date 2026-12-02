import { Loader2 } from 'lucide-react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { Toaster } from 'sonner';
import { Layout } from '@/components/Layout';
import { AuthProvider, useAuth } from '@/lib/auth';
import { WishlistProvider } from '@/lib/wishlist';
import { LoginPage } from '@/pages/LoginPage';
import { SearchPage } from '@/pages/SearchPage';
import { WishlistPage } from '@/pages/WishlistPage';

export function App() {
  return (
    <>
      <AuthProvider>
        <Gate />
      </AuthProvider>
      {/* Top of the screen keeps toasts clear of floating hosting badges in the bottom corner. */}
      <Toaster position="top-center" richColors closeButton theme="system" />
    </>
  );
}

function Gate() {
  const { user, loading } = useAuth();
  if (loading) return <Loader2 className="mx-auto mt-32 h-6 w-6 animate-spin text-muted" aria-label="…" />;
  if (!user) return <LoginPage />;
  return (
    <WishlistProvider key={user.id} userId={user.id}>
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
