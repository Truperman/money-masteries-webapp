'use strict';
const { HttpsError } = require('firebase-functions/v2/https');
const { BillingError } = require('./service');

/* error code -> [callable status, HTTP status]. Anything else is a rule the member has not met yet. */
const STATUS = {
  UNAUTHENTICATED: ['unauthenticated', 401], OWNER_ONLY: ['permission-denied', 403], MEMBER_NOT_FOUND: ['not-found', 404],
  ALREADY_BILLED_THIS_MONTH: ['already-exists', 409], BILLING_IN_PROGRESS: ['aborted', 409],
  INVALID_MEMBER: ['invalid-argument', 400], INVALID_START: ['invalid-argument', 400], INVALID_CONSENT: ['invalid-argument', 400],
  INVALID_AMOUNT: ['invalid-argument', 400], INVALID_MEMO: ['invalid-argument', 400], INVALID_BILLING_MONTH: ['invalid-argument', 400],
};
const describe = (error) => (error instanceof BillingError
  ? { code: error.code, message: error.message, status: STATUS[error.code] || ['failed-precondition', 412] }
  : { code: 'UNAVAILABLE', message: 'Trading Bot billing is not available right now.', status: ['internal', 500] });

/* Each handler works as a Firebase callable, handler(request), and as an Express route, handler(req, res). */
function createTradingBotBillingHandlers(service) {
  const handler = (run) => async (req, res) => {
    const http = typeof res?.status === 'function' && typeof res.json === 'function';
    if (http && req.method !== 'POST') return res.status(405).json({ error: { code: 'METHOD_NOT_ALLOWED', message: 'Use POST.' } });
    try {
      const request = http ? { auth: await service.verifyBearer(req.headers?.authorization), data: req.body } : req;
      const billedBy = await service.ownerFrom(request);
      const result = await run(request.data || {}, billedBy);
      return http ? res.status(200).json(result) : result;
    } catch (error) {
      const { code, message, status } = describe(error);
      if (http) return res.status(status[1]).json({ error: { code, message } });
      throw new HttpsError(status[0], message, { code });
    }
  };
  return {
    recordStart: handler(async (d) => {
      const { uid, email, displayName, startedAt, consentAt, stripeCustomerId, defaultPaymentMethodId, agreedTermsNote } = d;
      const member = await service.recordTradingBotStart({ uid, email, displayName, startedAt, consentAt, stripeCustomerId, defaultPaymentMethodId, agreedTermsNote });
      return { uid: member.uid, startedAt: member.startedAt, ...service.getMemberBillingEligibility(member) };
    }),
    listMembers: handler((_, billedBy) => service.listTradingBotBillingMembers({ billedBy })),
    // The clock and the owner come from the server, never from the request.
    billMonthlyCharge: handler(({ uid, amountCents, billingMonth, memo }, billedBy) => service.billMonthlyCustomCharge({ uid, amountCents, billingMonth, memo, billedBy })),
  };
}
module.exports = { createTradingBotBillingHandlers };
