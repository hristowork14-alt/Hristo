import "server-only";
import { cookies } from "next/headers";
import { getStoreSettings } from "@/lib/data/settings";
import { CURRENCY_COOKIE, isCurrency, type Currency } from "@/lib/utils";

export async function getCurrency(): Promise<Currency> {
  const store = await cookies();
  const v = store.get(CURRENCY_COOKIE)?.value;
  // No choice yet: use the default currency from Admin → Settings.
  return isCurrency(v) ? v : (await getStoreSettings()).defaultCurrency;
}
