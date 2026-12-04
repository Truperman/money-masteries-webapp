'use strict';
const crypto=require('node:crypto');
const {hash,id,fail}=require('../usage-billing/service');
const {text,https,price,createOperations,MULTIPLIER}=require('./core');
const {KIND:RUNWAY_KIND,TERMS_VERSION:RUNWAY_TERMS,makeQuote:runwayQuote,terminalCost:runwayTerminalCost,createRunway}=require('./runway');
const MODELS={image:{endpoint:'higgsfield-ai/soul/v2/standard',input:p=>({prompt:p})},video:{endpoint:'bytedance/seedance-2.5/text-to-video',input:p=>({prompt:p,resolution:'720p',duration:5,aspect_ratio:'16:9',generate_audio:false})}};
function estimate(r,endpoint,input){if(r.usd!==undefined)return price(r.usd);const m=r.type==='description'&&endpoint==='bytedance/seedance-2.5/text-to-video'&&/^Standard self-serve rates in USD per video second: 480p: \$(0\.\d{1,9}); 720p: \$(0\.\d{1,9}); 1080p: \$(0\.\d{1,9})\. Total price = selected rate × output duration in seconds\.$/.exec(r.pricing_description||'');if(!m||input.resolution!=='720p'||input.duration!==5)fail('failed-precondition','The video provider price needs verification.');const per=price(m[2]),costNanoUsd=per.costNanoUsd*5;return {costNanoUsd,chargeNanoUsd:costNanoUsd*MULTIPLIER,multiplier:MULTIPLIER};}
function createStudio({db,billing,config,fetchImpl=fetch,saveBytes,readBytes,now=Date.now}){
 const collection=(uid,name)=>db.collection('creativeMembers').doc(uid).collection(name),ops=createOperations({db,billing,now}),runway=createRunway({config,fetchImpl});
 const ready=()=>config.higgsfield?.approved===true&&config.higgsfield?.pricingApproved===true&&/^[^:\s]+:[^:\s]+$/.test(config.higgsfield?.credentials||'');
 async function hf(path,method='GET',body){if(!config.higgsfield?.credentials)fail('failed-precondition','Higgsfield setup is pending.');let r;try{r=await fetchImpl('https://api.higgsfield.ai/'+path,{method,headers:{Authorization:'Key '+config.higgsfield.credentials,'Content-Type':'application/json'},...(body?{body:JSON.stringify(body)}:{}),signal:AbortSignal.timeout(25000)});}catch{fail('unavailable','Provider acceptance is uncertain. Check this saved job before trying again.');}if(!r.ok)throw Object.assign(Error('The generation provider could not complete the request.'),{code:'unavailable',knownRejected:[400,401,403,404,422,429].includes(r.status)});return r.json();}
 async function list(uid,name){const s=await collection(uid,name).orderBy('updatedAt','desc').limit(name==='products'?500:500).get();return s.docs.map(d=>({id:d.id,...d.data()}));}
 async function status(uid){return {ready:ready(),runwayReady:Boolean(runway.ready()),approvalPending:config.higgsfield?.approved!==true,pricingPending:config.higgsfield?.pricingApproved!==true,multiplier:MULTIPLIER,platform:'money_masteries',billing:await billing.status(uid),assets:await list(uid,'assets'),jobs:await list(uid,'jobs'),campaigns:await list(uid,'campaigns'),socialReady:config.zernio?.enabled===true&&config.zernio?.recurringBillingVerified===true&&!!config.zernio?.key,shopifyReady:!!config.shopify?.clientId&&config.shopify?.publicDistributionApproved===true,affiliateReady:config.shopify?.affiliateApproved===true&&!!config.shopify?.affiliateUrl};}
 async function owned(uid,key,name='assets'){const r=collection(uid,name).doc(id(key)),v=(await r.get()).data();if(!v||v.uid!==uid)fail('not-found','This saved item is not in your account.');return {id:r.id,...v};}
 async function quote(uid,d){if(d.kind===RUNWAY_KIND)return quoteRunway(uid,d);if(!ready())fail('failed-precondition','Higgsfield approval and final pricing for Money Masteries are pending. No generation has been purchased.');await billing.assert(uid);const model=Object.hasOwn(MODELS,d.kind)?MODELS[d.kind]:null;if(!model)fail('invalid-argument','Choose an image or video.');const prompt=text(d.prompt,3000);if(!prompt)fail('invalid-argument','Describe the creative you want.');const input=model.input(prompt),r=await hf('estimate/'+model.endpoint,'POST',input),pricing=estimate(r,model.endpoint,input),q={...pricing,uid,kind:d.kind,purpose:['ad','product','social'].includes(d.purpose)?d.purpose:'social',prompt,input,endpoint:model.endpoint,expiresAt:now()+600000,rateVersion:'higgsfield-fixed-quote-5x-20261125',updatedAt:now()};const ref=collection(uid,'quotes').doc();await ref.create(q);return {quote:{id:ref.id,kind:q.kind,prompt:q.prompt,...pricing,expiresAt:q.expiresAt}};}
 async function generate(uid,d){if(d.confirm!==true)fail('failed-precondition','Approve the displayed price first.');const q=await owned(uid,d.quoteId,'quotes');if(q.provider==='runway')return generateRunway(uid,d,q);if(!ready())fail('failed-precondition','Generation is locked pending commercial approval.');if(q.expiresAt<now())fail('failed-precondition','This quote expired. Request a fresh price.');const key='generation_'+q.id,job=collection(uid,'jobs').doc(key),prior=(await job.get()).data();if(prior)return {jobId:key,state:prior.state};const fresh=estimate(await hf('estimate/'+q.endpoint,'POST',q.input),q.endpoint,q.input);if(fresh.costNanoUsd!==q.costNanoUsd)fail('failed-precondition','The provider price changed. Review a fresh quote.');const r=await ops.reserve(uid,key,{provider:'higgsfield',service:'creative_generation',quoteId:q.id},{costNanoUsd:q.costNanoUsd,chargeNanoUsd:q.chargeNanoUsd,multiplier:MULTIPLIER,rateVersion:q.rateVersion});if(r.duplicate)return {jobId:key,state:r.operation.state};await job.set({uid,kind:q.kind,purpose:q.purpose,title:q.prompt.slice(0,120),quoteId:q.id,operationId:r.ref.id,state:'submitting',chargeNanoUsd:q.chargeNanoUsd,billingState:'held',updatedAt:now()});try{const result=await hf(q.endpoint,'POST',q.input);if(!/^[a-f0-9-]{36}$/i.test(result.request_id||''))fail('unavailable','The generation outcome requires review.');await r.ref.update({providerId:result.request_id,state:'queued',dueAt:now()+15000,reconcileDueAt:now()+15000});await job.update({providerId:result.request_id,state:'queued',updatedAt:now()});return {jobId:key,state:'queued'};}catch(e){if(e.knownRejected)await ops.finish(r.ref,'failed');else await r.ref.update({state:'needs_review',reconcileDueAt:Number.MAX_SAFE_INTEGER});await job.update({state:e.knownRejected?'failed':'needs_review',billingState:e.knownRejected?'released':'held_for_review',updatedAt:now()});throw e;}}
 async function poll(uid,d){const j=await owned(uid,d.jobId,'jobs');if(j.provider==='runway')return pollRunway(uid,j);if(['completed','failed','nsfw','canceled','needs_review'].includes(j.state))return {job:j};const op=db.doc('creativeOperations/'+j.operationId),v=(await op.get()).data();if(v.uid!==uid||!v.providerId)fail('failed-precondition','This submission needs review.');const r=await hf('requests/'+encodeURIComponent(v.providerId)+'/status');if(r.request_id!==v.providerId||!['queued','in_progress','completed','failed','nsfw','canceled'].includes(r.status))fail('failed-precondition','The provider job identity could not be verified.');if(r.status==='completed'){const out=j.kind==='image'?r.images?.[0]?.url:r.video?.url;if(!out)fail('unavailable','The completed request has no media.');const url=https(out),assetId='generated_'+j.id;await ops.finish(op,'completed',v.providerId);await collection(uid,'assets').doc(assetId).set({uid,title:j.title,kind:j.kind,purpose:j.purpose,url,source:'higgsfield',temporary:true,library:true,jobId:j.id,updatedAt:now()},{merge:true});await collection(uid,'jobs').doc(j.id).update({state:'completed',billingState:'charged',assetId,updatedAt:now()});return {job:{...j,state:'completed',assetId}};}
 if(['failed','nsfw','canceled'].includes(r.status)){await ops.finish(op,r.status);await collection(uid,'jobs').doc(j.id).update({state:r.status,billingState:'released',updatedAt:now()});}else{await op.update({state:r.status,dueAt:now()+30000,reconcileDueAt:now()+30000});await collection(uid,'jobs').doc(j.id).update({state:r.status,updatedAt:now()});}return {job:{...j,state:r.status}};}
 async function quoteRunway(uid,d){
  if(!runway.ready())fail('failed-precondition','Seedance video ordering is locked pending Runway commercial and pricing verification.');
  await billing.assert(uid);
  const pricing=runwayQuote(d),at=now(),ref=collection(uid,'quotes').doc();
  const q={...pricing,uid,provider:'runway',kind:'video',purpose:['ad','product','social'].includes(d.purpose)?d.purpose:'social',
   termsVersion:RUNWAY_TERMS,expiresAt:at+600000,updatedAt:at};
  await ref.create(q);
  return {quote:{id:ref.id,kind:q.kind,label:'Seedance 2.5 · 5 seconds · 1080p',provider:q.provider,
   costNanoUsd:q.costNanoUsd,chargeNanoUsd:q.chargeNanoUsd,multiplier:q.multiplier,termsVersion:q.termsVersion,
   termsUrl:runway.memberTermsUrl(),expiresAt:q.expiresAt}};
 }
 async function generateRunway(uid,d,q){
  const key='generation_'+q.id,job=collection(uid,'jobs').doc(key),prior=(await job.get()).data();
  if(prior)return {jobId:key,state:prior.state};
  if(!runway.ready())fail('failed-precondition','Seedance video ordering is not enabled.');
  if(d.runwayTermsVersion!==RUNWAY_TERMS||q.termsVersion!==RUNWAY_TERMS)
   fail('failed-precondition','Accept the Seedance usage terms before ordering.');
  if(q.expiresAt<now())fail('failed-precondition','This quote expired. Request a fresh price.');
  const fresh=runwayQuote({prompt:q.prompt});
  if(q.costNanoUsd!==fresh.costNanoUsd||q.chargeNanoUsd!==fresh.chargeNanoUsd||q.rateVersion!==fresh.rateVersion||
   JSON.stringify(q.input)!==JSON.stringify(fresh.input))
   fail('failed-precondition','The order or price changed. Review a fresh quote.');
  const initialJob={uid,kind:'video',provider:'runway',purpose:q.purpose,title:q.prompt.slice(0,120),quoteId:q.id,
   state:'submitting',chargeNanoUsd:q.chargeNanoUsd,billingState:'held',updatedAt:now()};
  const r=await ops.reserve(uid,key,{provider:'runway',service:'creative_generation',quoteId:q.id,termsVersion:RUNWAY_TERMS},
   {costNanoUsd:q.costNanoUsd,chargeNanoUsd:q.chargeNanoUsd,multiplier:MULTIPLIER,rateVersion:q.rateVersion},
   {dailyProviderCapCents:config.runway.dailyProviderCapCents,jobRef:job,initialJob});
  if(r.duplicate)return {jobId:key,state:r.operation.state};
  let providerId;
  try{providerId=await runway.submit(q);}catch(e){
   if(e.knownRejected)await ops.finish(r.ref,'failed',null,tx=>tx.update(job,{state:'failed',billingState:'released',updatedAt:now()}));
   else await db.runTransaction(async tx=>{tx.update(r.ref,{state:'needs_review',reconcileDueAt:Number.MAX_SAFE_INTEGER});
    tx.update(job,{state:'needs_review',billingState:'held_for_review',updatedAt:now()});});
   throw e;
  }
  try{
   await db.runTransaction(async tx=>{
    const dueAt=now()+15000;
    tx.update(r.ref,{providerId,state:'queued',dueAt,reconcileDueAt:dueAt});
    tx.update(job,{providerId,state:'queued',updatedAt:now()});
   });
  }catch{
   // Recover the accepted task without sending another generation request.
   await r.ref.update({providerId,dueAt:now()+15000,reconcileDueAt:now()+15000});
   fail('unavailable','This submitted order is saved. Check its status before trying again.');
  }
  return {jobId:key,state:'queued'};
 }
 async function pollRunway(uid,j){
  if(['completed','failed','nsfw','canceled','needs_review'].includes(j.state))return {job:j};
  const ref=db.doc('creativeOperations/'+j.operationId),job=collection(uid,'jobs').doc(j.id);
  const v=await db.runTransaction(async tx=>{
   const [snap,jobSnap]=await Promise.all([tx.get(ref),tx.get(job)]);
   const op=snap.data(),latest=jobSnap.data();
   if(op?.uid!==uid||op?.payload?.provider!=='runway'||latest?.uid!==uid)fail('failed-precondition','The Seedance order identity could not be verified.');
   if(op.holdReleased||op.state==='needs_review'||!op.providerId||op.dueAt>now())return null;
   if(now()-op.createdAt>=24*60*60*1000){
    tx.update(ref,{state:'needs_review',reconcileDueAt:Number.MAX_SAFE_INTEGER});
    tx.update(job,{state:'needs_review',billingState:'held_for_review',updatedAt:now()});return null;
   }
   const leaseUntil=now()+120000,leaseId=crypto.randomUUID();
   tx.update(ref,{dueAt:leaseUntil,reconcileDueAt:leaseUntil,leaseId});
   return {...op,leaseId};
  });
  if(!v)return {job:await owned(uid,j.id,'jobs')};
  async function holdForReview(reason){
   await db.runTransaction(async tx=>{
    const op=(await tx.get(ref)).data();
    if(op.holdReleased||op.state==='needs_review'||op.leaseId!==v.leaseId)return;
    tx.update(ref,{state:'needs_review',reviewReason:reason,reconcileDueAt:Number.MAX_SAFE_INTEGER});
    tx.update(job,{state:'needs_review',billingState:'held_for_review',updatedAt:now()});
   });
   return {job:await owned(uid,j.id,'jobs')};
  }
  async function settle(state,cost,publish){
   try{await ops.finishRunway(ref,uid,v.leaseId,v.providerId,state,cost,publish);}
   catch(e){if(['failed-precondition','permission-denied'].includes(e.code))return holdForReview('settlement_mismatch');throw e;}
  }
  const result=await runway.poll(v.providerId);
  if(result.reason)return holdForReview(result.reason);
  const terminal=['completed','failed','canceled'].includes(result.state)?runwayTerminalCost(result,v.costNanoUsd):null;
  if(terminal?.reason)return holdForReview(terminal.reason);
  if(result.state==='completed'){
   const assetId='generated_'+j.id,assetRef=collection(uid,'assets').doc(assetId);
   const source=runway.outputUrl(result.output);
   const media=await fetchImpl(source,{redirect:'error',signal:AbortSignal.timeout(60000)});
   if(!media.ok||!media.body||(media.headers.get('content-type')||'').split(';')[0]!=='video/mp4')
    fail('unavailable','The Seedance video could not be saved for delivery.');
   const reader=media.body.getReader(),parts=[];let size=0;
   try{for(;;){
    const part=await reader.read();if(part.done)break;
    size+=part.value.length;
    if(size>35*1024*1024)fail('resource-exhausted','The Seedance file exceeds the delivery size limit.');
    parts.push(Buffer.from(part.value));
   }}finally{await reader.cancel().catch(()=>{});}
   const bytes=Buffer.concat(parts);
   if(bytes.length<16||bytes.toString('ascii',4,8)!=='ftyp')fail('unavailable','The Seedance output is not a verified MP4.');
   const saved=await saveBytes(uid,assetId,bytes,'video/mp4');
   await settle('completed',terminal.costNanoUsd,(tx,{billingState,actualCharge})=>{
    tx.set(assetRef,{uid,title:j.title,kind:'video',purpose:j.purpose,url:saved.url,path:saved.path,
     source:'runway',temporary:false,library:true,jobId:j.id,updatedAt:now()},{merge:true});
    tx.update(job,{state:'completed',billingState,chargeNanoUsd:actualCharge,assetId,updatedAt:now()});
   });
  }else if(['failed','canceled'].includes(result.state)){
   await settle(result.state,terminal.costNanoUsd,(tx,{billingState,actualCharge})=>tx.update(job,{state:result.state,billingState,chargeNanoUsd:actualCharge,updatedAt:now()}));
  }else{
   const dueAt=now()+30000;
   await db.runTransaction(async tx=>{
    const op=(await tx.get(ref)).data();
    if(op.holdReleased||op.state==='needs_review'||op.leaseId!==v.leaseId)return;
    tx.update(ref,{state:result.state,dueAt,reconcileDueAt:dueAt});
    tx.update(job,{state:result.state,updatedAt:now()});
   });
  }
  return {job:await owned(uid,j.id,'jobs')};
 }
 async function upload(uid,d){id(d.requestId);const kind=d.mime?.startsWith('image/')?'image':'video';if(!['image/png','image/jpeg','image/webp','video/mp4','video/webm'].includes(d.mime)||typeof d.base64!=='string'||d.base64.length>8400000||!/^[a-zA-Z0-9+/]*={0,2}$/.test(d.base64))fail('invalid-argument','Upload PNG, JPEG, WebP, MP4 or WebM under 6 MB.');const bytes=Buffer.from(d.base64,'base64');if(!bytes.length||bytes.length>6*1024*1024)fail('invalid-argument','Use a file under 6 MB.');const b=bytes.subarray(0,16);const valid=d.mime==='image/png'?b.toString('hex').startsWith('89504e470d0a1a0a'):d.mime==='image/jpeg'?b[0]===255&&b[1]===216:d.mime==='image/webp'?b.toString('ascii',0,4)==='RIFF'&&b.toString('ascii',8,12)==='WEBP':d.mime==='video/mp4'?b.toString('ascii',4,8)==='ftyp':b.toString('hex').startsWith('1a45dfa3');if(!valid)fail('invalid-argument','The file contents do not match its format.');const key='upload_'+hash(uid+':'+d.requestId),ref=collection(uid,'assets').doc(key),old=(await ref.get()).data(),fingerprint=hash(bytes);if(old){if(old.fingerprint!==fingerprint)fail('failed-precondition','This upload changed.');return {asset:{id:key,...old}};}const stored=await saveBytes(uid,key,bytes,d.mime);const asset={uid,title:text(d.title||'Uploaded creative',160),kind,url:stored.url,path:stored.path,fingerprint,source:'upload',temporary:false,library:true,updatedAt:now()};await ref.set(asset);return {asset:{id:key,...asset}};}
 async function retain(uid,d){const a=await owned(uid,d.assetId);if(!a.temporary)return {asset:a};if(a.source!=='higgsfield')fail('permission-denied','Only verified provider output may be retained.');const u=new URL(https(a.url)),hosts=config.higgsfield?.outputHosts||[];if(!hosts.includes(u.hostname))fail('failed-precondition','This provider storage host awaits verification. Download the original and upload it to your library to keep a permanent copy.');const response=await fetchImpl(u.href,{redirect:'error',signal:AbortSignal.timeout(60000)});const mime=(response.headers.get('content-type')||'').split(';')[0];if(!response.ok||!['image/png','image/jpeg','image/webp','video/mp4','video/webm'].includes(mime))fail('unavailable','The provider output could not be saved.');const parts=[];let size=0;const reader=response.body.getReader();try{for(;;){const part=await reader.read();if(part.done)break;size+=part.value.length;if(size>100*1024*1024)fail('resource-exhausted','This provider file exceeds 100 MB. Download a copy directly.');parts.push(Buffer.from(part.value));}}finally{await reader.cancel().catch(()=>{});}const saved=await saveBytes(uid,a.id,Buffer.concat(parts),mime);await collection(uid,'assets').doc(a.id).update({url:saved.url,path:saved.path,temporary:false,updatedAt:now()});return {asset:{...a,url:saved.url,path:saved.path,temporary:false}};}
 async function campaign(uid,d){const asset=await owned(uid,d.assetId),key=d.id?id(d.id):crypto.randomUUID(),ref=collection(uid,'campaigns').doc(key);if(d.id)await owned(uid,key,'campaigns');const data={uid,title:text(d.title||asset.title,160),content:text(d.content||'',5000),assetId:asset.id,state:'draft',updatedAt:now()};await ref.set(data,{merge:true});return {campaign:{id:key,...data}};}
 async function label(uid,d){const a=await owned(uid,d.assetId);await collection(uid,'assets').doc(a.id).update({title:text(d.title,160),library:true,updatedAt:now()});return {saved:true};}
 async function reconcile(){const rows=await db.collection('creativeOperations').where('reconcileDueAt','<=',now()).orderBy('reconcileDueAt').limit(20).get();for(const row of rows.docs){const op=row.data();if(!['higgsfield','runway'].includes(op.payload?.provider))continue;try{if(op.state==='submitting'&&!op.providerId){const job=collection(op.uid,'jobs').doc(op.key);await db.runTransaction(async tx=>{const [current,latest]=await Promise.all([tx.get(row.ref),tx.get(job)]);const fresh=current.data();if(fresh.providerId||fresh.state!=='submitting'||fresh.dueAt>now())return;tx.update(row.ref,{state:'needs_review',reconcileDueAt:Number.MAX_SAFE_INTEGER});if(latest.exists)tx.update(job,{state:'needs_review',billingState:'held_for_review',updatedAt:now()});});continue;}await poll(op.uid,{jobId:op.key});}catch{await db.runTransaction(async tx=>{const fresh=(await tx.get(row.ref)).data();if(!fresh.holdReleased&&fresh.state!=='needs_review')tx.update(row.ref,{reconcileDueAt:now()+120000});});}}}

 return {status,quote,generate,poll,upload,retain,campaign,label,owned,list,collection,reconcile,ops};
}
module.exports={createStudio,MODELS,estimate};
