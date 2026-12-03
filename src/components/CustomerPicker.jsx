import { useEffect, useState } from 'react';
import { useHotel } from '../store/HotelContext';
import Field from './Field';
import ListRow from './ListRow';

/** Search saved customers by name or phone and pick one. */
export default function CustomerPicker({ onPick }) {
  const { actions } = useHotel();
  const [q, setQ] = useState('');
  const [results, setResults] = useState(null);       // null = nothing searched yet

  useEffect(() => {
    if (q.trim().length < 2) { setResults(null); return undefined; }
    let live = true;
    const t = setTimeout(async () => {
      const found = await actions.searchCustomers(q);
      if (live) setResults(found);
    }, 300);
    return () => { live = false; clearTimeout(t); };
  }, [q]); // eslint-disable-line react-hooks/exhaustive-deps

  const pick = (c) => { setQ(''); setResults(null); onPick(c); };

  return (
    <div>
      <Field label="Select existing customer" placeholder="Type name or phone" value={q} onChange={(e) => setQ(e.target.value)} />
      {results && (
        <div style={{ border: '1px solid var(--line)', borderRadius: 11, overflow: 'hidden', margin: '-4px 0 10px' }}>
          {results.length ? results.map((c) => (
            <ListRow key={c.id} onClick={() => pick(c)} title={c.name || 'Unnamed'}
              sub={[c.phone, `${c.visits} visit${c.visits === 1 ? '' : 's'}`].filter(Boolean).join(' · ')} />
          )) : <ListRow><span style={{ color: 'var(--muted)' }}>No customer found. Enter the details below.</span></ListRow>}
        </div>
      )}
    </div>
  );
}
