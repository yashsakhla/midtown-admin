import { useState } from 'react';
import { fmtClock, fmtDate, fmtStamp, money } from '../lib/format';
import { REQUEST_STATUS } from '../lib/requests';
import { useHotel } from '../store/HotelContext';
import Pill from './Pill';

const muted = { fontSize: 12, color: 'var(--muted)' };
const head = { display: 'flex', justifyContent: 'space-between', gap: 8 };

const Block = ({ title, empty, children }) => (
  <div style={{ marginTop: 10 }}>
    <b style={{ fontSize: 12, textTransform: 'uppercase', letterSpacing: 0.4, color: 'var(--muted)' }}>{title}</b>
    {children.length ? children : <div style={muted}>{empty}</div>}
  </div>
);

const Line = ({ title, sub, right }) => (
  <div style={{ padding: '5px 0', borderBottom: '1px solid var(--line, #e5e7eb)', fontSize: 13 }}>
    <div style={head}><span style={{ color: 'var(--ink)' }}>{title}</span><span className="num">{right}</span></div>
    {sub && <div style={muted}>{sub}</div>}
  </div>
);

/** One past or current stay; tap to see its payments, charges, orders and requests. */
export default function StayHistoryItem({ stay: s }) {
  const { db, actions } = useHotel();
  const [open, setOpen] = useState(false);
  const [summary, setSummary] = useState({ state: 'idle', data: null });

  const toggle = async () => {
    setOpen(!open);
    if (open || summary.state === 'loading' || summary.state === 'ok') return;
    setSummary({ state: 'loading', data: null });
    const data = await actions.fetchStaySummary(s.id);
    setSummary({ state: data ? 'ok' : 'error', data });
  };

  const mine = (x) => x.stayId === s.id;
  const kots = db.kots.filter(mine);
  const requests = db.requests.filter(mine);
  const laundry = db.laundry.filter(mine);
  const { state, data } = summary;
  const wait = state === 'error' ? 'Could not be loaded from the server.' : 'Loading…';

  return (
    <div style={{ border: '1px solid var(--line, #e5e7eb)', borderRadius: 12, marginBottom: 10, overflow: 'hidden' }}>
      <button type="button" onClick={toggle} aria-expanded={open}
        style={{ ...head, width: '100%', alignItems: 'center', padding: '10px 12px', background: 'none', border: 0, textAlign: 'left', cursor: 'pointer' }}>
        <span>
          <b style={{ color: 'var(--ink)', display: 'block' }}>{open ? '▾' : '▸'} Room {s.room}{s.roomType ? ` · ${s.roomType}` : ''}</b>
          <span style={muted}>{fmtDate(s.checkIn)} → {fmtDate(s.checkOut)} · {s.nights} night{s.nights === 1 ? '' : 's'} · {s.guests} guest{s.guests === 1 ? '' : 's'}</span>
        </span>
        <span style={{ textAlign: 'right' }}>
          <span className="num" style={{ display: 'block', color: 'var(--ink)' }}>{money(s.amount)}</span>
          {s.balance > 0 ? <Pill tone="r">Due {money(s.balance)}</Pill> : <Pill tone="g">{s.status || 'Paid'}</Pill>}
        </span>
      </button>

      {open && (
        <div style={{ padding: '0 12px 12px', background: 'var(--bg)' }}>
          <Block title="Bill" empty="">
            {[['Total', s.amount], ['Paid', s.paid], ['Due', s.balance]].map(([k, v]) => <Line key={k} title={k} right={money(v)} />)}
          </Block>

          <Block title="Payments and transactions" empty={data ? 'No payment recorded.' : wait}>
            {(data?.payments || []).map((p, i) => (
              <Line key={p.id ?? i} title={`${p.type || 'Payment'} · ${p.mode}`} right={`${p.dc === 'debit' ? '−' : ''}${money(p.amount)}`}
                sub={[p.date && fmtStamp(p.date, p.time), p.narration].filter(Boolean).join(' · ')} />
            ))}
          </Block>

          <Block title="Charges and changes" empty={data ? 'No changes during this stay.' : wait}>
            {(data?.changes || []).map((c, i) => (
              <Line key={c.id ?? i} title={c.label} right={c.amount ? money(c.amount) : ''}
                sub={[c.date && fmtStamp(c.date, c.time), c.by].filter(Boolean).join(' · ')} />
            ))}
          </Block>

          <Block title="Service requests" empty="No service requests found.">
            {requests.map((r) => (
              <Line key={r.id} title={r.label} right={r.price > 0 ? money(r.price) : ''}
                sub={[REQUEST_STATUS[r.status]?.label || r.status, r.date && fmtStamp(r.date, r.time), r.note].filter(Boolean).join(' · ')} />
            ))}
          </Block>

          <Block title="Food orders" empty="No food orders found.">
            {kots.map((k) => (
              <Line key={k.id} title={k.items.map((i) => `${i.q} × ${i.n}`).join(', ')} right={money(k.amount)}
                sub={[k.no && `KOT ${k.no}`, k.date && fmtDate(k.date), k.time && fmtClock(k.time), k.status].filter(Boolean).join(' · ')} />
            ))}
          </Block>

          <Block title="Laundry" empty="No laundry orders found.">
            {laundry.map((o) => (
              <Line key={o.id} title={o.no || 'Laundry order'} right={money(o.amount)}
                sub={[o.status, o.items.map((i) => `${i.q} × ${i.n}`).join(', ')].filter(Boolean).join(' · ')} />
            ))}
          </Block>
        </div>
      )}
    </div>
  );
}
