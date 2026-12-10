import "server-only";
import { connection } from "next/server";
import { cache } from "react";
import { brand } from "@/config/brand";
import { createAdminClient } from "@/lib/supabase/admin";
import { DEFAULT_SETTINGS, type Settings } from "@/lib/types";
import { EMAIL_RE, isCurrency, type Currency } from "@/lib/utils";

/** All rows of the settings table, read once per request. Empty if the database can't be reached. */
const loadRows = cache(async (): Promise<{ key: string; value: unknown }[]> => {
  // Settings can change at any time in the admin, so always read them at request time.
  await connection();
  try {
    const { data, error } = await createAdminClient().from("settings").select("key, value");
    if (error) throw new Error(error.message);
    return data ?? [];
  } catch (e) {
    console.warn("[settings] could not load settings", e instanceof Error ? e.message : e);
    return [];
  }
});

/** Numeric store rules (download limits, sample length, membership prices…). */
export const getSettings = cache(async (): Promise<Settings> => {
  const out: Settings = { ...DEFAULT_SETTINGS };
  for (const row of await loadRows()) {
    if (row.key in out) {
      const n = Number(row.value);
      if (Number.isFinite(n)) (out as unknown as Record<string, number>)[row.key] = n;
    }
  }
  return out;
});

export interface StoreSettings {
  /** Store name shown in page titles, the footer, contact and legal pages and emails. */
  name: string;
  /** Public contact address (the brand file's placeholder until one is saved in Settings). */
  contactEmail: string;
  /** Currency for visitors who haven't picked one yet. Both currencies stay available. */
  defaultCurrency: Currency;
}

export const STORE_DEFAULTS: StoreSettings = { name: brand.name, contactEmail: brand.contact.email, defaultCurrency: "USD" };

/** True once a real address is set (not the "[CONTACT EMAIL]" placeholder). */
export const hasContactEmail = (s: StoreSettings) => EMAIL_RE.test(s.contactEmail);

/** Store identity set in Admin → Settings, falling back to config/brand.ts. */
export const getStoreSettings = cache(async (): Promise<StoreSettings> => {
  const out = { ...STORE_DEFAULTS };
  for (const row of await loadRows()) {
    const v = row.value;
    if (row.key === "store_name" && typeof v === "string" && v.trim()) out.name = v.trim();
    else if (row.key === "contact_email" && typeof v === "string" && EMAIL_RE.test(v)) out.contactEmail = v;
    else if (row.key === "default_currency" && isCurrency(v)) out.defaultCurrency = v;
  }
  return out;
});
