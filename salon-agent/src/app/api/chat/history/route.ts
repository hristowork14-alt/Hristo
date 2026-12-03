// GET /api/chat/history?salon=slug  -> the visible lines of the logged-in client's chat with
// that salon (including follow-ups and reminders sent meanwhile). Only their own chat.
import { NextResponse } from 'next/server';
import { getSql } from '@/lib/db';
import { requireClient } from '@/lib/client-auth';
import { getSalonBySlug } from '@/lib/salon';
import { clientSalonFor } from '@/lib/me';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  const auth = await requireClient(req);
  if ('error' in auth) return auth.error;
  const { client } = auth;
  const slug = new URL(req.url).searchParams.get('salon');
  const salon = slug ? await getSalonBySlug(slug) : await clientSalonFor(client);
  if (!salon) return NextResponse.json({ error: 'salon_not_found' }, { status: 404 });
  // After "Нов разговор" the client sees (and the assistant remembers) only the new part.
  const rows = await getSql()`
    select m.role, m.text from messages m join conversations c on c.id = m.conversation_id
    where c.salon_id = ${salon.id} and c.channel = 'web' and c.external_id = ${`client-${client.auth_user_id}`}
      and m.id > coalesce(c.context_from_message_id, 0)
      and m.text is not null and m.text <> ''
    order by m.id`;
  return NextResponse.json({ messages: rows.map((r) => ({ from: r.role === 'user' ? 'me' : 'agent', text: r.text })) });
}
