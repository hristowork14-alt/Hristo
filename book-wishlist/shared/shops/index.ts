import type { BookResult, ShopId } from '../types';
import type { ShopAdapter } from './types';

export interface MultiSearchResult {
  results: BookResult[];
  failedShops: ShopId[];
  hasMore: boolean;
}

/**
 * Searches all shops in parallel with a shared time budget. A shop that errors or runs out of
 * time is reported in failedShops; the others' results are still returned.
 */
export async function searchShops(adapters: ShopAdapter[], query: string, timeoutMs: number, page = 0): Promise<MultiSearchResult> {
  const settled = await Promise.all(
    adapters.map(async (adapter) => {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), timeoutMs);
      try {
        const found = await adapter.search(query, controller.signal, page);
        return { id: adapter.id, ok: true as const, ...found };
      } catch (error) {
        console.warn(`[search] ${adapter.id} failed:`, error instanceof Error ? error.message : error);
        return { id: adapter.id, ok: false as const, results: [], hasMore: false };
      } finally {
        clearTimeout(timer);
      }
    }),
  );
  return {
    results: settled.flatMap((s) => s.results),
    failedShops: settled.filter((s) => !s.ok).map((s) => s.id),
    hasMore: settled.some((s) => s.hasMore),
  };
}
