import { useState } from 'react';
import Field, { Row2 } from '../components/Field';
import PaymentHistory from '../components/PaymentHistory';
import Sheet from '../components/Sheet';
import { money } from '../lib/format';
import { useHotel } from '../store/HotelContext';

/** Take an advance or part payment from an in-house guest, any time before check-out. */
export function PaymentSheet({ no }) {
  const { db, actions } = useHotel();
  const room = db.rooms.find((r) => r.no === no);
  const [form, setForm] = useState({ type: 'Part payment', amount: '', mode: 'Cash', narration: '' });
  const [saving, setSaving] = useState(false);
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));
  if (!room) return null;

  const amount = Number(form.amount) || 0;
  const save = async () => {
    if (saving) return;
    setSaving(true);
    const ok = await actions.addStayPayment(no, form);
    setSaving(false);
    if (ok !== false) setForm((f) => ({ ...f, amount: '', narration: '' }));
  };

  return (
    <Sheet
      title={`Add payment — room ${no}`}
      footer={
        <button type="button" className="btn p" disabled={saving || amount <= 0} onClick={save}>
          {saving ? 'Saving…' : `Add payment${amount > 0 ? ` · ${money(amount)}` : ''}`}
        </button>
      }
    >
      <table>
        <tbody>
          <tr><td>Guest</td><td className="rt">{room.guest}</td></tr>
          <tr><td><b>Balance to collect</b></td><td className="rt num" style={{ fontSize: 16, color: 'var(--ink)' }}>{money(room.folio)}</td></tr>
        </tbody>
      </table>
      <div style={{ height: 10 }} />
      <Row2>
        <Field as="select" label="Type" value={form.type} onChange={set('type')}>
          {['Advance', 'Part payment', 'Refund'].map((x) => <option key={x}>{x}</option>)}
        </Field>
        <Field as="select" label="Mode" value={form.mode} onChange={set('mode')}>
          {['Cash', 'UPI', 'Card', 'Bank'].map((m) => <option key={m}>{m}</option>)}
        </Field>
      </Row2>
      <Field label="Amount" type="number" min="0" placeholder="0" value={form.amount} onChange={set('amount')} />
      <Field label="Narration" placeholder="Optional" value={form.narration} onChange={set('narration')} />
      <PaymentHistory room={room} />
    </Sheet>
  );
}
