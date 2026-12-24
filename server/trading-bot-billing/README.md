# Trading Bot monthly billing

For the first 30 days after a member activates the Trading Bot, only live usage is billed (see `../usage-billing`). From 30 days after activation, the owner may charge the monthly amount agreed with that member, at most once per calendar month. **Not deployed.** Tests use in-memory Firestore, Auth and Stripe.

## Rules, enforced on the server

| Rule | Error code |
| --- | --- |
| Only the owner account (`OWNER` in `membership-policy/membership-access.js`, verified email, not a delegated member session) | `OWNER_ONLY` |
| At least 30 × 24 hours since activation | `USAGE_ONLY_PERIOD` |
| Once per member per month | `ALREADY_BILLED_THIS_MONTH` |
| Off-session billing consent on file | `MISSING_BILLING_CONSENT` |
| Saved Stripe customer and card | `MISSING_PAYMENT_METHOD` |
| $1.00 to $100,000.00, in whole cents | `INVALID_AMOUNT` |
| A memo describing the agreed charge | `INVALID_MEMO` |
| The current month only. Billing a past or future month today would put two charges in one month | `INVALID_BILLING_MONTH` |

Months are UTC unless `createService({ timeZone })` says otherwise.

## How one charge runs

1. A Firestore transaction checks the rules and writes `tradingBotCharges/{uid}_{YYYY-MM}` as `processing`. Two clicks or two tabs cannot both get past it.
2. Stripe: create the invoice item, create the invoice, check that its subtotal equals the charge, then pay it with the key `mm-tbot-{uid}-{YYYY-MM}`.
3. The audit record is saved as `paid`, and the month is locked on `tradingBotMembers/{uid}`.

If the payment fails, the unpaid invoice is voided (or the draft deleted) before the month opens for another try, so it cannot be collected later. A new try adds `-try2` to the key, because Stripe repeats the old answer for a used key. If Stripe cannot confirm what happened, the record becomes `review`. The next try looks up the saved invoice first: if it was paid, the month is locked and nothing more is charged.

The invoice is created with two settings beyond the basics: `pending_invoice_items_behavior: 'include'`, because Stripe otherwise creates an empty invoice, and `auto_advance: false`, so that Stripe does not retry the card by itself.

## Recording a start

`recordTradingBotStart` is for trusted server code and the owner. `consentAt` must come from a consent the member actually gave, and the Stripe ids from that member's own saved card. Calling it again can add consent or a new card. It never moves the start date or clears billed months.

## Before it goes live

- Copy this folder into the automation codebase, fix the `membership-access` path if that file sits elsewhere, and export `require('./trading-bot-billing').createExports()` after Admin initialization.
- It uses `MM_MEMBERSHIP_STRIPE_KEY`. If that is a restricted key, it needs write access to Invoices and Invoice Items.
- Keep client rules deny-all for `tradingBotMembers` and `tradingBotCharges` in the `money-masteries-automation` database.
- Call `recordTradingBotStart` from the real activation step. Nothing calls it yet, so the admin list starts empty.
- Make one small test-mode charge and one declined-card charge in Stripe first.
