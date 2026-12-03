import type { Backend } from './backend';
import { createDemoBackend } from './demoBackend';
import { createNeonBackend } from './neonBackend';

const neonUrl = import.meta.env.VITE_NEON_URL as string | undefined;
const demo = import.meta.env.VITE_DEMO_MODE === 'true';

/** null = not configured (no Neon URL and not in demo mode). */
export const backend: Backend | null = demo ? createDemoBackend() : neonUrl ? createNeonBackend(neonUrl) : null;
