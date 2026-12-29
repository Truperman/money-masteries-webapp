/* Public membership offer: All-Access, $17/month plus usage. Pro and Elite are legacy plans for members who
   already have them and are no longer sold. A free account needs no membership. */
(()=>{'use strict';function init(){
 const allowed=p=>p==='allaccess';const legacy=p=>p==='pro'||p==='elite';
 try{delete MM_TIER_LABELS.basic;delete MM_MEMBERSHIP_PRICES.basic;delete ACCT_PLAN_META.basic;delete MEMBERSHIP_PAYMENT_LINKS.basic;for(const p of ['pro','elite'])delete MEMBERSHIP_PAYMENT_LINKS[p].yearly;}catch{}
 const notice=()=>window.showNotifToast?.('Choose a membership',window.rvTranslate?window.rvTranslate('$17/month + usage — full access to everything. Cancel anytime.'):'$17/month + usage — full access to everything. Cancel anytime.');
 try{if(typeof MM_TIER_LABELS!=='undefined')MM_TIER_LABELS.allaccess='All-Access';}catch{}
 window.openMembershipCheckout=function(plan){if(plan==='allaccess'||legacy(plan)){window.startAllAccessCheckout?.();return;}notice();window.showScreen?.('plans');};
 const upgrade=window.openUpgradeModal;window.openUpgradeModal=function(plan){if(plan&&!allowed(plan)){notice();plan=undefined;}window.mmBillingInterval='monthly';upgrade?.(plan);prune();};
 window.checkoutMembershipWithPromo=function(plan){if(plan==='allaccess'||legacy(plan)){window.startAllAccessCheckout?.();return;}notice();};
 const share=window.sharePlan;window.sharePlan=function(plan,button){if(!allowed(plan)){notice();return;}return share?.(plan,button);};
 const interval=window.mmSetBillingInterval;window.mmSetBillingInterval=function(value,group,kind){if(kind==='genie')return interval?.(...arguments);window.mmBillingInterval='monthly';window.mmUpdateMembershipButtons?.(group);};
 function prune(){
  document.querySelectorAll('#screen-plans .comp-tier.free,#screen-plans .comp-tier.basic,#screen-plans .comp-tier.pro,#screen-plans .comp-tier.elite,#upgradeModal [data-mm-tier-row="free"],#upgradeModal [data-mm-tier-row="basic"],[data-mm-tier-row="pro"],[data-mm-tier-row="elite"],[data-mm-plan-btn="basic"],[data-mm-plan-btn="pro"],[data-mm-plan-btn="elite"]').forEach(e=>e.remove());
  document.querySelectorAll('#mmToggle_pp,#mmToggle_um').forEach(e=>e.hidden=true);
  document.querySelectorAll('#screen-plans .comp-tier-grid').forEach(e=>e.style.removeProperty('grid-template-columns'));
  document.querySelectorAll('.pricing-limited-badge').forEach(e=>e.remove());
 }
 prune();const render=window.renderAcctMembership;window.renderAcctMembership=function(){render?.();const pill=document.getElementById('acctCurrentPlanPill');if(pill&&!allowed(window.userData?.plan)&&!legacy(window.userData?.plan))pill.textContent='Free';};
 const previous=window.showScreen;window.showScreen=function(){previous?.apply(this,arguments);prune();};
 document.addEventListener('mm:auth',()=>{prune();window.renderAcctMembership?.();});
 }if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();})();
