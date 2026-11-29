# Backend task: Hotel Midtown portal changes, phase 2

You are working on the backend of the Hotel Midtown manager portal (REST API under `/api/v1`).
The React frontend has already been updated to the contract below. This builds on the phase 1 task (`BACKEND_PROMPT.md`). If phase 1 is not done yet, do it first.

## General rules
- Read the existing code first and follow its conventions (validation, DTOs, auth, error format, migrations). The paths and field names below are what the frontend calls. If something similar already exists, reuse its logic but keep the API names as written.
- Dates are `YYYY-MM-DD`. Times are 24-hour `HH:mm` in hotel local time (Asia/Kolkata). Money follows the existing format.
- New columns must not break existing records. Add migrations.
- All endpoints need staff authentication (`MANAGER` and `ADMIN`).
- Return a readable `message` with every 4xx error. The frontend shows it to staff.

## 1. "Account transfer" payment mode at checkout
- `PATCH /stays/:id` with `payment: { kind: "PART_PAYMENT", amount, mode: "ACCOUNT_TRANSFER", businessDate, time, narration }` must be accepted. Add the value to the payment-mode enum, validators and database constraint.
- Return it as `ACCOUNT_TRANSFER` from the day book, register, entries and customer payment history.
- It is **not cash**. Leave it out of cash in hand and expected cash at day close. Include it in total receipts, the same way `BANK` is treated. Check every report or total that switches on payment mode, so none drops it or counts it as cash.
- `PATCH /entries/:id` must keep accepting it when such an entry is corrected, wherever those entries are editable.
- It is needed for checkout only. The frontend does not offer it on other forms.
- The "call Rishab" message is frontend only. No SMS or notification is needed.

## 2. Stay summary for an occupied room (new)
`GET /stays/:id/summary` is read only. It must return all three arrays, using empty arrays when there is nothing (the frontend treats a missing array as an error):

```json
{
  "guests": [
    { "id": "g1", "name": "Ravi", "phone": "98...", "isPrimary": true, "documentType": "AADHAAR", "addedAt": "2026-11-28", "removedAt": null }
  ],
  "payments": [
    { "id": "p1", "kind": "ADVANCE", "mode": "UPI", "dc": "CREDIT", "amount": "2000.00", "businessDate": "2026-11-28", "time": "14:10", "narration": "Advance at check-in" }
  ],
  "changes": [
    { "id": "c1", "kind": "GUEST_ADDED", "label": "Guest added: Sunil (2 → 3 guests)", "amount": "600.00", "fromRate": "1800.00", "toRate": "2100.00", "businessDate": "2026-11-29", "time": "11:05", "byName": "Manager name" }
  ]
}
```

- `guests`: the primary guest first, then everyone added, **including removed guests** (with `removedAt`). Do not return ID numbers or document file URLs here.
- `payments`: every advance, part payment and refund for this stay. Use `dc: "DEBIT"` for money paid back. Leave out voided or deleted ones. The frontend sums these as "Paid so far".
- `changes`: everything that changed the price or balance after check-in, oldest first: guest added, guest removed, room shift, extra nights, discount, half day, complimentary, and manual balance edits. `amount` is the signed effect on the balance (0 if none). `fromRate` and `toRate` are only for rate changes. `label` must be readable text.
- If some past changes were never recorded, start recording them now. Do not invent history. Tell me which kinds are missing for old stays.
- 404 for an unknown stay.
- `currentStay.balance` from `GET /rooms` is shown as "Balance to collect". Check that it reconciles with room charges, room-billed food, services and laundry, less adjustments and payments. The frontend's "Total charges" covers room, food and priced completed service requests, but not laundry as a separate line. Report whether laundry billed to the room is already inside one of those, or only inside the balance.
- `GET /kots`, `GET /service-requests` and `GET /laundry/orders` must keep returning **all** records of every active stay (matched by `stayId`), including earlier days. The room detail screen and checkout bill rely on this.

## 3. Customer credit payments
In `POST /customers/:id/credit` with `kind: "PAYMENT"`:
- Reject when nothing is due: `No Credit Due currently. Receive payment only on the Due Credit.`
- Reject when `amount` is more than the current due, and state the due amount in the message.
- Check and post in one transaction with row locking, so two simultaneous payments cannot overpay.

## 4. Salary advances for one staff member (new)
`GET /staff/:id/advances?month=YYYY-MM`

```json
{ "items": [ { "id": "x1", "amount": "1500.00", "businessDate": "2026-11-12" } ] }
```

- Return expenses with head `Salary advance` and this `staffId` whose `businessDate` is in that month, whatever date the app is viewing. Leave out deleted ones. Return `{ "items": [] }` when there are none.
- Include advances taken on credit only once money was actually paid, using the paid amount.
- The frontend calculates earned salary itself: `round(monthly salary × present days ÷ days in month)`, with an option on screen to count leave as paid. Nothing is posted.
- `GET /attendance?from&to&staffId` is already used by the calendar. Confirm it returns the whole month.

## 5. KOT print and save are now separate
Printing makes no API call. Saving uses the existing calls:
- Restaurant: `POST /kots` (`billTo: "PAY_NOW"`), then `POST /bills/settle`.
- Room service: `POST /kots` (`billTo: "ROOM"`, with `stayId`).

Check these:
- If `/bills/settle` fails after `POST /kots` succeeded, a retry by staff creates a second KOT. Report how unsettled KOTs behave. Propose a safe fix (for example an idempotency key, or one transactional endpoint) before changing the API.
- The restaurant "Room charge" mode is currently sent to `/bills/settle` as `CASH`, with no room or stay linked. This is existing frontend behaviour. Report what the server does with it. It should not silently count as cash. Do not change it without confirming.

## 6. Edit and delete food items (new)
- `PATCH /menu/:id` with `{ name, description, price, category, isVeg, photoUrl? }`. `price` must be greater than 0. If `photoUrl` is omitted, keep the current photo. Apply the same validation and uniqueness rules as `POST /menu`. Return the updated item.
- `DELETE /menu/:id` must be a **soft delete** (or set `available: false`). Never remove a row that orders point to. `GET /menu` must stop returning it, or return it with `available: false`. It should be possible to create a new item with the same name afterwards.
- **Past orders must not change.** KOT lines must store their own `name` and `price` (and `category`) when ordered. If they currently read these from the menu table, add the columns and backfill existing lines from the current menu **before** editing is enabled.
- `GET /kots` returns each item with `menuItemId`, `name`, `qty`, `price`, `category`.
- Reject new KOTs containing a deleted item, with a message naming the item.
- Record who edited or deleted an item, with old and new values.
- The categories the frontend suggests are: Starters, Soup, Snacks, Main Course, Rice & Biryani, Breads, Salad, Papad, Raita & Curd, Desserts, Beverages. Keep `category` as free text.

## Finish with
1. Migrations, plus updated DTOs / API docs.
2. Tests for: account transfer excluded from cash and included in receipts; stay summary after adding and removing a guest and after a refund; overpayment and zero-due rejection; advances filtered by staff and month; editing or deleting a menu item leaving old KOTs and bills unchanged.
3. A short report: what changed, your findings for each "report" item above, and anything in this contract that conflicts with the existing code.
