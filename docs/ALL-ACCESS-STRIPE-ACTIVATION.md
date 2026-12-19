# All-Access Stripe Activation

All-Access ($17/month + usage) ships in **sample mode** until three Stripe variables
are set.  In sample mode the checkout button opens a dialog that grants All-Access
only in that browser session and charges nothing.  No code change is needed to go live
— supply the variables and redeploy.

---

## 1. Prerequisites

- A Stripe account in live mode (or test mode for staging).
- A recurring price created in the Stripe Dashboard:
  - Amount: **$17.00 USD / month**
  - Billing period: monthly
  - Note the **Price ID** (`price_…`) and **Product ID** (`prod_…`).
- A **Payment Link** pointing at that price (`https://buy.stripe.com/…`).

---

## 2. Variables to set

| Variable | Where it goes | Example |
|---|---|---|
| `MM_ALL_ACCESS_STRIPE_PAYMENT_LINK` | Railway env var (served as `window.*`) | `https://buy.stripe.com/test_abc123` |
| `MM_ALL_ACCESS_STRIPE_PRICE_ID` | Railway env var + Firebase Secret | `price_1Abc…` |
| `MM_ALL_ACCESS_STRIPE_PRODUCT_ID` | Railway env var + Firebase Secret | `prod_1Abc…` |

### Client side (Railway → nginx → `index.html`)

The static `index.html` reads these from `window.*`.  Set them as Railway
environment variables and inject them via a small inline `<script>` block near
the top of `index.html`, **before** `assets/all-access.js` loads:

```html
<script>
  window.MM_ALL_ACCESS_STRIPE_PAYMENT_LINK = "https://buy.stripe.com/XXXX";
  window.MM_ALL_ACCESS_STRIPE_PRICE_ID     = "price_XXXX";
  window.MM_ALL_ACCESS_STRIPE_PRODUCT_ID   = "prod_XXXX";
</script>
```

> **Why not `process.env`?**  The front-end bundle is static HTML/JS served by
> nginx.  There is no Node.js runtime on the client path.  The injection block
> above must be committed (or generated at build time) for the values to reach
> the browser.  Keep the payment link out of git; use a Railway build command or
> a pre-build script that writes the block from the Railway env vars.

### Server side (Firebase Functions)

`server/membership-policy/membership-access.js` reads
`process.env.MM_ALL_ACCESS_STRIPE_PRODUCT_ID` and
`process.env.MM_ALL_ACCESS_STRIPE_PRICE_ID` to map Stripe subscriptions to the
`allaccess` plan tier.  Set both in Firebase Secret Manager (or your Functions
environment) so subscription verification works after a member completes checkout.

---

## 3. What changes when the variables are set

| Behaviour | Sample mode (default) | Live mode |
|---|---|---|
| "Get All-Access" button | Opens sample dialog, charges $0 | Redirects to Stripe Payment Link |
| Session after "purchase" | In-browser only, no Firestore write | Firestore membership record created |
| `userData.stripeSubscriptionId` | absent | Stripe subscription ID |
| Member panel label | "Sample mode." | "Your $17 monthly membership is active." |
| Server-side plan verification | n/a (no Stripe call) | `syncStripe()` validates subscription |

---

## 4. Verification checklist

1. Set all three variables in Railway and redeploy the Docker image.
2. Open `/pricing` (or the Plans screen in the app).
3. Click **Get All-Access** — the button should redirect to the Stripe Payment Link, not open the sample dialog.
4. Complete a Stripe test-mode checkout and confirm the membership record appears in Firestore (`memberships/<uid>`).
5. Confirm the member panel in the Plans screen shows the live label (not "Sample mode.").
6. Confirm `server/membership-policy/membership-access.js` resolves the subscription to `plan: 'allaccess'` by checking the Firestore record.

---

## 5. Reverting to sample mode

Remove or blank `MM_ALL_ACCESS_STRIPE_PAYMENT_LINK` (the product and price IDs can
stay).  `all-access.js` checks for a valid `https://buy.stripe.com/` prefix; any
other value falls back to the sample checkout automatically.
