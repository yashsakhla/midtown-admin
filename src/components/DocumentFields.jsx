import { useEffect, useMemo } from 'react';
import { DOC_ACCEPT, DOC_NAMES, MAX_DOCS, MAX_DOC_MB, MIN_DOCS, docName, emptyDoc } from '../lib/customers';
import { useHotel } from '../store/HotelContext';
import Field, { Row2 } from './Field';

/** One document: name, number and file picker (image or PDF). */
function DocumentRow({ index, value, onChange, onRemove }) {
  const { toast } = useHotel();
  const set = (k) => (e) => onChange({ ...value, [k]: e.target.value });

  const pick = (e) => {
    const file = e.target.files?.[0] || null;
    if (file && file.size > MAX_DOC_MB * 1024 * 1024) {
      toast(`File is larger than ${MAX_DOC_MB} MB`);
      e.target.value = '';
      return;
    }
    onChange({ ...value, file });
  };

  const preview = useMemo(
    () => (value.file && value.file.type.startsWith('image/') ? URL.createObjectURL(value.file) : ''),
    [value.file]
  );
  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview); }, [preview]);

  return (
    <div style={{ border: '1px solid var(--line)', borderRadius: 11, padding: '10px 12px 0', marginBottom: 10 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
        <b style={{ fontSize: 13 }}>Document {index + 1}</b>
        {onRemove && <button type="button" className="btn sm" aria-label={`Remove document ${index + 1}`} onClick={onRemove}>✕</button>}
      </div>
      <Row2>
        <Field as="select" label="Document name" value={value.name} onChange={set('name')}>
          {Object.keys(DOC_NAMES).map((t) => <option key={t}>{t}</option>)}
        </Field>
        <Field label="Document number" placeholder="Optional" value={value.number} onChange={set('number')} />
      </Row2>
      {value.name === 'Other' && <Field label="Name of this document" value={value.custom} onChange={set('custom')} />}
      <Field label={`Photo or PDF, up to ${MAX_DOC_MB} MB`} type="file" accept={DOC_ACCEPT} capture="environment" onChange={pick} />
      {value.file && (
        <div style={{ display: 'flex', gap: 10, alignItems: 'center', margin: '-4px 0 10px', fontSize: 12.5, color: 'var(--muted)' }}>
          {preview && <img src={preview} alt="" style={{ width: 54, height: 40, objectFit: 'cover', borderRadius: 8 }} />}
          <span>{value.file.name} · {(value.file.size / 1024).toFixed(0)} KB</span>
        </div>
      )}
    </div>
  );
}

/** Up to MAX_DOCS documents. `value` is a list of { name, custom, number, file }. */
export default function DocumentFields({ value, onChange }) {
  // Stable keys, so removing a row does not move another row's chosen file.
  const rows = value.map((d, i) => ({ ...d, key: d.key ?? `d${i}` }));
  const add = () => {
    const used = rows.map(docName);
    let next = emptyDoc(rows.length);
    if (used.includes(next.name)) next = { ...next, name: Object.keys(DOC_NAMES).find((x) => !used.includes(x)) };
    onChange([...rows, { ...next, key: `d${Date.now()}` }]);
  };

  return (
    <div>
      <p style={{ fontSize: 12, color: 'var(--muted)', margin: '0 0 8px' }}>
        Each guest keeps at least {MIN_DOCS} and at most {MAX_DOCS} documents, for example Aadhaar front and Aadhaar back.
      </p>
      {rows.map((d, i) => (
        <DocumentRow
          key={d.key} index={i} value={d}
          onChange={(next) => onChange(rows.map((x, n) => (n === i ? next : x)))}
          onRemove={rows.length > 1 ? () => onChange(rows.filter((_, n) => n !== i)) : null}
        />
      ))}
      {rows.length < MAX_DOCS && (
        <button type="button" className="btn sm" style={{ marginBottom: 12 }} onClick={add}>+ Add another document</button>
      )}
    </div>
  );
}
