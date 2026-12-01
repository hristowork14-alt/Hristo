import type { BookResult, ShopId } from '../types';
import type { ShopAdapter } from './types';

export interface MultiSearchResult {
  results: BookResult[];
  failedShops: ShopId[];
}

/**
 * Searches all shops in parallel with a shared time budget. A shop that errors or runs out of
 * time is reported in failedShops; the others' results are still returned.
 */
export async function searchShops(adapters: ShopAdapter[], query: string, timeoutMs: number): Promise<MultiSearchResult> {
  const settled = await Promise.all(
    adapters.map(async (adapter) => {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), timeoutMs);
      try {
        return { id: adapter.id, ok: true as const, results: await adapter.search(query, controller.signal) };
      } catch (error) {
        console.warn(`[search] ${adapter.id} failed:`, error instanceof Error ? error.message : error);
        return { id: adapter.id, ok: false as const, results: [] };
      } finally {
        clearTimeout(timer);
      }
    }),
  );
  return {
    results: settled.flatMap((s) => s.results),
    failedShops: settled.filter((s) => !s.ok).map((s) => s.id),
  };
}
