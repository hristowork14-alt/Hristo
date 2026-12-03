// POST /api/chat  { message, salon }  ->  { reply, conversation_id, handoff }
// Web chat needs a client login (Authorization: Bearer <Supabase token>). Each client has
// their own private conversation per salon, and the assistant already knows their name and phone.
import { NextResponse } from 'next/server';
import { z } from 'zod';
import { handleChat } from '@/lib/agent';
import { requireClient } from '@/lib/client-auth';
import { resolveClientSalon } from '@/lib/me';
import { getSalonBySlug } from '@/lib/salon';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 60; // the agent may call several tools

const Body = z.object({
  message: z.string().trim().min(1).max(2000),
  salon: z.string().max(80).optional(), // salon slug from the link; defaults to the client's last salon
  session_id: z.string().max(100).optional(), // older clients still send it; ignored
});

export async function POST(req: Request) {
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: 'invalid_request', details: parsed.error.issues.map((i) => i.message) }, { status: 400 });
  }
  const { message, salon: slug } = parsed.data;
  try {
    const auth = await requireClient(req);
    if ('error' in auth) return auth.error;
    const { client } = auth;
    if (slug && !(await getSalonBySlug(slug))) return NextResponse.json({ error: 'salon_not_found' }, { status: 404 });
    const salon = await resolveClientSalon(client, slug);
    if (!salon) return NextResponse.json({ error: 'salon_not_found' }, { status: 404 });
    const out = await handleChat({
      salonId: salon.id, channel: 'web', externalId: `client-${client.auth_user_id}`, text: message,
      customer: { name: client.name, phone: client.phone }, clientId: client.id,
    });
    return NextResponse.json({ reply: out.reply, conversation_id: out.conversationId, handoff: out.handoff });
  } catch (e) {
    if (e instanceof Error && e.message === 'salon_not_found') {
      return NextResponse.json({ error: 'salon_not_found' }, { status: 404 });
    }
    console.error('[api/chat]', e);
    return NextResponse.json({ error: 'internal_error' }, { status: 500 });
  }
}
