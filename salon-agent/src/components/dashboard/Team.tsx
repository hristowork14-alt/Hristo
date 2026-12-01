'use client';
// "Екип" (owner only): who can log in to this dashboard. Adding a staff member creates
// their login and shows a temporary password ONCE, for the owner to pass on.
import { useCallback, useEffect, useState } from 'react';
import { ownerApi } from './api';

interface Member { id: string; email: string; role: 'owner' | 'staff'; managed: boolean; status: 'active' | 'pending' }
type TeamResponse = { members: Member[]; join_code?: string; temporary_password?: string; existing_account?: boolean; member?: Member };

export default function Team({ token }: { token: string }) {
  const [members, setMembers] = useState<Member[] | null>(null);
  const [joinCode, setJoinCode] = useState('');
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);
  // The one-time password to show, and for whom.
  const [secret, setSecret] = useState<{ email: string; password: string } | null>(null);
  const [msg, setMsg] = useState<{ kind: 'ok' | 'danger' | 'warn'; text: string } | null>(null);

  const load = useCallback(() => {
    ownerApi<TeamResponse>(token, 'team').then((d) => {
      setMembers(d.members);
      if (d.join_code) setJoinCode(d.join_code);
    });
  }, [token]);
  useEffect(load, [load]);

  async function act(body: object, okText?: string) {
    setBusy(true);
    setMsg(null);
    setSecret(null);
    try {
      const d = await ownerApi<TeamResponse>(token, 'team', { method: 'POST', body });
      setMembers(d.members);
      if (d.join_code) setJoinCode(d.join_code);
      return d;
    } catch (e) {
      const code = (e as { data?: { error?: string } }).data?.error;
      setMsg({ kind: 'danger', text: code === 'already_member' ? 'Този имейл вече е в екипа.' : code === 'cannot_reset_this_account' ? 'Паролата на този акаунт не може да се нулира оттук.' : 'Не стана. Проверете имейла и опитайте отново.' });
      return null;
    } finally {
      setBusy(false);
      if (okText) setMsg((m) => m ?? { kind: 'ok', text: okText });
    }
  }

  async function add(e: React.FormEvent) {
    e.preventDefault();
    const clean = email.trim().toLowerCase();
    if (!clean) return;
    const d = await act({ action: 'add', email: clean });
    if (!d) return;
    setEmail('');
    if (d.temporary_password) setSecret({ email: clean, password: d.temporary_password });
    else setMsg({ kind: 'ok', text: `${clean} вече има акаунт — може да влезе със своята парола.` });
  }

  async function reset(m: Member) {
    if (!confirm(`Нова временна парола за ${m.email}? Старата спира да работи.`)) return;
    const d = await act({ action: 'reset', id: m.id });
    if (d?.temporary_password) setSecret({ email: m.email, password: d.temporary_password });
  }

  async function remove(m: Member) {
    if (!confirm(`Да премахна ли достъпа на ${m.email}?`)) return;
    await act({ action: 'remove', id: m.id }, `Достъпът на ${m.email} е премахнат.`);
  }

  async function newCode() {
    if (!confirm('Нов код? Старият спира да работи (вече изпратените заявки остават).')) return;
    await act({ action: 'regenerate_code' }, 'Кодът е сменен.');
  }

  const pending = (members ?? []).filter((m) => m.status === 'pending');
  const active = (members ?? []).filter((m) => m.status !== 'pending');

  return (
    <>
      <h2 className="section-title">Екип</h2>
      {pending.length > 0 && (
        <div className="card form-stack" style={{ borderColor: 'var(--warn)', marginBottom: 12 }}>
          <b>Чакащи заявки ({pending.length})</b>
          <ul className="list" style={{ gap: 6 }}>
            {pending.map((m) => (
              <li key={m.id} className="team-row">
                <div className="team-email">{m.email} <span className="badge warn">иска достъп</span></div>
                <div className="team-actions">
                  <button type="button" className="btn small" disabled={busy} onClick={() => act({ action: 'approve', id: m.id }, `${m.email} вече има достъп.`)}>Одобри</button>
                  <button type="button" className="btn danger small" disabled={busy}
                    onClick={() => confirm(`Да откажа ли ${m.email}?`) && act({ action: 'reject', id: m.id }, 'Заявката е отказана.')}>Откажи</button>
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}
      <div className="card form-stack">
        <p className="hint" style={{ margin: 0 }}>
          Служителите виждат часовете и разговорите. Цени, работно време и екипа променя само собственикът.
        </p>
        {!members ? <p className="hint">Зареждане…</p> : (
          <ul className="list" style={{ gap: 6 }}>
            {active.map((m) => (
              <li key={m.id} className="team-row">
                <div className="team-email">
                  {m.email} <span className={`badge ${m.role === 'owner' ? 'brand' : ''}`}>{m.role === 'owner' ? 'собственик' : 'служител'}</span>
                </div>
                {m.role === 'staff' && (
                  <div className="team-actions">
                    {m.managed && <button type="button" className="btn secondary small" disabled={busy} onClick={() => reset(m)}>Нова парола</button>}
                    <button type="button" className="btn danger small" disabled={busy} onClick={() => remove(m)}>Премахни</button>
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}

        {secret && (
          <div className="notice ok" role="status">
            <div>Акаунтът е готов. Дайте на служителя:</div>
            <div style={{ marginTop: 6 }}>Имейл: <b>{secret.email}</b></div>
            <div>Временна парола: <b className="mono">{secret.password}</b>{' '}
              <button type="button" className="btn secondary small" onClick={() => navigator.clipboard?.writeText(secret.password)}>Копирай</button>
            </div>
            <div className="hint" style={{ marginTop: 6 }}>Паролата се показва само сега. Служителят я сменя след първия вход (Акаунт → Смени паролата).</div>
          </div>
        )}
        {msg && <p className={`notice ${msg.kind}`} style={{ margin: 0 }}>{msg.text}</p>}

        {joinCode && (
          <div className="joincode">
            <div>
              <div className="lbl" style={{ margin: 0 }}>Код за служители</div>
              <div className="mono" style={{ fontSize: 24, fontWeight: 700 }}>{joinCode}</div>
              <div className="hint">Служителят отваря „Вход → Нов акаунт → Работя в салон“ и въвежда кода. Вие одобрявате заявката тук.</div>
            </div>
            <div className="team-actions">
              <button type="button" className="btn secondary small" onClick={() => navigator.clipboard?.writeText(joinCode)}>Копирай</button>
              <button type="button" className="btn secondary small" disabled={busy} onClick={newCode}>Нов код</button>
            </div>
          </div>
        )}

        <form onSubmit={add} style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <label className="lbl" htmlFor="newmember" style={{ width: '100%', margin: 0 }}>Или добавете служител директно (имейл) — получавате временна парола за него</label>
          <input id="newmember" className="field" type="email" autoCapitalize="none" spellCheck={false} placeholder="maria@example.com"
            style={{ flex: '1 1 200px' }} value={email} onChange={(e) => setEmail(e.target.value)} />
          <button className="btn" disabled={busy || !email.trim()}>Добави</button>
        </form>
      </div>
    </>
  );
}
