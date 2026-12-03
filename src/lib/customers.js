/** Customer identity documents. */

/** Guests must have ID documents on file at check-in. Set to false to make it optional. */
export const DOC_REQUIRED = true;

export const DOC_TYPES = ['Aadhaar', 'Driving licence', 'Passport', 'Voter ID', 'PAN', 'Other'];

export const MAX_DOC_MB = 5;
export const DOC_ACCEPT = 'image/*,application/pdf';

/** Keeps only the last 4 characters of an ID number on screen. */
export const maskDoc = (num) => {
  const s = String(num || '').replace(/\s/g, '');
  return s.length > 4 ? '\u2022\u2022\u2022\u2022' + s.slice(-4) : s;
};

export const DOC_API_TYPE = {
  Aadhaar: 'AADHAAR', 'Driving licence': 'DRIVING_LICENCE', Passport: 'PASSPORT',
  'Voter ID': 'VOTER_ID', PAN: 'PAN', Other: 'OTHER'
};

/** A customer keeps between MIN_DOCS and MAX_DOCS documents. */
export const MIN_DOCS = 2;
export const MAX_DOCS = 3;

/** Ready-made document names and the type each one belongs to. 'Other' lets staff type a name. */
export const DOC_NAMES = {
  'Aadhaar front': 'Aadhaar', 'Aadhaar back': 'Aadhaar', 'Aadhaar card': 'Aadhaar', 'PAN card': 'PAN',
  'Driving licence': 'Driving licence', Passport: 'Passport', 'Voter ID': 'Voter ID', Other: 'Other'
};

export const docName = (d) => (d.name === 'Other' ? d.custom.trim() : d.name);

const DEFAULT_NAMES = ['Aadhaar front', 'Aadhaar back', 'PAN card'];
export const emptyDoc = (i = 0) => ({ name: DEFAULT_NAMES[i] || 'Other', custom: '', number: '', file: null });
export const emptyDocs = () => Array.from({ length: MIN_DOCS }, (_, i) => emptyDoc(i));

/** Names already saved for a customer. */
export const savedDocNames = (c) => (c?.documents || []).map((d) => d.type);

/**
 * Returns what is wrong with the picked documents, or '' when they can be saved.
 * `saved` are names already on file; uploading the same name again replaces that one.
 */
export function docsError(rows, saved = [], required = false) {
  const picked = (rows || []).filter((d) => d.file);
  if (!picked.length) {
    if (!required) return '';
    return saved.length ? 'Upload one more ID document' : `Upload at least ${MIN_DOCS} ID documents`;
  }
  const names = picked.map((d) => docName(d).toLowerCase());
  if (names.some((x) => !x)) return 'Enter a name for each document';
  if (new Set(names).size !== names.length) return 'Each document needs a different name';
  const total = new Set([...saved.map((x) => x.toLowerCase()), ...names]).size;
  if (total < MIN_DOCS) return `At least ${MIN_DOCS} documents are needed`;
  if (total > MAX_DOCS) return `Only ${MAX_DOCS} documents are allowed. Use the name of a saved one to replace it.`;
  return '';
}

/* ------------------------------------------------------------ customer GSTIN */

export const cleanGstin = (v) => String(v || '').toUpperCase().replace(/\s/g, '');
export const validGstin = (v) => /^\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/.test(v);
