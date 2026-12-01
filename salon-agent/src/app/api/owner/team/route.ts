// GET  /api/owner/team                       -> team members
// POST /api/owner/team {action:"add", email}  -> creates a staff login, returns a one-time temporary password
// POST /api/owner/team {action:"reset", id}   -> new temporary password for a staff login
// POST /api/owner/team {action:"remove", id}  -> removes a staff member's access
// POST /api/owner/team {action:"approve"|"reject", id} -> answer a join request
// POST /api/owner/team {action:"regenerate_code"}     -> new join code for staff
// Owner only.
import { NextResponse } from 'next/server';
import { requireOwner } from '@/lib/auth';
import {
  AddInput, addStaff, approveRequest, CodeInput, getJoinCode, IdInput, listTeam, regenerateJoinCode,
  rejectRequest, removeStaff, resetStaffPassword,
} from '@/lib/team';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  const auth = await requireOwner(req);
  if (auth instanceof NextResponse) return auth;
  return NextResponse.json({ members: await listTeam(auth.salon), join_code: await getJoinCode(auth.salon) });
}

export async function POST(req: Request) {
  const auth = await requireOwner(req);
  if (auth instanceof NextResponse) return auth;
  const body = await req.json().catch(() => null);
  if (CodeInput.safeParse(body).success) {
    return NextResponse.json({ members: await listTeam(auth.salon), join_code: await regenerateJoinCode(auth.salon) });
  }
  const add = AddInput.safeParse(body);
  const byId = IdInput.safeParse(body);
  if (!add.success && !byId.success) return NextResponse.json({ error: 'invalid_request' }, { status: 400 });

  const actions = { reset: resetStaffPassword, remove: removeStaff, approve: approveRequest, reject: rejectRequest };
  const result = add.success ? await addStaff(auth.salon, add.data.email) : await actions[byId.data!.action](auth.salon, byId.data!.id);

  if (!result.ok) return NextResponse.json({ error: result.error }, { status: result.status });
  return NextResponse.json({ ...result, members: await listTeam(auth.salon), join_code: await getJoinCode(auth.salon) });
}
