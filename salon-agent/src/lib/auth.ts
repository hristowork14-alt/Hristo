// Owner authentication for the dashboard API.
// The browser logs in with Supabase Auth and sends its access token as
// "Authorization: Bearer <token>". We ask Supabase who that is, then find the salon
// whose owner_email matches the (verified) email address.
import { createClient } from '@supabase/supabase-js';
import { NextResponse } from 'next/server';
import { getSql } from './db';
import type { Salon } from './salon';

export interface AuthUser {
  id: string;
  email: string;
}

type Verifier = (token: string) => Promise<AuthUser | null>;

async function verifyWithSupabase(token: string): Promise<AuthUser | null> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) {
    console.error('[auth] NEXT_PUBLIC_SUPABASE_URL / NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY are not set');
    return null;
  }
  const supabase = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data, error } = await supabase.auth.getUser(token);
  if (error || !data.user?.email) return null;
  return { id: data.user.id, email: data.user.email };
}

let verifier: Verifier = verifyWithSupabase;

/** Tests replace the Supabase check with a fake. */
export function setVerifier(v: Verifier | null) {
  verifier = v ?? verifyWithSupabase;
}

export type Role = 'owner' | 'staff';

/** The Supabase user behind "Authorization: Bearer <token>", or null. */
export async function verifyToken(req: Request): Promise<AuthUser | null> {
  const token = req.headers.get('authorization')?.match(/^Bearer (.+)$/)?.[1];
  return token ? verifier(token) : null;
}

/**
 * Returns the logged-in user, their salon and their role, or an error response to return
 * as-is. Access comes from salon_members (or, for older data, salons.owner_email).
 * With { ownerOnly: true } staff get 403.
 */
export async function requireMember(
  req: Request,
  opts: { ownerOnly?: boolean } = {},
): Promise<{ user: AuthUser; salon: Salon; role: Role } | NextResponse> {
  const user = await verifyToken(req);
  if (!user) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  const [row] = await getSql()<(Salon & { member_role: Role })[]>`
    select s.*, x.role as member_role from (
      select m.salon_id, m.role from salon_members m where lower(m.email) = lower(${user.email}) and m.status = 'active'
      union all
      select s2.id, 'owner' from salons s2 where lower(s2.owner_email) = lower(${user.email})
    ) x join salons s on s.id = x.salon_id
    order by (x.role = 'owner') desc, s.created_at
    limit 1`;
  if (!row) {
    // A join request that the owner hasn't approved yet?
    const [pending] = await getSql()`
      select s.name from salon_members m join salons s on s.id = m.salon_id
      where lower(m.email) = lower(${user.email}) and m.status = 'pending' order by m.created_at desc limit 1`;
    if (pending) return NextResponse.json({ error: 'pending_approval', salon: pending.name }, { status: 403 });
    return NextResponse.json({ error: 'no_salon_for_this_account', email: user.email }, { status: 403 });
  }
  const { member_role: role, ...salon } = row;
  if (opts.ownerOnly && role !== 'owner') return NextResponse.json({ error: 'owner_only' }, { status: 403 });
  return { user, salon: salon as Salon, role };
}

/** Owner-only routes (services, hours, team). */
export const requireOwner = (req: Request) => requireMember(req, { ownerOnly: true });
