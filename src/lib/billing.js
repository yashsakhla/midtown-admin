/**
 * Guest bill: stay, food and other charges, each with CGST + SGST.
 * The guest bill applies GST only where staff enter a rate in the checkout "GST rates" section.
 * The slabs below only pre-fill the standalone GST invoice form.
 * If the server sends its own tax figures, prefer those.
 */

export const GST = {
  /** Default "rate type" of the standalone GST invoice form only. The guest bill always adds GST on top. */
  inclusive: true,
  roomSlabs: [{ upTo: 7500, rate: 5 }, { upTo: Infinity, rate: 18 }]   // by nightly room price
};

export const roomGstRate = (nightly) => GST.roomSlabs.find((s) => nightly <= s.upTo).rate;

const r2 = (v) => Math.round(v * 100) / 100;

/** Adds CGST and SGST at `rate` percent on top of a listed amount. */
export function taxSplit(amount, rate) {
  const a = Number(amount) || 0;
  const tax = (a * rate) / 100;
  return { taxable: r2(a), cgst: r2(tax / 2), sgst: r2(tax / 2), total: r2(a + tax) };
}

export const SECTION_TITLES = { stay: 'Room / stay', food: 'Food & room service', other: 'Other services' };

const section = (key, rate, lines) => {
  const amount = lines.reduce((s, l) => s + l.amount, 0);
  return { key, title: SECTION_TITLES[key], rate, lines, amount, ...taxSplit(amount, rate) };
};

/** Builds the three bill sections from a room's stay, its kitchen orders and priced guest requests. */
export function buildBill(room, db, rates = {}) {
  const rateOf = (key) => Number(rates[key]) || 0;   // nothing entered means no GST
  const nights = room.nights || 1;
  const stayLines = room.roomCharges?.length
    ? room.roomCharges.map((c) => ({ d: c.label, q: 1, rate: c.amount, amount: c.amount }))
    : [
      {
        d: `Room ${room.no} — ${room.type}, ${room.guests > 2 ? `${room.guests} guests` : room.guests === 2 ? 'double' : 'single'}`,
        q: nights, rate: room.stayRate, amount: room.stayRate * nights
      },
      ...room.shifts.filter((s) => s.adjustment).map((s) => ({
        d: `Room shift ${s.from} → ${s.to} (${s.kind || 'change'})`, q: 1, rate: s.adjustment, amount: s.adjustment
      }))
    ];

  const foodLines = db.kots.filter((k) => k.status !== 'Cancelled' && (k.stayId ? k.stayId === room.stayId : k.room === room.no))
    .flatMap((k) => k.items.map((i) => ({ d: `${i.n} (${k.time})`, q: i.q, rate: i.p, amount: i.q * i.p })));

  const laundry = (db.laundry || []).filter((o) => o.stayId === room.stayId && o.billTo === 'ROOM' && o.status !== 'Cancelled');
  const laundryRequests = new Set(laundry.map((o) => o.requestId).filter(Boolean));   // billed once, as the order

  const otherLines = [
    ...db.requests
      .filter((r) => r.stayId === room.stayId && r.price > 0 && r.status === 'DONE' && !laundryRequests.has(r.id))
      .map((r) => ({ d: r.label, q: 1, rate: r.price, amount: r.price })),
    ...laundry.map((o) => ({ d: `Laundry${o.no ? ` ${o.no}` : ''}`, q: 1, rate: o.amount, amount: o.amount }))
  ];

  const sections = [
    section('stay', rateOf('stay'), stayLines),
    section('food', rateOf('food'), foodLines),
    section('other', rateOf('other'), otherLines)
  ];
  const sum = (k) => r2(sections.reduce((s, x) => s + x[k], 0));
  return { sections, amount: sum('amount'), taxable: sum('taxable'), cgst: sum('cgst'), sgst: sum('sgst'), total: sum('total') };
}

/**
 * Print-only bill: the manager overrides each section's amount. Nothing here is posted
 * or saved to the folio, day book or reports.
 */
export function manualBill(bill, amounts, rates = {}) {
  const sections = bill.sections.map((s) => {
    const amount = Number(amounts[s.key]) || 0;
    const rate = rates[s.key] === undefined || rates[s.key] === '' ? s.rate : Number(rates[s.key]) || 0;
    const lines = amount ? [{ d: SECTION_TITLES[s.key], q: 1, rate: amount, amount }] : [];
    // The typed amount is the value BEFORE tax: GST is added on top of it.
    const tax = r2((amount * rate) / 100);
    return { ...s, rate, lines, amount, taxable: r2(amount), cgst: r2(tax / 2), sgst: r2(tax / 2), total: r2(amount + tax) };
  });
  const sum = (k) => r2(sections.reduce((s, x) => s + x[k], 0));
  return { sections, amount: sum('amount'), taxable: sum('taxable'), cgst: sum('cgst'), sgst: sum('sgst'), total: sum('total') };
}
