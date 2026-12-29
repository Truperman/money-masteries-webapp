'use strict';
const {HttpsError}=require('firebase-functions/v2/https');const crypto=require('node:crypto');
const NICHES=['realestate','trading','ecommerce'];const PRODUCTS={prod_V0ynKCbR8Cwofg:'pro',prod_V0yopEYQ6PB2Tx:'elite'};if(process.env.MM_ALL_ACCESS_STRIPE_PRODUCT_ID)PRODUCTS[process.env.MM_ALL_ACCESS_STRIPE_PRODUCT_ID]='allaccess';const OWNER='Md5xBlA3DTV2RSAaftUEVzCNteI3';
const active=(m,now=Date.now())=>!!m&&['pro','elite','allaccess'].includes(m.plan)&&m.status==='active'&&!m.suspended&&m.expiresAt>now;
const fullAccess=m=>m.plan==='elite'||m.plan==='allaccess';
const rights=(m,now=Date.now())=>active(m,now)?{niches:fullAccess(m)?NICHES:NICHES.includes(m.selectedNiche)?[m.selectedNiche]:[],automation:fullAccess(m)&&m.automationIncluded!==false,rate:fullAccess(m)?.5:.3}:{niches:[],automation:false,rate:0};
const fail=(code,message)=>{throw new HttpsError(code,message);};
/* Engine errors carry a plain code; Stripe errors never reach the member verbatim. */
const KNOWN=['invalid-argument','permission-denied','unauthenticated','failed-precondition','already-exists','not-found'];
const asHttps=e=>e instanceof HttpsError?e:KNOWN.includes(e?.code)?new HttpsError(e.code,e.message):new HttpsError('unavailable','Your card could not be updated. Please try again.');
// All-Access is $17/month plus usage: a Stripe subscription on the existing recurring price.
// MM_ALL_ACCESS_STRIPE_PRICE_ID defaults to that price; existing $17/month subscribers are on the same price.
const ALL_ACCESS_MONTHLY_CENTS=1700,ALL_ACCESS_PURPOSE='all_access_subscription';
// Legacy prepaid auto-reload consent (never deployed). New checkouts use the usage-minimum consent below.
const CONSENT_VERSION='mm-allaccess-monthly-autoreload-2026-12-28';
const USAGE_BILLING_MODEL='monthly_usage_minimum';
const DEFAULT_ALL_ACCESS_PRODUCT_ID='prod_VqBO3JOMqZm6lk',DEFAULT_ALL_ACCESS_PRICE_ID='price_1UoV1cCSkEeAdrbrn6C7nnJA';
const allAccessPriceId=()=>process.env.MM_ALL_ACCESS_STRIPE_PRICE_ID||DEFAULT_ALL_ACCESS_PRICE_ID;
const allAccessProductId=()=>process.env.MM_ALL_ACCESS_STRIPE_PRODUCT_ID||DEFAULT_ALL_ACCESS_PRODUCT_ID;
// Source copy lives in server/membership-policy/; the deployed copy sits at the functions root next to usage-billing/.
const loadAutoReload=()=>{try{return require('../usage-billing/auto-reload');}catch(e){if(e.code!=='MODULE_NOT_FOUND')throw e;return require('./usage-billing/auto-reload');}};
const loadMonthlyUsage=()=>{try{return require('../usage-billing/monthly-usage');}catch(e){if(e.code!=='MODULE_NOT_FOUND')throw e;return require('./usage-billing/monthly-usage');}};
const USAGE_CONSENT_VERSION=loadMonthlyUsage().USAGE_CONSENT_VERSION;
const usd=c=>'$'+(c/100).toFixed(c%100?2:0);
const productOf=price=>typeof price?.product==='string'?price.product:price?.product?.id;
/* Plan for a subscription item. All-Access matches the product, the configured price or the long-standing monthly price. */
const planForItem=i=>PRODUCTS[productOf(i.price)]||((productOf(i.price)===allAccessProductId()||[allAccessPriceId(),DEFAULT_ALL_ACCESS_PRICE_ID].includes(i.price?.id))?'allaccess':undefined);
/* The All-Access price must be the $17 USD monthly recurring price on the All-Access product. Anything else is refused. */
const isMonthlyAllAccessPrice=p=>!!p&&p.id===allAccessPriceId()&&productOf(p)===allAccessProductId()&&p.active!==false&&(p.type?p.type==='recurring':true)&&p.recurring?.interval==='month'&&(p.recurring.interval_count??1)===1&&(p.recurring.usage_type??'licensed')==='licensed'&&(p.currency??'usd')==='usd'&&(p.unit_amount??ALL_ACCESS_MONTHLY_CENTS)===ALL_ACCESS_MONTHLY_CENTS;
const idOf=v=>typeof v==='string'?v:v?.id||null;
/* Subscription statuses that already bill the member; a second All-Access subscription is refused while one exists. */
const LIVE_SUB=['active','trialing','past_due','unpaid'];
function createService({auth,privateDb,db,stripe,now=()=>Date.now(),autoReload=null,monthlyUsage=null,appUrl='https://www.moneymasteries.com',allowedOrigins=(process.env.MM_CHECKOUT_ALLOWED_ORIGINS||'').split(',').map(v=>v.trim()).filter(Boolean)}){
 const ref=uid=>privateDb.doc('memberEntitlements/'+uid);
 async function identity(r){if(!r.auth?.uid)fail('unauthenticated','Sign in to use your membership.');const u=await auth.getUser(r.auth.uid);if(u.disabled||(r.auth.token?.auth_time||0)<Date.parse(u.tokensValidAfterTime||'1970-01-01')/1000)fail('unauthenticated','Sign in again to continue.');return u;}
 function isAdmin(u){return u.uid===OWNER&&u.emailVerified&&u.email==='reachdavid.work@gmail.com';}
 async function mirror(uid,m){const r=rights(m,now());await db.doc('membershipAccess/'+uid).set({plan:m.plan||'free',status:m.status||'inactive',expiresAt:m.expiresAt||0,billingModel:m.billingModel||null,niches:r.niches,automation:r.automation,commissionRate:r.rate,updatedAt:now()});}
 async function ensure(u){const r=ref(u.uid),s=await r.get();if(s.exists)return s.data();const profile=(await db.doc('users/'+u.uid).get()).data()||{},record={uid:u.uid,plan:'free',status:'inactive',expiresAt:0,selectedNiche:null,referredBy:typeof profile.referredBy==='string'?profile.referredBy:null,affiliateCode:'MM'+u.uid.slice(0,6).toUpperCase(),source:'unpaid',updatedAt:now()};await privateDb.runTransaction(async tx=>{const code=privateDb.doc('referralCodes/'+record.affiliateCode),old=await tx.get(r),owner=await tx.get(code);if(owner.exists&&owner.data().uid!==u.uid)fail('already-exists','Referral code requires administrator review.');if(!old.exists)tx.create(r,record);if(!owner.exists)tx.create(code,{uid:u.uid});});return (await r.get()).data();}
 /* Entitlement follows the live Stripe subscription: active only while it is active, its latest invoice is paid and
    the current period has not ended. A canceled subscription can never be restored by replaying a checkout. */
 async function syncStripe(uid,subscriptionId,{checkoutSessionId=null}={}){if(!stripe)fail('failed-precondition','Membership verification is awaiting billing configuration.');const u=await auth.getUser(uid),sub=await stripe.subscriptions.retrieve(subscriptionId,{expand:['latest_invoice','items.data.price.product']});if(!sub)fail('not-found','Subscription not found.');const customer=await stripe.customers.retrieve(idOf(sub.customer));const tagged=customer?.metadata?.memberUid;
  if(!customer||customer.deleted||(tagged?tagged!==uid:(!u.email||customer.email?.toLowerCase()!==u.email.toLowerCase()))||(sub.metadata?.memberUid&&sub.metadata.memberUid!==uid))fail('permission-denied','Subscription ownership could not be verified.');
  const item=sub.items.data.find(planForItem);if(!item)fail('failed-precondition','This subscription is not a Money Masteries membership.');const plan=planForItem(item),expiresAt=(sub.current_period_end||item.current_period_end||0)*1000,paid=sub.latest_invoice?.status==='paid';await ensure(u);
  const m=await privateDb.runTransaction(async tx=>{const r=ref(uid),old=(await tx.get(r)).data();if(old.source==='complimentary')return old;if(old.subscriptionId&&old.subscriptionId!==sub.id&&active(old,now()))fail('failed-precondition','Another membership subscription is already active.');
   const next={...old,plan,status:sub.status==='active'&&paid&&expiresAt>now()?'active':'inactive',expiresAt,source:'stripe',customerId:customer.id,subscriptionId:sub.id,subscriptionStatus:sub.status,cancelAtPeriodEnd:!!(sub.cancel_at_period_end||sub.cancel_at),billingModel:'subscription',automationIncluded:plan==='elite'||plan==='allaccess',updatedAt:now()};
   delete next.grandfathered;if(checkoutSessionId)next.stripeCheckoutSessionId=checkoutSessionId;tx.set(r,next);return next;});await mirror(uid,m);return m;}
 /* A verified-email member whose $17/month subscription was bought before they had an account. */
 async function discover(u){if(!u.emailVerified||!u.email||!stripe)return null;const customers=await stripe.customers.list({email:u.email,limit:10});let matches=[];for(const c of customers.data){const subs=await stripe.subscriptions.list({customer:c.id,status:'active',limit:100});matches.push(...subs.data.filter(s=>s.items.data.some(planForItem)));}if(matches.length>1)fail('failed-precondition','Multiple subscriptions require administrator review.');return matches.length===1?syncStripe(u.uid,matches[0].id):null;}
 /* Redirect targets must be https on the site itself or an explicitly allowed origin. */
 function checkoutUrl(value,fallback){if(value==null||value==='')return fallback;let u;try{u=new URL(String(value));}catch{fail('invalid-argument','Checkout return address is not valid.');}const origins=new Set([new URL(appUrl).origin,'https://moneymasteries.com','https://www.moneymasteries.com',...allowedOrigins]);if(u.protocol!=='https:'||u.username||u.password||!origins.has(u.origin))fail('invalid-argument','Checkout return address must be on moneymasteries.com.');return String(value);}
 /* The member's own Stripe customer, tagged so it can never be confused with another member's. */
 async function memberCustomer(u,m){if(m.customerId){const c=await stripe.customers.retrieve(m.customerId);const emailMatch=!!(u.emailVerified&&u.email&&c.email&&c.email.toLowerCase()===u.email.toLowerCase());if(!c.deleted&&(c.metadata?.memberUid===u.uid||(!c.metadata?.memberUid&&emailMatch))){if(c.metadata?.memberUid!==u.uid||c.metadata?.platform!=='money_masteries')await stripe.customers.update(c.id,{metadata:{platform:'money_masteries',memberUid:u.uid}});return c.id;}}const c=await stripe.customers.create({email:u.email||undefined,name:u.displayName||undefined,description:'Money Masteries member',metadata:{platform:'money_masteries',memberUid:u.uid,purpose:'membership'}},{idempotencyKey:'mm_member_customer_'+crypto.createHash('sha256').update(u.uid).digest('hex')});await privateDb.runTransaction(async tx=>{const r=ref(u.uid),old=(await tx.get(r)).data();tx.set(r,{...old,customerId:c.id,updatedAt:now()});});return c.id;}
 /* $17/month subscription checkout. Usage is post-paid: billed monthly at actual use with a monthly usage minimum,
    charged to the card saved here. The member must explicitly consent; the consent version and the minimum shown are stored. */
 async function createAllAccessCheckout(uid,{usageConsent,consentVersion,usageMinimumCents,lang,successUrl,cancelUrl}={}){
  if(typeof uid!=='string'||!uid)fail('unauthenticated','Sign in to join All-Access.');const u=await auth.getUser(uid);if(!u||u.disabled)fail('unauthenticated','Sign in again to continue.');
  if(usageConsent!==true)fail('failed-precondition','Please confirm that usage is billed monthly at actual use, with a monthly usage minimum, before checkout.');
  if(consentVersion!=null&&consentVersion!==USAGE_CONSENT_VERSION)fail('failed-precondition','The usage terms changed. Refresh the page and confirm them again.');
  if(!stripe)fail('failed-precondition','All-Access checkout is awaiting billing configuration.');
  const priceId=allAccessPriceId();let price;try{price=await stripe.prices.retrieve(priceId);}catch{price=null;}
  if(!isMonthlyAllAccessPrice(price))fail('failed-precondition','All-Access checkout is awaiting billing configuration.');
  let m=await ensure(u);if(m.source==='unpaid')m=(await discover(u))||m;
  if(active(m,now()))fail('already-exists','You already have an active membership. Manage it in Billing & Usage.');
  const minimumCents=await loadMonthlyUsage().readMinimum(privateDb),language=['en','es','pt'].includes(lang)?lang:'en';
  // The member must have been shown the minimum that will actually be billed.
  if(usageMinimumCents!=null&&usageMinimumCents!==minimumCents)fail('failed-precondition','The usage minimum changed. Refresh the page and confirm the usage terms again.');
  const success=checkoutUrl(successUrl,appUrl+'/?allaccess_checkout={CHECKOUT_SESSION_ID}'),cancel=checkoutUrl(cancelUrl,appUrl+'/?allaccess_checkout=cancelled');
  const customerId=await memberCustomer(u,m);
  // No duplicate subscriptions: refuse while this customer already has a live All-Access subscription,
  // and expire any earlier unfinished All-Access checkout so two tabs cannot both subscribe.
  const live=await stripe.subscriptions.list({customer:customerId,status:'all',limit:100});
  if(live.data.some(s=>LIVE_SUB.includes(s.status)&&s.items.data.some(planForItem)))fail('already-exists','You already have an All-Access subscription. Manage it in Billing & Usage.');
  const open=await stripe.checkout.sessions.list({customer:customerId,status:'open',limit:100});
  for(const o of open.data)if(o.mode==='subscription'&&o.metadata?.platform==='money_masteries'&&o.metadata?.purpose===ALL_ACCESS_PURPOSE)await stripe.checkout.sessions.expire(o.id);
  const tags={platform:'money_masteries',purpose:ALL_ACCESS_PURPOSE,memberUid:uid,billing_model:USAGE_BILLING_MODEL,usage_consent:'true',consent_version:USAGE_CONSENT_VERSION,usage_minimum_cents:String(minimumCents)};
  const session=await stripe.checkout.sessions.create({mode:'subscription',customer:customerId,client_reference_id:uid,line_items:[{price:priceId,quantity:1}],payment_method_types:['card'],payment_method_collection:'always',
   subscription_data:{description:'Money Masteries All-Access ($17/month + usage)',metadata:{...tags,membership_tier:'allaccess'}},
   metadata:{...tags,membership_tier:'allaccess',usage_consent_at:String(now()),lang:language},success_url:success,cancel_url:cancel,
   custom_text:{submit:{message:'$17/month for full All-Access, plus usage. Usage is billed monthly at actual use, with a '+usd(minimumCents)+' monthly usage minimum, charged to this card. Cancel anytime in Billing & Usage.'}}});
  return {sessionId:session.id,url:session.url};
 }
 /* The card that paid the first invoice: the subscription default, else the paid invoice's payment, else the customer's invoice default. */
 async function subscriptionCard(sub,customerId){
  let pm=idOf(sub.default_payment_method);if(pm)return pm;
  const piCard=async v=>{if(!v)return null;const p=typeof v==='object'?v:await stripe.paymentIntents.retrieve(v).catch(()=>null);return idOf(p?.payment_method);};
  // Older API versions put payment_intent on the invoice; newer ones list it under invoice.payments (expand needed).
  let inv=sub.latest_invoice&&typeof sub.latest_invoice==='object'?sub.latest_invoice:null;const invId=idOf(sub.latest_invoice);
  if(invId&&!inv?.payment_intent&&!inv?.payments?.data)inv=(await stripe.invoices.retrieve(invId,{expand:['payments']}).catch(()=>null))||inv;
  pm=await piCard(inv?.payment_intent);if(pm)return pm;
  for(const p of inv?.payments?.data||[]){pm=await piCard(p.payment?.payment_intent);if(pm)return pm;}
  const c=await stripe.customers.retrieve(customerId).catch(()=>null);return idOf(c?.invoice_settings?.default_payment_method);
 }
 async function confirmAllAccessCheckout(uid,sessionId){
  if(!stripe)fail('failed-precondition','Membership verification is awaiting billing configuration.');const priceId=allAccessPriceId();
  if(typeof uid!=='string'||!uid)fail('unauthenticated','Sign in to confirm your membership.');if(typeof sessionId!=='string'||!/^cs_[A-Za-z0-9_]{1,250}$/.test(sessionId))fail('invalid-argument','Checkout session is not valid.');
  const u=await auth.getUser(uid);if(!u||u.disabled)fail('unauthenticated','Sign in again to continue.');
  const s=await stripe.checkout.sessions.retrieve(sessionId,{expand:['line_items.data.price.product']});
  if(!s||s.mode!=='subscription'||s.status!=='complete'||s.payment_status!=='paid'||!s.subscription)fail('failed-precondition','This checkout has not been paid yet.');
  const paidEmail=(s.customer_details?.email||s.customer_email||'').toLowerCase(),emailMatch=!!(u.emailVerified&&u.email&&paidEmail&&paidEmail===u.email.toLowerCase());
  if(s.client_reference_id?s.client_reference_id!==uid:!emailMatch)fail('permission-denied','This membership could not be matched to your account.');
  if(s.metadata?.memberUid&&s.metadata.memberUid!==uid)fail('permission-denied','This membership could not be matched to your account.');
  const items=s.line_items?.data||[];if(items.length!==1||items[0].price?.id!==priceId||!isMonthlyAllAccessPrice(items[0].price))fail('failed-precondition','This checkout is not the Money Masteries All-Access membership.');
  const customerId=idOf(s.customer),subscriptionId=idOf(s.subscription);
  await ensure(u);
  await privateDb.runTransaction(async tx=>{const claim=privateDb.doc('allAccessCheckoutClaims/'+s.id),seen=await tx.get(claim);if(seen.exists&&seen.data().uid!==uid)fail('permission-denied','This membership is already attached to another account.');if(!seen.exists)tx.create(claim,{uid,sessionId:s.id,subscriptionId,createdAt:now()});});
  // Access comes from the live subscription, never from the session: a later replay after cancellation stays inactive.
  const m=await syncStripe(uid,subscriptionId,{checkoutSessionId:s.id});
  let paymentMethodId=null,autoReloadConfigured=false,usageBillingConfigured=false;
  if(monthlyUsage&&s.metadata?.billing_model===USAGE_BILLING_MODEL&&s.metadata?.usage_consent==='true'&&customerId&&active(m,now())){
   // Post-paid usage with the monthly minimum: the subscription card pays usage too. The first period is the subscription's current period.
   const sub=await stripe.subscriptions.retrieve(subscriptionId,{expand:['default_payment_method','latest_invoice']});
   paymentMethodId=await subscriptionCard(sub,customerId);let card={};
   if(paymentMethodId){try{const pm=await stripe.paymentMethods.retrieve(paymentMethodId);card={cardBrand:pm.card?.brand,cardLast4:pm.card?.last4};}catch{}}
   const item=sub.items?.data?.[0]||{};
   await monthlyUsage.enrollFromCheckout({uid,stripeCustomerId:customerId,subscriptionId,paymentMethodId,consentVersion:s.metadata.consent_version||USAGE_CONSENT_VERSION,checkoutSessionId:s.id,periodStart:sub.current_period_start??item.current_period_start,periodEnd:sub.current_period_end??item.current_period_end,lang:s.metadata.lang,...card});
   usageBillingConfigured=true;
  }else if(autoReload&&s.metadata?.auto_reload_consent==='true'&&customerId&&active(m,now())){
   const sub=await stripe.subscriptions.retrieve(subscriptionId,{expand:['default_payment_method','latest_invoice']});
   paymentMethodId=await subscriptionCard(sub,customerId);
   if(paymentMethodId){let card={};try{const pm=await stripe.paymentMethods.retrieve(paymentMethodId);card={cardBrand:pm.card?.brand,cardLast4:pm.card?.last4};}catch{}
    await autoReload.initializeAutoReloadFromCheckout({uid,stripeCustomerId:customerId,paymentMethodId,thresholdCents:Number(s.metadata.threshold_cents)||undefined,reloadAmountCents:Number(s.metadata.reload_amount_cents)||undefined,consentVersion:s.metadata.consent_version||CONSENT_VERSION,checkoutSessionId:s.id,...card});autoReloadConfigured=true;}
  }
  const {source,billingModel,plan,expiresAt,stripeCheckoutSessionId,cancelAtPeriodEnd}=m;
  return {entitlement:{plan,status:active(m,now())?'active':'inactive',billingModel,expiresAt,source,stripeCheckoutSessionId,cancelAtPeriodEnd:!!cancelAtPeriodEnd},savedCard:{customerId,paymentMethodId},autoReloadConfigured,usageBillingConfigured};
 }
 /* Members manage the monthly membership themselves: cancel at the end of the paid month, or undo that before it ends. */
 async function ownSubscription(uid){if(typeof uid!=='string'||!uid)fail('unauthenticated','Sign in to manage your membership.');const u=await auth.getUser(uid);if(!u||u.disabled)fail('unauthenticated','Sign in again to continue.');if(!stripe)fail('failed-precondition','Membership management is awaiting billing configuration.');
  const m=(await ref(uid).get()).data();if(!m?.subscriptionId||m.source!=='stripe')fail('failed-precondition','There is no monthly membership to manage on this account.');
  const sub=await stripe.subscriptions.retrieve(m.subscriptionId);if(!sub||idOf(sub.customer)!==m.customerId||(sub.metadata?.memberUid&&sub.metadata.memberUid!==uid))fail('permission-denied','Subscription ownership could not be verified.');return {u,m,sub};}
 async function setCancelAtPeriodEnd(uid,cancel){const {sub}=await ownSubscription(uid);if(['canceled','incomplete_expired'].includes(sub.status))fail('failed-precondition','This membership has already ended.');
  if(!!sub.cancel_at_period_end!==cancel)await stripe.subscriptions.update(sub.id,{cancel_at_period_end:cancel},{idempotencyKey:'mm_allaccess_cancel_'+sub.id+'_'+(cancel?'1':'0')+'_'+crypto.randomUUID()});
  const m=await syncStripe(uid,sub.id);return membershipSummary(m);}
 const membershipSummary=m=>({plan:m?.plan||'free',status:active(m,now())?'active':'inactive',billingModel:m?.billingModel||null,currentPeriodEnd:m?.expiresAt||0,cancelAtPeriodEnd:!!m?.cancelAtPeriodEnd,canManage:!!(m?.source==='stripe'&&m?.subscriptionId),priceCents:m?.plan==='allaccess'?ALL_ACCESS_MONTHLY_CENTS:null,interval:m?.plan==='allaccess'?'month':null});
 const cancelMembership=uid=>setCancelAtPeriodEnd(uid,true),resumeMembership=uid=>setCancelAtPeriodEnd(uid,false);
 async function membershipOverview(uid){if(typeof uid!=='string'||!uid)fail('unauthenticated','Sign in to manage your membership.');let m=(await ref(uid).get()).data()||null;if(m?.source==='stripe'&&m.subscriptionId&&stripe){try{m=await syncStripe(uid,m.subscriptionId);}catch{}}return membershipSummary(m);}
 /* After a card update, renewals use the new card too: set it as the All-Access subscription's default payment method.
    Best effort and only for a subscription on the same Stripe customer; the auto-reload card is already saved either way. */
 async function syncSubscriptionCard(uid,{paymentMethodId,customerId}){try{if(!stripe||!paymentMethodId||!customerId)return false;const m=(await ref(uid).get()).data();if(!m?.subscriptionId||m.customerId!==customerId)return false;const sub=await stripe.subscriptions.retrieve(m.subscriptionId);if(!sub||idOf(sub.customer)!==customerId||['canceled','incomplete_expired'].includes(sub.status))return false;if(idOf(sub.default_payment_method)!==paymentMethodId)await stripe.subscriptions.update(sub.id,{default_payment_method:paymentMethodId});return true;}catch{return false;}}
 /* Auto-reload card update: Stripe Checkout mode=setup on the member's existing auto-reload customer.
    returnUrl is the page to come back to; it must pass the same allowed-origin rules as the All-Access checkout. */
 function cardUpdateReturn(returnUrl){const base=new URL(checkoutUrl(returnUrl,appUrl+'/?billing=usage'));base.hash='';base.searchParams.delete('card_update');const q=base.search?base.search+'&':'?',root=base.origin+base.pathname+q+'card_update=';return {successUrl:root+'{CHECKOUT_SESSION_ID}',cancelUrl:root+'cancelled'};}
 /* Members on post-paid usage update the card that pays the membership and usage; legacy prepaid accounts keep the auto-reload flow. */
 const usesMonthly=async uid=>!!monthlyUsage&&await monthlyUsage.isMember(uid);
 async function createCardUpdateCheckout(uid,{returnUrl}={}){if(typeof uid!=='string'||!uid)fail('unauthenticated','Sign in to update your card.');const u=await auth.getUser(uid);if(!u||u.disabled)fail('unauthenticated','Sign in again to continue.');try{if(await usesMonthly(uid))return await monthlyUsage.createCardUpdateSession(uid,cardUpdateReturn(returnUrl));if(!autoReload)fail('failed-precondition','Card updates are awaiting billing configuration.');return await autoReload.createCardUpdateSession(uid,cardUpdateReturn(returnUrl));}catch(e){throw asHttps(e);}}
 async function confirmCardUpdate(uid,sessionId){if(typeof uid!=='string'||!uid)fail('unauthenticated','Sign in to update your card.');const u=await auth.getUser(uid);if(!u||u.disabled)fail('unauthenticated','Sign in again to continue.');
  if(await usesMonthly(uid)){let r;try{r=await monthlyUsage.confirmCardUpdateSession(uid,sessionId);}catch(e){throw asHttps(e);}return {updated:r.updated,duplicate:r.duplicate,stale:r.stale,cardBrand:r.cardBrand||null,cardLast4:r.cardLast4||null,renewalCardUpdated:!r.stale,usagePaymentRetried:!!r.retry?.retried};}
  if(!autoReload)fail('failed-precondition','Card updates are awaiting billing configuration.');let r;try{r=await autoReload.confirmCardUpdateSession(uid,sessionId);}catch(e){throw asHttps(e);}
  const renewalCard=!r.stale&&await syncSubscriptionCard(uid,r);return {updated:r.updated,duplicate:r.duplicate,stale:r.stale,cardBrand:r.cardBrand||null,cardLast4:r.cardLast4||null,renewalCardUpdated:!!renewalCard};}
 /* Stripe events for mmBillingWebhook: the All-Access checkout, card updates and the subscription lifecycle. Others are ignored. */
 async function syncFromEvent(sub){const id=idOf(sub);if(!id)return {handled:false};let uid=typeof sub==='object'&&sub.metadata?.platform==='money_masteries'&&sub.metadata?.purpose===ALL_ACCESS_PURPOSE?sub.metadata.memberUid:null;
  if(!uid&&privateDb.collection){const snap=await privateDb.collection('memberEntitlements').where('subscriptionId','==',id).limit(2).get();if(snap.size===1)uid=snap.docs[0].id;}
  if(!uid)return {handled:false};
  try{const m=await syncStripe(uid,id);return {handled:true,uid,status:active(m,now())?'active':'inactive'};}catch(e){if(e instanceof HttpsError&&['failed-precondition','permission-denied','not-found'].includes(e.code))return {handled:true,uid,ignored:e.code};throw e;}}
 async function handleCheckoutEvent(e){const r=await handleMembershipEvent(e);
  // Post-paid usage: renewal invoices (add the closed period's usage), usage invoice outcomes, and the final period when the membership ends.
  if(monthlyUsage&&['invoice.created','invoice.paid','invoice.payment_failed','invoice.payment_action_required','customer.subscription.updated','customer.subscription.deleted'].includes(e?.type)){const u=await monthlyUsage.handleStripeEvent(e);if(u?.handled)return {...r,handled:true,usage:u};}
  return r;}
 async function handleMembershipEvent(e){const x=e?.data?.object,type=e?.type;
  if(type==='checkout.session.completed'&&x?.mode==='setup'&&x.metadata?.platform==='money_masteries'&&x.metadata?.purpose==='usage_card_update'){if(!monthlyUsage)fail('failed-precondition','Card updates are awaiting billing configuration.');const r=await monthlyUsage.handleCardUpdateEvent(e);return {handled:r.handled,updated:r.updated,duplicate:r.duplicate,stale:r.stale,renewalCardUpdated:!!r.handled&&!r.stale};}
  if(type==='checkout.session.completed'&&x?.mode==='setup'&&x.metadata?.platform==='money_masteries'&&x.metadata?.purpose==='auto_reload_card_update'){if(!autoReload)fail('failed-precondition','Card updates are awaiting billing configuration.');const uid=x.client_reference_id||x.metadata.memberUid,r=await autoReload.handleCardUpdateEvent(e);if(r.handled&&!r.stale)r.renewalCardUpdated=await syncSubscriptionCard(uid,r);return r;}
  if(type==='checkout.session.completed'&&x?.mode==='subscription'&&x.metadata?.platform==='money_masteries'&&x.metadata?.purpose===ALL_ACCESS_PURPOSE)return {handled:true,...(await confirmAllAccessCheckout(x.client_reference_id||x.metadata.memberUid,x.id))};
  if(['customer.subscription.created','customer.subscription.updated','customer.subscription.deleted'].includes(type))return syncFromEvent(x);
  if(['invoice.paid','invoice.payment_failed'].includes(type)){const sid=idOf(x?.subscription||x?.parent?.subscription_details?.subscription);if(!sid)return {handled:false};const meta=x?.parent?.subscription_details?.metadata||x?.subscription_details?.metadata;return syncFromEvent(meta?{id:sid,metadata:meta}:sid);}
  return {handled:false};}
 const handleBillingEvent=handleCheckoutEvent;
 async function getForUid(uid){const u=await auth.getUser(uid);if(u.disabled)return null;if(isAdmin(u))return {uid,plan:'elite',status:'active',source:'admin',expiresAt:now()+86400000,automationIncluded:true};return (await ref(uid).get()).data()||null;}
 async function assertNiche(r,niche){const u=await identity(r);if(isAdmin(u))return u.uid;const m=await getForUid(u.uid);if(!rights(m,now()).niches.includes(niche))fail('permission-denied','Your membership does not include this niche. Pro members must choose one niche; Elite includes all three.');return u.uid;}
 async function assertAutomation(r){const u=await identity(r);if(isAdmin(u))return u.uid;if(!rights(await getForUid(u.uid),now()).automation)fail('permission-denied','Business Automation is included with the $97 Elite membership. Usage is billed separately.');return u.uid;}
 async function state(r){const u=await identity(r);let m=await ensure(u);if(isAdmin(u))m=await getForUid(u.uid);else if(m.source==='unpaid')m=(await discover(u))||m;else if(m.source==='stripe'&&m.subscriptionId&&stripe)m=await syncStripe(u.uid,m.subscriptionId);return {...rights(m,now()),plan:m.plan,status:active(m,now())?'active':'inactive',selectedNiche:m.selectedNiche||null,requiresNicheChoice:active(m,now())&&m.plan==='pro'&&!m.selectedNiche,usageBilledSeparately:true,source:m.source,billingModel:m.billingModel||null,cancelAtPeriodEnd:!!m.cancelAtPeriodEnd,currentPeriodEnd:m.source==='stripe'?m.expiresAt||0:0};}
 async function choose(r){const u=await identity(r),niche=r.data?.niche;if(!NICHES.includes(niche))fail('invalid-argument','Choose real estate, trading or ecommerce.');const m=await privateDb.runTransaction(async tx=>{const r=ref(u.uid),s=await tx.get(r),m=s.data();if(!active(m,now())||m.plan!=='pro')fail('permission-denied','An active Pro membership is required.');if(m.selectedNiche&&m.selectedNiche!==niche)fail('failed-precondition','Your Pro niche is already selected. Contact the administrator to request a change.');const next={...m,selectedNiche:niche,updatedAt:now()};tx.set(r,next);return next;});await mirror(u.uid,m);return state(r);}
 async function adminUpdate(uid,{complimentaryPlan,disabled}){const u=await auth.getUser(uid);let m=await ensure(u);if(complimentaryPlan)m={...m,plan:complimentaryPlan,status:complimentaryPlan==='free'?'inactive':'active',source:'complimentary',expiresAt:now()+3650*86400000,automationIncluded:false};m={...m,suspended:!!disabled,updatedAt:now()};await ref(uid).set(m);await mirror(uid,m);}
 async function referrals(r){const u=await identity(r),m=await ensure(u),snap=await privateDb.collection('memberEntitlements').where('referredBy','==',m.affiliateCode).limit(500).get();const members=await Promise.all(snap.docs.map(async d=>{const v=d.data(),p=(await db.doc('users/'+d.id).get()).data()||{};return {uid:d.id,name:String(p.name||'Member').slice(0,120),plan:active(v,now())?v.plan:'free',status:active(v,now())?'active':'inactive'};}));return {members,rate:rights(await getForUid(u.uid),now()).rate};}
 async function credit(buyerUid,amount,paymentKey){if(!Number.isSafeInteger(amount)||amount<0||!paymentKey)fail('invalid-argument','A verified payment amount and identifier are required.');const buyer=(await ref(buyerUid).get()).data();if(!buyer)fail('failed-precondition','Buyer membership must be verified before crediting commission.');const code=buyer.referredBy;const sponsor=code?(await privateDb.doc('referralCodes/'+code).get()).data()?.uid:null;const m=sponsor&&sponsor!==buyerUid?await getForUid(sponsor):null,rate=rights(m,now()).rate,commission=Math.round(amount*rate),ledger=db.doc('directMembershipCommissionEvents/'+crypto.createHash('sha256').update(paymentKey).digest('hex'));return db.runTransaction(async tx=>{const seen=await tx.get(ledger);if(seen.exists)return {duplicate:true,commissionCents:seen.data().commissionCents};const sponsorRef=sponsor?db.doc('users/'+sponsor):null,s=sponsorRef?await tx.get(sponsorRef):null;tx.create(ledger,{buyerUid,sponsorUid:sponsor||null,paymentKey,amountCents:amount,rate,commissionCents:commission,createdAt:now()});if(commission&&s?.exists)tx.update(sponsorRef,{pendingPayout:(Number(s.data().pendingPayout)||0)+commission/100,totalEarned:(Number(s.data().totalEarned)||0)+commission/100});return {commissionCents:commission,rate};});}
 return {identity,isAdmin,ensure,mirror,getForUid,syncStripe,createAllAccessCheckout,confirmAllAccessCheckout,cancelMembership,resumeMembership,membershipOverview,syncSubscriptionCard,createCardUpdateCheckout,confirmCardUpdate,handleCheckoutEvent,handleBillingEvent,assertNiche,assertAutomation,state,choose,credit,adminUpdate,referrals};
}
function runtime(key=process.env.STRIPE_SECRET_KEY){const {getApp}=require('firebase-admin/app'),{getFirestore}=require('firebase-admin/firestore'),{getAuth}=require('firebase-admin/auth');const auth=getAuth(),privateDb=getFirestore(getApp(),'money-masteries-automation'),stripe=key?new (require('stripe'))(key):null;const autoReload=stripe?loadAutoReload().createAutoReload({db:privateDb,stripe,getUser:uid=>auth.getUser(uid)}):null;const monthlyUsage=stripe?loadMonthlyUsage().createMonthlyUsage({db:privateDb,stripe,getUser:uid=>auth.getUser(uid)}):null;return createService({auth,privateDb,db:getFirestore(getApp()),stripe,autoReload,monthlyUsage});}
module.exports={NICHES,PRODUCTS,OWNER,loadAutoReload,loadMonthlyUsage,CONSENT_VERSION,USAGE_CONSENT_VERSION,USAGE_BILLING_MODEL,ALL_ACCESS_MONTHLY_CENTS,ALL_ACCESS_PURPOSE,DEFAULT_ALL_ACCESS_PRODUCT_ID,DEFAULT_ALL_ACCESS_PRICE_ID,isMonthlyAllAccessPrice,planForItem,active,rights,createService,runtime};
