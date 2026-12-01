// POST /api/signup
//   {kind:"owner", email, password, salonName, phone?} -> new login + new salon (owner)
//   {kind:"staff", email, password, joinCode}           -> new login + pending request to join
import { NextResponse } from 'next/server';
import { clientIp, createOwnerSignup, OwnerInput, requestStaffAccess, StaffInput } from '@/lib/signup';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  const owner = OwnerInput.safeParse(body);
  const staff = StaffInput.safeParse(body);
  if (!owner.success && !staff.success) {
    const issues = (body?.kind === 'staff' ? staff.error : owner.error)?.issues ?? [];
    const short = issues.some((i) => i.message === 'password_too_short');
    return NextResponse.json({ error: short ? 'password_too_short' : 'invalid_request', fields: issues.map((i) => i.path.join('.')) }, { status: 400 });
  }
  const ip = clientIp(req);
  const result = owner.success ? await createOwnerSignup(owner.data, ip) : await requestStaffAccess(staff.data!, ip);
  if (!result.ok) return NextResponse.json({ error: result.error }, { status: result.status });
  return NextResponse.json(result);
}
