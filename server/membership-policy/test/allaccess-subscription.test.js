'use strict';
/* $17/month All-Access: Stripe Checkout mode=subscription, entitlement from the live subscription, card saved for monthly usage billing
   (actual usage with a $30 monthly minimum),
   cancel at period end, no duplicate subscriptions. Stripe is a local fake; nothing leaves the process. */
const {test}=require('node:test'),assert=require('node:assert/strict');
delete process.env.MM_ALL_ACCESS_STRIPE_PRICE_ID;
delete process.env.MM_ALL_ACCESS_STRIPE_PRODUCT_ID;
const M=require('../membership-access');
const {createService,active,rights,CONSENT_VERSION,USAGE_CONSENT_VERSION}=M;

const PRODUCT='prod_VqBO3JOMqZm6lk',PRICE='price_1UoV1cCSkEeAdrbrn6C7nnJA',NOW=1800000000000,PERIOD_END=NOW/1000+30*86400;
const MONTHLY={id:PRICE,object:'price',active:true,type:'recurring',currency:'usd',unit_amount:1700,product:PRODUCT,recurring:{interval:'month',interval_count:1,usage_type:'licensed'}};
function store(){const rows=new Map(),db={doc:path=>({path,get:async()=>({exists:rows.has(path),data:()=>rows.get(path)}),set:async v=>rows.set(path,v)}),
 collection:name=>({where:(field,op,value)=>({limit:()=>({get:async()=>{const docs=[...rows.entries()].filter(([k,v])=>k.startsWith(name+'/')&&v?.[field]===value).map(([k,v])=>({id:k.slice(name.length+1),data:()=>v}));return {size:docs.length,docs};}})})}),
 runTransaction:async fn=>fn({get:r=>r.get(),set:(r,v)=>rows.set(r.path,v),create:(r,v)=>{assert.ok(!rows.has(r.path),'create on existing '+r.path);rows.set(r.path,v);},update:(r,v)=>rows.set(r.path,{...rows.get(r.path),...v})})};return {rows,db};}
function fakeStripe(){
 const calls={customersCreate:[],sessionsCreate:[],sessionsRetrieve:[],sessionsExpire:[],subsUpdate:[],pricesRetrieve:[]},customers=new Map(),sessions=new Map(),subs=new Map(),prices=new Map([[PRICE,MONTHLY]]);
 const stripe={calls,
  prices:{retrieve:async id=>{calls.pricesRetrieve.push(id);if(!prices.has(id))throw Object.assign(new Error('No such price'),{type:'StripeInvalidRequestError'});return prices.get(id);}},
  customers:{
   create:async(p,o)=>{calls.customersCreate.push({p,o});const c={id:'cus_'+(customers.size+1),email:p.email,metadata:p.metadata};customers.set(c.id,c);return c;},
   retrieve:async id=>customers.get(id)||{id,deleted:true},
   update:async(id,p)=>{const c={...customers.get(id),metadata:{...customers.get(id).metadata,...p.metadata}};customers.set(id,c);return c;},
   list:async({email})=>({data:[...customers.values()].filter(c=>c.email===email)})},
  checkout:{sessions:{
   create:async p=>{calls.sessionsCreate.push(p);return {id:'cs_test_'+calls.sessionsCreate.length,url:'https://checkout.stripe.com/c/pay/cs_test_'+calls.sessionsCreate.length};},
   retrieve:async(id,o)=>{calls.sessionsRetrieve.push({id,o});return sessions.get(id);},
   list:async({customer,status})=>({data:[...sessions.values()].filter(s=>s.customer===customer&&s.status===status)}),
   expire:async id=>{calls.sessionsExpire.push(id);sessions.set(id,{...sessions.get(id),status:'expired'});return sessions.get(id);}}},
  paymentIntents:{retrieve:async id=>({id,payment_method:'pm_from_pi'})},
  invoices:{retrieve:async (id,o)=>({id,status:'paid',...(o?.expand?.includes('payments')&&id==='in_basil'?{payments:{data:[{status:'paid',payment:{type:'payment_intent',payment_intent:'pi_basil'}}]}}:{})})},
  paymentMethods:{retrieve:async id=>({id,customer:'cus_1',card:{brand:'visa',last4:'4242'}})},
  subscriptions:{
   retrieve:async id=>subs.get(id),
   list:async({customer,status})=>({data:[...subs.values()].filter(s=>s.customer===customer&&(status==='all'||s.status===status))}),
   update:async(id,p,o)=>{calls.subsUpdate.push({id,p,o});subs.set(id,{...subs.get(id),...p});return subs.get(id);}}};
 return {stripe,customers,sessions,subs,prices};
}
function fixture({users={}}={}){
 const privateStore=store(),publicStore=store(),s=fakeStripe(),inits=[],enrolls=[],usageEvents=[];
 const auth={getUser:async uid=>users[uid]||{uid,email:uid+'@test.com',emailVerified:true}};
 const autoReload={initializeAutoReloadFromCheckout:async args=>{inits.push(args);return {duplicate:false};},
  confirmCardUpdateSession:async()=>({updated:true,duplicate:false,stale:false,cardBrand:'visa',cardLast4:'1881',paymentMethodId:'pm_new',customerId:'cus_1'}),
  handleCardUpdateEvent:async()=>({handled:true,updated:true,duplicate:false,stale:false,paymentMethodId:'pm_new',customerId:'cus_1'})};
 const monthlyUsage={enrollFromCheckout:async args=>{enrolls.push(args);return {duplicate:false};},isMember:async()=>false,handleStripeEvent:async e=>{usageEvents.push(e);return {handled:false};}};
 const service=createService({auth,privateDb:privateStore.db,db:publicStore.db,stripe:s.stripe,now:()=>NOW,autoReload,monthlyUsage});
 return {...service,privateStore,publicStore,...s,calls:s.stripe.calls,inits,enrolls,usageEvents};
}
const subscription=(over={})=>({id:'sub_1',customer:'cus_1',status:'active',current_period_start:NOW/1000,current_period_end:PERIOD_END,cancel_at_period_end:false,default_payment_method:'pm_saved',latest_invoice:{id:'in_1',status:'paid'},
 metadata:{platform:'money_masteries',purpose:'all_access_subscription',memberUid:'m1',membership_tier:'allaccess'},items:{data:[{price:MONTHLY}]},...over});
const paidSession=(over={})=>({id:'cs_test_paid',mode:'subscription',payment_status:'paid',status:'complete',client_reference_id:'m1',customer:'cus_1',subscription:'sub_1',customer_details:{email:'m1@test.com'},
 line_items:{data:[{price:{...MONTHLY,product:{id:PRODUCT}},quantity:1}]},
 metadata:{platform:'money_masteries',purpose:'all_access_subscription',membership_tier:'allaccess',memberUid:'m1',billing_model:'monthly_usage_minimum',usage_consent:'true',consent_version:USAGE_CONSENT_VERSION,usage_minimum_cents:'3000',lang:'es'},...over});
const legacySession=()=>paidSession({metadata:{platform:'money_masteries',purpose:'all_access_subscription',membership_tier:'allaccess',memberUid:'m1',auto_reload_consent:'true',consent_version:CONSENT_VERSION,threshold_cents:'1000',reload_amount_cents:'5000'}});
/* A member who finished checkout: their tagged customer cus_1 and subscription sub_1 exist in the fake Stripe. */
function paidFixture(subOver={},opts){const f=fixture(opts);f.customers.set('cus_1',{id:'cus_1',email:'m1@test.com',metadata:{platform:'money_masteries',memberUid:'m1'}});f.subs.set('sub_1',subscription(subOver));f.sessions.set('cs_test_paid',paidSession());return f;}

test('checkout requires a signed-in member and explicit consent to the monthly usage minimum',async()=>{
 const f=fixture();
 await assert.rejects(f.createAllAccessCheckout('',{usageConsent:true}),{code:'unauthenticated'});
 for(const consent of [undefined,false,'true',1,'yes'])await assert.rejects(f.createAllAccessCheckout('m1',{usageConsent:consent}),{code:'failed-precondition'});
 // The old prepaid auto-reload consent no longer opens checkout.
 await assert.rejects(f.createAllAccessCheckout('m1',{autoReloadConsent:true}),e=>e.code==='failed-precondition'&&/usage minimum/.test(e.message));
 // A page showing older usage terms must be refreshed.
 await assert.rejects(f.createAllAccessCheckout('m1',{usageConsent:true,consentVersion:CONSENT_VERSION}),{code:'failed-precondition'});
 assert.equal(f.calls.sessionsCreate.length,0);
 await f.createAllAccessCheckout('m1',{usageConsent:true,consentVersion:USAGE_CONSENT_VERSION});assert.equal(f.calls.sessionsCreate.length,1);
 const disabled=fixture({users:{d:{uid:'d',disabled:true}}});
 await assert.rejects(disabled.createAllAccessCheckout('d',{usageConsent:true}),{code:'unauthenticated'});
});

test('the price defaults to the existing $17/month price and anything that is not that monthly price is refused',async()=>{
 assert.equal(M.DEFAULT_ALL_ACCESS_PRICE_ID,PRICE);assert.equal(M.DEFAULT_ALL_ACCESS_PRODUCT_ID,PRODUCT);
 await fixture().createAllAccessCheckout('m1',{usageConsent:true});
 const bad=[{type:'one_time',recurring:null},{recurring:{interval:'year',interval_count:1}},{recurring:{interval:'month',interval_count:3}},{recurring:{interval:'month',usage_type:'metered'}},
  {unit_amount:5000},{currency:'eur'},{product:'prod_other'},{active:false}];
 for(const over of bad){const f=fixture();f.prices.set(PRICE,{...MONTHLY,...over});await assert.rejects(f.createAllAccessCheckout('m1',{usageConsent:true}),{code:'failed-precondition'},JSON.stringify(over));assert.equal(f.calls.sessionsCreate.length,0);}
 // A configured price that does not exist, or is not the monthly All-Access price, fails closed.
 process.env.MM_ALL_ACCESS_STRIPE_PRICE_ID='price_missing';
 try{const f=fixture();await assert.rejects(f.createAllAccessCheckout('m1',{usageConsent:true}),{code:'failed-precondition'});
  f.prices.set('price_missing',{...MONTHLY,id:'price_missing',type:'one_time',recurring:null});await assert.rejects(f.createAllAccessCheckout('m1',{usageConsent:true}),{code:'failed-precondition'});
  f.prices.set('price_missing',{...MONTHLY,id:'price_missing'});await f.createAllAccessCheckout('m1',{usageConsent:true});assert.equal(f.calls.sessionsCreate[0].line_items[0].price,'price_missing');}
 finally{delete process.env.MM_ALL_ACCESS_STRIPE_PRICE_ID;}
});

test('checkout is a monthly subscription that saves the card, without payment_intent_data',async()=>{
 const f=fixture();
 const out=await f.createAllAccessCheckout('m1',{usageConsent:true,lang:'es',successUrl:'https://www.moneymasteries.com/welcome?s={CHECKOUT_SESSION_ID}',cancelUrl:'https://www.moneymasteries.com/pricing'});
 assert.deepEqual(out,{sessionId:'cs_test_1',url:'https://checkout.stripe.com/c/pay/cs_test_1'});
 const p=f.calls.sessionsCreate[0];
 assert.equal(p.mode,'subscription');
 assert.equal(p.customer,'cus_1');
 assert.equal(p.client_reference_id,'m1');
 assert.deepEqual(p.line_items,[{price:PRICE,quantity:1}]);
 assert.deepEqual(p.payment_method_types,['card']);
 assert.equal(p.payment_method_collection,'always');
 assert.equal(p.payment_intent_data,undefined,'payment_intent_data is invalid in subscription mode');
 assert.equal(p.subscription_data.metadata.purpose,'all_access_subscription');assert.equal(p.subscription_data.metadata.memberUid,'m1');
 assert.deepEqual(p.metadata,{platform:'money_masteries',purpose:'all_access_subscription',membership_tier:'allaccess',memberUid:'m1',billing_model:'monthly_usage_minimum',usage_consent:'true',consent_version:USAGE_CONSENT_VERSION,usage_minimum_cents:'3000',usage_consent_at:String(NOW),lang:'es'});
 assert.equal(p.subscription_data.metadata.billing_model,'monthly_usage_minimum');assert.equal(p.subscription_data.metadata.consent_version,USAGE_CONSENT_VERSION);
 assert.match(p.custom_text.submit.message,/\$17\/month/);assert.match(p.custom_text.submit.message,/Cancel anytime/);assert.match(p.custom_text.submit.message,/\$30 monthly usage minimum/);
 assert.doesNotMatch(p.custom_text.submit.message,/one[- ]time|once|reload|credit/i);
 assert.equal(p.success_url,'https://www.moneymasteries.com/welcome?s={CHECKOUT_SESSION_ID}');
 assert.equal(p.cancel_url,'https://www.moneymasteries.com/pricing');
 assert.deepEqual(f.calls.customersCreate[0].p.metadata,{platform:'money_masteries',memberUid:'m1',purpose:'membership'});
 assert.match(f.calls.customersCreate[0].o.idempotencyKey,/^mm_member_customer_[0-9a-f]{64}$/);
 await f.createAllAccessCheckout('m1',{usageConsent:true});
 assert.equal(f.calls.customersCreate.length,1);
 assert.equal(f.calls.sessionsCreate[1].metadata.lang,'en');assert.equal(f.calls.sessionsCreate[1].metadata.threshold_cents,undefined);
 // The owner's minimum is what the member is shown and what is recorded.
 f.privateStore.rows.set('usageConfig/usageMinimum',{minimumCents:2500});await f.createAllAccessCheckout('m1',{usageConsent:true});
 assert.equal(f.calls.sessionsCreate[2].metadata.usage_minimum_cents,'2500');
 await assert.rejects(f.createAllAccessCheckout('m1',{usageConsent:true,usageMinimumCents:3000}),e=>e.code==='failed-precondition'&&/minimum changed/.test(e.message),'consent to a different minimum is refused');
 await f.createAllAccessCheckout('m1',{usageConsent:true,usageMinimumCents:2500});assert.match(f.calls.sessionsCreate[2].custom_text.submit.message,/\$25 monthly usage minimum/);
 assert.match(f.calls.sessionsCreate[1].success_url,/^https:\/\/www\.moneymasteries\.com\/\?allaccess_checkout=\{CHECKOUT_SESSION_ID\}$/);
});

test('checkout refuses off-site return addresses',async()=>{
 const f=fixture();
 for(const url of ['https://evil.example/x','http://www.moneymasteries.com/','https://www.moneymasteries.com@evil.example/','javascript:alert(1)','not a url'])
  await assert.rejects(f.createAllAccessCheckout('m1',{usageConsent:true,successUrl:url}),{code:'invalid-argument'},url);
 assert.equal(f.calls.sessionsCreate.length,0);
});

test('existing subscribers cannot start a second subscription; an unfinished earlier checkout is expired',async()=>{
 // Active entitlement.
 const f=paidFixture();await f.confirmAllAccessCheckout('m1','cs_test_paid');
 await assert.rejects(f.createAllAccessCheckout('m1',{usageConsent:true}),{code:'already-exists'});
 // A live subscription in Stripe even when the local record is not active (e.g. past_due).
 const g=paidFixture({status:'past_due'});await g.privateStore.db.doc('memberEntitlements/m1').set({uid:'m1',plan:'free',status:'inactive',source:'stripe',customerId:'cus_1',expiresAt:0});
 await assert.rejects(g.createAllAccessCheckout('m1',{usageConsent:true}),{code:'already-exists'});
 assert.equal(g.calls.sessionsCreate.length,0);
 // A $17/month subscriber from before they had an account is found by verified email.
 const h=fixture();h.customers.set('cus_old',{id:'cus_old',email:'g@test.com'});h.subs.set('sub_old',subscription({id:'sub_old',customer:'cus_old',metadata:{}}));
 await assert.rejects(h.createAllAccessCheckout('g',{usageConsent:true}),{code:'already-exists'});
 // Two tabs: the earlier open All-Access session is expired before a new one is created.
 const k=fixture();await k.createAllAccessCheckout('m1',{usageConsent:true});
 k.sessions.set('cs_open',{id:'cs_open',customer:'cus_1',status:'open',mode:'subscription',metadata:{platform:'money_masteries',purpose:'all_access_subscription'}});
 k.sessions.set('cs_other',{id:'cs_other',customer:'cus_1',status:'open',mode:'setup',metadata:{platform:'money_masteries',purpose:'auto_reload_card_update'}});
 await k.createAllAccessCheckout('m1',{usageConsent:true});
 assert.deepEqual(k.calls.sessionsExpire,['cs_open']);
 // A canceled subscription does not block rejoining.
 const c=paidFixture({status:'canceled'});c.sessions.delete('cs_test_paid');await c.createAllAccessCheckout('m1',{usageConsent:true});assert.equal(c.calls.sessionsCreate.length,1);
});

test('a confirmed subscription grants All-Access while active and enrolls post-paid usage billing on the subscription card',async()=>{
 const f=paidFixture();
 const out=await f.confirmAllAccessCheckout('m1','cs_test_paid');
 assert.deepEqual(out.entitlement,{plan:'allaccess',status:'active',billingModel:'subscription',expiresAt:PERIOD_END*1000,source:'stripe',stripeCheckoutSessionId:'cs_test_paid',cancelAtPeriodEnd:false});
 assert.deepEqual(out.savedCard,{customerId:'cus_1',paymentMethodId:'pm_saved'});
 assert.equal(out.usageBillingConfigured,true);assert.equal(out.autoReloadConfigured,false);assert.equal(f.inits.length,0,'no prepaid auto-reload for new members');
 const m=f.privateStore.rows.get('memberEntitlements/m1');
 assert.equal(m.subscriptionId,'sub_1');assert.equal(m.customerId,'cus_1');assert.equal(m.automationIncluded,true);assert.equal(m.grandfathered,undefined);
 assert.equal(active(m,NOW),true);assert.equal(active(m,PERIOD_END*1000+1),false,'access ends with the paid period unless renewed');
 assert.deepEqual(rights(m,NOW),{niches:['realestate','trading','ecommerce'],automation:true,rate:.5});
 const mirror=f.publicStore.rows.get('membershipAccess/m1');
 assert.equal(mirror.billingModel,'subscription');assert.deepEqual(mirror.niches,['realestate','trading','ecommerce']);assert.equal(mirror.status,'active');
 assert.ok(!JSON.stringify([...f.privateStore.rows.values(),...f.publicStore.rows.values()]).match(/credit|2099|4102358400000/i));
 assert.deepEqual(f.enrolls[0],{uid:'m1',stripeCustomerId:'cus_1',subscriptionId:'sub_1',paymentMethodId:'pm_saved',consentVersion:USAGE_CONSENT_VERSION,checkoutSessionId:'cs_test_paid',periodStart:NOW/1000,periodEnd:PERIOD_END,lang:'es',cardBrand:'visa',cardLast4:'4242'});
 // Browser confirm and webhook may both run.
 const again=await f.handleCheckoutEvent({type:'checkout.session.completed',data:{object:paidSession()}});
 assert.equal(again.handled,true);assert.deepEqual(again.entitlement,out.entitlement);
 assert.equal(f.privateStore.rows.get('allAccessCheckoutClaims/cs_test_paid').uid,'m1');
});

test('a legacy prepaid checkout session still configures auto-reload (existing path kept)',async()=>{
 const f=paidFixture();f.sessions.set('cs_test_paid',legacySession());
 const out=await f.confirmAllAccessCheckout('m1','cs_test_paid');
 assert.equal(out.autoReloadConfigured,true);assert.equal(out.usageBillingConfigured,false);assert.equal(f.enrolls.length,0);
 assert.deepEqual(f.inits[0],{uid:'m1',stripeCustomerId:'cus_1',paymentMethodId:'pm_saved',thresholdCents:1000,reloadAmountCents:5000,consentVersion:CONSENT_VERSION,checkoutSessionId:'cs_test_paid',cardBrand:'visa',cardLast4:'4242'});
});

test('renewal, usage invoice and cancellation events also reach the usage engine',async()=>{
 const f=paidFixture();await f.confirmAllAccessCheckout('m1','cs_test_paid');
 for(const type of ['invoice.created','invoice.paid','invoice.payment_failed','invoice.payment_action_required','customer.subscription.deleted'])await f.handleBillingEvent({type,data:{object:{id:'in_9',customer:'cus_1',subscription:'sub_1'}}});
 assert.deepEqual(f.usageEvents.map(e=>e.type),['invoice.created','invoice.paid','invoice.payment_failed','invoice.payment_action_required','customer.subscription.deleted']);
 await f.handleBillingEvent({type:'checkout.session.completed',data:{object:{mode:'payment',metadata:{}}}});assert.equal(f.usageEvents.length,5);
});

test('the saved card falls back to the paid invoice, then the customer invoice default',async()=>{
 const f=paidFixture({default_payment_method:null,latest_invoice:{id:'in_1',status:'paid',payment_intent:{id:'pi_1',payment_method:'pm_invoice'}}});
 assert.equal((await f.confirmAllAccessCheckout('m1','cs_test_paid')).savedCard.paymentMethodId,'pm_invoice');
 const g=paidFixture({default_payment_method:null,latest_invoice:{id:'in_1',status:'paid',payments:{data:[{status:'paid',payment:{type:'payment_intent',payment_intent:'pi_9'}}]}}});
 assert.equal((await g.confirmAllAccessCheckout('m1','cs_test_paid')).savedCard.paymentMethodId,'pm_from_pi');
 // Newer API versions: an unexpanded invoice is fetched again with its payments.
 const k=paidFixture({default_payment_method:null,latest_invoice:{id:'in_basil',status:'paid'}});
 assert.equal((await k.confirmAllAccessCheckout('m1','cs_test_paid')).savedCard.paymentMethodId,'pm_from_pi');
 const h=paidFixture({default_payment_method:null,latest_invoice:{id:'in_1',status:'paid'}});h.customers.set('cus_1',{...h.customers.get('cus_1'),invoice_settings:{default_payment_method:'pm_customer'}});
 assert.equal((await h.confirmAllAccessCheckout('m1','cs_test_paid')).savedCard.paymentMethodId,'pm_customer');
});

test('confirm needs a paid subscription session for this member on the monthly price',async()=>{
 const cases=[
  [{payment_status:'unpaid'},'failed-precondition'],
  [{status:'open'},'failed-precondition'],
  [{mode:'payment'},'failed-precondition'],
  [{subscription:null},'failed-precondition'],
  [{client_reference_id:'someone-else'},'permission-denied'],
  [{metadata:{...paidSession().metadata,memberUid:'someone-else'}},'permission-denied'],
  [{line_items:{data:[{price:{...MONTHLY,id:'price_other'}}]}},'failed-precondition'],
  [{line_items:{data:[{price:{...MONTHLY,product:'prod_other'}}]}},'failed-precondition'],
  [{line_items:{data:[{price:{...MONTHLY,type:'one_time',recurring:null}}]}},'failed-precondition'],
  [{line_items:{data:[]}},'failed-precondition'],
 ];
 for(const [over,code]of cases){const f=paidFixture();f.sessions.set('cs_test_paid',paidSession(over));await assert.rejects(f.confirmAllAccessCheckout('m1','cs_test_paid'),{code},JSON.stringify(over));assert.equal(f.privateStore.rows.get('memberEntitlements/m1')?.plan??'free','free');}
 await assert.rejects(fixture().confirmAllAccessCheckout('m1','not-a-session'),{code:'invalid-argument'});
});

test('without a client reference only a verified matching email can claim, and a session is claimed once',async()=>{
 const f=paidFixture({metadata:{}},{users:{other:{uid:'other',email:'m1@test.com',emailVerified:true},unverified:{uid:'unverified',email:'m1@test.com',emailVerified:false}}});
 f.customers.set('cus_1',{id:'cus_1',email:'m1@test.com',metadata:{}});
 f.sessions.set('cs_test_paid',paidSession({client_reference_id:null,metadata:{...paidSession().metadata,memberUid:undefined}}));
 await assert.rejects(f.confirmAllAccessCheckout('unverified','cs_test_paid'),{code:'permission-denied'});
 await assert.rejects(f.confirmAllAccessCheckout('m2','cs_test_paid'),{code:'permission-denied'});
 assert.equal((await f.confirmAllAccessCheckout('m1','cs_test_paid')).entitlement.billingModel,'subscription');
 await assert.rejects(f.confirmAllAccessCheckout('other','cs_test_paid'),{code:'permission-denied'},'same email, different account');
});

test('cancellation removes access and replaying the checkout confirmation does not restore it',async()=>{
 const f=paidFixture();await f.confirmAllAccessCheckout('m1','cs_test_paid');
 f.subs.set('sub_1',subscription({status:'canceled',latest_invoice:{id:'in_1',status:'paid'}}));
 const r=await f.handleBillingEvent({type:'customer.subscription.deleted',data:{object:f.subs.get('sub_1')}});
 assert.deepEqual(r,{handled:true,uid:'m1',status:'inactive'});
 assert.equal(active(f.privateStore.rows.get('memberEntitlements/m1'),NOW),false);
 assert.deepEqual(f.publicStore.rows.get('membershipAccess/m1').niches,[]);
 const replay=await f.confirmAllAccessCheckout('m1','cs_test_paid');
 assert.equal(replay.entitlement.status,'inactive');
 const hook=await f.handleCheckoutEvent({type:'checkout.session.completed',data:{object:paidSession()}});
 assert.equal(hook.entitlement.status,'inactive');assert.equal(active(f.privateStore.rows.get('memberEntitlements/m1'),NOW),false);
 // An unpaid renewal is not access either.
 const g=paidFixture();await g.confirmAllAccessCheckout('m1','cs_test_paid');g.subs.set('sub_1',subscription({status:'past_due',latest_invoice:{id:'in_2',status:'open'}}));
 assert.equal((await g.handleBillingEvent({type:'invoice.payment_failed',data:{object:{id:'in_2',parent:{subscription_details:{subscription:'sub_1',metadata:subscription().metadata}}}}})).status,'inactive');
 g.subs.set('sub_1',subscription({current_period_end:PERIOD_END+30*86400}));
 assert.equal((await g.handleBillingEvent({type:'invoice.paid',data:{object:{id:'in_2',subscription:'sub_1'}}})).status,'active');
 assert.equal(g.privateStore.rows.get('memberEntitlements/m1').expiresAt,(PERIOD_END+30*86400)*1000);
});

test('members cancel at period end and can undo it; access stays until the paid month ends',async()=>{
 const f=paidFixture();await f.confirmAllAccessCheckout('m1','cs_test_paid');
 const c=await f.cancelMembership('m1');
 assert.deepEqual(f.calls.subsUpdate[0].p,{cancel_at_period_end:true});assert.match(f.calls.subsUpdate[0].o.idempotencyKey,/^mm_allaccess_cancel_sub_1_1_/);
 assert.deepEqual(c,{plan:'allaccess',status:'active',billingModel:'subscription',currentPeriodEnd:PERIOD_END*1000,cancelAtPeriodEnd:true,canManage:true,priceCents:1700,interval:'month'});
 assert.equal((await f.cancelMembership('m1')).cancelAtPeriodEnd,true);assert.equal(f.calls.subsUpdate.length,1,'cancel twice is a no-op');
 const r=await f.resumeMembership('m1');assert.equal(r.cancelAtPeriodEnd,false);assert.deepEqual(f.calls.subsUpdate[1].p,{cancel_at_period_end:false});
 // Canceling again in the same month must be a new Stripe request, not a replay of the earlier cached one.
 assert.equal((await f.cancelMembership('m1')).cancelAtPeriodEnd,true);
 assert.equal(new Set(f.calls.subsUpdate.map(x=>x.o.idempotencyKey)).size,3);
 assert.equal((await f.resumeMembership('m1')).cancelAtPeriodEnd,false);
 assert.equal((await f.membershipOverview('m1')).status,'active');
 // Nothing to manage without a Stripe subscription; another member's subscription is refused.
 await assert.rejects(fixture().cancelMembership('nobody'),{code:'failed-precondition'});
 await assert.rejects(f.cancelMembership(''),{code:'unauthenticated'});
 f.subs.set('sub_1',subscription({customer:'cus_x'}));await assert.rejects(f.cancelMembership('m1'),{code:'permission-denied'});
 f.subs.set('sub_1',subscription({status:'canceled'}));await assert.rejects(f.cancelMembership('m1'),{code:'failed-precondition'});
});

test('a card update also becomes the default card for monthly renewals',async()=>{
 const f=paidFixture();await f.confirmAllAccessCheckout('m1','cs_test_paid');
 const out=await f.confirmCardUpdate('m1','cs_test_setup');
 assert.equal(out.renewalCardUpdated,true);assert.equal(out.paymentMethodId,undefined,'no Stripe ids in member responses');
 assert.deepEqual(f.calls.subsUpdate.at(-1),{id:'sub_1',p:{default_payment_method:'pm_new'},o:undefined});
 const hook=await f.handleCheckoutEvent({type:'checkout.session.completed',data:{object:{id:'cs_test_setup',mode:'setup',client_reference_id:'m1',metadata:{platform:'money_masteries',purpose:'auto_reload_card_update',memberUid:'m1'}}}});
 assert.equal(hook.renewalCardUpdated,true);assert.equal(f.calls.subsUpdate.length,1,'same card is not sent twice');
 // A different customer, or no subscription, leaves Stripe alone.
 const g=fixture();assert.equal((await g.confirmCardUpdate('m1','cs_test_setup')).renewalCardUpdated,false);assert.equal(g.calls.subsUpdate.length,0);
});

test('the webhook handles All-Access sessions and lifecycle events and ignores everything else',async()=>{
 const f=paidFixture();
 for(const e of [{type:'checkout.session.completed',data:{object:{...paidSession(),mode:'payment'}}},{type:'checkout.session.completed',data:{object:{...paidSession(),metadata:{purpose:'usage_v2',platform:'money_masteries'}}}},
  {type:'customer.subscription.updated',data:{object:{id:'sub_unknown',metadata:{}}}},{type:'invoice.paid',data:{object:{id:'in_x'}}},{type:'payment_intent.succeeded',data:{object:{}}}])
  assert.deepEqual(await f.handleCheckoutEvent(e),{handled:false});
 assert.equal(f.calls.sessionsRetrieve.length,0);
 assert.equal((await f.handleCheckoutEvent({type:'checkout.session.completed',data:{object:paidSession()}})).entitlement.plan,'allaccess');
 // A subscription without our metadata is matched through the member's saved subscriptionId.
 f.subs.set('sub_1',subscription({metadata:{},status:'canceled'}));
 assert.deepEqual(await f.handleBillingEvent({type:'customer.subscription.updated',data:{object:f.subs.get('sub_1')}}),{handled:true,uid:'m1',status:'inactive'});
 // A second, duplicate subscription is not attached and does not make Stripe retry forever.
 f.subs.set('sub_1',subscription());await f.syncStripe('m1','sub_1');
 f.subs.set('sub_2',subscription({id:'sub_2'}));
 assert.deepEqual(await f.handleBillingEvent({type:'customer.subscription.created',data:{object:f.subs.get('sub_2')}}),{handled:true,uid:'m1',ignored:'failed-precondition'});
 assert.equal(f.privateStore.rows.get('memberEntitlements/m1').subscriptionId,'sub_1');
});

test('existing $17/month subscribers are simply members and stay active through syncStripe',async()=>{
 const f=fixture();f.customers.set('cus_old',{id:'cus_old',email:'g@test.com'});
 await f.privateStore.db.doc('memberEntitlements/g').set({uid:'g',plan:'allaccess',status:'active',source:'stripe',subscriptionId:'sub_old',customerId:'cus_old',expiresAt:PERIOD_END*1000,billingModel:'legacy_subscription',grandfathered:true});
 f.subs.set('sub_old',subscription({id:'sub_old',customer:'cus_old',metadata:{},items:{data:[{price:{id:PRICE,product:{id:PRODUCT}}}]}}));
 const m=await f.syncStripe('g','sub_old');
 assert.equal(m.plan,'allaccess');assert.equal(m.status,'active');assert.equal(m.billingModel,'subscription');assert.equal(m.grandfathered,undefined);assert.equal(m.subscriptionId,'sub_old');
 assert.deepEqual(rights(m,NOW).niches,['realestate','trading','ecommerce']);
 assert.equal(f.publicStore.rows.get('membershipAccess/g').billingModel,'subscription');
 // Matching by the price alone also works, e.g. when the product id differs.
 const f2=fixture();f2.customers.set('cus_old',{id:'cus_old',email:'g@test.com'});f2.subs.set('sub_price',subscription({id:'sub_price',customer:'cus_old',metadata:{},items:{data:[{price:{id:PRICE,product:'prod_some_other'}}]}}));
 assert.equal((await f2.syncStripe('g','sub_price')).plan,'allaccess');
 f.subs.set('sub_old',{...f.subs.get('sub_old'),status:'canceled'});
 assert.equal((await f.syncStripe('g','sub_old')).status,'inactive');
 const f3=fixture();f3.customers.set('cus_e',{id:'cus_e',email:'e@test.com'});f3.subs.set('sub_e',{id:'sub_e',customer:'cus_e',status:'active',current_period_end:PERIOD_END,latest_invoice:{status:'paid'},items:{data:[{price:{id:'price_elite',product:'prod_V0yopEYQ6PB2Tx'}}]}});
 assert.equal((await f3.syncStripe('e','sub_e')).plan,'elite');
 // Ownership: a customer tagged for another member is refused even with a matching email.
 const f4=fixture();f4.customers.set('cus_t',{id:'cus_t',email:'g@test.com',metadata:{memberUid:'someone'}});f4.subs.set('sub_t',subscription({id:'sub_t',customer:'cus_t',metadata:{}}));
 await assert.rejects(f4.syncStripe('g','sub_t'),{code:'permission-denied'});
});

test('membership status finds an existing subscription for a new sign-in and reports renewal details',async()=>{
 const f=fixture();f.customers.set('cus_old',{id:'cus_old',email:'g@test.com'});
 f.subs.set('sub_old',subscription({id:'sub_old',customer:'cus_old',metadata:{},cancel_at_period_end:true}));
 const s=await f.state({auth:{uid:'g',token:{auth_time:NOW/1000}}});
 assert.equal(s.plan,'allaccess');assert.equal(s.status,'active');assert.deepEqual(s.niches,['realestate','trading','ecommerce']);
 assert.equal(s.billingModel,'subscription');assert.equal(s.cancelAtPeriodEnd,true);assert.equal(s.currentPeriodEnd,PERIOD_END*1000);
});
