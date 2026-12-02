import { copyFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { VitePWA } from 'vite-plugin-pwa';
import { defineConfig } from 'vitest/config';

const fromRoot = (path: string) => fileURLToPath(new URL(path, import.meta.url));

// Where the app is served from: '/' on Netlify, '/Hristo/' on GitHub Pages (set by the workflow).
const base = process.env.VITE_BASE ?? '/';

// GitHub Pages has no rewrite rules: serving index.html as the 404 page makes deep links like
// /Hristo/search load the app, which then shows the right page.
const spaFallback = {
  name: 'spa-404-fallback',
  closeBundle() {
    const dist = fromRoot('./dist');
    if (existsSync(`${dist}/index.html`)) copyFileSync(`${dist}/index.html`, `${dist}/404.html`);
  },
};

export default defineConfig({
  base,
  plugins: [
    spaFallback,
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['icon.svg', 'apple-touch-icon.png'],
      manifest: {
        name: 'Книжен списък — Book Wishlist',
        short_name: 'Книги',
        description: 'Списък с книги, които искаш да купиш. A wishlist of books to buy.',
        lang: 'bg',
        start_url: base,
        scope: base,
        display: 'standalone',
        background_color: '#f6f1e7',
        theme_color: '#7a2e1f',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        // The app shell works offline; data (Supabase, search) always needs the network.
        navigateFallback: `${base}index.html`,
        globPatterns: ['**/*.{js,css,html,svg,png,woff2}'],
      },
    }),
  ],
  resolve: {
    alias: {
      '@': fromRoot('./src'),
      '@shared': fromRoot('./shared'),
    },
  },
  build: {
    sourcemap: false,
  },
  test: {
    include: process.env.LIVE ? ['scripts/**/*.live.test.ts'] : ['tests/**/*.test.ts'],
    environment: 'node',
  },
});
