import { useEffect, useState } from 'react';
import { fmtStamp, money } from '../lib/format';
import { useHotel } from '../store/HotelContext';

const muted = { fontSize: 12, color: 'var(--muted)' };
const head = { display: 'flex', justifyContent: 'space-between', gap: 8 };

/** Every payment taken (or refunded) during the current stay, from the stay summary. */
export default function PaymentHistory({ room }) {
  const { actions } = useHotel();
  const [history, setHistory] = useState({ state: 'loading', list: [] });

  useEffect(() => {
    let live = true;
    actions.fetchStaySummary(room.stayId).then((data) => {
      if (live) setHistory({ state: data ? 'ok' : 'error', list: data?.payments || [] });
    });
    return () => { live = false; };
  }, [room.stayId, room.folio]); // eslint-disable-line react-hooks/exhaustive-deps

  const { state, list } = history;
  const total = list.reduce((t, p) => t + (p.dc === 'debit' ? -p.amount : p.amount), 0);

  return (
    <>
      <h3 style={{ margin: '14px 0 6px', fontSize: 14 }}>Payment history</h3>
      {state !== 'ok' ? <p style={muted}>{state === 'loading' ? 'Loading…' : 'History could not be loaded from the server.'}</p>
        : !list.length ? <p style={muted}>No payment received yet.</p> : (
          <>
            {list.map((p, i) => (
              <div key={p.id ?? i} style={{ background: 'var(--bg)', borderRadius: 11, padding: '9px 12px', marginBottom: 8, fontSize: 13 }}>
                <div style={head}><b style={{ color: 'var(--ink)' }}>{p.type || 'Payment'} · {p.mode}</b><span className="num">{p.dc === 'debit' ? '−' : ''}{money(p.amount)}</span></div>
                <div style={muted}>{[p.date && fmtStamp(p.date, p.time), p.narration].filter(Boolean).join(' · ')}</div>
              </div>
            ))}
            <div style={{ ...head, padding: '0 12px 8px' }}><b>Paid so far</b><b className="num">{money(total)}</b></div>
          </>
        )}
    </>
  );
}
