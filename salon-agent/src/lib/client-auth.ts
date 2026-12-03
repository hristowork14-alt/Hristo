// The logged-in client behind an API request. Web chat is for client accounts only:
// no login -> 401 login_required; an owner/staff login -> 403 not_a_client.
import { NextResponse } from 'next/server';
import { verifyToken } from './auth';
import { findClient, type ClientRow } from './me';

export async function requireClient(req: Request): Promise<{ client: ClientRow } | { error: NextResponse }> {
  const user = req.headers.get('authorization') ? await verifyToken(req) : null;
  if (!user) return { error: NextResponse.json({ error: 'login_required' }, { status: 401 }) };
  const client = await findClient(user.email);
  if (!client) return { error: NextResponse.json({ error: 'not_a_client' }, { status: 403 }) };
  return { client };
}
