# All-Access: switching on the $17/month + usage checkout

Status: **code ready, not live**. Nothing below has been created in Stripe or deployed.

New members pay **$17/month** for All-Access, plus their **actual AI and automation usage, billed monthly, with a $30 monthly
usage minimum**. Each membership month the usage charge is `max(actual usage, $30)`. If usage is lower, the difference is a
separate invoice line, **"Usage minimum adjustment"** (ES "Ajuste por mínimo de uso", PT "Ajuste pelo mínimo de uso").
Examples: $12 of usage → $12 usage + $18 adjustment. $50 of usage → $50, no adjustment. No usage → $30 adjustment.
Billing-exempt accounts (`usageAccounts/{uid}.billingExempt === true`, and the owner uid `Md5xBlA3DTV2RSAaftUEVzCNteI3`)
pay no usage and no minimum. Members can cancel anytime.

The card saved at checkout pays the membership and the usage. There is **no prepaid credit, no auto-reload and no credit
balance** for new members any more (that model was never deployed; its code is kept only for accounts that already have it).
Existing $17/month subscribers and existing metered-usage members keep their current billing; nothing changes for them unless
they go through the new checkout.

Stripe account: `acct_1Q4khOCSkEeAdrbr`. Product: `prod_VqBO3JOMqZm6lk` (All-Access).
Price: `price_1UoV1cCSkEeAdrbrn6C7nnJA` (the existing **recurring $17.00 USD monthly** price). **No new Stripe price is needed.**
Usage lines are ad-hoc invoice items (amount in cents), so no usage price or meter is needed either.

## How it works

| Step | What happens | Code |
| --- | --- | --- |
| 1 | Member ticks the required box "I understand usage is billed monthly at actual use, with a $30 monthly usage minimum." and starts checkout | `guided-enrollment.js` → `mmCreateAllAccessCheckout` → `createAllAccessCheckout` |
| 2 | The server refuses checkout without `usageConsent: true`, with a stale `consentVersion`, or when the minimum the page showed (`usageMinimumCents`) differs from the current minimum | `createAllAccessCheckout` in `server/membership-policy/membership-access.js` |
| 3 | The price is loaded from Stripe; anything that is not the active, licensed, USD $17.00 monthly price on the All-Access product fails closed | `isMonthlyAllAccessPrice` |
| 4 | Duplicate check: an active entitlement or a live All-Access subscription returns `already-exists`; earlier unfinished All-Access checkouts are expired | same |
| 5 | Stripe Checkout `mode=subscription`, card only, `payment_method_collection=always`. Metadata on the session and the subscription: `billing_model=monthly_usage_minimum`, `usage_consent=true`, `consent_version=mm-allaccess-usage-minimum-2026-12-28`, `usage_minimum_cents`, plus `usage_consent_at` and `lang` on the session. The submit text names the $30 minimum | same |
| 6 | On return (`mmConfirmAllAccessCheckout`) and from the webhook, the session is verified and the entitlement is synced from the **live subscription** | `confirmAllAccessCheckout` → `syncStripe` |
| 7 | The card is read from the subscription's `default_payment_method` (Checkout sets it), falling back to the paid first invoice, then the customer default. `usageAccounts/{uid}.monthlyUsage` is created with the consent, card, customer, subscription and the **first period** (the subscription's current period), whose minimum is fixed now. Idempotent per checkout session | `subscriptionCard` → `enrollFromCheckout` (`server/usage-billing/monthly-usage.js`) |
| 8 | Every usage event (`service.js record()`) accrues `chargeNanoUsd` into the membership period it happened in: `usageAccounts/{uid}/usagePeriods/{p_<periodStartSeconds>}`. Nothing is sent to the old Stripe meter | `record()` + `targetPeriodInTx` |
| 9 | At each renewal the closed period is settled onto the renewal invoice (below). Stripe charges $17 + usage together on the saved card | `handleStripeEvent('invoice.created')` → `settlePeriod` |
| 10 | **Update Card** (Stripe Checkout `mode=setup`) saves the new card for usage, sets it as the customer and subscription default, and retries an unpaid usage charge with it right away | `mmCreateCardUpdateCheckout` / `mmConfirmCardUpdate` / `mmBillingWebhook` |
| 11 | **Cancel membership** sets `cancel_at_period_end=true`; **Keep my membership** undoes it. When the subscription ends the last period is billed on a final invoice | `mmCancelAllAccess` / `mmResumeAllAccess`, `customer.subscription.deleted` |

### When and how usage is collected

**At renewal (normal case).** At the end of each monthly period Stripe creates the renewal invoice as a **draft** and sends
`invoice.created` (`billing_reason=subscription_cycle`). Stripe waits about one hour before finalizing and charging it, and it
keeps waiting (up to 72 hours) while our webhook answers with an error, so a failed attempt is retried by Stripe while the
invoice is still a draft. The handler:

1. opens the new period (fixing its minimum) so new usage goes there;
2. freezes the closed period in a transaction (`state: settling`): usage cents = `floor(accruedNanoUsd / 1e7)`, the minimum
   fixed for that period, the adjustment, and the exempt flag. Sub-cent remainders carry into the next period;
3. adds up to two invoice items to the draft renewal invoice (`invoiceItems.create` with `invoice: <renewal id>`):
   "AI & automation usage (start – end)" and, if needed, "Usage minimum adjustment (start – end)", localized to the member's
   checkout language. Each has a deterministic idempotency key `mm_mu_<uid>_<periodKey>_<line>_on_<invoiceId>` and metadata
   `platform, purpose=monthly_usage, memberUid, periodKey, line, kind`;
4. marks the period `invoiced`. Stripe collects the renewal invoice ($17 + usage) on the saved card with its normal
   subscription collection and retry schedule. `invoice.paid` marks the period `paid`.

**Draft window missed.** If the renewal invoice is no longer a draft when we get to it (late webhook, or Stripe finalized it
between the two items), the renewal invoice's lines are checked for our items first. Any line not already on it goes on a
**separate usage invoice**: `invoices.create` (`collection_method=charge_automatically`, `default_payment_method` = saved
card, `pending_invoice_items_behavior=exclude`, `auto_advance=false`), items, `finalizeInvoice` (`auto_advance=true`) and an
immediate `invoices.pay`, every call with a deterministic idempotency key. The separate invoice id is saved before any item is
added so a retry reuses it. Each line moves `pending → attached` exactly once, onto exactly one invoice, so a period can be
split (usage on the renewal, adjustment separate) but never billed twice.

**Renewal never arrived.** The hourly sweeper (`mmMonthlyUsageSweep`) settles a period on a separate invoice if its renewal
webhook has not settled it 6 hours after the period ended (it reads the live subscription to open the next period). A late
`invoice.created` for that renewal then finds the period already settled and adds nothing.

**Cancellation / end of membership.** On `customer.subscription.deleted` (cancel at period end, immediate cancel, or Stripe
cancelling after failed payments) the member is marked `ended`, any earlier period still open is settled, and the final period
goes on a **separate final invoice** on the saved card:
- whether the period ran to its scheduled end or ended early (immediate cancel, or ended by Stripe mid-period): `max(actual usage, minimum)`.
Usage receipts that arrive after the final period was settled are billed later by the sweeper as actual usage only.

**Late receipts.** Usage recorded after its period was frozen rolls into the next open period instead of changing a closed
one. Usage stamped after a period's end but before the renewal webhook already belongs to the next period.

**Failed usage payment.** `invoice.payment_failed` / `invoice.payment_action_required` for an invoice carrying our lines (or a
card decline from our own `invoices.pay`):
- `usageAccounts/{uid}.usageHold` is set and **paid AI agents pause** (`service.assert` and `usageGate`, used by every paid
  callable, creative operations, speech and surplus calling) until the invoice is paid;
- an in-app notification (`usageAccounts/{uid}/notifications`, type `usage_payment_failed`) and an email request
  (`mailQueue`, template `usage_payment_failed`) are written once per failed attempt;
- **renewal invoices** are retried by Stripe (subscription retry schedule / Smart Retries); the membership itself also goes
  past due and access follows the existing rules;
- **separate usage invoices** are finalized with `auto_advance=true`, so Stripe's automatic collection applies, and the sweeper
  also retries them after 24 h, 72 h and 120 h (new idempotency key per attempt). After that the member must update the card;
- **Update Card** retries the held invoice immediately with the new card;
- `invoice.paid` (from any of the above, or the member paying the hosted invoice) clears the hold, resolves the notifications
  and unpauses the agents.

**Idempotency summary.** One settlement record per period (`usagePeriods/{periodKey}`) with `state`
(`open → settling → invoiced → paid | payment_failed`, or `exempt` / `no_charge`), frozen amounts, per-line state and the
invoices used. Webhook replays find a settled record and return. Two deliveries at once: the second gets `aborted` (Stripe
retries). A crashed settlement keeps a lock; after 10 minutes the webhook retry or the sweeper resumes it with the same frozen
amounts and the same idempotency keys. `usageInvoiceIndex/{invoiceId}` maps an invoice back to its member and period.

### The minimum

- Default **$30.00** (`3000` cents). The owner changes it in Billing & Usage (owner card) or the Admin Portal beside the
  Trading Bot billing panel, through the owner-only callable `mmOwnerUsageMinimum` (`{ read: true }` or `{ minimumCents }`,
  0–100000). Stored in `usageConfig/usageMinimum` with a history subcollection.
- **The minimum is fixed when a period starts** (checkout for the first period, renewal for later ones) and saved on the
  period record. A change only affects periods that start afterwards; a closed or running period keeps its minimum. (If a
  period record ever has no fixed minimum at settlement, the minimum in effect at settlement is used and recorded with
  `minimumSource: "settlement"`.)
- The pricing pages, checkout box and voice guide say **$30**. Checkout refuses to start if the page's minimum differs from the
  saved one, so after changing the minimum also update `USAGE_MINIMUM_CENTS` in `assets/revamp/guided-enrollment.js` and the
  copy (site/, index.html, legal, voice).

### Entitlement and cancellation

- Access is `active` only while the subscription `status` is `active`, its latest invoice is `paid` and the current period has not ended.
- Cancel at period end: access continues until the period ends; Billing & Usage shows "Canceled. Your access stays on until …".
  When Stripe ends it, `customer.subscription.deleted` marks the entitlement inactive and bills the final usage period.
- Failed renewal: `invoice.payment_failed` / `customer.subscription.updated` with `past_due` leaves the latest invoice unpaid, so
  access stops until `invoice.paid`.
- Replaying a checkout confirmation re-reads the live subscription, so a canceled subscription is never restored.
- A second subscription that slips through is **not** attached; refund and cancel it in the Dashboard.
- Referral commissions (`membership-invoice.js`) only count membership product lines, so usage and minimum-adjustment lines on
  a renewal invoice never earn commission.

## Step 1: Stripe Dashboard (David)

Do this in **test mode** first, then live.

1. Check the account switcher shows `acct_1Q4khOCSkEeAdrbr`.
2. **Product catalog → All-Access** (`prod_VqBO3JOMqZm6lk`): price `price_1UoV1cCSkEeAdrbrn6C7nnJA` is **Active**, **Recurring**,
   **Monthly**, **$17.00 USD**, not metered. In test mode, create the same product and price and note both test ids.
3. Optional: deactivate the old payment link `https://buy.stripe.com/fZueVcgZN40O8dtfKB4Rq0t` so every new member goes through
   the server-side checkout that records the usage consent.
4. **Settings → Billing → Subscriptions and emails**: pick the retry schedule (**Smart Retries**) for failed payments and turn
   on failed-payment emails if wanted. Under **Manage failed payments**, choose **Cancel the subscription** (or mark unpaid) after
   the final retry. Also check that automatic retries are on for **one-off invoices** (Billing → Revenue recovery → Retries;
   the exact menu name may differ) so separate usage invoices are retried by Stripe too. The hourly sweeper retries them anyway.
5. Restricted key for `MM_MEMBERSHIP_STRIPE_KEY` needs **write**: Checkout Sessions, Customers, Subscriptions, **Invoices**,
   **Invoice Items**; **read**: Prices, PaymentIntents, PaymentMethods, SetupIntents. `MM_USAGE_CONFIG.stripeKey` (used by the
   hourly sweeper and Billing & Usage callables) must be for the same account and needs the same Invoices / Invoice Items write
   access.

## Step 2: webhook endpoint

On the **`mmBillingWebhook`** endpoint
(`https://us-central1-money-masteries-2cc76.cloudfunctions.net/mmBillingWebhook`), subscribe to:

- `checkout.session.completed`: confirms the All-Access checkout and enrolls usage billing; applies **Update Card** sessions
- `customer.subscription.created`, `customer.subscription.updated`: lifecycle; `updated` also opens the new usage period
- `customer.subscription.deleted`: ends access and bills the **final usage period**
- `invoice.created`: **required** — adds the closed period's usage and minimum adjustment to the draft renewal invoice
- `invoice.paid`: renewal paid / usage invoice paid (unpauses agents)
- `invoice.payment_failed`, `invoice.payment_action_required`: renewal or usage payment failed (pauses agents, notifies)
- `payment_intent.succeeded`, `payment_intent.payment_failed`: only for legacy prepaid auto-reload accounts (none exist; keep or drop)

Copy the **Signing secret** into `MM_BILLING_WEBHOOK_SECRET`. The handler answers 500 on any error so Stripe retries; that also
keeps a renewal invoice in draft until its usage is attached.

The existing `membershipCheckoutWebhook` keeps running unchanged (subscription sync and referral commissions).

## Step 3: environment variables and secrets

Set on every function that loads `membership-access.js` (`mmMembershipStatus`, `mmCreateAllAccessCheckout`,
`mmConfirmAllAccessCheckout`, `mmAllAccessMembership`, `mmCancelAllAccess`, `mmResumeAllAccess`, `mmCreateCardUpdateCheckout`,
`mmConfirmCardUpdate`, `mmBillingWebhook`, `membershipCheckoutWebhook`) and on the usage-billing functions:

```
MM_ALL_ACCESS_STRIPE_PRODUCT_ID=prod_VqBO3JOMqZm6lk          # live; use the test product id in test mode
MM_ALL_ACCESS_STRIPE_PRICE_ID=price_1UoV1cCSkEeAdrbrn6C7nnJA  # optional in live (this is the default); REQUIRED in test mode
MM_CHECKOUT_ALLOWED_ORIGINS=                                  # optional extra https origins for checkout return URLs
```

No new environment variable is needed for usage billing. The minimum lives in Firestore (`usageConfig/usageMinimum`).

Secrets (Firebase Secret Manager):

```
MM_MEMBERSHIP_STRIPE_KEY      # existing; restricted key with the permissions in step 1.5
MM_BILLING_WEBHOOK_SECRET     # the whsec_ value from step 2
MM_USAGE_CONFIG               # existing; its stripeKey is used by mmMonthlyUsageSweep and the Billing & Usage callables
```

## Step 4: deploy the functions

Copy `server/membership-policy/*.js` and `server/usage-billing/` (including the new `monthly-usage.js`) into the functions
codebase as before, then deploy:

| Function | Type | Purpose |
| --- | --- | --- |
| `mmCreateAllAccessCheckout` | callable | starts the $17/month subscription checkout; requires `usageConsent: true` (also takes `consentVersion`, `usageMinimumCents`, `lang`) |
| `mmConfirmAllAccessCheckout` | callable | confirms on return and enrolls post-paid usage billing |
| `mmAllAccessMembership` / `mmCancelAllAccess` / `mmResumeAllAccess` | callable | membership card in Billing & Usage |
| `mmBillingWebhook` | HTTPS | Stripe events listed in step 2 |
| `mmMembershipStatus` | callable | existing |
| `mmBillingOverview` | callable | member-safe Billing & Usage: usage so far, minimum, estimate, card, hold, history |
| `mmOwnerUsageMinimum` | callable | **new**, owner-only: read or set the monthly usage minimum |
| `mmMonthlyUsageSweep` | scheduled, every 60 min | **new**: missed renewals, stale settlements, final/late usage, usage payment retries |
| `mmCreateCardUpdateCheckout` / `mmConfirmCardUpdate` | callable | Update Card (`mode=setup`); new card pays membership + usage, retries a held usage invoice |
| `mmFlushUsage` | scheduled | existing metered usage; **skips** post-paid members |
| `mmUpdateAutoReloadSettings`, `mmUpdateSavedCard`, `mmOwnerAutoReloadDefaults`, `mmAutoReloadRetry` | legacy | prepaid auto-reload; only act on accounts that already have it |

Firestore index needed by the sweeper: single-field on `usageAccounts.monthlyUsage.model` (automatic). The overview reads
`usagePeriods` ordered by `start` and `notifications` / `events` ordered by `createdAt` / `at` (single-field, automatic).

## Step 5: test in Stripe test mode (checklist)

Use a **test clock** customer so you can move through renewals.

1. Disposable member → checkout. Without the box ticked the button stays disabled; the Stripe page shows **$17.00 per month**
   and the submit text names the $30 monthly usage minimum. Pay with `4242 4242 4242 4242`.
2. Check `memberEntitlements/{uid}` (`allaccess`, `active`, `billingModel: subscription`) and
   `usageAccounts/{uid}.monthlyUsage` (`model: monthly_minimum_v1`, `status: active`, `consentVersion`, card brand/last4,
   `currentPeriod`), and `usagePeriods/p_<start>.minimumCents = 3000`. There is no `autoReload` and no `creditBalanceCents`.
3. Run a few paid agent actions. `usagePeriods/p_<start>.accruedNanoUsd` grows; `usageAccounts/{uid}.accruedNanoUsd` does not
   and no meter events are sent. Billing & Usage shows usage so far, $30.00 minimum and the estimate.
4. **$12 case**: with about $12 of usage, advance the test clock past the period end. The draft renewal invoice gets
   "AI & automation usage … $12.00" and "Usage minimum adjustment … $18.00" next to the $17 line; after it is paid the period
   is `paid`. **$50 case**: next month use more than $30; only the usage line is added. **$0 case**: one $30.00 adjustment.
5. Replay the `invoice.created` event from the Dashboard (Developers → Events → Resend): nothing is added.
6. Draft window: in a test, disable the endpoint's `invoice.created`, advance a month, let Stripe finalize the renewal, then
   wait for (or run) `mmMonthlyUsageSweep` 6 hours later: one separate usage invoice with the lines, charged to the saved card.
7. Failed payment: Update Card to `4000 0000 0000 0341`, advance a month. On `invoice.payment_failed`: `usageHold.active`, a
   `usage_payment_failed` notification and a `mailQueue` record, and paid agents refuse with "Update your card…". Update Card to
   `4242 4242 4242 4242`: the invoice is paid, the hold clears and agents work again.
8. Cancel at period end in Billing & Usage, advance past the end: `customer.subscription.deleted` produces one final usage
   invoice (`max(usage, $30)`), `monthlyUsage.status: ended`, entitlement inactive. Cancel another test member **immediately**
   in the Dashboard mid-period: its final invoice carries max(actual usage, minimum).
9. Owner: as the owner, set the minimum to $25 in the owner card; `usageConfig/usageMinimum.minimumCents = 2500`. The running
   period keeps $30; the next period gets $25. A non-owner call to `mmOwnerUsageMinimum` is refused. Set it back to $30.
10. Billing-exempt account: no usage lines and no minimum at renewal (`state: exempt`).

## Existing members

- **Existing $17/month subscribers** are simply members on the same price. They are not enrolled in post-paid usage
  automatically; they keep the usage billing they have.
- **Existing metered-usage members** (`usage_v2` setup, Stripe meter) are unchanged: usage accrues to `accruedNanoUsd` and
  `mmFlushUsage` sends it to the meter. If one of them goes through the new checkout, their usage moves to the monthly model;
  any metered usage not yet sent is kept in `legacyUnsubmittedNanoUsd` for manual reconciliation and is never metered again.
  Their old metered subscription is not cancelled automatically — cancel it in the Dashboard after reconciling.
- **Prepaid auto-reload accounts**: none exist (never deployed). The code path is kept for any such account.

## Front end switch

Live checkout stays off until the functions and webhook are verified. Serve the app with
`window.MM_ALL_ACCESS_ONE_TIME_LIVE = true` to switch it on (the flag keeps its original name). Without it, enrollment and
Billing & Usage run in preview: nothing is charged and nothing leaves the browser (`/pricing?view=billing`,
`&billingState=active|action_needed|ended|exempt|setup_needed`, `&membership=canceling`, `&admin=1`, `?billingPreview=1` in the app).

## Switching it off again

Remove the live flag, or set `MM_ALL_ACCESS_STRIPE_PRICE_ID` to a non-matching value and redeploy: new checkouts are refused.
Existing subscriptions keep running and renewals keep collecting usage while `mmBillingWebhook` receives `invoice.created`.
