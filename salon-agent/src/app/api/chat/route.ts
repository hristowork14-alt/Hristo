// POST /api/chat  { session_id, message }  ->  { reply, conversation_id, handoff }
import { NextResponse } from 'next/server';
import { z } from 'zod';
import { handleChat } from '@/lib/agent';
import { verifyToken } from '@/lib/auth';
import { findClient, resolveClientSalon } from '@/lib/me';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 60; // the agent may call several tools

const Body = z.object({
  session_id: z.string().trim().min(8).max(100).regex(/^[\w-]+$/, 'letters, digits, _ and - only'),
  message: z.string().trim().min(1).max(2000),
  salon: z.string().max(60).optional(), // salon slug; defaults to DEFAULT_SALON_SLUG
});

export async function POST(req: Request) {
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: 'invalid_request', details: parsed.error.issues.map((i) => i.message) }, { status: 400 });
  }
  const { session_id, message, salon } = parsed.data;
  try {
    // A logged-in client: their own conversation (on any device), their salon, and the agent
    // already knows their name and phone. Anyone else chats anonymously, as before.
    const user = req.headers.get('authorization') ? await verifyToken(req) : null;
    const client = user ? await findClient(user.email) : null;
    // The salon from the link the client opened (or their saved / default salon).
    const clientSalon = client ? await resolveClientSalon(client, salon) : null;
    const out = client && clientSalon
      ? await handleChat({
          salonId: clientSalon.id, channel: 'web', externalId: `client-${client.auth_user_id}`, text: message,
          customer: { name: client.name, phone: client.phone },
        })
      : await handleChat({ salonSlug: salon, channel: 'web', externalId: session_id, text: message });
    return NextResponse.json({ reply: out.reply, conversation_id: out.conversationId, handoff: out.handoff });
  } catch (e) {
    if (e instanceof Error && e.message === 'salon_not_found') {
      return NextResponse.json({ error: 'salon_not_found' }, { status: 404 });
    }
    console.error('[api/chat]', e);
    return NextResponse.json({ error: 'internal_error' }, { status: 500 });
  }
}
