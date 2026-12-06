/* Public provider information only. Applications stay on the lender's own site. */
(()=>{'use strict';
const categories={all:'All options',customers:'Customer payments',students:'Student tuition',projects:'Client projects',business:'Business funding',personal:'Personal loans',grants:'Grants',cards:'Business cards · No personal guarantee'};
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const link=(url,label,cls='')=>'<a class="'+cls+'" href="'+esc(url)+'" target="_blank" rel="noopener noreferrer" referrerpolicy="no-referrer">'+esc(label)+' <span aria-hidden="true">↗</span><span class="fin-sr"> (opens provider website in a new tab)</span></a>';
const realEstateRoutes = [
 { title: 'Real estate investors', description: 'Meet private investors and potential deal partners by market and strategy.', resources: [
  ['Join the BiggerPockets investor network', 'https://www.biggerpockets.com/forums'],
  ['Find a local real estate investor association', 'https://nationalreia.org/find-a-reia/']
 ] },
 { title: 'Wholesale and cash buyers', description: 'Submit an eligible off-market residential deal or connect with buyers who work with wholesalers.', resources: [
  ['Submit a deal to New Western', 'https://www.newwestern.com/sell-to-cash-buyers/'],
  ['Visit the BiggerPockets wholesaling forum', 'https://www.biggerpockets.com/forums/93']
 ] },
 { title: 'Development and equity partners', description: 'Pitch a development, redevelopment, or joint venture to a group that reviews project opportunities.', resources: [
  ['Submit a project to Astor Realty Capital', 'https://www.astorrealtycapital.com/developers/'],
  ['Explore joint venture equity through RealtyMogul', 'https://www.realtymogul.com/financing/jv-equity']
 ] },
 { title: 'Home buyers', description: 'Reach buyers shopping for a home by publishing a for-sale-by-owner listing.', resources: [
  ['Post a home for sale on Zillow', 'https://www.zillow.com/for-sale-by-owner/']
 ] },
 { title: 'Land buyers', description: 'List vacant land, acreage, farms, or ranches where land buyers can inquire.', resources: [
  ['Create a listing on Land.com', 'https://www.land.com/addlisting/']
 ] },
 { title: 'Investment property lenders', description: 'Explore financing for rental acquisitions, fix-and-flip projects, and construction.', resources: [
  ['Explore loan options at LendingOne', 'https://lendingone.com/']
 ] }
];

function addRealEstateDeals(container, panelId) {
 const toggle = document.createElement('button');
 const headingId = panelId + 'Heading';
 toggle.type = 'button';
 toggle.className = 'mm-btn primary fin-deals-toggle';
 toggle.textContent = 'Finance Real Estate Deals';
 toggle.setAttribute('aria-controls', panelId);
 toggle.setAttribute('aria-expanded', 'false');
 container.append(toggle);

 const panel = document.createElement('section');
 panel.id = panelId;
 panel.className = 'fin-note fin-real-estate-deals';
 panel.hidden = true;
 panel.setAttribute('aria-labelledby', headingId);
 panel.innerHTML = '<h2 id="' + headingId + '" tabindex="-1">Finance Real Estate Deals</h2>' +
  '<p>Find independent U.S. deal networks, funding contacts, and marketplaces. Inquiries and listings go through the linked services.</p>' +
  '<div class="fin-grid">' + realEstateRoutes.map(({ title, description, resources }) =>
   '<article class="fin-card"><h3>' + esc(title) + '</h3><p>' + esc(description) +
   '</p><div class="fin-card-actions">' +
   resources.map(([label, url], index) => link(url, label, index === 0 ? 'fin-primary' : '')).join('') +
   '</div></article>'
  ).join('') + '</div>';
 container.after(panel);

 toggle.addEventListener('click', () => {
  panel.hidden = !panel.hidden;
  toggle.setAttribute('aria-expanded', String(!panel.hidden));
  if (!panel.hidden) panel.querySelector('h2').focus();
 });
}

function init(){
 const main=document.querySelector('main.main');if(!main)return;
 const root=document.createElement('section');root.id='screen-financing';root.className='screen';root.setAttribute('aria-label','Get Financed');main.append(root);
 root.innerHTML='<div class="financing"><header class="fin-hero"><span class="fin-eyebrow">MONEY MASTERIES · BUSINESS RESOURCES</span><h1>Get Financed</h1><p>Browse grants, business funding, personal loans and business cards.</p><button type="button" class="mm-btn primary" data-mm-finance="floor">Use the Master Finance form</button></header><section class="fin-note"><p>Applications stay on the provider’s secure website. Provider approval is required; these links do not activate a financing partnership.</p><details><summary>How to choose the right application</summary><p><strong>Selling to a customer?</strong> Enroll your business with an eligible financing provider first. <strong>Borrowing for your business?</strong> Use Business funding. Student loans only cover accepted schools and programs. Money Masteries education is free.</p><p>These are independent provider links, not active Money Masteries lending partnerships. Approval, APR, fees, permitted purchases and availability are decided by the provider. Compare total repayment and any personal guarantee before applying. Do not borrow to fund speculative trading.</p></details></section><div class="fin-filters"><label>Search providers<input id="finSearch" type="search" placeholder="Stripe, tuition, contractor, bank…" maxlength="120"></label><label>Show<select id="finAudience"><option value="all">All application routes</option><option value="merchant">Offer financing to customers</option><option value="borrower">Find borrower / business funding</option></select></label><button id="finSaved" type="button" aria-pressed="false">Saved options</button></div><div class="fin-categories" role="group" aria-label="Financing categories">'+Object.entries(categories).map(([id,label])=>'<button type="button" data-fin-category="'+id+'" aria-pressed="'+(id==='all')+'">'+label+'</button>').join('')+'</div><p id="finResult" role="status" aria-live="polite">Loading verified providers…</p><div id="finGrid" class="fin-grid"></div><section class="fin-checklist"><h2>Before you apply</h2><ol><li>Confirm the provider accepts your business, purchase type and state.</li><li>Ask about APR or fixed fees, total repayment, payment dates, refunds and guarantees.</li><li>Use the provider’s secure application. Enter financial and identity information there.</li><li>After merchant approval, use the unique customer application link the provider assigns to your business.</li></ol><p>Money Masteries does not collect credit applications, Social Security numbers or bank details here. Browsing this directory does not add a Money Masteries usage charge. This is a curated U.S.-focused starting list, not every lender.</p><p id="finVerified"></p></section></div>';
 addRealEstateDeals(root.querySelector('.fin-hero'), 'finRealEstateDeals');
 const intake = document.querySelector('#screen-finance-intake');
 const intakeActions = intake?.querySelector('.fin-intake-deal-actions');
 if (intakeActions) addRealEstateDeals(intakeActions, 'finIntakeRealEstateDeals');
 let providers=[],category='all',savedOnly=false,saved=new Set(),ready=false;
 const key=()=>window.currentUser?.uid?'mm-financing-saved:'+window.currentUser.uid:null;
 function restore(){saved=new Set();try{const raw=key()?JSON.parse(localStorage.getItem(key())||'[]'):[];if(Array.isArray(raw))saved=new Set(raw.filter(v=>typeof v==='string').slice(0,100));}catch{}render();}
 function render(){
  if(!ready)return;const q=root.querySelector('#finSearch').value.toLowerCase().trim(),audience=root.querySelector('#finAudience').value;
  const rows=providers.filter(p=>(category==='all'||p.category===category)&&(!savedOnly||saved.has(p.id))&&(audience==='all'||p.borrower===(audience==='borrower'))&&[p.name,p.type,p.summary,p.requirement].join(' ').toLowerCase().includes(q));
  root.querySelectorAll('[data-fin-category]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.finCategory===category)));
  root.querySelector('#finResult').textContent=rows.length+' option'+(rows.length===1?'':'s')+' · Applications open on provider websites. Saved options stay in this browser for your signed-in account.';
  root.querySelector('#finGrid').innerHTML=rows.length?rows.map(p=>'<article class="fin-card"><div class="fin-card-top"><span>'+esc(categories[p.category])+'</span><button type="button" data-fin-save="'+esc(p.id)+'" aria-pressed="'+saved.has(p.id)+'" aria-label="'+(saved.has(p.id)?'Unsave ':'Save ')+esc(p.name)+'">'+(saved.has(p.id)?'★ Saved':'☆ Save')+'</button></div><div class="fin-type">'+esc(p.type)+'</div><h2>'+esc(p.name)+'</h2><p>'+esc(p.summary)+'</p><details><summary>Requirements &amp; setup</summary><p>'+esc(p.requirement)+'</p></details><div class="fin-card-actions">'+link(p.url,p.action,'fin-primary')+(p.secondaryUrl?link(p.secondaryUrl,p.secondaryAction):'')+link(p.source,'Official details')+'<button type="button" data-fin-copy="'+esc(p.id)+'">Copy provider link</button></div></article>').join(''):'<p class="fin-empty">No options match. Change the category, clear your search or turn off Saved options.</p>';
 }
 root.querySelector('#finSearch').addEventListener('input',render);root.querySelector('#finAudience').addEventListener('change',render);
 root.addEventListener('click',async e=>{const b=e.target.closest('button');if(!b)return;if(b.dataset.finCategory){category=b.dataset.finCategory;render();}if(b.id==='finSaved'){savedOnly=!savedOnly;b.setAttribute('aria-pressed',String(savedOnly));render();}if(b.dataset.finSave){if(!key()){root.querySelector('#finResult').textContent='Sign in to save options for your account.';return;}const id=b.dataset.finSave;if(saved.has(id))saved.delete(id);else saved.add(id);try{localStorage.setItem(key(),JSON.stringify([...saved]));render();}catch{root.querySelector('#finResult').textContent='This browser cannot save options. Provider links still work.';}}if(b.dataset.finCopy){const p=providers.find(p=>p.id===b.dataset.finCopy);if(!p)return;try{await navigator.clipboard.writeText(p.url);root.querySelector('#finResult').textContent=p.name+' provider link copied. Merchant enrollment links are not customer loan offers.';}catch{root.querySelector('#finResult').textContent='Copy is unavailable. Open the provider link and copy it from your address bar.';}}});
 document.addEventListener('mm:auth',()=>{savedOnly=false;root.querySelector('#finSaved').setAttribute('aria-pressed','false');restore();});
 async function load(){try{const response=await fetch('assets/financing/providers.json?v=20261204-v2',{cache:'no-store'});if(!response.ok)throw Error();const data=await response.json();providers=data.providers.filter(p=>p.id&&categories[p.category]&&[p.url,p.source,p.secondaryUrl].filter(Boolean).every(u=>{try{return new URL(u).protocol==='https:';}catch{return false;}}));ready=true;root.querySelector('#finVerified').textContent='Provider pages checked '+data.verifiedAt+'. Check current terms on the official site before applying.';restore();}catch{root.querySelector('#finResult').textContent='Provider directory could not load. ';const retry=document.createElement('button');retry.type='button';retry.textContent='Try again';retry.addEventListener('click',load,{once:true});root.querySelector('#finResult').append(retry);}}
 load();const previous=window.showScreen;window.showScreen=function(route){const r=previous?.apply(this,arguments);if(route==='financing'&&ready)render();return r;};
 if(new URL(location.href).searchParams.get('tool')==='financing'&&window.currentUser?.uid)window.showScreen('financing');
 document.addEventListener('mm:auth',()=>{if(window.currentUser?.uid&&new URL(location.href).searchParams.get('tool')==='financing')window.showScreen('financing');});
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
})();
