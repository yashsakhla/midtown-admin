import { Fragment } from 'react';
import Sheet from '../components/Sheet';
import { money } from '../lib/format';
import { groupItems, kotStream, kotWho } from '../lib/kot';
import { printKot } from '../lib/print';
import { useHotel } from '../store/HotelContext';

/** Preview and print the restaurant KOT for a kitchen order (kind "kot") or an online order (kind "online"). No GST. */
export function BillSheet({ kind, id }) {
  const { db } = useHotel();

  const rec = kind === 'kot' ? db.kots.find((k) => k.id === id) : db.online.find((o) => o.id === id);
  if (!rec) return null;

  const isKot = kind === 'kot';
  // Online orders do not always carry a price per item, so the order value is the total.
  const priced = isKot || (rec.lines.length > 0 && rec.lines.reduce((s, l) => s + l.p * l.q, 0) === rec.amount);
  const lines = isKot ? rec.items : priced ? rec.lines : [{ n: rec.items || 'Online order', q: 1, p: rec.amount }];
  const total = isKot ? lines.reduce((s, l) => s + l.p * l.q, 0) : rec.amount;
  const stream = isKot ? kotStream(rec) : `Online — ${rec.plat}`;
  const who = isKot ? kotWho(rec) : '';
  const ref = isKot ? rec.no : rec.oid;
  // An online order typed as one line of text cannot be split into sections.
  const bySection = isKot || (priced && lines.length > 1);
  const groups = bySection ? groupItems(lines, db.menu) : [{ name: '', items: lines }];

  return (
    <Sheet
      title={isKot ? `Print KOT — ${who}` : `Delivery slip — ${rec.plat}`}
      footer={
        <button className="btn p" onClick={() => printKot({ title: isKot ? undefined : 'ONLINE DELIVERY SLIP', stream, who, ref, items: lines, menu: db.menu, bySection, total, waiter: rec.waiter, time: rec.time })}>
          {isKot ? 'Print KOT' : 'Print delivery slip'} · {money(total)}
        </button>
      }
    >
      <p style={{ fontSize: 13, margin: '0 0 8px' }}>Order from: <b>{stream}</b></p>
      <table>
        <tbody>
          {groups.map((g) => (
            <Fragment key={g.name}>
              {g.name && <tr><td colSpan={2}><b style={{ color: 'var(--ink)' }}>{g.name}</b></td></tr>}
              {g.items.map((l, i) => (
                <tr key={i}><td>{l.q}× {l.n}</td><td className="rt num">{money(l.p * l.q)}</td></tr>
              ))}
            </Fragment>
          ))}
          <tr><td><b>Total</b></td><td className="rt num" style={{ fontSize: 16, color: 'var(--ink)' }}>{money(total)}</td></tr>
        </tbody>
      </table>
      <p style={{ fontSize: 11.5, color: 'var(--muted)', margin: '10px 0 14px' }}>
        Prints as Jayka The Restaurant, without GST. For a tax invoice use GST invoice → Food orders.
      </p>
    </Sheet>
  );
}
