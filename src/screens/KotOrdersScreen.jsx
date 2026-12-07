import { useMemo, useState } from 'react';
import { Kpi, KpiGrid } from '../components/Kpi';
import Pill from '../components/Pill';
import { addDays, fmtDate, money } from '../lib/format';
import { kotsOfDay, summarizeKots } from '../lib/kot';
import { printKotSummary } from '../lib/print';
import { useHotel } from '../store/HotelContext';

const STATUS_TONE = { Preparing: 'o', Ready: 'g', Served: 'n', Cancelled: 'r' };
const SOURCES = ['All', 'Room service', 'Restaurant'];
const line = '1px solid var(--line, #e5e7eb)';

const Chip = ({ on, children, ...p }) => (
  <button type="button" className={`btn sm${on ? ' p' : ''}`} style={{ flex: '0 0 auto' }} {...p}>{children}</button>
);

function OrderCard({ o, onBill }) {
  const room = o.stream === 'Room service';
  const cancelled = o.status === 'Cancelled';
  const accent = room ? 'var(--blue, #2563eb)' : 'var(--orange, #ea580c)';
  return (
    <article style={{
      background: 'var(--card, #fff)', border: line, borderRadius: 14, overflow: 'hidden',
      boxShadow: '0 1px 3px rgba(0,0,0,.05)', opacity: cancelled ? 0.65 : 1
    }}>
      <header style={{ background: accent, color: '#fff', padding: '10px 14px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
        <div>
          <div style={{ fontSize: 11, letterSpacing: 0.6, textTransform: 'uppercase', opacity: 0.85 }}>
            {room ? 'Room service' : 'Restaurant · dine-in / counter'}
          </div>
          <div style={{ fontSize: 16, fontWeight: 700 }}>{o.who}</div>
        </div>
        <div style={{ textAlign: 'right', fontSize: 12 }}>
          {o.ref && <div style={{ fontWeight: 600 }}>{o.ref}</div>}
          {o.time && <div style={{ opacity: 0.9 }}>{o.time}</div>}
        </div>
      </header>

      <div style={{ padding: '10px 14px' }}>
        <div style={{ display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap', marginBottom: 8, fontSize: 12.5, color: 'var(--muted)' }}>
          <Pill tone={STATUS_TONE[o.status] || 'n'}>{o.status}</Pill>
          {o.waiter && <span>Waiter: {o.waiter}</span>}
          <span>· {room ? 'Charged to room folio' : 'Paid at counter'}</span>
        </div>

        {o.groups.map((g) => (
          <section key={g.name} style={{ marginBottom: 8 }}>
            <div style={{
              display: 'flex', justifyContent: 'space-between', fontSize: 11.5, fontWeight: 700, textTransform: 'uppercase',
              letterSpacing: 0.5, color: 'var(--muted)', borderBottom: line, paddingBottom: 3, marginBottom: 3
            }}>
              <span>{g.name}</span><span>{g.qty} item{g.qty === 1 ? '' : 's'}</span>
            </div>
            {g.items.map((i) => (
              <div key={i.n} style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13.5, padding: '2px 0' }}>
                <span><b>{i.q}×</b> {i.n}</span>
                <span className="num" style={{ color: 'var(--muted)' }}>{money(i.q * i.p)}</span>
              </div>
            ))}
          </section>
        ))}
      </div>

      <footer style={{ display: 'flex', justifyContent: 'space-between', padding: '9px 14px', background: 'var(--wash, #f6f8fb)', borderTop: line }}>
        <b>Order total</b>
        <b className="num" style={{ fontSize: 15 }}>{cancelled ? 'Cancelled' : money(o.amount)}</b>
      </footer>
      {!cancelled && (
        <div style={{ padding: '8px 14px', borderTop: line }}>
          <button type="button" className="btn sm" style={{ width: '100%' }} onClick={() => onBill(o.id)}>Print bill</button>
        </div>
      )}
    </article>
  );
}

/** Every kitchen order for a chosen day (today or past), with source and status filters. */
export default function KotOrdersScreen() {
  const { db, setTab, openSheet } = useHotel();
  const [date, setDate] = useState(db.date);
  const [source, setSource] = useState('All');
  const [status, setStatus] = useState('All');
  const [q, setQ] = useState('');

  const s = useMemo(() => summarizeKots(kotsOfDay(db.kots, date), db.menu), [db.kots, db.menu, date]);
  const statuses = ['All', ...s.statuses.filter((x) => x.count).map((x) => x.name)];
  const shown = s.orders.filter((o) =>
    (source === 'All' || o.stream.startsWith(source)) &&
    (status === 'All' || o.status === status) &&
    (!q.trim() || `${o.who} ${o.ref} ${o.waiter || ''} ${o.groups.flatMap((g) => g.items.map((i) => i.n)).join(' ')}`.toLowerCase().includes(q.trim().toLowerCase()))
  );
  const isToday = date === db.date;

  return (
    <>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 12 }}>
        <button type="button" className="btn sm" onClick={() => setTab('food')}>← Back</button>
        <h2 style={{ margin: 0, fontSize: 18, flex: 1 }}>Order details</h2>
        {s.orders.length > 0 && <button type="button" className="btn sm" onClick={() => printKotSummary({ date, summary: s })}>Print day</button>}
      </div>

      <div style={{ display: 'flex', gap: 6, alignItems: 'center', marginBottom: 12, flexWrap: 'wrap' }}>
        <button type="button" className="btn sm" aria-label="Previous day" onClick={() => setDate(addDays(date, -1))}>‹</button>
        <input type="date" value={date} max={db.date} onChange={(e) => e.target.value && setDate(e.target.value)} style={{ width: 'auto' }} />
        <button type="button" className="btn sm" aria-label="Next day" disabled={isToday} onClick={() => setDate(addDays(date, 1))}>›</button>
        {!isToday && <Chip onClick={() => setDate(db.date)}>Today</Chip>}
        <span style={{ fontSize: 12.5, color: 'var(--muted)' }}>{isToday ? 'Today · ' : ''}{fmtDate(date)}</span>
      </div>

      <KpiGrid>
        <Kpi value={s.count} label="Orders" note={s.cancelled ? `${s.cancelled} cancelled` : undefined} />
        <Kpi value={s.qty} label="Item qty" />
        <Kpi value={money(s.value)} label="Order value" />
      </KpiGrid>

      <div style={{ display: 'flex', gap: 6, overflowX: 'auto', margin: '12px 0 6px' }}>
        {SOURCES.map((x) => <Chip key={x} on={source === x} onClick={() => setSource(x)}>{x}</Chip>)}
      </div>
      <div style={{ display: 'flex', gap: 6, overflowX: 'auto', marginBottom: 10 }}>
        {statuses.map((x) => <Chip key={x} on={status === x} onClick={() => setStatus(x)}>{x}</Chip>)}
      </div>
      <input type="search" placeholder="Search room, table, waiter or dish…" value={q} onChange={(e) => setQ(e.target.value)} style={{ width: '100%', marginBottom: 14 }} />

      {!shown.length ? (
        <p style={{ color: 'var(--muted)', textAlign: 'center', padding: '28px 0' }}>
          {s.orders.length ? 'No orders match these filters.' : 'No kitchen orders on this date.'}
        </p>
      ) : (
        <div style={{ display: 'grid', gap: 14, gridTemplateColumns: 'repeat(auto-fill, minmax(290px, 1fr))' }}>
          {shown.map((o) => <OrderCard key={o.id} o={o} onBill={(id) => openSheet('bill', { kind: 'kot', id })} />)}
        </div>
      )}
    </>
  );
}
