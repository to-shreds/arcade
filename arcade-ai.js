/* Each game exposes only its existing local setup controls. */
(() => {
  'use strict';
  const script = document.currentScript;
  const select = (id, label, values) => ({id, label, values});
  const buttons = (id, label, attribute) => ({id, label, attribute});
  const monopolyRules = [
    select('startingCash','Starting cash'),select('goSalary','GO salary'),select('startingDeeds','Starting deeds per player'),
    select('turnLimit','Turn limit (0 means unlimited)'),select('firstBankruptcy','End at first bankruptcy'),select('freeParking','Free Parking jackpot')
  ];
  const adapters = {
    chess: {title:'Chess', anchor:'prefsOpen', fields:[select('diffRange','Computer difficulty')]},
    jigsaw: {title:'Jigsaw', anchor:'startBtn', fields:[select('diffSel','Grid size'),select('emojiSel','Picture'),select('glowChk','Piece glow')]},
    'make-10': {title:'Make 10', anchor:'startBtn', fields:[select('goalSlider','Game length (cards collected)')]},
    monopoly: {title:'Monopoly', anchor:'startBtn', fields:[buttons('modeChoice','Game style','data-mode'),buttons('playerCount','Local players','data-count'),...monopolyRules]},
    'regex-lab': {title:'Regex Lab', anchor:'startBtn', fields:[buttons('modeChoices','Exercise','data-mode'),buttons('difficultyChoices','Difficulty','data-level'),select('sessionLength','Number of puzzles')]},
    'robot-workshop': {title:'Robot Workshop', anchor:'difficulty', fields:[select('difficulty','Endless difficulty')]},
    shuffleboard: {title:'Shuffleboard', anchor:'btnApply', fields:[select('playerCount','Players'),select('ends','Ends'),select('pucksPer','Pucks per player'),select('difficulty','Difficulty'),select('puckSize','Puck size')]},
    solitaire: {title:'Solitaire', anchor:'startBtn', fields:[buttons('variantCards','Solitaire game','data-variant'),select('drawCount','Klondike draw rule'),select('suitCount','Spider suit count')]},
    tanks: {title:'Tank Tactics', anchor:'setupHelp', fields:[select('mode','Local play mode',['cpu','hotseat']),select('terrain','Terrain'),select('difficulty','Computer skill')]},
    upwords: {title:'Upwords', anchor:'setupHelp', fields:[select('mode','Local play mode',['cpu','hotseat']),select('difficulty','Computer skill')]}
  };
  const game = script.dataset.game;
  const adapter = adapters[game];
  const anchor = adapter && document.getElementById(adapter.anchor);
  if (!anchor) return;
  const clientUrl = new URL('arcade-ai-client.js', script.src);
  let clientLoad;
  function loadClient() {
    if (window.PersonalAI) return Promise.resolve();
    if (!clientLoad) clientLoad = new Promise((resolve, reject) => {
      const client = document.createElement('script');
      client.src = clientUrl.href;
      client.onload = resolve;
      client.onerror = () => {
        client.remove();
        clientLoad = null;
        reject(new Error('AI setup could not load. Use the regular game settings.'));
      };
      document.head.append(client);
    });
    return clientLoad;
  }
  function control(field) {
    const element = document.getElementById(field.id);
    if (!element || element.disabled) return null;
    const base = {id:field.id, label:field.label};
    const fire = () => {
      element.dispatchEvent(new Event('input', {bubbles:true}));
      element.dispatchEvent(new Event('change', {bubbles:true}));
    };
    if (field.attribute) {
      const choices = [...element.querySelectorAll(`button[${field.attribute}]:not(:disabled)`)];
      const option = value => choices.find(button => button.getAttribute(field.attribute) === String(value));
      if (!choices.length) return null;
      return {
        schema:{...base, current:element.querySelector('.selected')?.getAttribute(field.attribute),
          options:choices.map(button => ({value:button.getAttribute(field.attribute), label:button.querySelector('b')?.textContent.trim() || button.textContent.trim()}))},
        valid:value => (typeof value === 'string' || typeof value === 'number') && !!option(value),
        apply:value => option(value).click(),
        format:value => option(value).querySelector('b')?.textContent.trim() || option(value).textContent.trim()
      };
    }
    if (element.tagName === 'SELECT') {
      const options = [...element.options].filter(item => !item.disabled && (!field.values || field.values.includes(item.value)));
      if (!options.length) return null;
      const option = value => options.find(item => item.value === String(value));
      return {
        schema:{...base, current:option(element.value)?.value, options:options.map(item => ({value:item.value,label:item.textContent.trim()}))},
        valid:value => (typeof value === 'string' || typeof value === 'number') && !!option(value),
        apply:value => { element.value = String(value); fire(); },
        format:value => option(value).textContent.trim()
      };
    }
    if (element.type === 'checkbox') return {
      schema:{...base,type:'boolean',current:element.checked},
      valid:value => typeof value === 'boolean',
      apply:value => { element.checked = value; fire(); },
      format:value => value ? 'On' : 'Off'
    };
    if (element.type === 'number' || element.type === 'range') {
      const min = Number(element.min), max = Number(element.max), step = Number(element.step || 1);
      if (!element.min || !element.max || ![min,max,step].every(Number.isFinite) || step <= 0) return null;
      return {
        schema:{...base,type:'number',min,max,step,current:Number(element.value)},
        valid:value => typeof value === 'number' && Number.isFinite(value) && value >= min && value <= max && Math.abs((value-min)/step - Math.round((value-min)/step)) < 1e-8,
        apply:value => { element.value = String(value); fire(); },
        format:String
      };
    }
    return null;
  }
  function currentControls() {
    return new Map(adapter.fields.map(field => [field.id, control(field)]).filter(([, field]) => field));
  }
  function validate(result, controls) {
    if (!result || typeof result.summary !== 'string' || !result.settings || typeof result.settings !== 'object' || Array.isArray(result.settings)) return false;
    return Object.entries(result.settings).every(([id,value]) => controls.get(id)?.valid(value));
  }
  function proposal(result, controls) {
    if (!validate(result, controls)) return null;
    if (game !== 'monopoly' || !monopolyRules.some(({id}) => Object.hasOwn(result.settings,id))) return result;

    const modeChoice = result.settings.modeChoice ?? 'custom';
    if (modeChoice !== 'custom' || !controls.get('modeChoice')?.valid(modeChoice)) return null;
    return {...result, settings:{...result.settings, modeChoice}};
  }
  function openSetup() {
    const controls = currentControls();
    if (!controls.size) return;
    window.PersonalAI.open({
      task:'arcade-settings', parentOnly:true, title:`Set up ${adapter.title}`,
      note:'Describe the game you want. Free AI receives your instruction and the available local settings. Review the proposal before filling the game controls.',
      context:() => JSON.stringify({game:adapter.title,choices:[...currentControls().values()].map(field => field.schema)}),
      validate:result => proposal(result, currentControls()),
      canApply:result => Object.keys(result.settings).length > 0,
      format:result => [result.summary,...[...controls].filter(([id]) => Object.hasOwn(result.settings,id)).map(([id,field]) => `${field.schema.label}: ${field.format(result.settings[id])}`)].join('\n'),
      apply:result => {
        const latest = currentControls();
        if (!validate(result, latest)) throw new Error('These settings have changed. Generate a fresh proposal.');
        for (const field of adapter.fields) {
          if (Object.hasOwn(result.settings,field.id)) latest.get(field.id).apply(result.settings[field.id]);
        }
      },
      applyLabel:'Fill game settings'
    });
  }
  if (!currentControls().size) return;
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'arcade-ai-setup';
  button.textContent = 'AI setup';
  button.style.cssText = 'margin:4px 0;min-height:36px;padding:6px 12px;border:1px solid #718195;border-radius:8px;background:#22324a;color:#f5f7fa;font:600 14px system-ui;cursor:pointer';
  const label = anchor.closest('label');
  (label || anchor).insertAdjacentElement('beforebegin', button);
  button.addEventListener('click', async () => {
    try {
      await loadClient();
      openSetup();
    } catch (error) {
      window.alert(error.message);
    }
  });
})();
