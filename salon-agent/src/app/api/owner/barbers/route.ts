// GET /api/owner/barbers, PUT /api/owner/barbers {barbers: [{id?, name, active}]}
// The agent books customers with these people; changes apply on the next chat message.
import { NextResponse } from 'next/server';
import { requireMember, requireOwner } from '@/lib/auth';
import { BarbersInput, listAllBarbers, saveBarbers } from '@/lib/owner';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  const auth = await requireMember(req);
  if (auth instanceof NextResponse) return auth;
  return NextResponse.json({ barbers: await listAllBarbers(auth.salon) });
}

export async function PUT(req: Request) {
  const auth = await requireOwner(req);
  if (auth instanceof NextResponse) return auth;
  const body = BarbersInput.safeParse(await req.json().catch(() => null));
  if (!body.success) return NextResponse.json({ error: 'invalid_request' }, { status: 400 });
  return NextResponse.json({ barbers: await saveBarbers(auth.salon, body.data) });
}
