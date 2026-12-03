// GET  /api/me/bookings                      -> the client's upcoming bookings (all salons)
// POST /api/me/bookings { action:'cancel', code } -> cancel one of them (no AI involved)
import { NextResponse } from 'next/server';
import { requireClient } from '@/lib/client-auth';
import { cancelClientBooking, clientBookings, clientSalons } from '@/lib/me';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  const auth = await requireClient(req);
  if ('error' in auth) return auth.error;
  return NextResponse.json({ bookings: await clientBookings(auth.client), salons: await clientSalons(auth.client) });
}

export async function POST(req: Request) {
  const auth = await requireClient(req);
  if ('error' in auth) return auth.error;
  const body = await req.json().catch(() => null);
  if (body?.action !== 'cancel' || typeof body.code !== 'string') return NextResponse.json({ error: 'invalid_request' }, { status: 400 });
  const ok = await cancelClientBooking(auth.client, body.code);
  return ok ? NextResponse.json({ ok: true }) : NextResponse.json({ error: 'booking_not_found' }, { status: 404 });
}
