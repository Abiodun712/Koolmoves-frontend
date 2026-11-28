# Customer exchange

The signed-in exchange screen is `/exchange`. Older links to `/dashboard` open that same screen. Submitting an exchange still saves an `exchange_requests` row. The Naira payment image receipt is uploaded on that form and stored on the request as `receipts`. A receipt file is required before submit.

Naira account details are hidden when the form opens. They appear only after the customer presses **Request Naira account**. The screen then shows one company account for that exchange. The other company accounts stay hidden.

## When the button reveals an account

The button calls `request_exchange_naira_account` with a transaction id kept in this browser tab. Before that call succeeds, the form does not show a bank name, account name, or account number, and it does not list the company accounts.

A successful call shows that one account: bank name, account name, and account number. The customer can copy the number, upload the Naira payment receipt, and submit once the receipt and RMB receiving details are filled in. Requesting the Naira account is still optional for submit.

If no active company account exists, the screen says so and still shows no account. If the database function is not installed yet, the details stay hidden. The form does not substitute placeholder account numbers.

## How one account is chosen and kept

The pool is `public.admin_banks` where `status` is `active`. That is the same company Naira list the exchange screen used to read. `public.bank_accounts` is not part of this pool.

The function picks one active row with `order by random() limit 1` and stores it on `exchange_naira_assignments` for this customer and this transaction id. A refresh calls the function again with the same id. The stored row is returned, and the function does not pick again. A new exchange after a successful submit uses a new transaction id, so it can receive a different account.

## When the shown account is not accepting payment

After an account is on screen, **Request another account** sits next to it. The customer is warned not to continue if they have already paid the account on screen. Nothing changes until they confirm.

Confirming calls `replace_exchange_naira_account` with the same transaction id. That function updates the stored row to a different active company account and returns only that account. The previous account is hidden. It does not select the account that was just replaced. It also skips earlier accounts already used for this same exchange when another active account is still available. A refresh calls `request_exchange_naira_account` again and shows the newly stored account.

If no other active account exists, the stored row is left as it is. The screen keeps the current account and tells the customer to contact support. Payment and receipt guidance name the account currently shown.

Run `supabase/exchange_naira_replace_account.sql` once, by hand, in the SQL editor after `exchange_naira_assignment.sql` has already been applied. Do not re-run the earlier Naira or receipt SQL files. This repository does not apply that file. Until it is applied, asking for another account leaves the account already on screen in place.

Customers cannot select the `admin_banks` list. The function returns only the one stored account. Another customer's assignment is not readable.

After submit, the same function link stores the exchange reference on that assignment. The request history can show the account already chosen for that reference. It does not show any other company account.

## Recent notifications

`/home` is the customer Dashboard: personal details and the **Recent notifications** list. Exchange, Air (`/air`), and Sea (`/sea`) are separate pages. Older `/air-freight` and `/sea-freight` links open Air and Sea. `/profile` still holds the same details plus passkeys, and the Dashboard links to it.

After an exchange is submitted, that customer's own `exchange_requests` row appears there as an exchange submission. The same list includes that customer's packing requests, shipments, and logistics payments. It does not add an admin dashboard or an admin notification list.

The exchange and packing queries read columns that exist today (`created_at`, not `updated_at`) and are limited to the signed-in user.

## Required before submit

The form does not create or send an exchange request unless both of these are present:

- Proof of payment: a receipt file that finished uploading. An empty file chooser does not count. The stored value is `exchange_requests.receipts`.
- RMB receiving details: bank or wallet name, recipient name, and account or wallet number, saved as `bank_name`, `recipient_name`, and `rmb_account_number`. The form has no payout-method choice, so those three fields are required together. The QR upload stays optional and does not replace them.

If either is missing, the customer stays on the form. Each missing item gets a message next to that field, and focus moves to the first one. Nothing is inserted.

Run `supabase/exchange_request_requires_receipt_and_rmb.sql` once, by hand, in the SQL editor. It blocks a new `exchange_requests` insert that fails the same checks. It does not rewrite existing rows or change status updates. Until that file is applied, the form still blocks incomplete submits, but a direct insert can still save one. This repository does not apply that file.

## SQL

Run `supabase/exchange_naira_assignment.sql` once, by hand, in the SQL editor for project `qslfgnrivaacfwsojjhh`. Then run `supabase/exchange_naira_replace_account.sql` once, by hand, for the “request another account” switch. This repository does not apply either file. No production env var, secret, webhook, or live config is changed.

Until that Naira file is applied, requesting an account leaves the details hidden. Receipt upload stays on the form. Submitting still requires proof of payment and the RMB receiving details above.
