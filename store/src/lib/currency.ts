import "server-only";
import { cookies } from "next/headers";
import { CURRENCY_COOKIE, isCurrency, type Currency } from "@/lib/utils";

export async function getCurrency(): Promise<Currency> {
  const store = await cookies();
  const v = store.get(CURRENCY_COOKIE)?.value;
  return isCurrency(v) ? v : "USD";
}
