import { NextResponse, type NextRequest } from "next/server";
import { handlePaymentEvent } from "@/lib/fulfillment";
import { getPaymentProvider } from "@/lib/payments";
import { createAdminClient } from "@/lib/supabase/admin";

export const runtime = "nodejs";

/**
 * Stripe (and the local simulator) post payment events here.
 * The signature is verified, every event is stored once, and fulfilment is idempotent.
 * A 500 makes Stripe retry later, which is what we want if something failed half-way.
 */
export async function POST(req: NextRequest) {
  const raw = await req.text();
  const provider = getPaymentProvider();
  let parsed: Awaited<ReturnType<typeof provider.parseWebhook>>;
  try {
    parsed = await provider.parseWebhook(raw, req.headers);
  } catch (err) {
    console.warn("[webhook] rejected:", err instanceof Error ? err.message : err);
    return NextResponse.json({ error: "Invalid signature" }, { status: 400 });
  }

  const admin = createAdminClient();
  const { data: seen } = await admin
    .from("webhook_events")
    .select("id, processed_at")
    .eq("provider", provider.recordName)
    .eq("event_id", parsed.eventId)
    .maybeSingle();
  if (seen?.processed_at) return NextResponse.json({ received: true, duplicate: true });

  if (!seen) {
    const { error } = await admin
      .from("webhook_events")
      .insert({ provider: provider.recordName, event_id: parsed.eventId, event_name: parsed.eventName, payload: JSON.parse(raw) });
    if (error && error.code !== "23505") console.error("[webhook] could not log event", error);
  }

  try {
    for (const event of parsed.events) await handlePaymentEvent(event, provider.recordName);
    await admin
      .from("webhook_events")
      .update({ processed_at: new Date().toISOString(), error: null })
      .eq("provider", provider.recordName)
      .eq("event_id", parsed.eventId);
    return NextResponse.json({ received: true });
  } catch (err) {
    console.error(`[webhook] ${parsed.eventName} failed`, err);
    await admin
      .from("webhook_events")
      .update({ error: err instanceof Error ? err.message.slice(0, 1000) : "unknown error" })
      .eq("provider", provider.recordName)
      .eq("event_id", parsed.eventId);
    return NextResponse.json({ error: "Processing failed" }, { status: 500 });
  }
}
