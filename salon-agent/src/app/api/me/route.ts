// GET /api/me    -> what kind of account is logged in (owner / staff / pending / client / none).
// DELETE /api/me -> a client deletes their account (future bookings cancelled, chats deleted).
import { NextResponse } from 'next/server';
import { verifyToken } from '@/lib/auth';
import { requireClient } from '@/lib/client-auth';
import { deleteClientAccount, whoAmI } from '@/lib/me';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  const user = await verifyToken(req);
  if (!user) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  return NextResponse.json({ email: user.email, ...(await whoAmI(user.email)) });
}

export async function DELETE(req: Request) {
  const auth = await requireClient(req);
  if ('error' in auth) return auth.error;
  await deleteClientAccount(auth.client);
  return NextResponse.json({ ok: true });
}
