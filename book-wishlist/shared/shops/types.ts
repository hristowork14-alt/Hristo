import type { BookResult, ShopId } from '../types';

/** Every shop is searched through this interface, so more shops can be added later. */
export interface ShopAdapter {
  id: ShopId;
  search(query: string, signal: AbortSignal): Promise<BookResult[]>;
}
