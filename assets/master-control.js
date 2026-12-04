/* Member launch uses the current Firebase session. Panel HTML and every AI request require a newly verified Elite entitlement. */
(()=>{
 'use strict';
 const api='https://www.proshub.io/api/master-control/',crmUrl='https://www.proshub.io/elite-workspace.html';
 let dialog,controller,unsubscribe,frame;
 const notify=text=>window.showNotifToast?.('MASTER CONTROL',text);
 function leave(){if(!dialog)return;controller?.abort();unsubscribe?.();dialog.remove();dialog=controller=unsubscribe=frame=null;delete window.masterControlSession;}
 function account(){const u=window.FB?.auth?.currentUser;if(!u)throw Error('Sign in to Money Masteries first.');return u;}
 async function call(uid,action,payload={},signal){
  const user=account();if(user.uid!==uid)throw Error('Your signed-in account changed.');
  const token=await user.getIdToken();if(account().uid!==uid)throw Error('Your signed-in account changed.');
  const response=await fetch(api+action,{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify(payload),signal,cache:'no-store'});
  if(account().uid!==uid)throw Error('Your signed-in account changed.');
  if(!response.ok){let reason;try{reason=(await response.json()).error;}catch{}const err=Error(typeof reason==='string'?reason:'The member workspace could not be opened.');err.status=response.status;throw err;}
  return action==='panel'?response.text():response.json();
 }
 function openCrm(){
  const tab=window.open('about:blank','_blank');if(!tab){notify('Allow this tab to open your CRM.');return;}tab.opener=null;
  const user=window.FB?.auth?.currentUser;
  if(!user){tab.close();notify('Sign in to open your CRM.');return;}
  window.mmCall('mmMembershipStatus').then(m=>{if(account().uid!==user.uid)throw Error('Your account changed.');if(m.plan!=='elite'||m.status!=='active')throw Error('Complimentary ProsHub access requires active Elite membership.');tab.location.replace(crmUrl);}).catch(e=>{tab.close();notify(e.message);});
 }
 async function openPanel(){
  let user;try{user=account();}catch(e){notify(e.message);return;}
  const uid=user.uid;leave();controller=new AbortController();const signal=controller.signal;
  dialog=document.createElement('dialog');dialog.id='master-control-portal';dialog.setAttribute('aria-label','MASTER CONTROL');
  dialog.innerHTML='<header><strong>MASTER CONTROL</strong><span role="status">Verifying Elite membership…</span><button type="button" aria-label="Close MASTER CONTROL">Close</button></header>';
  document.body.append(dialog);dialog.showModal();const status=dialog.querySelector('[role=status]');dialog.querySelector('button').onclick=leave;
  dialog.oncancel=e=>{e.preventDefault();leave();};unsubscribe=window.FB.auth.onAuthStateChanged(u=>{if(u?.uid!==uid)leave()});
  try{
   const state=await call(uid,'state',{},signal);if(state.uid!==uid)throw Error('The workspace belongs to a different account.');
   const html=await call(uid,'panel',{},signal);if(signal.aborted)return;
   const cache='master-control.tower.workspace.v1.'+uid;
   const localKey=cache+'.unsynced';
   let pending=null,saving=false,revision=state.revision,blocked=false;
   let backup=null;try{backup=JSON.parse(localStorage.getItem(localKey)||'null');}catch{}
   if(backup&&backup.base!==revision){blocked=true;status.textContent='A newer cloud copy exists. Your local draft is available to export. Reopen after resolving the conflict.';}
   const initial=backup?.workspace||state.workspace;
   if(initial)localStorage.setItem(cache,JSON.stringify(initial));else localStorage.removeItem(cache);
   async function drain(){
    if(saving||blocked||!pending||signal.aborted)return;saving=true;
    try{while(pending&&!signal.aborted){
     const workspace=pending;pending=null;
     localStorage.setItem(localKey,JSON.stringify({base:revision,workspace}));
     const result=await call(uid,'save',{workspace,revision},signal);revision=result.revision;
     if(pending)localStorage.setItem(localKey,JSON.stringify({base:revision,workspace:pending}));else localStorage.removeItem(localKey);
     status.textContent='Workspace saved';
    }}catch(e){blocked=e.status===409;if(!signal.aborted)status.textContent=blocked?'Cloud conflict. Export your local draft before loading the newer copy.':'Local draft saved. Reopen MASTER CONTROL to retry cloud sync.';}
    finally{saving=false;}
   }
   if(blocked){const reload=document.createElement('button');reload.textContent='Load cloud copy';reload.onclick=()=>{if(confirm('Replace the local draft with the saved cloud workspace?')){localStorage.removeItem(localKey);openPanel();}};dialog.querySelector('header').append(reload);}
   const invoke=(op,data)=>{if(blocked)throw Error('Resolve the workspace conflict before running paid work.');return call(uid,op,{...data,requestId:op==='run'?data.context.runId:data.context.requestId},signal);};
   window.masterControlSession=Object.freeze({uid,displayName:(user.displayName||(window.currentUser?.uid===uid&&window.currentUser?.displayName)||'').trim(),openCrm,direct:d=>invoke('direct',d),run:d=>invoke('run',d),save:workspace=>{pending=workspace;localStorage.setItem(localKey,JSON.stringify({base:revision,workspace}));if(!blocked){status.textContent='Saving workspace…';void drain();}}});
   frame=document.createElement('iframe');frame.title='MASTER CONTROL project tower';frame.allow='fullscreen; microphone';frame.allowFullscreen=true;
   frame.srcdoc=html.replace('<head>','<head><script>window.masterMember=parent.masterControlSession;<\/script>');
   dialog.append(frame);if(!blocked)status.textContent='Elite · AI usage billed separately';if(backup&&!blocked){pending=backup.workspace;void drain();}
  }catch(e){if(!signal.aborted)status.textContent=e.message||'The workspace could not be opened.';}
 }
 window.mmLaunchControl=openPanel;window.mmLaunchCrm=openCrm;
 const initialize=()=>{
  const style=document.createElement('style');style.textContent='#master-control-portal{width:100vw;max-width:100vw;height:100dvh;max-height:100dvh;box-sizing:border-box;margin:0;padding:0;border:0;color:#f2e5ca;background:#121419}#master-control-portal[open]{display:flex;flex-direction:column}#master-control-portal header{display:flex;gap:12px;align-items:center;padding:8px 16px;background:#202027;color:#f4ddac;position:static}#master-control-portal header span{flex:1;font-size:.85rem}#master-control-portal button{color:inherit;background:#302b26;border:1px solid #876d47;border-radius:8px;padding:7px 13px}#master-control-portal iframe{border:0;width:100%;flex:1;min-height:0}';document.head.append(style);
  if(new URLSearchParams(location.search).get('tool')==='crm-proshub'){const show=()=>{if(!window.FB?.auth){setTimeout(show,350);return;}const stop=window.FB.auth.onAuthStateChanged(u=>{if(!u)return;stop();window.showScreen?.('dashboard');const b=document.querySelector('[data-route="crmproshub"]');b?.scrollIntoView({block:'center'});b?.focus();});};show();}
 };
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',initialize,{once:true});else initialize();
})();
