'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const AR=require('../auto-reload');
const {createAutoReload,DEFAULTS,BACKOFF_MS,LOCK_STALE_MS,OWNER_UID,OWNER_EMAIL}=AR;

/* Same in-memory Firestore shape as service.test.js: transactions run one at a time and reads must precede writes. */
function memoryDb(){const rows=new Map();let queue=Promise.resolve();const ref=path=>({path,get:async()=>snap(path),set:async(v,o)=>rows.set(path,o?.merge?{...rows.get(path),...v}:v),collection:name=>collection(path+'/'+name)}),snap=p=>({exists:rows.has(p),data:()=>rows.get(p)}),collection=p=>{const q={doc:name=>ref(p+'/'+name),orderBy:()=>q,limit:()=>q,where:()=>q,get:async()=>({docs:[...rows].filter(([k])=>k.startsWith(p+'/')&&k.split('/').length===p.split('/').length+1).map(([k,v])=>({id:k.split('/').at(-1),data:()=>v,ref:ref(k)}))})};return q};const db={doc:ref,collection,runTransaction:fn=>{const work=queue.then(async()=>{let writes=[],written=false;const tx={get:async r=>{assert(!written,'Reads after writes are invalid');return snap(r.path)},create:(r,v)=>{assert(!rows.has(r.path));written=true;writes.push([r.path,v])},set:(r,v,o)=>{written=true;writes.push([r.path,o?.merge?{...rows.get(r.path),...v}:v])}};const result=await fn(tx);for(const [k,v]of writes)rows.set(k,v);return result});queue=work.catch(()=>{});return work;}};return {db,rows};}

/* Stripe stand-in that honours idempotency keys the way Stripe does: a key replays its first result. */
function fakeStripe(){
 const calls=[],byKey=new Map();let next='succeed',delay=0;
 const cardError=(code,decline)=>Object.assign(new Error('Your card was declined.'),{type:'StripeCardError',code,decline_code:decline});
 return {calls,byKey,will:m=>{next=m;},slow:ms=>{delay=ms;},charges:()=>[...byKey.values()].filter(r=>r.pi?.status==='succeeded').length,
  paymentIntents:{create:async(params,opts)=>{calls.push({params,opts});if(delay)await new Promise(r=>setTimeout(r,delay));const key=opts?.idempotencyKey;assert.ok(key,'idempotency key required');
   if(byKey.has(key)){const r=byKey.get(key);if(JSON.stringify(r.params)!==JSON.stringify(params))throw Object.assign(new Error('Keys for idempotent requests can only be used with the same parameters'),{type:'StripeIdempotencyError'});if(r.error)throw r.error;return r.pi;}
   const pi={id:'pi_'+(byKey.size+1),object:'payment_intent',amount:params.amount,amount_received:params.amount,customer:params.customer,metadata:params.metadata};
   let r;
   if(next==='succeed'||next==='lost')r={params,pi:{...pi,status:'succeeded'}};
   else if(next==='decline')r={params,error:cardError('card_declined','insufficient_funds')};
   else if(next==='action')r={params,pi:{...pi,status:'requires_action',amount_received:0}};
   byKey.set(key,r);
   if(next==='lost'){next='succeed';throw Object.assign(new Error('socket hang up'),{type:'StripeConnectionError'});}
   if(r.error)throw r.error;return r.pi;}},
  paymentMethods:{retrieve:async id=>({id,customer:id==='pm_foreign'?'cus_other':'cus_a',card:{brand:'mastercard',last4:'5555'}})},
 };
}
function fixture({users}={}){
 const {db,rows}=memoryDb(),stripe=fakeStripe();let t=1800000000000;
 const people=users||{a:{uid:'a',email:'a@test.com',emailVerified:true},[OWNER_UID]:{uid:OWNER_UID,email:OWNER_EMAIL,emailVerified:true},imposter:{uid:'imposter',email:OWNER_EMAIL,emailVerified:true}};
 const engine=createAutoReload({db,stripe,now:()=>t,getUser:async uid=>{if(!people[uid])throw Object.assign(new Error('no user'),{code:'auth/user-not-found'});return people[uid];}});
 return {db,rows,stripe,engine,now:()=>t,advance:ms=>{t+=ms;},acct:()=>rows.get('usageAccounts/a'),
  sub:name=>[...rows].filter(([k])=>k.startsWith('usageAccounts/a/'+name+'/')).map(([k,v])=>({id:k.split('/').at(-1),...v})),
  mail:()=>[...rows].filter(([k])=>k.startsWith('mailQueue/')).map(([,v])=>v)};
}
async function enrolled(over={}){const f=fixture(over);await f.engine.initializeAutoReloadFromCheckout({uid:'a',stripeCustomerId:'cus_a',paymentMethodId:'pm_card',consentVersion:'mm-allaccess-monthly-autoreload-2026-12-28',checkoutSessionId:'cs_1',cardBrand:'visa',cardLast4:'4242'});return f;}
const fund=(f,cents)=>f.rows.set('usageAccounts/a',{...f.acct(),creditBalanceCents:cents});

test('owner defaults are $5 threshold, $20 reload and a $2 grace buffer',async()=>{
 assert.deepEqual({...DEFAULTS},{defaultThresholdCents:500,defaultReloadAmountCents:2000,defaultGraceBufferCents:200,allowedThresholdsCents:[500,1000,2500],allowedReloadAmountsCents:[1000,2000,5000,10000]});
 const f=fixture();assert.deepEqual(await f.engine.readDefaults(),{...DEFAULTS,allowedThresholdsCents:[500,1000,2500],allowedReloadAmountsCents:[1000,2000,5000,10000]});
 f.rows.set('usageConfig/autoReloadDefaults',{defaultThresholdCents:-1,defaultReloadAmountCents:'lots',defaultGraceBufferCents:1e12});
 assert.equal((await f.engine.readDefaults()).defaultThresholdCents,500,'bad stored values fall back');
});

test('checkout enrollment saves the card and consent, applies owner defaults, and adds no starter credit',async()=>{
 const f=await enrolled(),a=f.acct();
 assert.equal(a.creditBalanceCents,0);
 assert.deepEqual({enabled:a.autoReload.enabled,t:a.autoReload.thresholdCents,r:a.autoReload.reloadAmountCents,g:a.autoReload.graceBufferCents,pm:a.autoReload.paymentMethodId,cus:a.autoReload.stripeCustomerId,v:a.autoReload.consentVersion},
  {enabled:true,t:500,r:2000,g:200,pm:'pm_card',cus:'cus_a',v:'mm-allaccess-monthly-autoreload-2026-12-28'});
 assert.equal(f.stripe.calls.length,0,'enrolling never charges');
 // Repeating the same checkout changes nothing; an existing balance is kept.
 fund(f,777);await f.engine.updateAutoReloadSettings('a',{enabled:false});
 assert.equal((await f.engine.initializeAutoReloadFromCheckout({uid:'a',stripeCustomerId:'cus_a',paymentMethodId:'pm_card',consentVersion:'v',checkoutSessionId:'cs_1'})).duplicate,true);
 assert.equal(f.acct().autoReload.enabled,false);assert.equal(f.acct().creditBalanceCents,777);
 const g=fixture();g.rows.set('usageConfig/autoReloadDefaults',{defaultThresholdCents:1000,defaultReloadAmountCents:5000,defaultGraceBufferCents:300,allowedThresholdsCents:[500,1000,2500],allowedReloadAmountsCents:[1000,2000,5000,10000]});
 g.rows.set('usageAccounts/a',{uid:'a',platform:'money_masteries',creditBalanceCents:250,status:'active',customerId:'cus_metered'});
 await g.engine.initializeAutoReloadFromCheckout({uid:'a',stripeCustomerId:'cus_a',paymentMethodId:'pm_card',consentVersion:'v',checkoutSessionId:'cs_2',thresholdCents:9999});
 assert.deepEqual([g.acct().autoReload.thresholdCents,g.acct().autoReload.reloadAmountCents,g.acct().autoReload.graceBufferCents,g.acct().creditBalanceCents,g.acct().customerId],[1000,5000,300,250,'cus_metered']);
 await assert.rejects(g.engine.initializeAutoReloadFromCheckout({uid:'a',stripeCustomerId:'cus_a',paymentMethodId:'pm_card'}),{code:'failed-precondition'});
});

test('debits are idempotent per request and audited',async()=>{
 const f=await enrolled();fund(f,5000);
 const first=await f.engine.debitUsageCredit('a',{amountCents:120,requestId:'req-1',description:'AI agent task'});
 const again=await f.engine.debitUsageCredit('a',{amountCents:120,requestId:'req-1',description:'AI agent task'});
 assert.deepEqual([first.duplicate,first.creditBalanceCents,again.duplicate,again.creditBalanceCents],[false,4880,true,4880]);
 const rows=f.sub('history').filter(h=>h.type==='usage_debit');assert.equal(rows.length,1);
 assert.deepEqual([rows[0].amountCents,rows[0].requestId,rows[0].description,rows[0].balanceAfterCents],[120,'req-1','AI agent task',4880]);
 for(const bad of [0,-5,1.5,'10',NaN])await assert.rejects(f.engine.debitUsageCredit('a',{amountCents:bad,requestId:'r'}),{code:'invalid-argument'});
 await assert.rejects(f.engine.debitUsageCredit('a',{amountCents:10,requestId:'bad id/../x'}),{code:'invalid-argument'});
 await assert.rejects(f.engine.debitUsageCredit('nobody',{amountCents:10,requestId:'r'}),{code:'failed-precondition'});
 await assert.rejects(f.engine.debitUsageCredit('a',{amountCents:6000,requestId:'too-big'}),{code:'resource-exhausted'});
});

test('dropping below the threshold reloads once with the exact off-session charge and a deterministic key',async()=>{
 const f=await enrolled();fund(f,600);
 const out=await f.engine.debitUsageCredit('a',{amountCents:200,requestId:'req-low'});
 assert.equal(out.reload.status,'succeeded');assert.equal(out.creditBalanceCents,400);
 assert.equal(f.stripe.calls.length,1);
 assert.deepEqual(f.stripe.calls[0],{params:{amount:2000,currency:'usd',customer:'cus_a',payment_method:'pm_card',off_session:true,confirm:true,description:'Money Masteries Usage Credit Auto-Reload',metadata:{platform:'money_masteries',purpose:'usage_auto_reload',memberUid:'a',reloadId:'reload_0'}},opts:{idempotencyKey:'mm_autoreload_a_0'}});
 const a=f.acct();assert.deepEqual([a.creditBalanceCents,a.reloadSeq,a.reloadLock,a.reloadFailure],[2400,1,null,null]);
 const [r]=f.sub('reloadHistory');assert.deepEqual([r.id,r.status,r.amountCents,r.idempotencyKey,r.paymentIntentId],['reload_0','succeeded',2000,'mm_autoreload_a_0','pi_1']);
 // Above the threshold nothing happens; the next reload uses the next key.
 assert.equal((await f.engine.debitUsageCredit('a',{amountCents:100,requestId:'req-ok'})).reload,null);
 await f.engine.debitUsageCredit('a',{amountCents:1900,requestId:'req-low-2'});
 assert.equal(f.stripe.calls[1].opts.idempotencyKey,'mm_autoreload_a_1');assert.equal(f.acct().creditBalanceCents,2400);
 // Disabled auto-reload never charges.
 await f.engine.updateAutoReloadSettings('a',{enabled:false});await f.engine.debitUsageCredit('a',{amountCents:2000,requestId:'req-off'});
 assert.equal(f.stripe.calls.length,2);
});

test('concurrent low-balance tasks can never start a second reload while one is in flight',async()=>{
 const f=await enrolled();fund(f,100);f.stripe.slow(25);
 const results=await Promise.all(Array.from({length:8},()=>f.engine.maybeAutoReload('a')));
 assert.equal(f.stripe.calls.length,1);assert.equal(f.stripe.charges(),1);
 assert.equal(results.filter(r=>r.status==='succeeded').length,1);
 assert.equal(results.filter(r=>r.reason==='in_flight').length,7);
 assert.equal(f.acct().creditBalanceCents,2100);
 // Many debits racing below the threshold also produce one charge.
 const g=await enrolled();fund(g,700);g.stripe.slow(25);
 await Promise.all(Array.from({length:6},(_,i)=>g.engine.debitUsageCredit('a',{amountCents:50,requestId:'race-'+i})));
 assert.equal(g.stripe.charges(),1);assert.equal(g.acct().creditBalanceCents,700-300+2000);
});

test('a lost Stripe response or a crashed worker retries with the same key, so the member is charged once',async()=>{
 const f=await enrolled();fund(f,100);f.stripe.will('lost');
 const lost=await f.engine.maybeAutoReload('a');
 assert.equal(lost.status,'failed');assert.equal(f.acct().reloadSeq,0,'sequence holds after an unknown outcome');
 assert.equal(f.acct().creditBalanceCents,100);
 f.advance(BACKOFF_MS[0]);
 const retry=await f.engine.maybeAutoReload('a');
 assert.equal(retry.status,'succeeded');
 assert.deepEqual(f.stripe.calls.map(c=>c.opts.idempotencyKey),['mm_autoreload_a_0','mm_autoreload_a_0']);
 assert.equal(f.stripe.charges(),1);assert.equal(f.acct().creditBalanceCents,2100);assert.equal(f.acct().reloadSeq,1);
 // A worker that died after taking the lock: a fresh lock blocks, a stale one is retried with its own key.
 const g=await enrolled();fund(g,100);
 g.rows.set('usageAccounts/a',{...g.acct(),reloadSeq:4,reloadLock:{inFlight:true,reloadId:'reload_3',seq:3,amountCents:1000,paymentMethodId:'pm_card',idempotencyKey:'mm_autoreload_a_3',startedAt:g.now()}});
 g.rows.set('usageAccounts/a/reloadHistory/reload_3',{reloadId:'reload_3',seq:3,status:'pending',amountCents:1000});
 assert.equal((await g.engine.maybeAutoReload('a')).reason,'in_flight');
 g.advance(LOCK_STALE_MS+1);
 assert.equal((await g.engine.maybeAutoReload('a')).status,'succeeded');
 assert.equal(g.stripe.calls[0].opts.idempotencyKey,'mm_autoreload_a_3');assert.equal(g.stripe.calls[0].params.amount,1000);
 assert.equal(g.acct().creditBalanceCents,1100);assert.equal(g.acct().reloadSeq,4);
});

test('a declined card backs off 15 min, 1 hr, 6 hr, then pauses, keeps the grace buffer and always notifies',async()=>{
 const f=await enrolled();fund(f,300);f.stripe.will('decline');
 const r1=await f.engine.maybeAutoReload('a');
 assert.deepEqual([r1.status,r1.code,r1.attempts,r1.paused,r1.nextRetryAt],['failed','insufficient_funds',1,false,f.now()+15*60*1000]);
 let a=f.acct();assert.equal(a.reloadLock,null);assert.equal(a.reloadSeq,1,'a recorded decline moves to a new key');assert.equal(a.reloadFailure.cardUpdateRequired,true);
 const [audit]=f.sub('reloadHistory');assert.deepEqual([audit.status,audit.errorCode],['failed','insufficient_funds']);
 // In-app notification and email, both prompting a card update.
 const notes=f.sub('notifications');assert.equal(notes.length,1);assert.equal(notes[0].type,'auto_reload_failed');assert.equal(notes[0].read,false);assert.match(notes[0].message,/Update your card/);
 const mail=f.mail();assert.equal(mail.length,1);assert.equal(mail[0].to,'a@test.com');assert.equal(mail[0].template,'auto_reload_failed');assert.match(mail[0].message.text,/update your card/i);
 // Grace buffer: a running agent may dip to -$2.00, not further.
 assert.equal((await f.engine.debitUsageCredit('a',{amountCents:450,requestId:'grace-1'})).creditBalanceCents,-150);
 await assert.rejects(f.engine.debitUsageCredit('a',{amountCents:100,requestId:'grace-2'}),{code:'resource-exhausted'});
 assert.equal(f.acct().autoReload.graceBufferCents,200);
 // Inside the backoff window nothing is retried.
 assert.equal((await f.engine.maybeAutoReload('a')).reason,'backoff');assert.equal(f.stripe.calls.length,1);
 f.advance(BACKOFF_MS[0]);const r2=await f.engine.maybeAutoReload('a');assert.equal(r2.nextRetryAt,f.now()+60*60*1000);
 f.advance(BACKOFF_MS[1]);const r3=await f.engine.maybeAutoReload('a');assert.equal(r3.nextRetryAt,f.now()+6*60*60*1000);
 f.advance(BACKOFF_MS[2]);const r4=await f.engine.maybeAutoReload('a');assert.deepEqual([r4.attempts,r4.paused,r4.nextRetryAt],[4,true,null]);
 f.advance(30*24*3600000);assert.equal((await f.engine.maybeAutoReload('a')).reason,'paused');
 assert.deepEqual(f.stripe.calls.map(c=>c.opts.idempotencyKey),['mm_autoreload_a_0','mm_autoreload_a_1','mm_autoreload_a_2','mm_autoreload_a_3']);
 assert.equal(f.sub('notifications').length,4);assert.equal(f.mail().length,4);
 assert.match(f.sub('notifications').find(n=>n.attempts===4).title,/paused/);
 const view=await f.engine.getBillingOverview('a');
 assert.equal(view.status,'action_needed');assert.equal(view.reloadFailure.paused,true);assert.match(view.reloadFailure.cardUpdatePrompt,/Update your card/);assert.equal(view.notifications.length,4);
 // Updating the card clears the failure, resolves the notices and reloads right away.
 f.stripe.will('succeed');
 const card=await f.engine.updateSavedCard('a',{paymentMethodId:'pm_new'});
 assert.deepEqual([card.cardBrand,card.cardLast4,card.reload.status],['mastercard','5555','succeeded']);
 a=f.acct();assert.equal(a.reloadFailure,null);assert.equal(a.autoReload.paymentMethodId,'pm_new');assert.equal(a.creditBalanceCents,-150+2000);
 assert.ok(f.sub('notifications').every(n=>n.resolved&&n.read));
 assert.equal((await f.engine.getBillingOverview('a')).status,'active');
 await assert.rejects(f.engine.updateSavedCard('a',{paymentMethodId:'pm_foreign'}),{code:'permission-denied'});
 await assert.rejects(f.engine.updateSavedCard('a',{paymentMethodId:'card_123'}),{code:'invalid-argument'});
});

test('a card that needs authentication is a failure that asks for a card update',async()=>{
 const f=await enrolled();fund(f,0);f.stripe.will('action');
 const r=await f.engine.maybeAutoReload('a');
 assert.deepEqual([r.status,r.code],['failed','authentication_required']);
 assert.equal(f.sub('notifications').length,1);assert.equal(f.mail().length,1);assert.equal(f.acct().creditBalanceCents,0);
});

test('payment_intent webhooks reconcile a reload exactly once',async()=>{
 const f=await enrolled();fund(f,100);f.stripe.will('lost');await f.engine.maybeAutoReload('a');
 const pi={id:'pi_1',customer:'cus_a',amount:2000,amount_received:2000,status:'succeeded',metadata:{platform:'money_masteries',purpose:'usage_auto_reload',memberUid:'a',reloadId:'reload_0'}};
 assert.equal((await f.engine.handleStripeEvent({type:'payment_intent.succeeded',data:{object:pi}})).status,'succeeded');
 assert.equal((await f.engine.handleStripeEvent({type:'payment_intent.succeeded',data:{object:pi}})).duplicate,true);
 assert.equal(f.acct().creditBalanceCents,2100);
 assert.deepEqual(await f.engine.handleStripeEvent({type:'payment_intent.succeeded',data:{object:{...pi,metadata:{purpose:'all_access_subscription',platform:'money_masteries'}}}}),{handled:false});
 await assert.rejects(f.engine.handleStripeEvent({type:'payment_intent.succeeded',data:{object:{...pi,customer:'cus_other'}}}),{code:'permission-denied'});
});

test('members change auto-reload only to listed amounts, and every change is audited',async()=>{
 const f=await enrolled();
 assert.deepEqual(await f.engine.updateAutoReloadSettings('a',{thresholdCents:2500,reloadAmountCents:10000}),{enabled:true,thresholdCents:2500,reloadAmountCents:10000});
 assert.deepEqual(await f.engine.updateAutoReloadSettings('a',{enabled:false}),{enabled:false,thresholdCents:2500,reloadAmountCents:10000});
 for(const bad of [{thresholdCents:600},{thresholdCents:'500'},{reloadAmountCents:1},{reloadAmountCents:2000.5},{enabled:'yes'}])await assert.rejects(f.engine.updateAutoReloadSettings('a',bad),{code:'invalid-argument'},JSON.stringify(bad));
 const audit=f.sub('history').filter(h=>h.type==='auto_reload_settings_updated');assert.equal(audit.length,2);
 assert.deepEqual(audit.map(h=>h.after),[{enabled:true,thresholdCents:2500,reloadAmountCents:10000},{enabled:false,thresholdCents:2500,reloadAmountCents:10000}]);
 const g=fixture();g.rows.set('usageAccounts/a',{uid:'a',platform:'money_masteries'});
 await assert.rejects(g.engine.updateAutoReloadSettings('a',{enabled:true}),{code:'failed-precondition'},'no card, no auto-reload');
 await assert.rejects(g.engine.updateAutoReloadSettings('missing',{enabled:false}),{code:'failed-precondition'});
});

test('only the owner can change auto-reload defaults, within safe bounds',async()=>{
 const f=fixture();
 for(const uid of ['a','imposter','nobody',undefined])await assert.rejects(f.engine.updateOwnerAutoReloadDefaults(uid,{defaultThresholdCents:1000}),{code:'permission-denied'},String(uid));
 const unverified=fixture({users:{[OWNER_UID]:{uid:OWNER_UID,email:OWNER_EMAIL,emailVerified:false}}});
 await assert.rejects(unverified.engine.updateOwnerAutoReloadDefaults(OWNER_UID,{defaultThresholdCents:1000}),{code:'permission-denied'});
 for(const bad of [{defaultThresholdCents:0},{defaultThresholdCents:-500},{defaultReloadAmountCents:1.5},{defaultReloadAmountCents:1e9},{defaultGraceBufferCents:-1},{defaultGraceBufferCents:'200'},{defaultThresholdCents:700},{allowedReloadAmountsCents:[]}])
  await assert.rejects(f.engine.updateOwnerAutoReloadDefaults(OWNER_UID,bad),{code:'invalid-argument'},JSON.stringify(bad));
 assert.equal(f.rows.has('usageConfig/autoReloadDefaults'),false);
 const saved=await f.engine.updateOwnerAutoReloadDefaults(OWNER_UID,{defaultThresholdCents:1000,defaultReloadAmountCents:5000,defaultGraceBufferCents:300});
 assert.deepEqual(saved,{defaultThresholdCents:1000,defaultReloadAmountCents:5000,defaultGraceBufferCents:300,allowedThresholdsCents:[500,1000,2500],allowedReloadAmountsCents:[1000,2000,5000,10000]});
 assert.equal(f.rows.get('usageConfig/autoReloadDefaults').updatedBy,OWNER_UID);
 await f.engine.initializeAutoReloadFromCheckout({uid:'a',stripeCustomerId:'cus_a',paymentMethodId:'pm_card',consentVersion:'v',checkoutSessionId:'cs_9'});
 assert.deepEqual([f.acct().autoReload.thresholdCents,f.acct().autoReload.reloadAmountCents,f.acct().autoReload.graceBufferCents],[1000,5000,300]);
});

test('the billing overview is member-safe: no multiplier, Stripe ids or keys',async()=>{
 const empty=await fixture().engine.getBillingOverview('a');
 assert.equal(empty.status,'setup_needed');assert.equal(empty.creditBalanceCents,0);assert.equal(empty.autoReload.hasSavedCard,false);
 const f=await enrolled();fund(f,900);
 f.rows.set('usageAccounts/a',{...f.acct(),speechMultiplier:5,multiplier:5,customerId:'cus_metered',subscriptionId:'sub_secret'});
 await f.engine.debitUsageCredit('a',{amountCents:100,requestId:'r1',description:'Genie chat'});
 const view=await f.engine.getBillingOverview('a');
 assert.deepEqual(Object.keys(view).sort(),['allowedOptions','autoReload','creditBalanceCents','effectiveAvailableCents','graceBufferCents','history','notifications','platform','reloadFailure','status']);
 assert.deepEqual([view.status,view.creditBalanceCents,view.graceBufferCents,view.effectiveAvailableCents],['active',800,200,800]);
 assert.deepEqual(view.autoReload,{enabled:true,thresholdCents:500,reloadAmountCents:2000,hasSavedCard:true,cardBrand:'visa',cardLast4:'4242',reloadInFlight:false});
 assert.deepEqual(view.allowedOptions,{thresholdsCents:[500,1000,2500],reloadAmountsCents:[1000,2000,5000,10000]});
 assert.deepEqual(view.history.usage.map(u=>[u.amountCents,u.description]),[[100,'Genie chat']]);
 const text=JSON.stringify(view);
 for(const secret of ['multiplier','cus_','pm_','sub_','sk_','idempotency','mm_autoreload','paymentMethodId','stripeCustomerId'])assert.ok(!text.includes(secret),secret);
 await f.engine.updateAutoReloadSettings('a',{enabled:false});assert.equal((await f.engine.getBillingOverview('a')).status,'paused');
});

test('complimentary usage accounts are not charged and never reload',async()=>{
 const f=await enrolled();f.rows.set('usageAccounts/a',{...f.acct(),billingExempt:true,creditBalanceCents:0});
 const out=await f.engine.debitUsageCredit('a',{amountCents:500,requestId:'free'});
 assert.deepEqual([out.creditBalanceCents,out.reload],[0,null]);
 assert.equal((await f.engine.maybeAutoReload('a')).reason,'billing_exempt');
 assert.equal(f.stripe.calls.length,0);
});

test('metered usage setup still works for a member whose account was created by auto-reload',async()=>{
 const {createService,TERMS}=require('../service');
 const f=await enrolled();fund(f,1234);
 const created=[];const stripe={prices:{retrieve:async()=>({active:true,currency:'usd',unit_amount:1,recurring:{usage_type:'metered',interval:'month',meter:'mtr'}})},billing:{meters:{retrieve:async()=>({status:'active',event_name:'mm_cents',default_aggregation:{formula:'sum'}})}},
  customers:{create:async p=>{created.push(p);return {id:'cus_usage'};},retrieve:async id=>({id,metadata:{platform:'money_masteries',memberUid:'a',purpose:'usage_v2'}})},checkout:{sessions:{create:async()=>({id:'cs_setup',url:'https://checkout.stripe.com/setup'})}}};
 const billing=createService({db:f.db,stripe,identity:async()=>({uid:'a',email:'a@test.com'}),now:f.now,priceId:'price_mm',meterId:'mtr',meterName:'mm_cents'});
 assert.equal((await billing.setup({auth:{uid:'a'}},{consent:true,termsVersion:TERMS,requestId:'setup-1',limitCents:1000})).sessionId,'cs_setup');
 const a=f.acct();assert.deepEqual([a.customerId,a.status,a.creditBalanceCents,a.autoReload.paymentMethodId],['cus_usage','pending',1234,'pm_card']);
 assert.equal(created.length,1);assert.deepEqual(f.rows.get('usageCustomerBindings/cus_usage'),{uid:'a',platform:'money_masteries'});
});
