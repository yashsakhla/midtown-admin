# Backend task: Hotel Midtown portal, phase 3 (GST only as entered by staff)

You are working on the backend of the Hotel Midtown manager portal (REST API under `/api/v1`).

## Problem
At checkout, "Balance to collect" includes GST even when the GST rate is 0 / not entered. The frontend shows `currentStay.balance` from `GET /rooms` exactly as sent and adds nothing to it, so the tax is being added by the server.

## First, find the cause
Search for every place that adds GST/CGST/SGST or uses a tax slab or default rate: check-in, room tariff and rate changes, extra guest, room shift, extra nights, KOTs and room service, guest requests, laundry, stay balance calculation, `PATCH /stays/:id` (payments and adjustments), `POST /stays/:id/checkout`, day book posting and customer credit. Check for stored balance or ledger rows that already contain tax, not only the read calculation. Report what you find before changing data.

## Required behaviour
- The server must **never add GST automatically**. No default rate and no slab based on room price.
- Listed prices, tariffs and charges are **before GST** and stay unchanged. A GST rate staff save is **added on top**: for each section, tax = section amount × rate / 100, rounded to 2 decimals as CGST and SGST halves.
- Sections: `stay` (room charges, extra nights, extra guest, room shift), `food` (room-billed KOTs), `other` (priced guest requests and room-billed laundry). Count each charge once.
- Saving, changing or clearing a rate recalculates the balance. It must never add the tax twice.
- With no rate saved, or a rate of 0, tax is 0 everywhere.
- Balance = room charges + room-billed food, services and laundry + GST at the saved rates, less adjustments, less payments, plus refunds. Example: stay 1075 and food 145, both at 5%, no payments: balance 1281. With 0%: 1220.
- Checkout must use the same figure. Paying exactly that balance must leave no due and create no customer credit.

## Saved GST rates
- `PUT /stays/:id/bill-tax` takes `{ "rates": { "stay": 0, "food": 5, "other": 0 } }` (percent). It stores the rates, and the balance returned by the next `GET /rooms` reflects them. 0 is valid.
- `GET /rooms` must return them as `currentStay.billTax` in the same shape (`{ "stay", "food", "other" }`), or `null` if never saved.

## Existing data
- Active stays must show listed charges plus GST at their saved rates only (none saved means no tax). If tax is stored in charge or ledger rows, list the affected stays with old and new amounts, and correct them only after I confirm.
- Do not change checked-out stays, closed days, collected payments or issued invoices. If any guest was charged the extra GST, report those stays and amounts separately.

## Finish with
1. Tests: balance with no rate and with rate 0; correct balance after saving 5% or 18%, and again after changing or clearing it; room above 7500 per night gets no automatic tax; food, extra night, extra guest and room shift add no tax; full payment checks out with zero due; an active stay at 0% shows exactly the sum of its listed charges.
2. A short report: where tax was being added, what changed, and affected records.
