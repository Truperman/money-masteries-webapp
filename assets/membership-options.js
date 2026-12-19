/* Public membership offers: All-Access, Pro and Elite. A free account needs no membership. */
(()=>{'use strict';function init(){
 const allowed=p=>p==='pro'||p==='elite'||p==='allaccess';
 try{delete MM_TIER_LABELS.basic;delete MM_MEMBERSHIP_PRICES.basic;delete ACCT_PLAN_META.basic;delete MEMBERSHIP_PAYMENT_LINKS.basic;for(const p of ['pro','elite'])delete MEMBERSHIP_PAYMENT_LINKS[p].yearly;}catch{}
 const notice=()=>window.showNotifToast?.('Choose a membership','All-Access is $17/month plus usage. Pro is $50/month and Elite is $97/month.');
 try{if(typeof MM_TIER_LABELS!=='undefined')MM_TIER_LABELS.allaccess='All-Access';}catch{}
 const checkout=window.openMembershipCheckout;window.openMembershipCheckout=function(plan){if(plan==='allaccess'){window.startAllAccessCheckout?.();return;}if(!allowed(plan)){notice();window.showScreen?.('plans');return;}window.mmBillingInterval='monthly';return checkout?.(plan);};
 const upgrade=window.openUpgradeModal;window.openUpgradeModal=function(plan){if(plan&&!allowed(plan)){notice();plan=undefined;}window.mmBillingInterval='monthly';upgrade?.(plan);prune();};
 window.checkoutMembershipWithPromo=function(plan,input,error){if(plan==='allaccess'){window.startAllAccessCheckout?.();return;}if(!allowed(plan)){notice();return;}if(document.getElementById(input)?.value.trim()){const e=document.getElementById(error);if(e){e.style.display='block';e.textContent='Discount codes are not enabled for these membership options yet.';}return;}window.openMembershipCheckout(plan);};
 const share=window.sharePlan;window.sharePlan=function(plan,button){if(!allowed(plan)){notice();return;}return share?.(plan,button);};
 const interval=window.mmSetBillingInterval;window.mmSetBillingInterval=function(value,group,kind){if(kind==='genie')return interval?.(...arguments);window.mmBillingInterval='monthly';window.mmUpdateMembershipButtons?.(group);};
 function prune(){
  document.querySelectorAll('#screen-plans .comp-tier.free,#screen-plans .comp-tier.basic,#upgradeModal [data-mm-tier-row="free"],#upgradeModal [data-mm-tier-row="basic"],[data-mm-plan-btn="basic"]').forEach(e=>e.remove());
  document.querySelectorAll('#mmToggle_pp,#mmToggle_um').forEach(e=>e.hidden=true);
  document.querySelectorAll('#screen-plans .comp-tier-grid').forEach(e=>e.style.removeProperty('grid-template-columns'));
  document.querySelectorAll('#screen-plans .comp-tier.elite .comp-tier-price').forEach(e=>e.innerHTML='$97<sub>/mo</sub>');
  document.querySelectorAll('#screen-plans .comp-tier.elite button').forEach(e=>{if(e.textContent.includes('$99'))e.textContent=e.textContent.replace('$99','$97');});
  document.querySelectorAll('.pricing-limited-badge').forEach(e=>e.remove());
 }
 prune();const render=window.renderAcctMembership;window.renderAcctMembership=function(){render?.();const pill=document.getElementById('acctCurrentPlanPill');if(pill&&!allowed(window.userData?.plan))pill.textContent='Free';};
 const previous=window.showScreen;window.showScreen=function(){previous?.apply(this,arguments);prune();};
 document.addEventListener('mm:auth',()=>{prune();window.renderAcctMembership?.();});
 }if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();})();
