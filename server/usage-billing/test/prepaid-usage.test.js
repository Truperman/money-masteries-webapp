'use strict';
const test = require('node:test'), assert = require('node:assert/strict');
const { createService, NANO_CENT } = require('../service');
const { createAutoReload } = require('../auto-reload');

function memoryDb(){const rows=new Map();let queue=Promise.resolve();const ref=path=>({path,get:async()=>snap(path),set:async(v,o)=>rows.set(path,o?.merge?{...rows.get(path),...v}:v),collection:name=>collection(path+'/'+name)}),snap=p=>({exists:rows.has(p),data:()=>rows.get(p)}),collection=p=>{const q={doc:name=>ref(p+'/'+name),orderBy:()=>q,limit:()=>q,where:()=>q,get:async()=>({docs:[...rows].filter(([k])=>k.startsWith(p+'/')&&k.split('/').length===p.split('/').length+1).map(([k,v])=>({id:k.split('/').at(-1),data:()=>v,ref:ref(k)}))})};return q};const db={doc:ref,collection,runTransaction:fn=>{const work=queue.then(async()=>{let writes=[],written=false;const tx={get:async r=>{assert(!written,'Reads after writes are invalid');return snap(r.path)},create:(r,v)=>{assert(!rows.has(r.path));written=true;writes.push([r.path,v])},set:(r,v,o)=>{written=true;writes.push([r.path,o?.merge?{...rows.get(r.path),...v}:v])}};const result=await fn(tx);for(const [k,v]of writes)rows.set(k,v);return result});queue=work.catch(()=>{});return work;}};return {db,rows};}

function stripeMock(){const calls=[];let n=0;return {calls,paymentIntents:{create:async(params,opts)=>{calls.push({params,opts});n++;return {id:'pi_'+n,status:'succeeded',amount:params.amount,amount_received:params.amount,customer:params.customer,metadata:params.metadata};}},paymentMethods:{retrieve:async id=>({id,customer:'cus_a',card:{brand:'visa',last4:'4242'}})}};}

async function setup(){
  const {db,rows}=memoryDb(),stripe=stripeMock();let t=1800000000000;
  const engine=createAutoReload({db,stripe,now:()=>t,getUser:async()=>null});
  const service=createService({db,stripe,identity:async r=>({uid:r.auth.uid}),now:()=>t,priceId:'price_mm',meterId:'mtr_mm',meterName:'mm_cents'});
  await engine.initializeAutoReloadFromCheckout({uid:'a',stripeCustomerId:'cus_a',paymentMethodId:'pm_card',consentVersion:'mm-allaccess-monthly-autoreload-2026-12-28',checkoutSessionId:'cs_1',cardBrand:'visa',cardLast4:'4242'});
  const event=(receiptId,charge)=>({receiptId,provider:'anthropic',service:'ai',costNanoUsd:Math.round(charge/5),chargeNanoUsd:charge,rateVersion:'rate-v1'});
  return {db,rows,stripe,engine,service,event,acct:()=>rows.get('usageAccounts/a')};
}

test('prepaid members pass the usage check without a metered subscription, and usage debits prepaid credit', async () => {
  const f = await setup();
  assert.equal(f.acct().creditBalanceCents, 0, 'no starter credit before the first reload');
  await f.service.assert('a');
  const out = await f.service.record('a', f.event('one', 250 * NANO_CENT));
  assert.equal(out.prepaid, true);
  assert.equal(f.acct().creditBalanceCents, 1750);
  assert.equal(f.acct().accruedNanoUsd || 0, 0, 'no metered accrual for prepaid members');
  const dup = await f.service.record('a', f.event('one', 250 * NANO_CENT));
  assert.equal(dup.duplicate, true);
  assert.equal(f.acct().creditBalanceCents, 1750, 'duplicate receipt does not debit twice');
});

test('fractions of a cent carry over instead of rounding up each request', async () => {
  const f = await setup();
  await f.service.record('a', f.event('f1', 0.6 * NANO_CENT));
  assert.equal(f.acct().creditBalanceCents, 2000);
  await f.service.record('a', f.event('f2', 0.6 * NANO_CENT));
  assert.equal(f.acct().creditBalanceCents, 1999);
});

test('dropping below the $5 threshold triggers one automatic reload', async () => {
  const f = await setup();
  await f.service.record('a', f.event('big', 1600 * NANO_CENT));
  assert.equal(f.stripe.calls.length, 1);
  assert.equal(f.acct().creditBalanceCents, 400);
});

test('usage gate lets prepaid members through while they have credit', async () => {
  const f = await setup();
  await f.service.assert('a');
  assert.equal(f.service.prepaidMember(f.acct()), true);
  f.service.usageGate(f.acct(), 'a', 100 * NANO_CENT, 'limit');
  assert.throws(() => f.service.usageGate({ uid: 'z', platform: 'money_masteries', status: 'pending' }, 'z', 0, 'limit'));
});

test('owner can read saved auto-reload defaults without changing them', async () => {
  const f = await setup();
  const { OWNER_UID, OWNER_EMAIL } = require('../auto-reload');
  const engine = createAutoReload({ db: f.db, stripe: f.stripe, getUser: async (uid) => ({ uid, email: OWNER_EMAIL, emailVerified: true }) });
  await engine.updateOwnerAutoReloadDefaults(OWNER_UID, { defaultReloadAmountCents: 5000 });
  const read = await engine.updateOwnerAutoReloadDefaults(OWNER_UID, { read: true });
  assert.equal(read.defaultReloadAmountCents, 5000);
  await assert.rejects(engine.updateOwnerAutoReloadDefaults('a', { read: true }), (e) => e.code === 'permission-denied');
});
