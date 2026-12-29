'use strict';
/* Auto-reload card update through Stripe Checkout (mode=setup). Stripe and Firestore are in-memory stand-ins. */
const test=require('node:test'),assert=require('node:assert/strict');
const {createAutoReload,CARD_UPDATE_PURPOSE}=require('../auto-reload');

/* Same in-memory Firestore as auto-reload.test.js: transactions run one at a time and reads must precede writes. */
function memoryDb(){const rows=new Map();let queue=Promise.resolve();const ref=path=>({path,get:async()=>snap(path),set:async(v,o)=>rows.set(path,o?.merge?{...rows.get(path),...v}:v),collection:name=>collection(path+'/'+name)}),snap=p=>({exists:rows.has(p),data:()=>rows.get(p)}),collection=p=>{const q={doc:name=>ref(p+'/'+name),orderBy:()=>q,limit:()=>q,where:()=>q,get:async()=>({docs:[...rows].filter(([k])=>k.startsWith(p+'/')&&k.split('/').length===p.split('/').length+1).map(([k,v])=>({id:k.split('/').at(-1),data:()=>v,ref:ref(k)}))})};return q};const db={doc:ref,collection,runTransaction:fn=>{const work=queue.then(async()=>{let writes=[],written=false;const tx={get:async r=>{assert(!written,'Reads after writes are invalid');return snap(r.path)},create:(r,v)=>{assert(!rows.has(r.path));written=true;writes.push([r.path,v])},set:(r,v,o)=>{written=true;writes.push([r.path,o?.merge?{...rows.get(r.path),...v}:v])}};const result=await fn(tx);for(const [k,v]of writes)rows.set(k,v);return result});queue=work.catch(()=>{});return work;}};return {db,rows};}

/* Stripe stand-in: idempotency keys replay their first result; Checkout sessions and payment methods live in maps. */
function fakeStripe(){
 const calls={pi:[],sessionsCreate:[],sessionsRetrieve:[]},byKey=new Map(),sessions=new Map();let next='succeed';
 const owners={pm_card:'cus_a',pm_new:'cus_a',pm_newer:'cus_a',pm_foreign:'cus_other'};
 return {calls,byKey,sessions,will:m=>{next=m;},
  paymentIntents:{create:async(params,opts)=>{calls.pi.push({params,opts});const key=opts?.idempotencyKey;assert.ok(key,'idempotency key required');
   if(next==='down')throw Object.assign(new Error('socket hang up'),{type:'StripeConnectionError'});
   if(byKey.has(key)){const r=byKey.get(key);if(JSON.stringify(r.params)!==JSON.stringify(params))throw Object.assign(new Error('Keys for idempotent requests can only be used with the same parameters'),{type:'StripeIdempotencyError'});if(r.error)throw r.error;return r.pi;}
   const r=next==='decline'?{params,error:Object.assign(new Error('Your card was declined.'),{type:'StripeCardError',code:'card_declined',decline_code:'insufficient_funds'})}
    :{params,pi:{id:'pi_'+(byKey.size+1),amount:params.amount,amount_received:params.amount,customer:params.customer,metadata:params.metadata,status:'succeeded'}};
   byKey.set(key,r);if(r.error)throw r.error;return r.pi;}},
  paymentMethods:{retrieve:async id=>({id,customer:owners[id]||null,card:{brand:id==='pm_newer'?'amex':'mastercard',last4:id==='pm_newer'?'0005':'5555'}})},
  setupIntents:{retrieve:async id=>{throw new Error('setup intent should arrive expanded: '+id);}},
  checkout:{sessions:{
   create:async p=>{calls.sessionsCreate.push(p);const id='cs_test_setup'+calls.sessionsCreate.length;sessions.set(id,{id,object:'checkout.session',mode:p.mode,status:'open',customer:p.customer,client_reference_id:p.client_reference_id,metadata:p.metadata,created:1800000000+calls.sessionsCreate.length,setup_intent:{id:'seti_'+calls.sessionsCreate.length,status:'requires_payment_method',customer:p.customer,payment_method:null}});return {id,url:'https://checkout.stripe.com/c/pay/'+id};},
   retrieve:async(id,o)=>{calls.sessionsRetrieve.push({id,o});const s=sessions.get(id);if(!s)throw Object.assign(new Error('No such checkout.session'),{type:'StripeInvalidRequestError',code:'resource_missing'});return structuredClone(s);}}},
  /* The member finishes the hosted page with a card. */
  complete(id,pm,over={}){const s=sessions.get(id);sessions.set(id,{...s,status:'complete',setup_intent:{...s.setup_intent,status:'succeeded',payment_method:pm},...over});return sessions.get(id);},
 };
}
const URLS={successUrl:'https://www.moneymasteries.com/?card_update={CHECKOUT_SESSION_ID}',cancelUrl:'https://www.moneymasteries.com/?card_update=cancelled'};
async function enrolled(){
 const {db,rows}=memoryDb(),stripe=fakeStripe();let t=1800000000000;
 const engine=createAutoReload({db,stripe,now:()=>t,getUser:async uid=>({uid,email:uid+'@test.com',emailVerified:true})});
 await engine.initializeAutoReloadFromCheckout({uid:'a',stripeCustomerId:'cus_a',paymentMethodId:'pm_card',consentVersion:'mm-allaccess-monthly-autoreload-2026-12-28',checkoutSessionId:'cs_1',cardBrand:'visa',cardLast4:'4242',thresholdCents:1000,reloadAmountCents:5000});
 return {db,rows,stripe,engine,now:()=>t,advance:ms=>{t+=ms;},acct:()=>rows.get('usageAccounts/a'),
  set:v=>rows.set('usageAccounts/a',{...rows.get('usageAccounts/a'),...v}),
  sub:name=>[...rows].filter(([k])=>k.startsWith('usageAccounts/a/'+name+'/')).map(([k,v])=>({id:k.split('/').at(-1),...v}))};
}
const event=s=>({type:'checkout.session.completed',data:{object:s}});
async function newSession(f,pm='pm_new'){const {url}=await f.engine.createCardUpdateSession('a',URLS);const id=url.split('/').at(-1);return f.stripe.complete(id,pm);}

test('Update Card opens a setup-mode Checkout on the existing auto-reload customer and never charges',async()=>{
 const f=await enrolled();
 const out=await f.engine.createCardUpdateSession('a',URLS);
 assert.deepEqual(Object.keys(out),['url'],'only the hosted page address reaches the browser');
 assert.match(out.url,/^https:\/\/checkout\.stripe\.com\//);
 const p=f.stripe.calls.sessionsCreate[0];
 assert.deepEqual({mode:p.mode,customer:p.customer,ref:p.client_reference_id,types:p.payment_method_types,success:p.success_url,cancel:p.cancel_url},
  {mode:'setup',customer:'cus_a',ref:'a',types:['card'],success:URLS.successUrl,cancel:URLS.cancelUrl});
 assert.deepEqual(p.metadata,{platform:'money_masteries',purpose:CARD_UPDATE_PURPOSE,memberUid:'a'});
 assert.deepEqual(p.setup_intent_data.metadata,p.metadata);
 assert.equal(p.line_items,undefined);assert.equal(f.stripe.calls.pi.length,0);
 // Members without the All-Access checkout customer, bad ids and unvalidated addresses are refused.
 await assert.rejects(f.engine.createCardUpdateSession('nobody',URLS),{code:'failed-precondition'});
 f.rows.set('usageAccounts/m',{uid:'m',platform:'money_masteries',creditBalanceCents:0});
 await assert.rejects(f.engine.createCardUpdateSession('m',URLS),{code:'failed-precondition'});
 await assert.rejects(f.engine.createCardUpdateSession('a/../b',URLS),{code:'invalid-argument'});
 await assert.rejects(f.engine.createCardUpdateSession('a',{successUrl:'javascript:alert(1)',cancelUrl:URLS.cancelUrl}),{code:'invalid-argument'});
 assert.equal(f.stripe.calls.sessionsCreate.length,1);
});

test('a completed setup replaces the card, clears action-needed and retries, keeps settings and a manual pause',async()=>{
 const f=await enrolled();f.set({creditBalanceCents:100});
 // An unknown Stripe error leaves a same-card retry on key _0, then the member pauses auto-reload by hand.
 f.stripe.will('down');const failed=await f.engine.maybeAutoReload('a');
 assert.equal(failed.status,'failed');assert.equal(f.acct().reloadFailure.retry.seq,0);assert.equal(f.acct().reloadSeq,0);
 await f.engine.updateAutoReloadSettings('a',{enabled:false});
 assert.equal((await f.engine.getBillingOverview('a')).status,'action_needed');
 assert.equal(f.sub('notifications').filter(n=>!n.resolved).length,1);
 f.stripe.will('succeed');
 const s=await newSession(f);
 const r=await f.engine.confirmCardUpdateSession('a',s.id);
 assert.deepEqual([r.updated,r.duplicate,r.stale,r.cardBrand,r.cardLast4],[true,false,false,'mastercard','5555']);
 const a=f.acct();
 assert.deepEqual([a.autoReload.paymentMethodId,a.autoReload.stripeCustomerId,a.autoReload.enabled,a.autoReload.thresholdCents,a.autoReload.reloadAmountCents,a.autoReload.consentVersion],
  ['pm_new','cus_a',false,1000,5000,'mm-allaccess-monthly-autoreload-2026-12-28']);
 assert.equal(a.reloadFailure,null);
 assert.equal(a.reloadSeq,1,'the old key sent with the old card is never reused');
 assert.ok(f.sub('notifications').every(n=>n.resolved&&n.read));
 assert.equal(f.stripe.calls.pi.length,1,'paused: nothing is charged at update time');
 const view=await f.engine.getBillingOverview('a');
 assert.equal(view.status,'paused');assert.equal(view.reloadFailure,null);
 assert.doesNotMatch(JSON.stringify(view),/cs_test|pm_|cus_|seti_/,'no Stripe ids reach the member');
 const audit=f.sub('history').find(h=>h.type==='card_updated');assert.equal(audit.via,'checkout_setup');
 // Turning auto-reload back on, the next reload uses the new card on a fresh key.
 await f.engine.updateAutoReloadSettings('a',{enabled:true});
 const reload=await f.engine.maybeAutoReload('a');
 assert.equal(reload.status,'succeeded');
 const last=f.stripe.calls.pi.at(-1);
 assert.deepEqual([last.params.payment_method,last.params.amount,last.opts.idempotencyKey],['pm_new',5000,'mm_autoreload_a_1']);
});

test('after a decline, the new card is charged on a new key once the member is below the threshold (existing behaviour)',async()=>{
 const f=await enrolled();f.set({creditBalanceCents:100});
 f.stripe.will('decline');await f.engine.maybeAutoReload('a');
 assert.equal(f.acct().reloadSeq,1);
 f.stripe.will('succeed');
 const r=await f.engine.confirmCardUpdateSession('a',(await newSession(f)).id);
 assert.equal(r.reload.status,'succeeded');
 assert.deepEqual(f.stripe.calls.pi.map(c=>[c.opts.idempotencyKey,c.params.payment_method]),[['mm_autoreload_a_0','pm_card'],['mm_autoreload_a_1','pm_new']]);
 assert.equal(f.acct().creditBalanceCents,5100);
 // Above the threshold a card update never charges.
 const before=f.stripe.calls.pi.length;
 await f.engine.confirmCardUpdateSession('a',(await newSession(f,'pm_newer')).id);
 assert.equal(f.stripe.calls.pi.length,before);
});

test('the webhook and the browser return apply a session exactly once, even at the same time',async()=>{
 const f=await enrolled();f.set({creditBalanceCents:100});f.stripe.will('decline');await f.engine.maybeAutoReload('a');f.stripe.will('succeed');
 const s=await newSession(f);
 const results=await Promise.all([f.engine.handleCardUpdateEvent(event(s)),f.engine.confirmCardUpdateSession('a',s.id),f.engine.handleCardUpdateEvent(event(s)),f.engine.confirmCardUpdateSession('a',s.id)]);
 assert.equal(results.filter(r=>r.updated).length,1);
 assert.equal(results.filter(r=>r.duplicate).length,3);
 assert.ok(results.every(r=>r.cardLast4==='5555'));
 assert.equal(f.sub('history').filter(h=>h.type==='card_updated').length,1);
 assert.equal(f.stripe.calls.pi.filter(c=>c.params.payment_method==='pm_new').length,1,'one reload with the new card');
 assert.equal(f.acct().creditBalanceCents,5100);
 // A late webhook retry days later is still a no-op.
 f.advance(3*86400000);assert.equal((await f.engine.handleCardUpdateEvent(event(s))).duplicate,true);
});

test('an older setup session that finishes late cannot roll back a newer card',async()=>{
 const f=await enrolled();
 const {url:u1}=await f.engine.createCardUpdateSession('a',URLS),{url:u2}=await f.engine.createCardUpdateSession('a',URLS);
 const older=u1.split('/').at(-1),newer=u2.split('/').at(-1);
 f.stripe.complete(newer,'pm_newer');assert.equal((await f.engine.confirmCardUpdateSession('a',newer)).updated,true);
 f.stripe.complete(older,'pm_new');const late=await f.engine.confirmCardUpdateSession('a',older);
 assert.deepEqual([late.updated,late.stale,late.cardLast4],[false,true,'0005']);
 assert.equal(f.acct().autoReload.paymentMethodId,'pm_newer');
 // A card saved directly (mmUpdateSavedCard) also outranks sessions started before it.
 const {url:u3}=await f.engine.createCardUpdateSession('a',URLS);const third=u3.split('/').at(-1);
 f.advance(60000);await f.engine.updateSavedCard('a',{paymentMethodId:'pm_new'});
 f.stripe.complete(third,'pm_newer');assert.equal((await f.engine.confirmCardUpdateSession('a',third)).stale,true);
 assert.equal(f.acct().autoReload.paymentMethodId,'pm_new');
});

test('only a finished setup session that belongs to this member and customer is applied',async()=>{
 const f=await enrolled();
 f.rows.set('usageAccounts/b',{uid:'b',platform:'money_masteries',creditBalanceCents:0,autoReload:{enabled:true,stripeCustomerId:'cus_b',paymentMethodId:'pm_b'}});
 const {url}=await f.engine.createCardUpdateSession('a',URLS),id=url.split('/').at(-1);
 await assert.rejects(f.engine.confirmCardUpdateSession('a',id),{code:'failed-precondition'},'still open');
 f.stripe.complete(id,'pm_new',{setup_intent:{id:'seti_x',status:'requires_action',customer:'cus_a',payment_method:'pm_new'}});
 await assert.rejects(f.engine.confirmCardUpdateSession('a',id),{code:'failed-precondition'},'setup not succeeded');
 f.stripe.complete(id,'pm_new');
 await assert.rejects(f.engine.confirmCardUpdateSession('b',id),{code:'permission-denied'},'another member cannot claim it');
 const s=f.stripe.sessions.get(id);
 for(const [over,code] of [
  [{customer:'cus_other'},'permission-denied'],
  [{client_reference_id:'b'},'permission-denied'],
  [{metadata:{...s.metadata,memberUid:'b'}},'permission-denied'],
  [{mode:'payment'},'failed-precondition'],
  [{metadata:{...s.metadata,purpose:'all_access_subscription'}},'failed-precondition'],
  [{status:'expired'},'failed-precondition'],
  [{setup_intent:{...s.setup_intent,customer:'cus_other'}},'permission-denied'],
  [{setup_intent:{...s.setup_intent,payment_method:'pm_foreign'}},'permission-denied'],
 ]){f.stripe.sessions.set('cs_test_bad',{...s,id:'cs_test_bad',...over});await assert.rejects(f.engine.confirmCardUpdateSession('a','cs_test_bad'),{code},JSON.stringify(over));}
 for(const bad of ['', 'pi_123', 'cs_../x', 42, null])await assert.rejects(f.engine.confirmCardUpdateSession('a',bad),{code:'invalid-argument'});
 assert.equal(f.acct().autoReload.paymentMethodId,'pm_card','nothing was applied');
 assert.equal(f.sub('history').filter(h=>h.type==='card_updated').length,0);
 // Other checkout events are left alone.
 for(const e of [{type:'checkout.session.completed',data:{object:{...s,mode:'payment'}}},{type:'checkout.session.expired',data:{object:s}},{type:'checkout.session.completed',data:{object:{...s,metadata:{platform:'other',purpose:CARD_UPDATE_PURPOSE}}}}])
  assert.equal((await f.engine.handleCardUpdateEvent(e)).handled,false);
});
