import { useEffect, useState } from 'react';
import { salaryAccrual } from '../lib/attendance';
import { fmtDate, money } from '../lib/format';
import { useHotel } from '../store/HotelContext';

const Row = ({ k, v, strong }) => (
  <tr><td>{strong ? <b>{k}</b> : k}</td><td className="rt num" style={strong ? { color: 'var(--ink)', fontSize: 16 } : undefined}>{v}</td></tr>
);

/** Salary earned in the shown month, worked out from the attendance marks. Information only; nothing is posted. */
export default function SalaryPanel({ staff, ym, title, days, present, half, leave, absent, unmarked, ready }) {
  const { actions } = useHotel();
  const [paidLeave, setPaidLeave] = useState(false);
  const [advance, setAdvance] = useState({ key: '', data: null });
  const key = `${staff.id}:${ym}`;

  useEffect(() => {
    let live = true;
    actions.fetchStaffAdvances(staff.id, ym).then((data) => live && setAdvance({ key, data }));
    return () => { live = false; };
  }, [key]); // eslint-disable-line react-hooks/exhaustive-deps

  const a = salaryAccrual({ salary: staff.salary, days, present, half, leave, paidLeave });
  const taken = advance.key === key ? advance.data : undefined;       // undefined = still loading

  return (
    <div className="att-pay">
      <h4>Salary for {title}</h4>
      {!ready ? <p>Waiting for attendance…</p> : !staff.salary ? <p>Set a monthly salary for {staff.name} to see this.</p> : (
        <>
          <table>
            <tbody>
              <Row k="Monthly salary" v={money(staff.salary)} />
              <Row k={`Per day (${days} days)`} v={`₹${a.perDay.toFixed(2)}`} />
              <Row k={`Present · ${present} day${present === 1 ? '' : 's'}`} v={money(a.presentPay)} />
              <Row k={`Half day · ${half} (half pay)`} v={money(a.halfPay)} />
              <Row k={`Leave · ${leave} (${paidLeave ? 'paid' : 'unpaid'})`} v={money(a.leavePay)} />
              <Row k={`Absent · ${absent} (unpaid)`} v={money(0)} />
              <Row strong k="Earned so far" v={money(a.earned)} />
              {taken && taken.total > 0 && <Row k="Less: salary advance" v={`−${money(taken.total)}`} />}
              {taken && <Row strong k={a.earned - taken.total < 0 ? 'Advance exceeds earnings by' : 'Payable now'} v={money(Math.abs(a.earned - taken.total))} />}
            </tbody>
          </table>
          <label className="att-check">
            <input type="checkbox" checked={paidLeave} onChange={(e) => setPaidLeave(e.target.checked)} /> Count leave as paid
          </label>
          {taken?.items.map((x, i) => <p key={x.id ?? i}>Advance {money(x.amount)}{x.date ? ` on ${fmtDate(x.date)}` : ''}</p>)}
          {unmarked > 0 && <p style={{ color: 'var(--red)' }}>{unmarked} past day{unmarked === 1 ? ' is' : 's are'} not marked and not counted.</p>}
          {taken === null && <p>Salary advances could not be loaded, so they are not deducted here.</p>}
        </>
      )}
    </div>
  );
}
