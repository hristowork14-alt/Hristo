import "server-only";
import { configFromEnv, createDb, type Db } from "@/lib/db/core";

let cached: Db | null = null;

/**
 * Server-side database + storage client (Neon). It has full access, so only use
 * it in trusted server code, after checking who the visitor is.
 * (The folder keeps its old name so existing imports stay unchanged.)
 */
export function createAdminClient() {
  cached ??= createDb(configFromEnv());
  return cached;
}

/** Catalog reads. Same client: published-only filtering happens in the queries. */
export function createPublicClient() {
  return createAdminClient();
}
