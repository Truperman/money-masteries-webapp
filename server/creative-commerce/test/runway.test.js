'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {memory}=require('./fixture');
const {createService,PLATFORM,TERMS}=require('../../usage-billing/service');
const {createStudio}=require('../studio');
const {KIND,TERMS_VERSION,PRICE_VERSION}=require('../runway');

function setup(){
 const {db}=memory();let time=Date.parse('2026-11-28T22:00:00Z');
 const now=()=>time,events=[],taskId='b83af88b-d710-4caf-af87-13b323183d3b';
 let providerState='SUCCEEDED',submitFailure=null,resultId=taskId,credits=340,resultHost='memory-fixture.cloudfront.net',saveFail=false;
 const config={runway:{enabled:false,paidMemberUseApproved:true,key:'private-fixture-provider-token',memberTermsUrl:'https://www.moneymasteries.com/seedance-terms',
  termsVersion:TERMS_VERSION,priceVersion:PRICE_VERSION,verifiedCostCents:340,dailyProviderCapCents:680,outputHosts:[resultHost]}};
 const stripe={customers:{retrieve:async key=>({id:key,metadata:{platform:PLATFORM,memberUid:key.slice(4),purpose:'usage_v2'}})},
  subscriptions:{retrieve:async key=>({id:key,customer:'cus_'+key.slice(4),status:'active',
   metadata:{platform:PLATFORM,memberUid:key.slice(4)},items:{data:[{price:{id:'price_usage'}}]}})}};
 const billing=createService({db,stripe,priceId:'price_usage',now});
 const studio=createStudio({db,billing,config,now,fetchImpl:async (url,opts)=>{
  events.push({url,opts});
  if(url==='https://api.dev.runwayml.com/v1/text_to_video'){
   if(submitFailure==='timeout')throw Error('unknown acceptance');
   if(submitFailure)return new Response('{}',{status:submitFailure});
   return Response.json({id:taskId});
  }
  if(url==='https://api.dev.runwayml.com/v1/tasks/'+taskId)
   return Response.json({id:resultId,status:providerState,estimatedCost:{credits:340},...(credits===undefined?{}:{cost:{credits}}),output:['https://'+resultHost+'/fixture.mp4']});
  if(url==='https://memory-fixture.cloudfront.net/fixture.mp4')
   return new Response(Buffer.from('0000ftypisom0000'),{headers:{'content-type':'video/mp4'}});
  throw Error('unexpected request');
 },saveBytes:async(uid,id)=>{
  if(saveFail)throw Error('storage unavailable');
  return {path:uid+'/'+id,url:'https://storage.example.test/'+uid+'/'+id};
 }});
 async function fund(uid,limitCents=10000){
  await billing.account(uid).set({uid,platform:PLATFORM,status:'active',termsVersion:TERMS,customerId:'cus_'+uid,
   subscriptionId:'sub_'+uid,limitCents,accruedNanoUsd:0,heldNanoUsd:0,paidCents:0,verifiedAt:time});
 }
 async function quote(uid='alice',more={}){return (await studio.quote(uid,{kind:KIND,prompt:'An oak desk in daylight.',...more})).quote;}
 async function order(uid,q,more={}){return studio.generate(uid,{quoteId:q.id,confirm:true,runwayTermsVersion:TERMS_VERSION,...more});}
 return {config,db,studio,billing,events,fund,quote,order,taskId,move:ms=>time+=ms,state:v=>providerState=v,
  failure:v=>submitFailure=v,credits:v=>credits=v,resultId:v=>resultId=v,resultHost:v=>resultHost=v,saveFail:v=>saveFail=v,
  get submissions(){return events.filter(e=>e.opts.method==='POST').length;}};
}
test('Seedance gate and exact raw vs member prices cannot be overridden by client',async()=>{
 const f=setup();await f.fund('alice');
 assert.equal((await f.studio.status('alice')).runwayReady,false);
 await assert.rejects(f.quote(),{code:'failed-precondition'});
 f.config.runway.enabled=true;
 f.config.runway.verifiedCostCents=1;
 await assert.rejects(f.quote(),{code:'failed-precondition'});
 f.config.runway.verifiedCostCents=340;
 assert.equal((await f.studio.status('alice')).ready,false);
 assert.equal((await f.studio.status('alice')).runwayReady,true);
 await assert.rejects(f.quote('alice',{referenceVideo:'https://example.test/video.mp4'}),{code:'invalid-argument'});
 const q=await f.quote('alice',{costNanoUsd:1,chargeNanoUsd:1,duration:30,multiplier:1});
 assert.equal(q.costNanoUsd,3400000000);assert.equal(q.chargeNanoUsd,17000000000);
 await assert.rejects(f.order('alice',q,{runwayTermsVersion:null}),{code:'failed-precondition'});
 await assert.rejects(f.order('alice',q,{confirm:false}),{code:'failed-precondition'});
 assert.equal(f.submissions,0);
});
test('member-confirmed quote submits one exact Runway request, saves video and settles once',async()=>{
 const f=setup();await f.fund('alice');await f.fund('bob');f.config.runway.enabled=true;
 const q=await f.quote();
 await assert.rejects(f.order('bob',q),{code:'not-found'});
 const order=await f.order('alice',q);assert.equal(order.state,'queued');
 await Promise.all([f.order('alice',q),f.order('alice',q)]);
 const {url,opts}=f.events[0];assert.match(url,/\/v1\/text_to_video$/);
 assert.deepEqual(JSON.parse(opts.body),{model:'seedance2_5',promptText:'An oak desk in daylight.',ratio:'1920:1080',duration:5});
 assert.equal(opts.headers['X-Runway-Version'],'2024-11-06');assert.equal(opts.headers['X-Runway-Tags'],'app:money-masteries');
 await assert.rejects(f.studio.poll('bob',{jobId:order.jobId}),{code:'not-found'});
 assert.equal((await f.billing.status('alice')).heldNanoUsd,17000000000);
 await f.studio.poll('alice',{jobId:order.jobId});assert.equal(f.events.length,1);
 f.move(16000);
 await Promise.all([f.studio.poll('alice',{jobId:order.jobId}),f.studio.poll('alice',{jobId:order.jobId}),f.studio.reconcile()]);
 assert.equal(f.submissions,1);assert.equal(f.events.length,3);
 const status=await f.studio.status('alice');assert.equal(status.jobs[0].state,'completed');
 assert.equal(status.assets[0].source,'runway');assert.equal(status.assets[0].temporary,false);
 assert.equal(status.billing.heldNanoUsd,0);assert.equal(status.billing.accruedNanoUsd,17000000000);
 assert.equal(status.billing.entries.length,1);assert.equal((await f.studio.status('bob')).assets.length,0);
});
test('unknown submission cannot be retried with a new quote, remains held',async()=>{
 const f=setup();await f.fund('alice');f.config.runway.enabled=true;f.failure('timeout');
 const q=await f.quote();await assert.rejects(f.order('alice',q),{code:'unavailable'});
 assert.equal((await f.order('alice',q)).state,'needs_review');
 await assert.rejects(f.order('alice',await f.quote()),{code:'failed-precondition'});
 assert.equal(f.submissions,1);assert.equal((await f.billing.status('alice')).heldNanoUsd,17000000000);
});
test('confirmed failures release holds while attempt-budget caps remain conservative',async()=>{
 const f=setup();await f.fund('alice');await f.fund('bob');f.config.runway.enabled=true;
 f.failure(422);
 await assert.rejects(f.order('alice',await f.quote()),{code:'unavailable'});
 assert.equal((await f.billing.status('alice')).heldNanoUsd,0);
 f.failure(null);const {jobId}=await f.order('bob',await f.quote('bob'));f.state('FAILED');f.credits(340);f.move(18000);await f.studio.reconcile();
 assert.equal((await f.studio.poll('bob',{jobId})).job.state,'failed');assert.equal((await f.billing.status('bob')).accruedNanoUsd,0);
 const b=await f.billing.status('bob');assert.equal(b.heldNanoUsd,0);assert.equal(b.entries[0].chargeNanoUsd,0);
 await assert.rejects(f.order('alice',await f.quote()),{code:'resource-exhausted'});
 assert.equal(f.submissions,2);
});
test('invalid task identity puts the original authorization in review without charging or downloading',async()=>{
 const f=setup();await f.fund('alice');f.config.runway.enabled=true;
 const {jobId}=await f.order('alice',await f.quote());f.move(18000);f.resultId('different');
 assert.equal((await f.studio.poll('alice',{jobId})).job.state,'needs_review');
 f.move(121000);f.resultId(f.taskId);await f.studio.reconcile();
 assert.equal(f.events.length,2);assert.equal((await f.billing.status('alice')).accruedNanoUsd,0);
 assert.equal((await f.billing.status('alice')).heldNanoUsd,17000000000);
});
test('unapproved download host never charges or delivers and retains the open hold',async()=>{
 const f=setup();await f.fund('alice');f.config.runway.enabled=true;
 const {jobId}=await f.order('alice',await f.quote());f.move(18000);f.resultHost('rogue.cloudfront.net');
 await assert.rejects(f.studio.poll('alice',{jobId}),{code:'failed-precondition'});
 assert.equal(f.events.length,2);assert.equal((await f.billing.status('alice')).accruedNanoUsd,0);
 assert.equal((await f.billing.status('alice')).heldNanoUsd,17000000000);
 assert.equal((await f.studio.status('alice')).assets.length,0);
});
test('reconciliation retries storage without resubmitting or charging early after the gate is disabled',async()=>{
 const f=setup();await f.fund('alice');f.config.runway.enabled=true;
 await f.order('alice',await f.quote());f.config.runway.enabled=false;f.saveFail(true);f.move(16000);await f.studio.reconcile();
 assert.equal((await f.billing.status('alice')).accruedNanoUsd,0);
 f.move(121000);f.saveFail(false);await f.studio.reconcile();
 assert.equal((await f.billing.status('alice')).accruedNanoUsd,17000000000);
 assert.equal(f.submissions,1);
});

for(const [credits,cost,charge] of [[250.125,2501250000,12506250000],[0,0,0]]){
 test('verified terminal '+credits+' credits settles exactly and releases the full maximum hold',async()=>{
  const f=setup();await f.fund('alice');f.config.runway.enabled=true;
  const {jobId}=await f.order('alice',await f.quote());f.credits(credits);
  assert.equal((await f.billing.status('alice')).heldNanoUsd,17000000000);
  f.move(16000);await Promise.all([f.studio.poll('alice',{jobId}),f.studio.reconcile(),f.studio.poll('alice',{jobId})]);
  const s=await f.studio.status('alice'),op=(await f.studio.ops.ref('alice',jobId).get()).data();
  assert.equal(s.assets.length,1);assert.equal(s.jobs[0].chargeNanoUsd,charge);
  assert.equal(s.jobs[0].billingState,charge?'charged':'no_charge');
  assert.equal(s.billing.accruedNanoUsd,charge);assert.equal(s.billing.heldNanoUsd,0);
  assert.equal(s.billing.entries.length,1);assert.equal(s.billing.entries[0].chargeNanoUsd,charge);
  assert.equal(op.costNanoUsd,3400000000);assert.equal(op.chargeNanoUsd,17000000000);
  assert.equal(op.actualCostNanoUsd,cost);assert.equal(op.actualChargeNanoUsd,charge);
 });
}
for(const [credits,reason] of [[undefined,'provider_cost_missing'],[null,'provider_cost_missing'],['340','provider_cost_invalid'],[-1,'provider_cost_invalid'],[0.00000001,'provider_cost_invalid'],[341,'provider_cost_above_quote']]){
 test('unverified terminal cost '+String(credits)+' keeps the approved maximum held, never estimated or duplicated',async()=>{
  const f=setup();await f.fund('alice');f.config.runway.enabled=true;
  const q=await f.quote(),{jobId}=await f.order('alice',q);f.credits(credits);f.move(16000);await f.studio.reconcile();
  const s=await f.studio.status('alice'),op=(await f.studio.ops.ref('alice',jobId).get()).data();
  assert.equal(s.jobs[0].state,'needs_review');assert.equal(s.jobs[0].billingState,'held_for_review');
  assert.equal(s.assets.length,0);assert.equal(s.billing.accruedNanoUsd,0);assert.equal(s.billing.heldNanoUsd,17000000000);
  assert.equal(s.billing.entries.length,0);assert.equal(op.reviewReason,reason);
  assert.equal((await f.order('alice',q)).state,'needs_review');
  await assert.rejects(f.order('alice',await f.quote()),{code:'failed-precondition'});
  assert.equal(f.submissions,1);assert.equal(f.events.length,2);
 });
}
test('unverified cost on failed task also needs review; verified British-spelling cancellation releases hold',async()=>{
 const f=setup();await f.fund('alice');await f.fund('bob');f.config.runway.enabled=true;
 const al=await f.order('alice',await f.quote()),bob=await f.order('bob',await f.quote('bob'));
 f.credits(undefined);f.state('FAILED');f.move(16000);
 assert.equal((await f.studio.poll('alice',{jobId:al.jobId})).job.state,'needs_review');
 f.credits(0);f.state('CANCELLED');
 assert.equal((await f.studio.poll('bob',{jobId:bob.jobId})).job.state,'canceled');
 assert.equal((await f.billing.status('alice')).heldNanoUsd,17000000000);
 assert.equal((await f.billing.status('bob')).heldNanoUsd,0);
});
test('disagreeing saved reservation prevents charge, delivery, and release together',async()=>{
 const f=setup();await f.fund('alice');f.config.runway.enabled=true;
 const {jobId}=await f.order('alice',await f.quote());
 await f.studio.ops.ref('alice',jobId).update({heldNanoUsd:16000000000});
 f.move(16000);assert.equal((await f.studio.poll('alice',{jobId})).job.state,'needs_review');
 const s=await f.studio.status('alice');assert.equal(s.assets.length,0);assert.equal(s.billing.accruedNanoUsd,0);
 assert.equal(s.billing.heldNanoUsd,17000000000);assert.equal(s.billing.entries.length,0);
});
test('a terminal task receipt cannot settle a second order',async()=>{
 const f=setup();await f.fund('alice');f.config.runway.enabled=true;
 const one=await f.order('alice',await f.quote());f.move(16000);
 assert.equal((await f.studio.poll('alice',{jobId:one.jobId})).job.state,'completed');
 const two=await f.order('alice',await f.quote());f.move(16000);
 assert.equal((await f.studio.poll('alice',{jobId:two.jobId})).job.state,'needs_review');
 const s=await f.studio.status('alice');assert.equal(s.assets.length,1);
 assert.equal(s.billing.accruedNanoUsd,17000000000);assert.equal(s.billing.heldNanoUsd,17000000000);
 assert.equal(s.billing.entries.length,1);
});
