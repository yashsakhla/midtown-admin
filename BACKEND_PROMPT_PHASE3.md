# Backend task: Hotel Midtown portal, phase 3 (no automatic GST on the stay balance)

You are working on the backend of the Hotel Midtown manager portal (REST API under `/api/v1`).

## Problem
At checkout, "Balance to collect" includes GST even when the GST rate is 0 / not entered. The frontend shows `currentStay.balance` from `GET /rooms` exactly as sent and adds nothing to it, so the tax is being added by the server.

## First, find the cause
Search for every place that adds GST/CGST/SGST or uses a tax slab or default rate: check-in, room tariff and rate changes, extra guest, room shift, extra nights, KOTs and room service, guest requests, laundry, stay balance calculation, `PATCH /stays/:id` (payments and adjustments), `POST /stays/:id/checkout`, day book posting and customer credit. Check for stored balance or ledger rows that already contain tax, not only the read calculation. Report what you find before changing data.

## Required behaviour
- The server must **never add GST automatically**. No default rate and no slab based on room price.
- Prices, tariffs and charges are the amounts to collect. The frontend treats any GST rate staff enter as **already included** in the price: it only shows the CGST + SGST breakup on the bill. So entering, changing or clearing a rate must **not change** the balance, day book, sales or customer due.
- With no rate saved, or a rate of 0, tax is 0 everywhere.
- Balance = room charges + room-billed food, services and laundry, less adjustments, less payments, plus refunds. No tax added on top.
- Checkout must use the same figure. Paying exactly that balance must leave no due and create no customer credit.

## Saved GST rates
- `PUT /stays/:id/bill-tax` takes `{ "rates": { "stay": 0, "food": 5, "other": 0 } }` (percent). It only stores the rates. 0 is valid.
- `GET /rooms` must return them as `currentStay.billTax` in the same shape (`{ "stay", "food", "other" }`), or `null` if never saved.

## Existing data
- Active stays must show the untaxed balance after the fix. If tax is stored in charge or ledger rows, list the affected stays with old and new amounts, and correct them only after I confirm.
- Do not change checked-out stays, closed days, collected payments or issued invoices. If any guest was charged the extra GST, report those stays and amounts separately.

## Finish with
1. Tests: balance with no rate and with rate 0; balance unchanged after saving 5% or 18%; room above 7500 per night gets no automatic tax; food, extra night, extra guest and room shift add no tax; full payment checks out with zero due.
2. A short report: where tax was being added, what changed, and affected records.
