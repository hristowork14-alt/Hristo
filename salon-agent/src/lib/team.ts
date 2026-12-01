// The salon's team: who may log in to the dashboard. Owner-only operations.
import { randomInt } from 'node:crypto';
import { z } from 'zod';
import { getSql } from './db';
import type { Salon } from './salon';

export interface Member {
  id: string;
  email: string;
  role: 'owner' | 'staff';
  managed: boolean; // true = this salon created the login, so the owner can reset it
  status: 'active' | 'pending'; // pending = asked to join with the code, waiting for the owner
  created_at: Date;
}

/** Easy to read out loud or type: no 0/o, 1/l/i. e.g. "k7mq-x3vd-9hpe" */
export function temporaryPassword(): string {
  const a = 'abcdefghjkmnpqrstuvwxyz23456789';
  const group = () => Array.from({ length: 4 }, () => a[randomInt(a.length)]).join('');
  return `${group()}-${group()}-${group()}`;
}

export async function listTeam(salon: Salon): Promise<Member[]> {
  return getSql()<Member[]>`
    select id, email, role, managed, status, created_at from salon_members
    where salon_id = ${salon.id} order by (role = 'owner') desc, (status = 'pending') desc, created_at`;
}

export const AddInput = z.object({ action: z.literal('add'), email: z.string().trim().toLowerCase().email().max(200) });
export const IdInput = z.object({ action: z.enum(['reset', 'remove', 'approve', 'reject']), id: z.string().uuid() });
export const CodeInput = z.object({ action: z.literal('regenerate_code') });

export type TeamResult =
  | { ok: true; member?: Member; temporary_password?: string; existing_account?: boolean }
  | { ok: false; error: string; status: number };

/**
 * Adds a staff member. If the email has no login yet, one is created and its temporary
 * password is returned ONCE (shown to the owner to pass on). If the email already has a
 * login, it is just given access and keeps its own password.
 */
export async function addStaff(salon: Salon, email: string): Promise<TeamResult> {
  const sql = getSql();
  const [exists] = await sql`select 1 from salon_members where salon_id = ${salon.id} and lower(email) = ${email}`;
  if (exists) return { ok: false, error: 'already_member', status: 409 };
  const password = temporaryPassword();
  const [{ uid }] = await sql`select private.create_login(${email}, ${password}) as uid`;
  const [member] = await sql<Member[]>`
    insert into salon_members (salon_id, email, role, auth_user_id, managed)
    values (${salon.id}, ${email}, 'staff', ${uid}, ${uid !== null})
    returning id, email, role, managed, status, created_at`;
  console.log(JSON.stringify({ at: 'team', action: 'add', salon: salon.id, member: member.id, newLogin: uid !== null }));
  return uid ? { ok: true, member, temporary_password: password } : { ok: true, member, existing_account: true };
}

/** New temporary password for a staff login this salon created. */
export async function resetStaffPassword(salon: Salon, id: string): Promise<TeamResult> {
  const sql = getSql();
  const [m] = await sql`select auth_user_id, managed, role, status from salon_members where id = ${id} and salon_id = ${salon.id}`;
  if (!m) return { ok: false, error: 'not_found', status: 404 };
  if (m.role !== 'staff' || m.status !== 'active' || !m.managed || !m.auth_user_id) return { ok: false, error: 'cannot_reset_this_account', status: 403 };
  const password = temporaryPassword();
  await sql`select private.set_login_password(${m.auth_user_id}, ${password})`;
  console.log(JSON.stringify({ at: 'team', action: 'reset', salon: salon.id, member: id }));
  return { ok: true, temporary_password: password };
}

/** Removes a staff member's access (the owner can't be removed here). */
export async function removeStaff(salon: Salon, id: string): Promise<TeamResult> {
  const sql = getSql();
  const [m] = await sql`select role, auth_user_id, managed from salon_members where id = ${id} and salon_id = ${salon.id}`;
  if (!m) return { ok: false, error: 'not_found', status: 404 };
  if (m.role === 'owner') return { ok: false, error: 'cannot_remove_owner', status: 403 };
  await sql`delete from salon_members where id = ${id}`;
  // A login this salon created gets a random password, so it can't be used anymore.
  if (m.managed && m.auth_user_id) await sql`select private.set_login_password(${m.auth_user_id}, ${temporaryPassword() + temporaryPassword()})`;
  console.log(JSON.stringify({ at: 'team', action: 'remove', salon: salon.id, member: id }));
  return { ok: true };
}

/** Approves a pending join request: the person can log in to this salon from now on. */
export async function approveRequest(salon: Salon, id: string): Promise<TeamResult> {
  const [row] = await getSql()`update salon_members set status = 'active'
    where id = ${id} and salon_id = ${salon.id} and status = 'pending' returning id`;
  if (!row) return { ok: false, error: 'not_found', status: 404 };
  console.log(JSON.stringify({ at: 'team', action: 'approve', salon: salon.id, member: id }));
  return { ok: true };
}

/** Rejects a pending join request (same as removing it; a login made for it is disabled). */
export async function rejectRequest(salon: Salon, id: string): Promise<TeamResult> {
  const [m] = await getSql()`select status from salon_members where id = ${id} and salon_id = ${salon.id}`;
  if (!m || m.status !== 'pending') return { ok: false, error: 'not_found', status: 404 };
  return removeStaff(salon, id);
}

/** New join code (the old one stops working), e.g. after it was shared too widely. */
export async function regenerateJoinCode(salon: Salon): Promise<string> {
  const [row] = await getSql()`update salons set join_code = public.new_join_code() where id = ${salon.id} returning join_code`;
  return row.join_code;
}

export async function getJoinCode(salon: Salon): Promise<string> {
  const [row] = await getSql()`select join_code from salons where id = ${salon.id}`;
  return row.join_code;
}
