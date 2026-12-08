import type { Currency } from "@/lib/utils";

/**
 * Provider-neutral payment interface. The rest of the app only talks to
 * this shape, so Stripe can be swapped for Paddle, Polar, etc. by writing a
 * new adapter in this folder and pointing PAYMENTS_PROVIDER at it.
 */
export interface CheckoutLine {
  name: string;
  description?: string;
  amountCents: number;
  imageUrl?: string | null;
}

export interface CreateCheckoutInput {
  /** Our checkout_sessions.id — echoed back in webhooks. */
  sessionId: string;
  mode: "payment" | "subscription";
  currency: Currency;
  lines: CheckoutLine[];
  email: string;
  userId: string;
  successUrl: string;
  cancelUrl: string;
}

export type PaymentEvent =
  | {
      type: "checkout.completed";
      eventId: string;
      checkoutSessionId: string | null;
      providerOrderId: string;
      providerPaymentId: string | null;
      providerSubscriptionId: string | null;
      providerCustomerId: string | null;
      email: string | null;
      currency: string;
      subtotalCents: number;
      discountCents: number;
      taxCents: number;
      totalCents: number;
      receiptUrl: string | null;
      testMode: boolean;
    }
  | {
      type: "subscription.updated";
      eventId: string;
      providerSubscriptionId: string;
      providerCustomerId: string | null;
      userId: string | null;
      checkoutSessionId: string | null;
      email: string | null;
      status: string;
      currentPeriodEnd: string | null;
      cancelAtPeriodEnd: boolean;
      endsAt: string | null;
      currency: string | null;
      priceCents: number | null;
      testMode: boolean;
    }
  | {
      type: "payment.refunded";
      eventId: string;
      providerPaymentId: string;
      fullyRefunded: boolean;
    }
  | { type: "ignored"; eventId: string; name: string };

export interface PaymentProvider {
  id: "stripe" | "simulator";
  /** Name stored on orders/subscriptions rows. */
  recordName: string;
  createCheckout(input: CreateCheckoutInput): Promise<{ url: string; providerCheckoutId: string }>;
  /** Verifies the signature and converts the raw webhook into neutral events. Throws on a bad signature. */
  parseWebhook(rawBody: string, headers: Headers): Promise<{ eventId: string; eventName: string; events: PaymentEvent[] }>;
  /** A link where the customer can manage or cancel their membership. */
  createPortalUrl(customerId: string, returnUrl: string): Promise<string | null>;
}
