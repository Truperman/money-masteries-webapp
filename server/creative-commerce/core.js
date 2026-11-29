'use strict';
const {hash,fail,id,PLATFORM,NANO_CENT}=require('../usage-billing/service');
const MULTIPLIER=5;
const text=(v,max=1000)=>{if(typeof v!=='string'||v.length>max)fail('invalid-argument','Check the text and its length.');return v.trim();};
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function https(v,optional=false){if(optional&&!v)return '';let u;try{u=new URL(v);}catch{fail('invalid-argument','Use a complete HTTPS link.');}if(u.protocol!=='https:'||u.username||u.password||u.hostname==='localhost'||!u.hostname.includes('.')||/^[\d.]+$/.test(u.hostname)||u.hostname.includes(':'))fail('invalid-argument','Use a public HTTPS link.');return u.href;}
function price(usd){if(!/^(?:0|[1-9]\d{0,2})(?:\.\d{1,9})?$/.test(String(usd)))fail('failed-precondition','The provider must return a verified USD quote.');const [a,b='']=String(usd).split('.'),n=Number(a)*1e9+Number(b.padEnd(9,'0'));if(!Number.isSafeInteger(n)||n<1||n>100e9)fail('failed-precondition','This quote exceeds the supported range.');return {costNanoUsd:n,chargeNanoUsd:n*MULTIPLIER,multiplier:MULTIPLIER};}
function product(d){const name=text(d.name,160);if(!name)fail('invalid-argument','Give the product a name.');if(!Number.isSafeInteger(d.priceCents)||d.priceCents<0||d.priceCents>100000000)fail('invalid-argument','Enter a valid product price in cents.');if(!['physical','digital','service'].includes(d.type))fail('invalid-argument','Choose the product type.');return {id:d.id?id(d.id):require('node:crypto').randomUUID(),name,description:text(d.description||'',12000),priceCents:d.priceCents,type:d.type,sku:text(d.sku||'',100),checkoutUrl:https(d.checkoutUrl,true),assetIds:(Array.isArray(d.assetIds)?d.assetIds:[]).slice(0,12).map(id),status:d.status==='active'?'active':'draft'};}
function site(d){const name=text(d.name,120);if(!name)fail('invalid-argument','Give your website a name.');return {name,kind:d.kind==='ecommerce'?'ecommerce':'website',headline:text(d.headline||name,200),description:text(d.description||'',10000),contactUrl:https(d.contactUrl,true),accent:/^#[0-9a-f]{6}$/i.test(d.accent||'')?d.accent:'#d6b36c',heroAssetId:d.heroAssetId?id(d.heroAssetId):null};}
function shopifyCsv(products,assets,name){const cell=v=>'"'+String(v??'').replace(/^([=+@\t\r-])/,"'$1").replace(/"/g,'""')+'"';const headers=['Handle','Title','Body (HTML)','Vendor','Type','Tags','Published','Option1 Name','Option1 Value','Variant SKU','Variant Price','Variant Requires Shipping','Variant Taxable','Image Src','Image Position','Status'];const rows=[headers];for(const p of products){const images=p.assetIds.map(key=>assets.find(a=>a.id===key)).filter(a=>a?.kind==='image');const handle='mm-'+p.id.toLowerCase().replace(/[^a-z0-9-]/g,'-');rows.push([handle,p.name,'<p>'+esc(p.description).replace(/\n/g,'<br>')+'</p>',name,p.type,'Money Masteries export','FALSE','Title','Default Title',p.sku||(p.id),(p.priceCents/100).toFixed(2),p.type==='physical'?'TRUE':'FALSE','TRUE',images[0]?.url||'',images.length?1:'','draft']);for(let i=1;i<images.length;i++)rows.push([handle,'','','','','','','','','','','','',images[i].url,i+1,'']);}return '\uFEFF'+rows.map(r=>r.map(cell).join(',')).join('\r\n');}
function createOperations({db,billing,now=Date.now}){
 const ref=(uid,key)=>db.doc('creativeOperations/'+hash(uid+':'+id(key)));
 async function reserve(uid,key,payload,quote,{dailyProviderCapCents,memberRunwayDayCapCents=1000,jobRef,initialJob}={}){await billing.assert(uid);const fingerprint=hash(JSON.stringify(payload)),op=ref(uid,key);const day=new Date(now()).toISOString().slice(0,10),capped=payload.provider==='runway',globalCap=capped?db.doc('creativeProviderSpending/runway_'+day):null,memberCap=capped?db.doc('creativeProviderSpending/runway_'+day+'_'+hash(uid)):null;return db.runTransaction(async tx=>{const [s,a,g,m]=await Promise.all([tx.get(op),tx.get(billing.account(uid)),globalCap?tx.get(globalCap):null,memberCap?tx.get(memberCap):null]);if(s.exists){if(s.data().uid!==uid||s.data().fingerprint!==fingerprint)fail('failed-precondition','This request changed.');return {duplicate:true,operation:s.data(),ref:op};}const b=a.data();if(b?.uid!==uid||b.platform!==PLATFORM||b.status!=='active'||(b.accruedNanoUsd||0)-(b.paidCents||0)*NANO_CENT+(b.heldNanoUsd||0)+quote.chargeNanoUsd>b.limitCents*NANO_CENT)fail('resource-exhausted','Your Money Masteries usage limit cannot cover this request.');if(capped){if(b.runwayOpenOperation)fail('failed-precondition','Check the existing Seedance order before placing another.');const costCents=quote.costNanoUsd/NANO_CENT,globalUsed=g.data()?.reservedCents||0,memberUsed=m.data()?.reservedCents||0;if(!Number.isSafeInteger(costCents)||!Number.isSafeInteger(dailyProviderCapCents)||globalUsed+costCents>dailyProviderCapCents||memberUsed+costCents>memberRunwayDayCapCents)fail('resource-exhausted','The Seedance daily generation limit has been reached.');tx.set(globalCap,{reservedCents:globalUsed+costCents,day},{merge:true});tx.set(memberCap,{reservedCents:memberUsed+costCents,day},{merge:true});}const operation={uid,platform:PLATFORM,key,fingerprint,payload,...quote,state:'submitting',heldNanoUsd:quote.chargeNanoUsd,createdAt:now(),dueAt:now()+120000,...(['higgsfield','runway'].includes(payload.provider)?{reconcileDueAt:now()+120000}:{})};tx.create(op,operation);if(jobRef)tx.create(jobRef,{...initialJob,operationId:op.id});tx.set(billing.account(uid),{heldNanoUsd:(b.heldNanoUsd||0)+quote.chargeNanoUsd,...(capped?{runwayOpenOperation:op.id}:{})},{merge:true});return {duplicate:false,operation,ref:op};});}
 async function finish(op,state,receipt,publish){const s=(await op.get()).data();if(!s)fail('not-found','Request not found.');if(receipt)await billing.record(s.uid,{platform:PLATFORM,provider:s.payload.provider,service:s.payload.service,receiptId:id(receipt),costNanoUsd:s.costNanoUsd,chargeNanoUsd:s.chargeNanoUsd,rateVersion:s.rateVersion,quantity:1,unit:'approved request'});await db.runTransaction(async tx=>{const [v,a]=await Promise.all([tx.get(op),tx.get(billing.account(s.uid))]);if(v.data().holdReleased)return;publish?.(tx);tx.update(op,{state,reconcileDueAt:Number.MAX_SAFE_INTEGER,holdReleased:true,billingState:receipt?'charged':'released',finishedAt:now()});tx.set(billing.account(s.uid),{heldNanoUsd:Math.max(0,(a.data().heldNanoUsd||0)-s.heldNanoUsd),...(s.payload.provider==='runway'&&a.data().runwayOpenOperation===op.id?{runwayOpenOperation:null}:{})},{merge:true});});}
 // Complete a Runway job, its delivery record, the receipt claim, and the hold release atomically.
 async function finishRunway(op,uid,leaseId,providerId,state,actualCostNanoUsd,publish){
  return db.runTransaction(async tx=>{
   const account=billing.account(uid),[operation,balance]=await Promise.all([tx.get(op),tx.get(account)]);
   const current=operation.data(),a=balance.data();
   if(current?.uid!==uid||current?.payload?.provider!=='runway'||current.providerId!==providerId)
    fail('failed-precondition','The Seedance order identity could not be verified.');
   if(current.holdReleased||current.state==='needs_review'||current.leaseId!==leaseId)return false;
   const maximum=current.chargeNanoUsd, multiplier=current.multiplier, accrue=state==='completed';
   const actualCharge=accrue?actualCostNanoUsd*multiplier:0;
   if(multiplier!==MULTIPLIER||!Number.isSafeInteger(current.costNanoUsd)||current.costNanoUsd<=0||
      !Number.isSafeInteger(maximum)||maximum!==current.costNanoUsd*multiplier||current.heldNanoUsd!==maximum||
      !Number.isSafeInteger(actualCostNanoUsd)||actualCostNanoUsd<0||actualCostNanoUsd>current.costNanoUsd||
      !Number.isSafeInteger(actualCharge)||actualCharge>maximum||
      a?.uid!==uid||a?.platform!==PLATFORM||a.runwayOpenOperation!==op.id||
      !Number.isSafeInteger(a.heldNanoUsd)||a.heldNanoUsd<maximum)
    fail('failed-precondition','The Seedance settlement does not match its reservation.');
   // Claim the task even for a zero-dollar/refunded/unsuccessful result. Stripe only meters positive accrued usage.
   const record=await billing.stageRecord(tx,uid,{platform:PLATFORM,provider:'runway',service:current.payload.service,
    receiptId:providerId,costNanoUsd:actualCostNanoUsd,chargeNanoUsd:actualCharge,rateVersion:current.rateVersion,
    quantity:1,unit:'approved request',model:'seedance2_5'});
   const billingState=actualCharge>0?'charged':accrue?'no_charge':'released';
   if(record().duplicate)fail('failed-precondition','The Runway task already belongs to a settled order.');
   publish(tx,{billingState,actualCharge});
   tx.update(op,{state,reconcileDueAt:Number.MAX_SAFE_INTEGER,holdReleased:true,billingState,finishedAt:now(),
    actualCostNanoUsd,actualChargeNanoUsd:actualCharge});
   tx.set(account,{heldNanoUsd:a.heldNanoUsd-maximum,runwayOpenOperation:null},{merge:true});
   return true;
  });
 }
 return {ref,reserve,finish,finishRunway};
}
module.exports={MULTIPLIER,text,esc,https,price,product,site,shopifyCsv,createOperations};
