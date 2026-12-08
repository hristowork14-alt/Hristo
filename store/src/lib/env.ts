import "server-only";

/** Server-side environment access with friendly defaults. */
export const env = {
  siteUrl: process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000",
  paymentsProvider: (process.env.PAYMENTS_PROVIDER ?? "stripe") as "stripe" | "simulator",
  stripeSecretKey: process.env.STRIPE_SECRET_KEY ?? "",
  stripeWebhookSecret: process.env.STRIPE_WEBHOOK_SECRET ?? "",
  stripeManagedPayments: (process.env.STRIPE_MANAGED_PAYMENTS ?? "true") !== "false",
  simulatorWebhookSecret: process.env.SIMULATOR_WEBHOOK_SECRET ?? "",
  resendApiKey: process.env.RESEND_API_KEY ?? "",
  emailFrom: process.env.EMAIL_FROM ?? "Novellum <onboarding@resend.dev>",
  contactInbox: process.env.CONTACT_INBOX ?? "",
};
