# Financing tool — December 3, 2026

Tools → Financing, a dashboard tool card, and `?tool=financing` open the provider directory. Fifteen U.S.-focused options have category/audience/search filters, member-keyed browser-only favorites, copyable public provider links, and explicit application/enrollment routes. This directory adds no usage charge and submits no application or member financial data.

Customer payments: Stripe-supported BNPL, Affirm, PayPal, Payva, ClarityPay, Commas. Student tuition: Climb and Ascent supported-program routes. Client projects: Synchrony, GreenSky and Hearth. Business funding: Stripe Capital, SBA Lender Match, Chase and Wells Fargo.

No provider relationship, merchant approval, loan approval, affiliate tracking, embedded underwriting, or recurring-membership BNPL activation is implied. Stripe Capital is business funding offered to eligible accounts; it is not customer/student financing. Affirm does not support recurring payments; other methods have their own restrictions. Commas' BNPL guide covers one-time purchases only. Lender Match introduces lenders; it is not a loan application. Money Masteries education remains free; school lending does not establish support for Money Masteries.

Each entry includes its official source and was checked December 3, 2026. Current rates/amounts and approval claims are deliberately not hardcoded. Primary sources are recorded in `assets/financing/providers.json`. Stripe Directory returned an unrelated result, so official provider sites and Stripe's documentation connector were used. Existing historical Commas research was rechecked against its current guide.

Validation: isolated browser UI check used the actual navigation button and production Financing assets, verified 15 cards, category/search/audience filtering, correct school-application route, account-switch isolation for favorites, safe HTTPS external links, no page errors and no horizontal overflow at 390px. No lender application was submitted, no purchase made and no fee charged. The fixture does not prove merchant approval or a lender integration.

Shopify continuation: December 3 dashboard still showed IP allowlist Disabled. Prepared AS396982 with United States constraint, matching the production export source previously observed in Shopify API logs. Today's recent-traffic test again listed only three Comcast laptop requests as blocked. Saving redirects to Shopify passkey verification; enforcement is not confirmed saved. Review not submitted.
