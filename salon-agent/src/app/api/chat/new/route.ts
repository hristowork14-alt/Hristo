// POST /api/chat/new { salon } -> "Нов разговор": the client's chat with this salon starts
// fresh (the assistant forgets the old messages; the salon still sees everything).
import { NextResponse } from 'next/server';
import { getSql } from '@/lib/db';
import { requireClient } from '@/lib/client-auth';
import { getSalonBySlug } from '@/lib/salon';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(req: Request) {
  const auth = await requireClient(req);
  if ('error' in auth) return auth.error;
  const body = await req.json().catch(() => ({}));
  const salon = typeof body?.salon === 'string' ? await getSalonBySlug(body.salon) : null;
  if (!salon) return NextResponse.json({ error: 'salon_not_found' }, { status: 404 });
  await getSql()`
    update conversations c set context_from_message_id = (select max(id) from messages m where m.conversation_id = c.id),
                               pending_action = null, pending_action_at = null
    where c.salon_id = ${salon.id} and c.channel = 'web' and c.external_id = ${`client-${auth.client.auth_user_id}`}`;
  return NextResponse.json({ ok: true });
}
