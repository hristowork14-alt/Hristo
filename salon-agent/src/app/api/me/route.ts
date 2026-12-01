// GET /api/me -> what kind of account is logged in (owner / staff / pending / client / none).
import { NextResponse } from 'next/server';
import { verifyToken } from '@/lib/auth';
import { whoAmI } from '@/lib/me';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  const user = await verifyToken(req);
  if (!user) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  return NextResponse.json({ email: user.email, ...(await whoAmI(user.email)) });
}
