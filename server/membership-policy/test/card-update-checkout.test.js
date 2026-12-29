'use strict';
/* The card-update callables and mmBillingWebhook routing in membership-access.js. The engine is a recording stub. */
const {test}=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const {createService}=require('../membership-access');

function fixture({users={},allowedOrigins=[],engine={},monthly=null}={}){
 const rows=new Map(),db={doc:p=>({path:p,get:async()=>({exists:rows.has(p),data:()=>rows.get(p)}),set:async v=>rows.set(p,v)}),runTransaction:async fn=>fn({get:r=>r.get(),set:(r,v)=>rows.set(r.path,v),create:(r,v)=>rows.set(r.path,v)})};
 const calls={create:[],confirm:[],event:[],init:[]};
 const autoReload={
  initializeAutoReloadFromCheckout:async a=>{calls.init.push(a);return {duplicate:false};},
  createCardUpdateSession:async(uid,urls)=>{calls.create.push({uid,...urls});return {url:'https://checkout.stripe.com/c/pay/cs_test_setup1'};},
  confirmCardUpdateSession:async(uid,sessionId)=>{calls.confirm.push({uid,sessionId});return {updated:true,duplicate:false,stale:false,cardBrand:'visa',cardLast4:'4242',reload:{status:'succeeded',reloadId:'reload_1'},paymentMethodId:'pm_secret'};},
  handleCardUpdateEvent:async e=>{calls.event.push(e);return {handled:true,updated:true};},
  ...engine,
 };
 const auth={getUser:async uid=>users[uid]||{uid,email:uid+'@test.com',emailVerified:true}};
 const stripe={checkout:{sessions:{create:async()=>{throw new Error('the card update must go through the auto-reload engine');},retrieve:async()=>{throw new Error('not used');}}}};
 return {...createService({auth,privateDb:db,db,stripe,now:()=>1800000000000,autoReload,allowedOrigins,monthlyUsage:monthly}),calls,rows};
}

test('card update return addresses follow the checkout allowed-origin rules and always carry the session id',async()=>{
 const f=fixture({allowedOrigins:['https://preview.moneymasteries.app']});
 await f.createCardUpdateCheckout('m1',{returnUrl:'https://www.moneymasteries.com/pricing?view=billing&card_update=cs_old#top'});
 assert.deepEqual(f.calls.create[0],{uid:'m1',successUrl:'https://www.moneymasteries.com/pricing?view=billing&card_update={CHECKOUT_SESSION_ID}',cancelUrl:'https://www.moneymasteries.com/pricing?view=billing&card_update=cancelled'});
 await f.createCardUpdateCheckout('m1',{});
 assert.deepEqual(f.calls.create[1],{uid:'m1',successUrl:'https://www.moneymasteries.com/?billing=usage&card_update={CHECKOUT_SESSION_ID}',cancelUrl:'https://www.moneymasteries.com/?billing=usage&card_update=cancelled'});
 await f.createCardUpdateCheckout('m1',{returnUrl:'https://preview.moneymasteries.app/'});
 assert.equal(f.calls.create[2].successUrl,'https://preview.moneymasteries.app/?card_update={CHECKOUT_SESSION_ID}');
 for(const returnUrl of ['https://evil.example/','http://www.moneymasteries.com/','https://user:pw@www.moneymasteries.com/','javascript:alert(1)','not a url','https://www.moneymasteries.com.evil.example/'])
  await assert.rejects(f.createCardUpdateCheckout('m1',{returnUrl}),{code:'invalid-argument'},returnUrl);
 assert.equal(f.calls.create.length,3);
});

test('only a signed-in, enabled member can start or confirm a card update, and confirmation returns member-safe fields',async()=>{
 const f=fixture({users:{off:{uid:'off',disabled:true}}});
 await assert.rejects(f.createCardUpdateCheckout('',{}),{code:'unauthenticated'});
 await assert.rejects(f.createCardUpdateCheckout('off',{}),{code:'unauthenticated'});
 await assert.rejects(f.confirmCardUpdate(undefined,'cs_test_1'),{code:'unauthenticated'});
 await assert.rejects(f.confirmCardUpdate('off','cs_test_1'),{code:'unauthenticated'});
 assert.equal(f.calls.create.length+f.calls.confirm.length,0);
 const out=await f.confirmCardUpdate('m1','cs_test_1');
 assert.deepEqual(out,{updated:true,duplicate:false,stale:false,cardBrand:'visa',cardLast4:'4242',renewalCardUpdated:false});
 assert.deepEqual(f.calls.confirm,[{uid:'m1',sessionId:'cs_test_1'}]);
});

test('engine and Stripe errors become callable errors without leaking Stripe text',async()=>{
 const f=fixture({engine:{
  confirmCardUpdateSession:async()=>{throw Object.assign(new Error('This card update belongs to a different account.'),{code:'permission-denied'});},
  createCardUpdateSession:async()=>{throw Object.assign(new Error('No such customer: cus_secret'),{type:'StripeInvalidRequestError',code:'resource_missing'});},
 }});
 await assert.rejects(f.confirmCardUpdate('m1','cs_test_1'),e=>e.code==='permission-denied'&&/different account/.test(e.message));
 await assert.rejects(f.createCardUpdateCheckout('m1',{}),e=>e.code==='unavailable'&&!/cus_secret/.test(e.message));
});

test('mmBillingWebhook checkout.session.completed routes setup sessions to the card update and leaves the All-Access checkout alone',async()=>{
 const f=fixture();
 const setup={type:'checkout.session.completed',data:{object:{id:'cs_test_setup1',mode:'setup',client_reference_id:'m1',metadata:{platform:'money_masteries',purpose:'auto_reload_card_update',memberUid:'m1'}}}};
 assert.deepEqual(await f.handleCheckoutEvent(setup),{handled:true,updated:true,renewalCardUpdated:false});
 assert.equal(f.calls.event.length,1);assert.equal(f.calls.init.length,0);
 assert.equal(f.rows.size,0,'no entitlement is touched by a card update');
 for(const e of [{...setup,data:{object:{...setup.data.object,metadata:{platform:'other',purpose:'auto_reload_card_update'}}}},{...setup,type:'checkout.session.expired'},{...setup,data:{object:{...setup.data.object,mode:'subscription'}}}])
  assert.equal((await f.handleCheckoutEvent(e)).handled,false);
 assert.equal(f.calls.event.length,1);
 // The webhook sends checkout.session.completed and the subscription lifecycle events to handleBillingEvent.
 const src=fs.readFileSync(path.join(__dirname,'..','membership-functions.js'),'utf8');
 assert.match(src,/e\.type==='checkout\.session\.completed'\|\|e\.type\.startsWith\('customer\.subscription\.'\)\|\|\['invoice\.created','invoice\.paid','invoice\.payment_failed','invoice\.payment_action_required'\]\.includes\(e\.type\)\)await svc\.handleBillingEvent\(e\)/);
 assert.match(src,/module\.exports\.mmCreateCardUpdateCheckout=onCall\(\{[^}]*secrets:\[key\][^}]*\},async r=>\{const svc=runtime\(key\.value\(\)\),u=await svc\.identity\(r\);return svc\.createCardUpdateCheckout\(u\.uid,\{returnUrl:r\.data\?\.returnUrl\}\)/);
 assert.match(src,/module\.exports\.mmConfirmCardUpdate=onCall\(\{[^}]*secrets:\[key\][^}]*\},async r=>\{const svc=runtime\(key\.value\(\)\),u=await svc\.identity\(r\);return svc\.confirmCardUpdate\(u\.uid,r\.data\?\.sessionId\)/);
});

test('post-paid usage members update the card through the usage engine; the webhook routes usage_card_update sessions',async()=>{
 const m={create:[],confirm:[],event:[]};
 const monthly={isMember:async uid=>uid==='mu',
  createCardUpdateSession:async(uid,urls)=>{m.create.push({uid,...urls});return {url:'https://checkout.stripe.com/c/pay/cs_test_mu'};},
  confirmCardUpdateSession:async(uid,sessionId)=>{m.confirm.push({uid,sessionId});return {updated:true,duplicate:false,stale:false,cardBrand:'visa',cardLast4:'1111',retry:{retried:true,status:'paid'},paymentMethodId:'pm_secret',customerId:'cus_secret'};},
  handleCardUpdateEvent:async e=>{m.event.push(e);return {handled:true,updated:true,duplicate:false,stale:false,paymentMethodId:'pm_secret'};},
  handleStripeEvent:async()=>({handled:false})};
 const f=fixture({monthly});
 assert.equal((await f.createCardUpdateCheckout('mu',{})).url,'https://checkout.stripe.com/c/pay/cs_test_mu');
 assert.equal(m.create.length,1);assert.equal(f.calls.create.length,0,'not the auto-reload engine');
 const out=await f.confirmCardUpdate('mu','cs_test_mu');
 assert.deepEqual(out,{updated:true,duplicate:false,stale:false,cardBrand:'visa',cardLast4:'1111',renewalCardUpdated:true,usagePaymentRetried:true});
 assert.ok(!JSON.stringify(out).includes('secret'));
 // Accounts that are not on the new model keep the existing auto-reload card flow.
 await f.createCardUpdateCheckout('legacy',{});assert.equal(f.calls.create.length,1);
 const hook=await f.handleCheckoutEvent({type:'checkout.session.completed',data:{object:{id:'cs_test_mu',mode:'setup',client_reference_id:'mu',metadata:{platform:'money_masteries',purpose:'usage_card_update',memberUid:'mu'}}}});
 assert.equal(hook.handled,true);assert.equal(m.event.length,1);assert.ok(!JSON.stringify(hook).includes('secret'));
});
