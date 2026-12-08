import "server-only";
import { env } from "@/lib/env";
import { stripeProvider } from "@/lib/payments/stripe";
import { simulatorProvider } from "@/lib/payments/simulator";
import type { PaymentProvider } from "@/lib/payments/types";

/** The one place that decides which payment provider the store uses. */
export function getPaymentProvider(): PaymentProvider {
  return env.paymentsProvider === "simulator" ? simulatorProvider : stripeProvider;
}

export type { PaymentProvider, PaymentEvent, CheckoutLine } from "@/lib/payments/types";
