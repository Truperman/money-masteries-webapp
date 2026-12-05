(() => {
  'use strict';

  const fields = [
    ['name', 'Applicant name', 'text', true],
    ['role', 'Applicant role', 'text'],
    ['email', 'Contact email', 'email', true],
    ['phone', 'Business phone', 'tel'],
    ['website', 'Website or business profile', 'text'],
    ['location', 'City, state and ZIP code', 'text', true],
    ['business', 'Legal business name', 'text'],
    ['dba', 'Trade name or DBA', 'text'],
    ['region', 'Business county and owner residency (state and ZIP)', 'text'],
    ['entity', 'Entity type', 'text'],
    ['formation', 'Formation state and date', 'text'],
    ['launch', 'Operations start or expected launch date', 'text'],
    ['ein', 'EIN status (issued, pending, or none)', 'text'],
    ['industry', 'Industry, NAICS code and what the business does', 'textarea'],
    ['stage', 'Business stage and operating model', 'text'],
    ['ownership', 'Owners’ roles and ownership percentages', 'text'],
    ['revenue', 'Annual business revenue (USD)', 'number'],
    ['revenueToDate', 'Gross business revenue to date (USD)', 'number'],
    ['jobs', 'Current employees and expected new jobs', 'text'],
    ['priorFunding', 'Previous grants, awards or outside funding', 'text'],
    ['processor', 'Stripe or PayPal sales and account history', 'text'],
    ['amount', 'Funding requested (USD)', 'number', true],
    ['use', 'Use of funds and expected outcome', 'textarea', true],
    ['budget', 'Itemized budget and available matching funds', 'textarea'],
    ['milestone', 'Measurable milestone and target date', 'text'],
    ['fees', 'Maximum grant application fee (USD)', 'number'],
    ['timing', 'When you need the funding', 'text']
  ];
  const options = {
    business: 'Business funding',
    personal: 'Personal loans',
    grants: 'Grants',
    cards: 'Business cards without a personal guarantee'
  };

  let profile;
  let owner;
  let selectedProviders = [];
  let requestVersion = 0;

  const uid = () => window.FB?.auth?.currentUser?.uid;
  const summary = () => fields
    .filter(([key]) => profile[key])
    .map(([key, label]) => label + ': ' + profile[key])
    .concat('Funding interests: ' + profile.interests.map(key => options[key]).join(', '))
    .join('\n');

  function init() {
    const floor = document.querySelector('#mmFinanceFloor');
    if (!floor) return;
    floor.innerHTML = `
      <h2 id="mmFinanceFloorTitle" tabindex="-1">Finance Floor</h2>
      <p>Use one Master Finance intake to prepare drafts for the funding options you choose.</p>
      <form class="fin-intake">
        <h3>Master Finance form</h3>
        <p>Your intake stays in this tab until you send it to the agent. For LLC or business funding, include your registration and ownership details. Enter tax ID numbers, Social Security numbers, bank details and identity documents directly on provider websites.</p>
        <div class="fin-field-grid"></div>
        <fieldset class="fin-interests"><legend>Funding interests</legend></fieldset>
        <button class="mm-btn primary" type="submit">Prepare application drafts</button>
        <button class="mm-btn" type="reset">Clear form</button>
        <button class="mm-btn" type="button" data-mm-finance="directory">Browse applications</button>
      </form>
      <p class="fin-status" role="status"></p>
      <div class="fin-drafts" hidden>
        <h3>Application drafts</h3>
        <p>Review the information for each provider and complete any required disclosures, signatures and identity checks on its website. The provider determines eligibility.</p>
        <div class="fin-draft-grid"></div>
        <button class="mm-btn" type="button" data-mm-finance="agent">Open Finance Floor agent</button>
        <p>Active Elite members can send the intake to the agent for draft assistance. AI usage is billed separately.</p>
      </div>`;

    const form = floor.querySelector('form');
    const status = floor.querySelector('[role="status"]');
    const drafts = floor.querySelector('.fin-drafts');
    for (const [key, label, type, required] of fields) {
      const wrapper = document.createElement('label');
      wrapper.textContent = label;
      const input = document.createElement(type === 'textarea' ? 'textarea' : 'input');
      input.name = key;
      input.required = Boolean(required);
      if (type !== 'textarea') input.type = type;
      if (type === 'number') {
        input.min = '0';
        input.max = '1000000000';
        input.step = '0.01';
      } else {
        input.maxLength = type === 'textarea' ? 400 : 120;
      }
      wrapper.append(input);
      form.querySelector('.fin-field-grid').append(wrapper);
    }
    for (const [key, name] of Object.entries(options)) {
      const wrapper = document.createElement('label');
      const input = document.createElement('input');
      input.type = 'checkbox';
      input.name = 'interest';
      input.value = key;
      wrapper.append(input, ' ' + name);
      form.querySelector('fieldset').append(wrapper);
    }

    function clearDrafts() {
      profile = undefined;
      selectedProviders = [];
      requestVersion++;
      drafts.hidden = true;
      drafts.querySelector('.fin-draft-grid').replaceChildren();
      status.textContent = '';
    }

    form.addEventListener('input', clearDrafts);
    form.addEventListener('reset', clearDrafts);
    form.addEventListener('submit', async event => {
      event.preventDefault();
      clearDrafts();
      const version = requestVersion;
      const member = uid();
      if (!member) {
        status.textContent = 'Sign in to prepare application drafts.';
        return;
      }
      const formData = new FormData(form);
      const details = Object.fromEntries(fields.map(([key]) => [key, formData.get(key).trim()]));
      const interests = formData.getAll('interest');
      if (!interests.length) {
        status.textContent = 'Choose at least one funding interest.';
        return;
      }
      if (interests.some(key => key !== 'personal') && (!details.entity || !details.business)) {
        status.textContent = 'Enter the legal business name and entity type. If you are pre-formation, enter your proposed name and entity type.';
        return;
      }
      status.textContent = 'Preparing drafts…';
      try {
        const response = await fetch('assets/financing/providers.json?v=20261204-v2');
        if (!response.ok) throw Error();
        const {providers} = await response.json();
        if (version !== requestVersion || member !== uid()) return;
        profile = {...details, interests};
        const candidates = providers.filter(provider => provider.borrower && interests.includes(provider.category));
        selectedProviders = candidates;
        for (const provider of candidates) {
          const card = document.createElement('details');
          card.className = 'fin-card';
          const title = document.createElement('summary');
          title.textContent = provider.name;
          const requirements = document.createElement('p');
          requirements.textContent = provider.requirement;
          const text = document.createElement('textarea');
          text.readOnly = true;
          text.rows = 9;
          text.setAttribute('aria-label', provider.name + ' application draft');
          text.value = summary();
          const link = document.createElement('a');
          link.href = provider.url;
          link.target = '_blank';
          link.rel = 'noopener noreferrer';
          link.textContent = provider.action + ' ↗';
          card.append(title, requirements, text, link);
          drafts.querySelector('.fin-draft-grid').append(card);
        }
        drafts.hidden = false;
        status.textContent = candidates.length + ' application drafts prepared for review.';
      } catch {
        if (version === requestVersion && member === uid()) status.textContent = 'The provider directory could not load. Try preparing the drafts again.';
      }
    });

    window.mmFinanceIntake = member => member === uid() && profile
      ? {summary: summary(), providers: selectedProviders.map(({id, name, summary, requirement, url}) =>
          ({id, name, summary, requirement, url}))}
      : null;
    window.mmOpenFinanceFloor = () => {
      window.showScreen('finance-intake');
      floor.hidden = false;
      floor.querySelector('h2').focus({preventScroll: true});
      floor.scrollIntoView({block: 'start'});
    };
    document.addEventListener('click', event => {
      const action = event.target.closest('[data-mm-finance]')?.dataset.mmFinance;
      if (action === 'floor') window.mmOpenFinanceFloor();
      if (action === 'directory') window.showScreen('financing');
      if (action === 'agent') window.mmLaunchControl?.({finance: true});
    });
    function checkMember() {
      const member = uid();
      if (owner === member) return;
      owner = member;
      form.reset();
      floor.hidden = true;
    }
    checkMember();
    document.addEventListener('mm:auth', checkMember);
  }

  document.addEventListener('DOMContentLoaded', init, {once: true});
})();
