# Backend task: Hotel Midtown portal changes

You are working on the backend of the Hotel Midtown manager portal (REST API under `/api/v1`).
The React frontend has already been updated to the contract below. Implement it without breaking existing behaviour.

## General rules
- Read the existing code first and follow its conventions (validation, DTOs, auth, error format, migrations). The paths and field names below are what the frontend calls. If an internal name differs, map it and keep the API names as written.
- All new database columns are nullable, so existing records stay valid. Add migrations.
- Dates are `YYYY-MM-DD`. Times are 24-hour `HH:mm` strings in hotel local time (Asia/Kolkata). Do not convert them to UTC. Return them in the same format.
- Reject badly formed dates and times with a 400 and a readable `message`.
- If request validation rejects unknown fields, whitelist every new field below. The frontend sends them on existing endpoints.
- `MANAGER` and `ADMIN` can both set and edit the check-in and check-out stamps. Keep the existing restrictions on closed business days.
- Record who changed what and when (old and new value) for stamp edits, online order edits and guest removal.

## 1. Check-in / check-out date and time

### Stays
Add `checkInDate`, `checkInTime`, `checkOutDate`, `checkOutTime`. Reuse existing date columns where they exist. Keep the actual departure stamp separate from the planned one if the planned date drives night counts or availability.

| Endpoint | Fields sent |
|---|---|
| `POST /stays` | `checkInDate`, `checkInTime`, `checkOut` (planned date, already sent), `checkOutTime` (planned, optional) |
| `PATCH /stays/:id` | `checkInDate`, `checkInTime`, `checkOut`, `checkOutTime` (all optional; an omitted field stays unchanged) |
| `POST /stays/:id/checkout` | `businessDate`, `checkInDate`, `checkInTime`, `checkOutDate`, `checkOutTime` (actual values, as confirmed by staff) |

- At checkout, save these as the final stamps. Reject the request if check-out is earlier than check-in.
- Editing stamps must not post money, add nights or change the folio on its own. `businessDate` still controls day-book posting, and may differ from `checkOutDate`.
- `GET /rooms` must return, inside `currentStay`: `checkInDate`, `checkInTime`, `checkOutDate` (planned, while the guest is in house) and `checkOutTime`.
- Return the four stamps in customer stay history too.
- For old stays with no `checkInTime`, return the local `HH:mm` of the recorded check-in timestamp if there is one, otherwise null.

### Day-book entries
- `POST /entries` and `PATCH /entries/:id` accept optional `checkInDate`, `checkInTime`, `checkOutDate`, `checkOutTime`.
- On PATCH, an explicit `null` clears the field. An omitted field stays unchanged.
- Return all four from `GET /entries`, `GET /daybook/register` and the single-entry response.
- These are information stored on the entry only. They must not modify the stay.
- Do not make them part of duplicate-entry detection.

## 2. Restaurant KOT without GST
- KOT and restaurant bill amounts carry **no GST / CGST / SGST**. For `POST /kots` and `POST /bills/settle`, the total is the sum of `qty × price`. If tax is currently added there, remove it for new records. The frontend now shows and prints that untaxed total, so the amount posted to the day book and to the room folio must match it exactly.
- Check whether checkout or invoice logic adds food GST on top of KOT totals, and report what you find before changing it. The room checkout bill treats food prices as tax-inclusive.
- Do not rewrite historical bills, ledger lines or closed days.
- `GET /kots` returns for each order: `businessDate`, `createdAt`, `number`, `stayId`, `roomNumber`, `tableLabel`, `waiterName`, `status`, `total`, and `items[]` with `name`, `qty`, `price`. The KOT summary uses `businessDate` to show one day's orders. Without it, orders from all days are counted.
- Keep returning the open stay's earlier KOTs from `GET /kots`, because the checkout bill needs them. Do not limit the default response to today.

## 3. Edit online orders (new)
`PATCH /online-orders/:id` already changes `status`. Extend it to also accept:

```json
{ "platform": "Zomato", "orderId": "ZOM-123", "amount": "450.00",
  "items": [{ "name": "2x Veg Thali, 4 Roti", "qty": 1, "price": "450.00" }] }
```

- All fields are optional. `items` is sent only when staff changed the item text. When it is sent, it replaces the item list. When it is omitted, keep the existing items, even if `amount` changed. `amount` is the authoritative order value.
- `amount` must be greater than 0. Apply the same uniqueness rule to `orderId` as on create.
- If `amount` changes, update the linked day-book / bank receipt line **in place**, in the same transaction. Never create a second line.
- Reject edits to cancelled orders. Allow edits to delivered orders.
- If the order's business day is closed, reject changes to `amount` with a clear message.
- `GET /online-orders` returns `items[]` with `name`, `qty`, `price`.

## 4. Remove a guest from a room (new)
`POST /stays/:id/guests/remove`

```json
{ "guestId": "optional", "guests": 1, "rate": "1200.00", "reason": "optional",
  "businessDate": "2026-11-28", "time": "14:30" }
```

- The stay must be active. `guests` must equal the current count minus 1 and be at least 1. The primary guest can never be removed.
- Compute and verify the rate on the server: 1 guest = single rate, 2 = double rate, 3 or more = double rate + (guests − 2) × the room's additional guest price (default 300). Reject a mismatched `rate`, using the same policy as `POST /stays/:id/guests`.
- Apply the new rate to the **remaining nights only**. Nights already stayed keep the old rate. Use the same night-counting logic as adding a guest, and keep the itemised `roomCharges` and folio balance consistent.
- If the guest has already paid more than the new total, show it as a negative balance (credit). Do not post a refund automatically.
- If `guestId` is given, it must belong to this stay and not be the primary guest. Mark it removed (keep the record, its documents and customer profile). Without `guestId`, only reduce the count.
- `GET /rooms` returns `currentStay.additionalGuests[]` with `id`, `name`, `phone`, `isPrimary`, `removedAt`, so staff can choose who is leaving.
- Return the updated stay.
- Also check `PATCH /stays/:id` with `guests`. The "Edit stay" screen can change the count there. Report whether it reprices the stay. If it does not, propose a fix that applies the same pricing rules, and do not apply a second adjustment for the two guest endpoints.

## 5. Hotel and restaurant names
Any server-generated text (PDFs, emails, SMS, receipts) uses **Hotel Midtown** for the hotel and **Jayka The Restaurant** for restaurant KOTs.

## Finish with
1. Migrations, plus updated DTOs / API docs.
2. Tests for: stamp validation and null clearing, checkout before check-in, KOT totals without tax, an online order amount edit correcting one ledger line, closed-day rejection, and guest removal (repricing of remaining nights, primary guest blocked, minimum of 1 guest).
3. A short report: what changed, what you found for the two "report" items, and anything in this contract that conflicts with the existing code.
