'use client';
// "Майстори" (owner): the people customers are booked with. The agent offers a time
// when at least one active person is free. Can't delete (old bookings point to them).
import { useEffect, useState } from 'react';
import { ownerApi } from './api';

interface Barber { id?: string; name: string; active: boolean }

export default function Barbers({ token, salonName }: { token: string; salonName: string }) {
  const [rows, setRows] = useState<Barber[] | null>(null);
  const [msg, setMsg] = useState<{ kind: 'ok' | 'danger'; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    ownerApi<{ barbers: Barber[] }>(token, 'barbers').then((d) => setRows(d.barbers));
  }, [token]);

  const update = (i: number, patch: Partial<Barber>) => {
    setMsg(null);
    setRows((r) => r!.map((b, j) => (j === i ? { ...b, ...patch } : b)));
  };

  async function save() {
    setBusy(true);
    try {
      const clean = rows!.filter((b) => b.id || b.name.trim());
      const d = await ownerApi<{ barbers: Barber[] }>(token, 'barbers', { method: 'PUT', body: { barbers: clean } });
      setRows(d.barbers);
      setMsg({ kind: 'ok', text: `Запазено за „${salonName}“ — асистентът вече записва и при тях.` });
    } catch {
      setMsg({ kind: 'danger', text: 'Не е запазено: всеки майстор трябва да има име.' });
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <h2 className="section-title">Майстори</h2>
      <div className="card form-stack">
        <p className="hint" style={{ margin: 0 }}>Хората, при които се записват клиентите. Всеки работи в работното време на салона.</p>
        {!rows ? <p className="hint">Зареждане…</p> : (
          <>
            {rows.length === 0 && <p className="notice warn" style={{ margin: 0 }}>Добавете поне един майстор — без тях асистентът не може да записва часове.</p>}
            {rows.map((b, i) => (
              <div key={b.id ?? `new-${i}`} style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                <input className="field" aria-label="Име на майстора" value={b.name} placeholder="Име" onChange={(e) => update(i, { name: e.target.value })}
                  style={{ opacity: b.active ? 1 : 0.6 }} />
                <label className="check" style={{ whiteSpace: 'nowrap' }}>
                  <input type="checkbox" checked={b.active} onChange={(e) => update(i, { active: e.target.checked })} /> работи
                </label>
              </div>
            ))}
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <button type="button" className="btn secondary" onClick={() => setRows((r) => [...r!, { name: '', active: true }])}>+ Добави майстор</button>
              <button type="button" className="btn" disabled={busy} onClick={save}>{busy ? 'Запазване…' : 'Запази майсторите'}</button>
            </div>
            {msg && <p className={`notice ${msg.kind}`} style={{ margin: 0 }}>{msg.text}</p>}
          </>
        )}
      </div>
    </>
  );
}
