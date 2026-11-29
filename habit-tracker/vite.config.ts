import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { defineConfig } from 'vitest/config';

export default defineConfig(({ mode }) => ({
  base: mode === 'demo' ? './' : '/',
  plugins: [react(), tailwindcss()],
  build: { outDir: mode === 'demo' ? 'dist-demo' : 'dist' },
  test: { include: ['tests/**/*.test.ts'], environment: 'node' },
}));
