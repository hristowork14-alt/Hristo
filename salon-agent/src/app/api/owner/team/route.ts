// GET  /api/owner/team                       -> team members
// POST /api/owner/team {action:"add", email}  -> creates a staff login, returns a one-time temporary password
// POST /api/owner/team {action:"reset", id}   -> new temporary password for a staff login
// POST /api/owner/team {action:"remove", id}  -> removes a staff member's access
// Owner only.
import { NextResponse } from 'next/server';
import { requireOwner } from '@/lib/auth';
import { AddInput, addStaff, IdInput, listTeam, removeStaff, resetStaffPassword } from '@/lib/team';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  const auth = await requireOwner(req);
  if (auth instanceof NextResponse) return auth;
  return NextResponse.json({ members: await listTeam(auth.salon) });
}

export async function POST(req: Request) {
  const auth = await requireOwner(req);
  if (auth instanceof NextResponse) return auth;
  const body = await req.json().catch(() => null);
  const add = AddInput.safeParse(body);
  const byId = IdInput.safeParse(body);
  if (!add.success && !byId.success) return NextResponse.json({ error: 'invalid_request' }, { status: 400 });

  const result = add.success
    ? await addStaff(auth.salon, add.data.email)
    : byId.data!.action === 'reset'
      ? await resetStaffPassword(auth.salon, byId.data!.id)
      : await removeStaff(auth.salon, byId.data!.id);

  if (!result.ok) return NextResponse.json({ error: result.error }, { status: result.status });
  return NextResponse.json({ ...result, members: await listTeam(auth.salon) });
}
