'use strict';

const {fail,NANO_CENT}=require('../usage-billing/service');
const {text,https,price}=require('./core');

const KIND='runway_seedance_25';
const MODEL='seedance2_5';
const TERMS_VERSION='runway-mm-20261128';
const PRICE_VERSION='runway-seedance2_5-1080p-5s-20261128';
const DURATION=5;
const RATE_CENTS=68;
const COST_CENTS=DURATION*RATE_CENTS;
const USAGE_TAG_HEADER='X-Runway-Tags';
const TASK_ID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const STATE=Object.freeze({PENDING:'queued',THROTTLED:'queued',RUNNING:'in_progress',SUCCEEDED:'completed',FAILED:'failed',CANCELLED:'canceled'});

function memberTermsUrl(config){
  try{const u=new URL(config?.memberTermsUrl);return u.protocol==='https:'&&!u.username&&!u.password&&!u.port&&['moneymasteries.com','www.moneymasteries.com'].includes(u.hostname)&&u.pathname!=='/'?u.href:null;}catch{return null;}
}

function canOrder(config){
  return config?.enabled===true && config.paidMemberUseApproved===true &&
    config.termsVersion===TERMS_VERSION && memberTermsUrl(config) && config.priceVersion===PRICE_VERSION &&
    config.verifiedCostCents===COST_CENTS &&
    Number.isSafeInteger(config.dailyProviderCapCents) && config.dailyProviderCapCents>=COST_CENTS &&
    typeof config.key==='string' && /^\S{16,512}$/.test(config.key) &&
    Array.isArray(config.outputHosts) && config.outputHosts.length>0 &&
    config.outputHosts.every(host=>typeof host==='string' && /^[a-z0-9-]+\.cloudfront\.net$/.test(host));
}

function makeQuote(d){
  if(d.referenceVideo!==undefined||d.promptVideo!==undefined||d.referenceImages!==undefined||d.promptImage!==undefined||d.draft!==undefined)
    fail('invalid-argument','This Seedance option accepts text only.');
  const prompt=text(d.prompt,1000);
  if(!prompt)fail('invalid-argument','Describe the video you want.');
  return {prompt,input:{model:MODEL,promptText:prompt,ratio:'1920:1080',duration:DURATION},
    ...price((COST_CENTS/100).toFixed(2)),rateVersion:PRICE_VERSION};
}

function terminalCost(result,maxCostNanoUsd){
  const credits=result?.cost?.credits;
  if(credits===undefined || credits===null)return {reason:'provider_cost_missing'};
  if(typeof credits!=='number'||!Number.isFinite(credits)||credits<0)return {reason:'provider_cost_invalid'};
  if(!Number.isSafeInteger(maxCostNanoUsd)||maxCostNanoUsd<0)return {reason:'reservation_invalid'};
  if(credits>maxCostNanoUsd/NANO_CENT)return {reason:'provider_cost_above_quote'};
  const plain=credits.toFixed(7);
  if(Number(plain)!==credits)return {reason:'provider_cost_invalid'};
  const [whole,fraction]=plain.split('.');
  return {costNanoUsd:Number(whole)*NANO_CENT+Number(fraction)};
}

function createRunway({config,fetchImpl=fetch}){
  const ready=()=>canOrder(config.runway);
  async function request(path,method='GET',body){
    const key=config.runway?.key;
    if(!key)fail('failed-precondition','Runway setup is pending.');
    let r;
    try{
      r=await fetchImpl('https://api.dev.runwayml.com/v1/'+path,{
        method,redirect:'error',signal:AbortSignal.timeout(25000),
        headers:{Authorization:'Bearer '+key,'X-Runway-Version':'2024-11-06','Content-Type':'application/json',...(method==='POST'?{[USAGE_TAG_HEADER]:'app:money-masteries'}:{})},
        ...(body?{body:JSON.stringify(body)}:{})
      });
    }catch{fail('unavailable','Provider acceptance is uncertain. Check this saved job before trying again.');}
    if(!r.ok)throw Object.assign(Error('Runway could not complete this request.'),{code:'unavailable',knownRejected:method==='POST'&&[400,401,403,404,422,429].includes(r.status)});
    return r.json();
  }
  async function submit(q){
    if(!ready())fail('failed-precondition','Seedance ordering is not enabled.');
    const response=await request('text_to_video','POST',q.input);
    if(!TASK_ID.test(response.id||''))fail('unavailable','Runway did not return a verifiable task ID.');
    return response.id;
  }
  async function poll(providerId){
    if(!TASK_ID.test(providerId||''))fail('failed-precondition','Invalid Runway task identity.');
    const result=await request('tasks/'+providerId);
    if(result?.id!==providerId||!Object.hasOwn(STATE,result?.status))
      return {reason:'provider_task_mismatch'};
    return {state:STATE[result.status],output:result.output?.[0],cost:result.cost};
  }
  function outputUrl(out){
    const url=new URL(https(out));
    if(url.port||!config.runway?.outputHosts?.includes(url.hostname))
      fail('failed-precondition','This output host has not been verified.');
    return url.href;
  }
  return {ready,submit,poll,outputUrl,memberTermsUrl:()=>memberTermsUrl(config.runway)};
}

module.exports={KIND,TERMS_VERSION,PRICE_VERSION,COST_CENTS,makeQuote,terminalCost,createRunway};
