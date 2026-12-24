'use strict';
const service = require('./service');
const { createTradingBotBillingHandlers } = require('./handlers');

/* Live wiring. Nothing here runs until the automation codebase calls it after Admin initialization. */
function createExports() {
  const { defineSecret } = require('firebase-functions/params');
  const { onCall } = require('firebase-functions/v2/https');
  const key = defineSecret('MM_MEMBERSHIP_STRIPE_KEY');
  const handlers = () => {
    const { getApp } = require('firebase-admin/app'), { getAuth } = require('firebase-admin/auth'), { getFirestore } = require('firebase-admin/firestore');
    return createTradingBotBillingHandlers(service.createService({
      db: getFirestore(getApp(), 'money-masteries-automation'), auth: getAuth(), stripe: new (require('stripe'))(key.value()),
    }));
  };
  const call = (name) => onCall({ region: 'us-central1', invoker: 'public', secrets: [key], maxInstances: 3, timeoutSeconds: 120 }, (request) => handlers()[name](request));
  return { mmTradingBotRecordStart: call('recordStart'), mmTradingBotBillingList: call('listMembers'), mmTradingBotBillMonthly: call('billMonthlyCharge') };
}
module.exports = { ...service, createTradingBotBillingHandlers, createExports };
