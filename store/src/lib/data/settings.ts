import "server-only";
import { cache } from "react";
import { createAdminClient } from "@/lib/supabase/admin";
import { DEFAULT_SETTINGS, type Settings } from "@/lib/types";

export const getSettings = cache(async (): Promise<Settings> => {
  const admin = createAdminClient();
  const { data } = await admin.from("settings").select("key, value");
  const out: Settings = { ...DEFAULT_SETTINGS };
  for (const row of data ?? []) {
    if (row.key in out) {
      const n = Number(row.value);
      if (Number.isFinite(n)) (out as unknown as Record<string, number>)[row.key] = n;
    }
  }
  return out;
});
