# All-Access: switching on live Stripe checkout

Status: **off**. All-Access checkout runs in sample mode and charges nothing.
Do not add the live values to `assets/all-access.js` until the server steps below are done.

## Why it is off

Access comes from verified server records, not from `users/{uid}.plan`.
The authority is `memberEntitlements/{uid}`, written and read by
`server/membership-policy/membership-access.js` and returned by `mmMembershipStatus`.

That code recognizes All-Access only through environment variables:

- The product maps to `allaccess` only if `MM_ALL_ACCESS_STRIPE_PRODUCT_ID` is set.
- `syncStripe` matches the price only if `MM_ALL_ACCESS_STRIPE_PRICE_ID` is set.
- It does not look at `metadata.membership_tier`.

Without those variables, `syncStripe` rejects the subscription as "not a Money Masteries
membership". A member could pay $17 and get no access.

The copy of `membershipCheckoutWebhook` in the GitHub repo `Truperman/money-masteries-webhook`
(`functions/index.js`) sets `users/{uid}.plan` from `session.metadata.membership_tier`.
It predates the November 24 membership policy, so it does not show what the deployed webhook does.
Whether the two variables are set on the deployed functions has not been confirmed either.

## Live Stripe values

| What | Value |
| --- | --- |
| Payment link | `https://buy.stripe.com/fZueVcgZN40O8dtfKB4Rq0t` |
| Price | `price_1UoV1cCSkEeAdrbrn6C7nnJA` |
| Product | `prod_VqBO3JOMqZm6lk` |

## Step 1: server, first

1. Set these on every Firebase function that loads `membership-access.js`, including
   `mmMembershipStatus` and `membershipCheckoutWebhook`, then redeploy those functions:

   ```
   MM_ALL_ACCESS_STRIPE_PRODUCT_ID=prod_VqBO3JOMqZm6lk
   MM_ALL_ACCESS_STRIPE_PRICE_ID=price_1UoV1cCSkEeAdrbrn6C7nnJA
   ```

2. Read the deployed `membershipCheckoutWebhook` source. Confirm that it calls `syncStripe` for
   All-Access purchases. If it still skips sessions without `metadata.membership_tier`, set
   `membership_tier=allaccess` on the payment link or change the webhook.
3. Test one All-Access subscription from start to finish. Check that:
   - `memberEntitlements/{uid}` has `plan: "allaccess"`, `status: "active"` and a future `expiresAt`
   - `membershipAccess/{uid}` shows the same plan and all three niches
   - canceling the subscription removes access

   The email used at checkout must match the member's account email, or `syncStripe` refuses it.

## Step 2: site, only after step 1 passes

1. In `assets/all-access.js`, replace the empty defaults:

   ```js
   window.MM_ALL_ACCESS_STRIPE_PAYMENT_LINK = window.MM_ALL_ACCESS_STRIPE_PAYMENT_LINK || 'https://buy.stripe.com/fZueVcgZN40O8dtfKB4Rq0t';
   window.MM_ALL_ACCESS_STRIPE_PRICE_ID = window.MM_ALL_ACCESS_STRIPE_PRICE_ID || 'price_1UoV1cCSkEeAdrbrn6C7nnJA';
   window.MM_ALL_ACCESS_STRIPE_PRODUCT_ID = window.MM_ALL_ACCESS_STRIPE_PRODUCT_ID || 'prod_VqBO3JOMqZm6lk';
   ```

2. In `index.html`, bump the version in `/assets/all-access.js?v=...` so browsers load the new file.
3. Run `npm test` and `npm run test:site:ui`, then deploy.
4. Sign in as a member, choose All-Access, and confirm that the Stripe page shows $17 a month.

## Switching it off again

Set the payment link back to `''` and bump the version. Checkout returns to sample mode.
Existing subscriptions keep running in Stripe.
