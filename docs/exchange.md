# Customer exchange

The signed-in exchange screen is `/exchange`. Older links to `/dashboard` open that same screen. Submitting an exchange still saves an `exchange_requests` row. The Naira payment image receipt is uploaded on that form and stored on the request as `receipts`. A receipt file is required before submit.

Naira account details are hidden when the form opens. They appear only after the customer presses **Request Naira account**. The screen then shows one company account for that exchange. The other company accounts stay hidden.

## When the button reveals an account

The button calls `request_exchange_naira_account` with a transaction id kept in this browser tab. Before that call succeeds, the form does not show a bank name, account name, or account number, and it does not list the company accounts.

A successful call shows that one account: bank name, account name, and account number. The customer can copy the number and upload the Naira payment receipt. Requesting that account is required before submit. The form does not send the exchange until this account is shown for the current transaction, along with the receipt and RMB receiving details.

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

The form does not create or send an exchange request unless all of these are present:

- A Naira account requested and shown for this exchange transaction. The **Request Naira account** control is labeled required. If it has not been requested, submit stays on the form, shows that message above the button, and moves focus back to **Request Naira account**. Nothing is inserted.
- Proof of payment: a receipt file that finished uploading. An empty file chooser does not count. The stored value is `exchange_requests.receipts`.
- RMB receiving method. The customer chooses Bank account, Alipay, or WeChat first. Only that method's fields are shown and sent. Switching method does not send values entered for the previous method.
  - Bank account: bank name, account name, and account number. There is no QR upload.
  - Alipay: recipient name and Alipay account. The account can be a phone number, an email, or an Alipay ID. A QR code is optional and does not replace the account.
  - WeChat: recipient name, WeChat ID or phone, and a QR code.

If any of these are missing, the customer stays on the form. Each missing item gets a message next to that field, and focus moves to the first one. Nothing is inserted. **Request another account** is unchanged: it still asks for confirmation, keeps the paid-account warning, and replaces the account already shown for this same transaction.

Run `supabase/exchange_request_requires_receipt_and_rmb.sql` once, by hand, in the SQL editor. It blocks a new `exchange_requests` insert that has no receipt or incomplete RMB receiving details. It does not rewrite existing rows or change status updates. Until that file is applied, the form still blocks incomplete submits, but a direct insert can still save one. This repository does not apply that file.

Run `supabase/exchange_request_requires_naira_account.sql` once, by hand, after `exchange_naira_assignment.sql` has already been applied. Do not re-run the earlier Naira, replace-account, or receipt SQL files. It adds `exchange_requests.transaction_key` if that column is missing and blocks a new insert that has no `exchange_naira_assignments` row for the same customer and transaction id. It does not replace `request_exchange_naira_account` or `replace_exchange_naira_account`. Until that file is applied, the form still blocks a submit with no shown account, but a direct insert can still save one. Apply it before relying on the new column: the form sends `transaction_key` on submit. This repository does not apply that file.

When you are ready to enforce the receiving method in the database, run `supabase/exchange_request_rmb_receive_method.sql` once, by hand, after the receipt and Naira SQL files above. Do not re-run those files, and do not re-run `exchange_naira_assignment.sql`, `exchange_naira_replace_account.sql`, or `telegram_rate_autopost.sql`. The new file adds `exchange_requests.rmb_receive_method` if that column is missing. It does not rewrite existing rows, receipts, or past requests, and it does not drop the receipt or Naira triggers. A new insert must name `bank`, `alipay`, or `wechat` and include that method's details. A WeChat insert with no QR is rejected. An Alipay QR does not replace the Alipay account. A bank insert with a QR is rejected. The receipt check stays in force. Saved Alipay and WeChat rows store `Alipay` or `WeChat` in `bank_name` so a database that already requires `bank_name` still accepts them. The bank account name is stored in `recipient_name`. The account, Alipay account, or WeChat ID is stored in `rmb_account_number`. QR codes are stored in `qr_code`. Until this file is applied, the form still blocks an incomplete method, but a direct insert can still save one. This repository does not apply that file.

## Payment receipt storage

The customer Naira proof and the admin RMB proof are files in the private bucket `exchange-payment-receipts`. A new upload stores the object path on `exchange_requests.receipts` or `exchange_requests.rmb_payment_proof`. The screen opens that file with a one-hour signed link. The upload uses that one bucket. It does not try a second bucket, and it does not save a public URL for a file that was stored somewhere else.

Older requests may already have a public `https` URL in those columns. Those links still open as stored. QR codes and freight goods photos stay on the public `payment-receipts` bucket.

Run `supabase/exchange_payment_receipts.sql` once, by hand, in the SQL editor after this change is merged. Do not apply it before merge. Do not re-run earlier SQL files. This repository does not apply that file. Until it is applied, a new receipt upload can fail because the private bucket is not there yet. Existing public receipt links keep working.

## SQL

Run `supabase/exchange_naira_assignment.sql` once, by hand, in the SQL editor for project `qslfgnrivaacfwsojjhh`. Then run `supabase/exchange_naira_replace_account.sql` once, by hand, for the “request another account” switch. Then run `supabase/exchange_request_requires_naira_account.sql` once, by hand, so a direct insert also requires that assignment. This repository does not apply these files. No production env var, secret, webhook, or live config is changed.

Until the first Naira file is applied, requesting an account leaves the details hidden. Receipt upload stays on the form. Submitting still requires a shown Naira account, proof of payment, and the RMB receiving method above.
