// POST /api/owner/join {joinCode} — a logged-in user with no salon asks to join one.
import { NextResponse } from 'next/server';
import { verifyToken } from '@/lib/auth';
import { JoinInput, requestAccessForUser } from '@/lib/signup';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(req: Request) {
  const user = await verifyToken(req);
  if (!user) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  const body = JoinInput.safeParse(await req.json().catch(() => null));
  if (!body.success) return NextResponse.json({ error: 'bad_join_code' }, { status: 400 });
  const result = await requestAccessForUser(user.email, body.data.joinCode);
  if (!result.ok) return NextResponse.json({ error: result.error }, { status: result.status });
  return NextResponse.json(result);
}
