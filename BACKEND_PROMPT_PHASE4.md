# Backend task: Hotel Midtown portal, phase 4

You are working on the backend of the Hotel Midtown manager portal (REST API under `/api/v1`). The frontend for the four changes below is already written and sends and reads the fields named here. Use these names exactly.

Rules for all four: keep existing clients working (new request fields are optional), add database migrations that do not lose data, keep the current auth and role checks, and match the existing validation and error format. Errors need a readable `message`, because the UI shows it to staff.

## 1. Guest address and GSTIN at check-in

`POST /stays` now also accepts:

| Field | Rules |
| --- | --- |
| `guestAddress` | optional string, trimmed, max 500 characters |
| `guestGstin` | optional, uppercase, must match `^\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]$` |

- Store both **on the stay**, as a snapshot. A later profile change must not alter old stays or bills.
- Also copy non-empty values to the customer profile (`address`, `gstin`). An empty or missing value must not erase a saved one.
- `GET /rooms` returns them as `currentStay.guestAddress` and `currentStay.guestGstin`.
- `GET /customers`, `GET /customers/:id` and `GET /customers/lookup` return `address` and `gstin`.
- These fields do not add or change any tax amount.

## 2. Selecting an existing customer at check-in

- `GET /customers?q=<text>&limit=20`: case-insensitive partial match on name or phone. It must search all customers, not only the latest page.
- Each result, and `GET /customers/:id` and `/lookup`, returns: `id`, `name`, `phone`, `address`, `gstin`, `lastVehicle` (vehicle of the most recent stay, or null), `visits`, `hasDocument`.
- `GET /customers/:id` and `/lookup` also return `documents[]` as described in section 4.
- `POST /stays` with a `customerId` must link the stay to that customer and must **not** create a duplicate, even if the name or phone was edited. Return 404 for an unknown ID.

## 3. Half day attendance

- `PUT /attendance` (`{ staffId, businessDate, mark }`) must accept `mark: "H"` (half day) besides `P`, `A` and `L`. Update the enum, database constraint and validation.
- `GET /attendance` returns `"H"` for those rows.
- Existing role rules stay: managers only mark the open day, no future dates.
- Find every place that counts attendance (summaries, reports, exports, salary or payroll). A half day counts as **0.5 present day** and earns half a day's pay. It is not leave or absent.

## 4. Multiple ID documents (minimum 2, maximum 3)

`POST /customers/:id/documents` is called once per document, as `multipart/form-data`:

| Part | Value |
| --- | --- |
| `type` | e.g. `AADHAAR` |
| `label` | e.g. `Aadhaar front` |
| `number` | optional, left out when empty |
| `file` | the image or PDF (up to 5 MB), sent after the text parts |

The server stores the file and sets `fileUrl` and `fileName`. Accepting `label` matters: strict validation must not reject it.

- Add `label`: string, max 60 characters. If missing (old clients), use a readable form of `type`.
- `type` stays one of `AADHAAR`, `DRIVING_LICENCE`, `PASSPORT`, `VOTER_ID`, `PAN`, `OTHER`.
- Labels used by the UI: Aadhaar front, Aadhaar back, Aadhaar card, PAN card, Driving licence, Passport, Voter ID, or a custom name.
- Several documents may share a `type` (Aadhaar front and back are both `AADHAAR`). Remove any "one document per type" constraint.
- A label is unique per customer, ignoring case. Posting an existing label **replaces** that document and does not add to the count.
- A fourth distinct label returns 400 with the message "A customer can have only 3 documents". Enforce this safely against parallel requests.
- The minimum of 2 is checked by the frontend, since documents arrive one at a time. Do **not** reject the first upload or block `POST /stays` because of it.
- Responses return `documents[]` with `id`, `type`, `label`, `number`, `fileUrl`, `fileName`, `createdAt`, and `hasDocument`.
- Existing documents: backfill `label` from `type`. Make duplicates unique ("Aadhaar", "Aadhaar 2"). If a customer already has more than 3, keep them all and report the list; do not delete anything.
- `POST /stays/:id/guests` must return the new guest's `customerId`, so documents for an extra guest can be attached. Check that it does.

## Finish with

1. Tests: stay with and without address/GSTIN; invalid GSTIN rejected; empty value does not erase the profile; search by name and phone; check-in with `customerId` creates no duplicate; mark `H` and read it back; half day counts as 0.5; second Aadhaar document accepted; same label replaces; fourth label rejected.
2. A short report of the migrations, changed endpoints, and anything in the existing data that needs a decision.
