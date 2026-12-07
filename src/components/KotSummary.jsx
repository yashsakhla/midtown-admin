import { Fragment, useMemo } from 'react';
import { fmtDate, money } from '../lib/format';
import { kotsOfDay, summarizeKots } from '../lib/kot';
import { printKotSummary } from '../lib/print';
import Card from './Card';
import Pill from './Pill';
import { Kpi, KpiGrid } from './Kpi';

const sub = { margin: '14px 0 4px', fontSize: 13, color: 'var(--ink)' };


/** The day's kitchen orders at a glance: totals, order source, status and item-wise quantities. */
export default function KotSummary({ kots, date, menu }) {
  const s = useMemo(() => summarizeKots(kotsOfDay(kots, date), menu), [kots, date, menu]);

  return (
    <Card
      title={`KOT summary · ${fmtDate(date)}`}
      action={s.orders.length > 0 && <button className="btn sm" onClick={() => printKotSummary({ date, summary: s })}>Print summary</button>}
      body
    >
      {!s.orders.length ? <span style={{ color: 'var(--muted)' }}>No kitchen orders for this date.</span> : (
        <>
          <KpiGrid>
            <Kpi value={s.count} label="Orders" note={s.cancelled ? `${s.cancelled} cancelled, not counted` : undefined} />
            <Kpi value={s.qty} label="Total item qty" />
            <Kpi value={money(s.value)} label="Order value" />
          </KpiGrid>

          <h4 style={sub}>By order source</h4>
          <table>
            <tbody>
              {s.streams.map((x) => (
                <tr key={x.name}>
                  <td><Pill tone={x.name === 'Room service' ? 'b' : 'o'}>{x.name}</Pill> · {x.count} order{x.count === 1 ? '' : 's'}</td>
                  <td className="rt num">{money(x.value)}</td>
                </tr>
              ))}
            </tbody>
          </table>


          <h4 style={sub}>By status</h4>
          <table>
            <tbody>
              {s.statuses.map((x) => <tr key={x.name}><td>{x.name}</td><td className="rt num">{x.count}</td></tr>)}
            </tbody>
          </table>

          <h4 style={sub}>Item-wise</h4>
          <table>
            <thead><tr><td><b>Item</b></td><td className="rt"><b>Qty</b></td><td className="rt"><b>Amount</b></td></tr></thead>
            <tbody>
              {s.itemGroups.map((g) => (
                <Fragment key={g.name}>
                  <tr><td><b style={{ color: 'var(--ink)' }}>{g.name}</b></td><td className="rt num">{g.qty}</td><td /></tr>
                  {g.items.map((i) => (
                    <tr key={i.n}><td style={{ paddingLeft: 14 }}>{i.n}</td><td className="rt num">{i.q}</td><td className="rt num">{money(i.amount)}</td></tr>
                  ))}
                </Fragment>
              ))}
            </tbody>
          </table>
        </>
      )}
    </Card>
  );
}
