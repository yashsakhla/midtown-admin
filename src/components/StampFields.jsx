import Field, { Row2 } from './Field';

/** A date box and a time box side by side, for a check-in or check-out stamp. */
export default function StampFields({ label, date, time, onDate, onTime }) {
  return (
    <Row2>
      <Field label={`${label} date`} type="date" value={date} onChange={onDate} />
      <Field label={`${label} time`} type="time" value={time} onChange={onTime} />
    </Row2>
  );
}
