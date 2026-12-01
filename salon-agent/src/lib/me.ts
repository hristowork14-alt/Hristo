// Who is logged in, and where should the app take them?
import { getSql } from './db';
import { setupStatus } from './owner';
import { getSalonBySlug, type Salon } from './salon';
import type { Customer } from './tools';

/** The one salon clients book with (Adonis Barbershop in production). */
export const clientSalonSlug = () => process.env.CLIENT_SALON_SLUG || process.env.DEFAULT_SALON_SLUG || 'demo-barber';

export async function clientSalon(): Promise<Salon | null> {
  return getSalonBySlug(clientSalonSlug());
}

export async function findClient(email: string): Promise<(Customer & { id: string; auth_user_id: string }) | null> {
  const [c] = await getSql()`select id, auth_user_id, name, phone from clients where lower(email) = lower(${email})`;
  return (c as never) ?? null;
}

export type Me =
  | { type: 'owner' | 'staff'; salon: { name: string } }
  | { type: 'pending'; salon: { name: string } }
  | { type: 'client'; name: string; phone: string; salon: { name: string; slug: string; phone: string | null; ready: boolean } | null }
  | { type: 'none' };

export async function whoAmI(email: string): Promise<Me> {
  const sql = getSql();
  const [member] = await sql`
    select m.role, m.status, s.name from salon_members m join salons s on s.id = m.salon_id
    where lower(m.email) = lower(${email})
    order by (m.status = 'active') desc, (m.role = 'owner') desc, m.created_at limit 1`;
  if (member?.status === 'active') return { type: member.role, salon: { name: member.name } };
  const [legacyOwner] = await sql`select name from salons where lower(owner_email) = lower(${email}) limit 1`;
  if (legacyOwner) return { type: 'owner', salon: { name: legacyOwner.name } };
  if (member?.status === 'pending') return { type: 'pending', salon: { name: member.name } };

  const client = await findClient(email);
  if (client) {
    const salon = await clientSalon();
    let ready = false;
    if (salon) {
      const s = await setupStatus(salon);
      ready = s.services > 0 && s.barbers > 0 && s.hours > 0;
    }
    return {
      type: 'client',
      name: client.name,
      phone: client.phone,
      salon: salon ? { name: salon.name, slug: salon.slug, phone: salon.phone, ready } : null,
    };
  }
  return { type: 'none' };
}
