import "server-only";
import { getStoreSettings } from "@/lib/data/settings";

/** Store name from Admin → Settings (falls back to config/brand.ts). */
export async function StoreName() {
  return <>{(await getStoreSettings()).name}</>;
}

/** Contact email from Admin → Settings (falls back to config/brand.ts). */
export async function StoreContactEmail() {
  return <>{(await getStoreSettings()).contactEmail}</>;
}
