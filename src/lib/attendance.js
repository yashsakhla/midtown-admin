/** Attendance marks and small calendar helpers (all dates are plain YYYY-MM-DD strings, no time zones). */

export const MARKS = [
  { code: 'P', label: 'Present', tone: 'g' },
  { code: 'H', label: 'Half day', tone: 'b' },
  { code: 'A', label: 'Absent', tone: 'r' },
  { code: 'L', label: 'Leave', tone: 'o' }
];

const NORM = { P: 'P', PRESENT: 'P', H: 'H', HALF_DAY: 'H', HALFDAY: 'H', A: 'A', ABSENT: 'A', L: 'L', LEAVE: 'L', ON_LEAVE: 'L' };
export const normMark = (m) => NORM[String(m || '').toUpperCase()] || '';
export const markLabel = (code) => MARKS.find((m) => m.code === code)?.label || 'Not marked';

const pad = (n) => String(n).padStart(2, '0');
export const monthOf = (date) => String(date).slice(0, 7);
export const daysInMonth = (ym) => new Date(Number(ym.slice(0, 4)), Number(ym.slice(5, 7)), 0).getDate();
export const monthRange = (ym) => [`${ym}-01`, `${ym}-${pad(daysInMonth(ym))}`];

export function shiftMonth(ym, n) {
  const t = Number(ym.slice(0, 4)) * 12 + (Number(ym.slice(5, 7)) - 1) + n;
  return `${Math.floor(t / 12)}-${pad((t % 12) + 1)}`;
}

export const monthTitle = (ym) =>
  new Date(`${ym}-01T00:00:00`).toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });

/** Cells for a Monday-first month grid: leading blanks, then every day of the month. */
export function monthCells(ym) {
  const lead = (new Date(`${ym}-01T00:00:00`).getDay() + 6) % 7;
  return [...Array(lead).fill(null), ...Array.from({ length: daysInMonth(ym) }, (_, i) => `${ym}-${pad(i + 1)}`)];
}

/** Pay earned from attendance: monthly salary spread over the days of the month. */
export function salaryAccrual({ salary, days, present, half = 0, leave = 0, paidLeave = false }) {
  const pay = (n) => Math.round(((Number(salary) || 0) * n) / days);
  const worked = present + half / 2;                        // a half day earns half a day's pay
  const presentPay = pay(present);
  const workedPay = pay(worked);
  const earned = pay(worked + (paidLeave ? leave : 0));
  return { perDay: (Number(salary) || 0) / days, presentPay, halfPay: workedPay - presentPay, leavePay: earned - workedPay, earned };
}
