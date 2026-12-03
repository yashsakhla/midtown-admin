import { useEffect, useState } from 'react';
import { buildBill } from '../lib/billing';
import { fmtClock, fmtDate, fmtStamp, money } from '../lib/format';
import { serviceLabel } from '../lib/laundry';
import { REQUEST_STATUS } from '../lib/requests';
import { extraChargeOf, extraGuests, nightsLeft } from '../lib/rooms';
import { useHotel } from '../store/HotelContext';
import Pill from './Pill';

const h = { margin: '18px 0 6px', fontSize: 14 };
const muted = { fontSize: 12, color: 'var(--muted)' };
const block = { background: 'var(--bg)', borderRadius: 11, padding: '9px 12px', marginBottom: 8, fontSize: 13 };
const head = { display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 };

const Row = ({ k, v, strong }) => (
  <tr><td>{strong ? <b>{k}</b> : k}</td><td className="rt num" style={strong ? { color: 'var(--ink)' } : undefined}>{v}</td></tr>
);
const Empty = ({ children }) => <p style={{ ...muted, margin: 0 }}>{children}</p>;

/** Everything about the current stay of an occupied room: guests, charges, orders, services and payments. */
export default function StayDetail({ room }) {
  const { db, actions } = useHotel();
  // Payment, guest and price history come from the stay summary; the rest is already loaded.
  const [history, setHistory] = useState({ state: 'loading', data: null });

  useEffect(() => {
    let live = true;
    actions.fetchStaySummary(room.stayId).then((data) => {
      if (live) setHistory({ state: data ? 'ok' : 'error', data });
    });
    return () => { live = false; };
  }, [room.stayId, room.guests, room.folio]); // eslint-disable-line react-hooks/exhaustive-deps

  const bill = buildBill(room, db, room.billTax || {});
  const [stayPart, foodPart, otherPart] = bill.sections;
  const kots = db.kots.filter((k) => (k.stayId ? k.stayId === room.stayId : k.room === room.no));
  const requests = db.requests.filter((r) => r.stayId === room.stayId);
  const laundry = db.laundry.filter((o) => o.stayId === room.stayId);
  const { data } = history;
  const guests = data?.guests.length ? data.guests : [
    { id: 'main', name: room.guest, phone: room.phone, isPrimary: true },
    ...room.companions.map((g) => ({ ...g, isPrimary: false }))
  ];
  const unnamed = Math.max(0, room.guests - guests.filter((g) => !g.removedAt).length);
  const extras = extraGuests(room.guests);
  const paid = data ? data.payments.reduce((t, p) => t + (p.dc === 'debit' ? -p.amount : p.amount), 0) : null;
  const historyNote = history.state === 'loading' ? 'Loading…' : 'History could not be loaded from the server.';

  return (
    <>
      <h3 style={h}>Stay</h3>
      <table>
        <tbody>
          <Row k="Check-in" v={fmtStamp(room.checkIn, room.checkInTime)} />
          <Row k="Check-out (expected)" v={fmtStamp(room.checkOut, room.checkOutTime)} />
          <Row k="Nights booked / left" v={`${room.nights} / ${nightsLeft(room, db.date)}`} />
          <Row k="Vehicle" v={room.vehicle} />
          <Row k="Current rate" v={`${money(room.stayRate)} / night`} />
          {extras > 0 && <Row k={`Includes ${extras} extra guest${extras > 1 ? 's' : ''} (at current room price)`} v={`${money(extras * extraChargeOf(room))} / night`} />}
        </tbody>
      </table>

      <h3 style={h}>Guests · {room.guests}</h3>
      {guests.map((g, i) => (
        <div key={g.id ?? i} style={{ ...block, opacity: g.removedAt ? 0.6 : 1 }}>
          <div style={head}>
            <b style={{ color: 'var(--ink)' }}>{g.name || 'Unnamed guest'}</b>
            <Pill tone={g.removedAt ? 'n' : g.isPrimary ? 'b' : 'g'}>{g.removedAt ? 'Left' : g.isPrimary ? 'Main guest' : 'Additional'}</Pill>
          </div>
          <div style={muted}>
            {[g.phone, g.docType && `${g.docType} on file`, g.addedAt && `Added ${fmtDate(g.addedAt)}`, g.removedAt && `Left ${fmtDate(g.removedAt)}`].filter(Boolean).join(' · ') || 'No other details recorded'}
          </div>
        </div>
      ))}
      {unnamed > 0 && <Empty>{unnamed} more guest{unnamed > 1 ? 's' : ''} counted without a name.</Empty>}

      <h3 style={h}>Room charges</h3>
      <table>
        <tbody>
          {stayPart.lines.map((l, i) => <Row key={i} k={`${l.d}${l.q > 1 ? ` · ${l.q} × ${money(l.rate)}` : ''}`} v={money(l.amount)} />)}
          <Row strong k="Room total" v={money(stayPart.amount)} />
        </tbody>
      </table>

      <h3 style={h}>Rate and charge history</h3>
      {!data ? <Empty>{historyNote}</Empty> : data.changes.length ? data.changes.map((c, i) => (
        <div key={c.id ?? i} style={block}>
          <div style={head}><b style={{ color: 'var(--ink)' }}>{c.label}</b>{c.amount !== 0 && <span className="num">{c.amount > 0 ? '+' : ''}{money(c.amount)}</span>}</div>
          <div style={muted}>
            {[c.date && fmtStamp(c.date, c.time), c.toRate > 0 && `Rate ${money(c.fromRate)} → ${money(c.toRate)}`, c.by].filter(Boolean).join(' · ')}
          </div>
        </div>
      )) : <Empty>No changes since check-in.</Empty>}

      <h3 style={h}>Food orders · {kots.length}</h3>
      {kots.length ? kots.map((k) => (
        <div key={k.id} style={{ ...block, opacity: k.status === 'Cancelled' ? 0.6 : 1 }}>
          <div style={head}>
            <b style={{ color: 'var(--ink)' }}>{k.no ? `KOT ${k.no}` : 'Food order'}</b>
            <span><Pill tone={k.status === 'Cancelled' ? 'r' : k.status === 'Served' ? 'g' : 'o'}>{k.status}</Pill></span>
          </div>
          <div style={muted}>{[k.date && fmtDate(k.date), k.time && fmtClock(k.time), k.waiter].filter(Boolean).join(' · ')}</div>
          {k.items.map((x, i) => <div key={i} style={head}><span>{x.q} × {x.n} @ {money(x.p)}</span><span className="num">{money(x.q * x.p)}</span></div>)}
        </div>
      )) : <Empty>No food ordered yet.</Empty>}
      {kots.length > 0 && <table><tbody><Row strong k="Food total (cancelled orders excluded)" v={money(foodPart.amount)} /></tbody></table>}

      <h3 style={h}>Services requested · {requests.length}</h3>
      {requests.length ? requests.map((r) => {
        const s = r.expired ? REQUEST_STATUS.EXPIRED : REQUEST_STATUS[r.status];
        return (
          <div key={r.id} style={block}>
            <div style={head}><b style={{ color: 'var(--ink)' }}>{r.label}</b><Pill tone={s?.tone}>{s?.label || r.status}</Pill></div>
            <div style={muted}>{[r.date && fmtStamp(r.date, r.time), r.note, r.remark, r.price > 0 && `Charge ${money(r.price)}`].filter(Boolean).join(' · ')}</div>
          </div>
        );
      }) : <Empty>No services requested.</Empty>}
      {otherPart.amount > 0 && <table><tbody><Row strong k="Charged services (completed)" v={money(otherPart.amount)} /></tbody></table>}

      {laundry.length > 0 && (
        <>
          <h3 style={h}>Laundry orders · {laundry.length}</h3>
          {laundry.map((o) => (
            <div key={o.id} style={{ ...block, opacity: o.status === 'Cancelled' ? 0.6 : 1 }}>
              <div style={head}><b style={{ color: 'var(--ink)' }}>{o.no || 'Laundry'} · {money(o.amount)}</b><Pill tone="n">{o.status}</Pill></div>
              <div style={muted}>{o.items.map((x) => `${x.q} × ${x.n} (${serviceLabel(x.service)})`).join(', ')} · {o.billTo === 'PAY_NOW' ? 'Pay on delivery' : 'Billed to room'}</div>
            </div>
          ))}
        </>
      )}

      <h3 style={h}>Payments received</h3>
      {!data ? <Empty>{historyNote}</Empty> : data.payments.length ? data.payments.map((p, i) => (
        <div key={p.id ?? i} style={block}>
          <div style={head}><b style={{ color: 'var(--ink)' }}>{p.type || 'Payment'} · {p.mode}</b><span className="num">{p.dc === 'debit' ? '−' : ''}{money(p.amount)}</span></div>
          <div style={muted}>{[p.date && fmtStamp(p.date, p.time), p.narration].filter(Boolean).join(' · ')}</div>
        </div>
      )) : <Empty>No payment received yet.</Empty>}

      <h3 style={h}>Bill summary</h3>
      <table>
        <tbody>
          <Row k="Room charges" v={money(stayPart.total)} />
          <Row k="Food and room service" v={money(foodPart.total)} />
          <Row k="Other services" v={money(otherPart.total)} />
          <Row strong k="Total charges" v={money(bill.total)} />
          {bill.cgst + bill.sgst > 0 && <Row k="of which CGST + SGST" v={`${money(bill.cgst)} + ${money(bill.sgst)}`} />}
          {paid !== null && <Row k="Paid so far" v={money(paid)} />}
          <Row strong k="Balance to collect" v={money(room.folio)} />
        </tbody>
      </table>
      <p style={{ ...muted, margin: '6px 0 0' }}>
        Balance to collect is the server's figure and includes any discounts or other adjustments posted to the stay.
      </p>
    </>
  );
}
