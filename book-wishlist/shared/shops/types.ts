import type { BookResult, ShopId } from '../types';

/** Every shop is searched through this interface, so more shops can be added later. */
export interface ShopAdapter {
  id: ShopId;
  /** `page` is 0-based. `hasMore` says whether another page exists. */
  search(query: string, signal: AbortSignal, page?: number): Promise<{ results: BookResult[]; hasMore: boolean }>;
}
