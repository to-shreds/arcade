import { dialog, button } from './dom.mjs';
import { copy, identifier, initialValue, kinds, limits } from '../core/values.mjs';
import { expressions } from '../core/expressions.mjs';
import { objectLabels, objectTypes, properties } from '../core/playground.mjs';
import { makeObject, makeVariable, makeWorkflow, validName } from '../core/model.mjs';
import { formatExpression, specialNames } from './editor-tree.mjs';
import { quickNotation, parseQuickValue, quickExpressionText, checkVariableName, variableChoices } from './quick-value.mjs';
import { globalType } from '../core/globals.mjs';

export function node(tag, className = '', ...children) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  element.append(...children);
  return element;
}
export function action(label, run, className = '') {
  const result = button(label, run);
  result.type = 'button';
  if (className) result.classList.add(...className.split(' '));
  return result;
}
export function choice(options, value, label, change) {
  const select = document.createElement('select');
  select.setAttribute('aria-label', label);
  for (const [key, title] of options) select.add(new Option(title, key));
  select.value = value ?? '';
  select.addEventListener('change', () => change(select.value));
  return select;
}
export function field(label, control) {
  const id = identifier('field');
  control.id = id;
  const caption = node('label', 'ed-field-label', label);
  caption.htmlFor = id;
  return node('div', 'ed-field', caption, control);
}
export function nameInput(label, value, update) {
  const input = document.createElement('input');
  input.type = 'text';
  input.value = value; input.maxLength = 100; input.required = true;
  input.addEventListener('input', () => update(input.value));
  return field(label, input);
}
export function formDialog(title, submitLabel, build, submit) {
  return dialog(title, (body, close) => {
    const form = node('form', 'ed-form');
    const fields = node('div', 'ed-fields');
    const error = node('p', 'ed-error');
    error.setAttribute('role', 'alert');
    const save = node('button', 'ed-primary', submitLabel);
    save.type = 'submit';
    const footer = node('div', 'ed-form-actions', action('Cancel', close), save);
    form.append(fields, error, footer);
    form.addEventListener('submit', event => {
      event.preventDefault();
      try {
        submit(close);
      } catch (problem) {
        error.textContent = problem.message;
        error.scrollIntoView({block: 'nearest'});
      }
    });
    body.append(form);
    build(fields);
    if (document.activeElement?.matches(':focus-visible')) {
      const first = fields.querySelector('input, textarea') || fields.querySelector('select, button');
      if (first) first.autofocus = true;
    }
  });
}

const typeName = { number: 'Number', text: 'Text', boolean: 'True or false', list: 'List' };
const literalType = value => Array.isArray(value) ? 'list' : typeof value === 'string' ? 'text' : typeof value;
function scalarControl(type, value, label, set) {
  if (type === 'boolean') {
    return choice([['true','True'],['false','False']], String(value), label, v => set(v === 'true'));
  }
  if (type === 'number') {
    const input = document.createElement('input');
    input.type = 'number'; input.step = 'any'; input.required = true;
    input.value = Number.isFinite(value) ? String(value) : '';
    input.addEventListener('input', () => set(input.valueAsNumber));
    return input;
  }
  const input = document.createElement('textarea');
  input.rows = 2; input.maxLength = limits.text; input.value = value ?? '';
  input.addEventListener('input', () => set(input.value));
  return input;
}
function startingValue(type, value, label, set) {
  if (type !== 'list') return field(label, scalarControl(type, value, label, set));
  const values = [...value];
  const box = node('fieldset', 'ed-list-field');
  const emit = () => set([...values]);
  function paint(focusIndex) {
    box.replaceChildren(node('legend', '', label));
    for (const [i, item] of values.entries()) {
      const type = literalType(item);
      const itemLabel = 'Item ' + (i + 1);
      const select = choice(kinds.filter(k => k !== 'list').map(k => [k,typeName[k]]), type, itemLabel + ' type', next => {
        values[i] = initialValue(next); emit(); paint(i);
      });
      const remove = action('Remove', () => { values.splice(i,1); emit(); paint(Math.min(i,values.length-1)); });
      remove.setAttribute('aria-label', 'Remove ' + itemLabel.toLowerCase());
      const control = scalarControl(type, item, itemLabel, v => { values[i] = v; emit(); });
      const row = node('div', 'ed-list-row', field(itemLabel, control), field('Type', select), remove);
      row.dataset.itemIndex = i;
      box.append(row);
    }
    const add = action('Add list item', () => { values.push(''); emit(); paint(values.length-1); });
    add.disabled = values.length >= limits.list;
    box.append(add);
    if (focusIndex !== undefined) {
      (box.querySelector('[data-item-index="' + focusIndex + '"] textarea, [data-item-index="' + focusIndex + '"] input, [data-item-index="' + focusIndex + '"] select') || add).focus();
    }
  }
  paint(); return box;
}

export function variableForm(project, existing, typeChoices, done, dependencies = []) {
  let suffix=project.variables.length+1;
  while(project.variables.some(v=>v.name.toLowerCase()===('Variable '+suffix).toLowerCase()))suffix++;
  const variable = existing ? copy(existing) : makeVariable('Variable ' + suffix, typeChoices[0] || 'number');
  formDialog(existing ? 'Edit variable' : 'Create variable', existing ? 'Save variable' : 'Create variable', host => {
    const initial = node('div', 'ed-field');
    function paintInitial() {
      initial.replaceChildren(startingValue(variable.type, variable.initial, 'Starting value', value => {variable.initial = value;}));
    }
    const select = choice(typeChoices.map(k => [k,typeName[k]]), variable.type, 'Variable type', type => {
      variable.type = type; variable.initial = initialValue(type); paintInitial();
    });
    if (existing && dependencies.length) select.disabled = true;
    host.append(nameInput('Variable name', variable.name, name => variable.name = name), node('p','ed-note','Use this name with % in a block, for example %Count or %{My score}.'), field('Variable type', select));
    if (select.disabled) host.append(node('p', 'ed-note', 'Used in ' + dependencies[0] + '. Change its uses before changing the type.'));
    host.append(initial); paintInitial();
  }, close => { variable.name = validName(variable.name.trim());
    // Keep stable IDs in imported legacy projects; enforce uniqueness on new names and renames.
    if(!existing||existing.name!==variable.name)checkVariableName(project.variables,variable.name,variable.id);
    done(variable); close(); });
}
function objectForm(project, types, done) {
  const choices = types.length ? types : Object.keys(objectTypes);
  let type = choices[0];
  let name = objectLabels[type] + ' ' + (project.objects.length + 1);
  formDialog('Create object', 'Create object', host => {
    const nameField = nameInput('Object name', name, next => name = next);
    const selector = choice(choices.map(k => [k,objectLabels[k]]), type, 'Object type', next => {
      if (name === objectLabels[type] + ' ' + (project.objects.length + 1)) {
        name = objectLabels[next] + ' ' + (project.objects.length + 1);
        nameField.querySelector('input').value = name;
      }
      type = next;
    });
    host.append(field('Object type', selector), nameField);
  }, close => {
    const obj = makeObject(validName(name.trim()), type, project.objects.length);
    if (type === 'button') obj.props.text = obj.name;
    done(obj); close();
  });
}
function reusableForm(project, done) {
  let name = 'Workflow ' + (project.workflows.length + 1);
  formDialog('Create reusable workflow', 'Create workflow', host => {
    host.append(nameInput('Workflow name', name, v => name = v));
  }, close => { done(makeWorkflow(validName(name.trim()), {type:'manual'})); close(); });
}

export function referenceControl(project, kind, types, value, label, set) {
  const all = { variable:project.variables, object:project.objects, workflow:project.workflows }[kind];
  let selected = value;
  const row = node('div', 'ed-ref');
  function paint() {
    const available = all.filter(x => !types.length || types.includes(x.type));
    const options = [['', 'Choose ' + (kind === 'object' ? 'an ' : 'a ') + kind], ...available.map(e => [e.id,e.name])];
    const select = choice(options, selected, label, v => { selected=v; set(v); });
    select.required = true;
    function add(entity) {
      all.push(entity); selected = entity.id; set(entity.id); paint();
      queueMicrotask(() => row.querySelector('select')?.focus({preventScroll:true}));
    }
    const addButton = action('New ' + kind, () => {
      if (kind === 'object') objectForm(project, types, add);
      if (kind === 'variable') variableForm(project, null, types.length ? types : kinds, add);
      if (kind === 'workflow') reusableForm(project, add);
    }, 'ed-small');
    row.replaceChildren(field(label,select), addButton);
  }
  paint(); return row;
}

const operationArgs = {
  random:['Smallest number','Largest number'], between:['Value','Lower bound','Upper bound'], contains:['Text or list','Find value'],
  slice:['Text','Start position','Length'], at:['List','Position'], AND:['First input','Second input'], OR:['First input','Second input'],
  XOR:['First input','Second input'], NAND:['First input','Second input'], NOR:['First input','Second input'], NOT:['Input']
};
const defaultArgument = type => type === 'any' ? 0 : initialValue(type);
function source(value) {
  if (value && typeof value === 'object' && !Array.isArray(value)) {
    if ('op' in value) return 'op/' + value.op;
    if ('var' in value) return 'variable';
    if ('object' in value) return 'object';
    if ('special' in value) return 'special/' + value.special;
  }
  return 'literal/' + literalType(value);
}
function propertyKind(project, id, key) {
  if (key === 'elapsed') return 'number';
  if (key === 'running') return 'boolean';
  return literalType(project.objects.find(o => o.id === id)?.props[key]);
}
const propertyNames = {x:'Column',y:'Row',size:'Size (percent)',rotation:'Rotation (degrees)',visible:'Visible',color:'Color',text:'Displayed text',on:'On or off',duration:'Timer length (seconds)',elapsed:'Elapsed seconds',running:'Timer is running',min:'Minimum',max:'Maximum',value:'Value',shape:'Shape',image:'Image'};

export function expressionField(project, value, expected, label, update, context = {}, depth = 0, opened = false) {
  // Draw large imported expression trees one group at a time. Every operand remains editable.
  if (depth >= 2 && value?.op && !opened) {
    const details = node('details','ed-deferred-expression');
    const summary = node('summary','',label+' · '+formatExpression(value,project));
    let current = copy(value),editor;
    details.append(summary);
    details.addEventListener('toggle',()=>{
      if(details.open&&!editor) {
        editor=expressionField(project,current,expected,label,v=>{
          current=v;update(v);summary.textContent=label+' · '+formatExpression(v,project);
        },context,depth,true);
        details.append(editor);
      }
    });
    return details;
  }
  const box = node('fieldset', 'ed-expression');
  let current = copy(value);
  let quickMode=Boolean((current?.var||current?.special||current?.op==='join')&&quickExpressionText(current,project.variables)!==null);
  function write(next) { current = next; update(copy(next)); }
  const accepts = type => expected === 'any' || type === expected || type === 'any';
  function selectSource(key) {
    if(key==='quick'){quickMode=true;paint();box.querySelector('.ed-quick-input')?.focus();return;}
    quickMode=false;
    // Switching from the shorthand view back to the matching visual source is not a value change.
    if(key===source(current)){paint();box.querySelector('select')?.focus({preventScroll:true});return;}
    if (key.startsWith('literal/')) write(initialValue(key.slice(8)));
    else if (key === 'variable') write({var:project.variables.find(v=>accepts(v.type))?.id || ''});
    else if (key === 'object') {
      const item = project.objects.find(o=>properties(o.type).some(p=>accepts(propertyKind(project,o.id,p))));
      const property = item && properties(item.type).find(p=>accepts(propertyKind(project,item.id,p)));
      write({object:item?.id || '',property:property || ''});
    } else if (key.startsWith('special/')) write({special:key.slice(8)});
    else {
      const op = expressions[key.slice(3)];
      write({op:op.id,args:op.inputs.map(defaultArgument)});
    }
    paint(); box.querySelector('select')?.focus({preventScroll:true});
  }
  function paint() {
    const key = quickMode?'quick':source(current);
    const options = [];
    for (const k of kinds) if (accepts(k) || key === 'literal/'+k) options.push(['literal/'+k,k==='text'?'Text / %variable':k==='number'?'Number / %variable':typeName[k]]);
    options.push(['quick','Type %variable'],['variable','Choose variable'],['object','Object property']);
    for (const [special,title] of Object.entries(specialNames)) {
      if (context[special] === false && key !== 'special/'+special) continue;
      if (accepts(globalType(special)||(['iteration','clock'].includes(special) ? 'number' : 'any')) || key === 'special/'+special) options.push(['special/'+special,title]);
    }
    const selector = choice(options, key, label + ' source', selectSource);
    const groups = new Map();
    for (const op of Object.values(expressions)) {
      if ((!accepts(op.result) || depth >= limits.depth) && key !== 'op/'+op.id) continue;
      if (!groups.has(op.group)) {
        const group = node('optgroup'); group.label = op.group; groups.set(op.group, group); selector.append(group);
      }
      groups.get(op.group).append(new Option(op.label,'op/'+op.id));
    }
    selector.value = key;
    box.replaceChildren(node('legend','',label),selector);
    if(key==='quick'||key==='literal/text'||key==='literal/number'){
      const mode=key==='literal/number'||expected==='number'||(key==='quick'&&expected==='any'&&typeof current==='number')?'number':
        key==='quick'&&['boolean','list'].includes(expected)?'reference':'text';
      const input=document.createElement(mode==='text'?'textarea':'input');
      input.className='ed-quick-input';
      if(mode==='text'){input.rows=2;input.maxLength=limits.text;}
      else{input.type='text';input.maxLength=limits.text;input.autocapitalize='off';}
      input.spellcheck=false;
      let initial=typeof current==='number'&&mode==='number'?String(current):quickExpressionText(current,project.variables);
      if(mode==='reference'&&!(current?.var||current?.special))initial=null;
      input.value=initial??'';
      const hint=node('p','ed-quick-hint');
      const compatible=project.variables.filter(v=>expected==='any'||expected==='text'||expected===v.type);
      const sample=compatible[0]?quickNotation(compatible[0].name):'%Count';
      hint.textContent=mode==='text'?'Type '+sample+' or use Insert variable. Names ignore capitalization. Ordinary percentages like 100% stay unchanged.':
        'Enter '+(mode==='number'?'a number or ':'')+sample+'. Use %{My score} for names with spaces.';
      const error=node('p','ed-quick-error');error.setAttribute('aria-live','polite');
      const wrapper=field(label,input);wrapper.querySelector('label').classList.add('ed-vhidden');
      hint.id=identifier('hint');error.id=identifier('error');input.setAttribute('aria-describedby',hint.id+' '+error.id);
      function validate(writeValue=true){
        try{
          const parsed=parseQuickValue(input.value,project.variables,expected,mode);
          input.setCustomValidity('');error.textContent='';
          if(writeValue)write(parsed);
        }catch(problem){input.setCustomValidity(problem.message);error.textContent=problem.message;}
      }
      input.addEventListener('input',()=>validate());
      // An existing literal is not reinterpreted merely because its editor was opened.
      if(initial===null){const message='Type a value or %variable, or choose a different source.';input.setCustomValidity(message);error.textContent=message;}
      const insert=action('Insert variable',()=>{
        let start=input.selectionStart??input.value.length,end=input.selectionEnd??start;
        if(mode!=='text'){start=0;end=input.value.length;}
        else if(start===end){
          // Complete a partially typed variable, without eating the percent sign in 100%.
          const partial=input.value.slice(0,start).match(/(?:^|[\s(:,=])(%[A-Za-z_][A-Za-z0-9_]*|%)$/);
          if(partial)start-=partial[1].length;
        }
        let chosen=false;
        const menu=dialog('Insert variable',(body,close)=>{
          const search=node('input','ed-variable-search');
          search.type='search';search.placeholder='Find a variable';search.setAttribute('aria-label','Find a variable');
          const list=node('div','ed-variable-menu');
          function insertName(name){
            const following=input.value.slice(end,end+1);
            const token=quickNotation(name,mode==='text'&&/[A-Za-z0-9_]/.test(following));
            input.setRangeText(token,start,end,'end');validate();chosen=true;close();input.focus();
          }
          const create=action('+ New variable',()=>{
            const types=mode==='number'?['number']:expected==='any'||expected==='text'?kinds:[expected];
            variableForm(project,null,types,variable=>{
              if(project.variables.length>=limits.variables)throw new Error('This project has too many variables.');
              project.variables.push(variable);
              // The new declaration belongs to this staged block edit. Saving the block commits both.
              queueMicrotask(()=>insertName(variable.name));
            });
          },'ed-new-variable');
          create.disabled=project.variables.length>=limits.variables;
          create.setAttribute('aria-label','New variable');
          body.append(node('div','ed-variable-picker-tools',search,create),list);
          function paintMenu(){
            list.replaceChildren();
            const filter=search.value.trim().replace(/^%/,'').toLowerCase();
            for(const group of variableChoices(project.variables,expected,mode)){
              const entries=group.items.filter(v=>(v.name+' '+v.label).toLowerCase().includes(filter));
              if(!entries.length)continue;
              list.append(node('h3','',group.label));
              for(const v of entries){
                const label=quickNotation(v.name)+' · '+v.label;
                const item=action(label,()=>insertName(v.name),'ed-variable-choice');
                item.setAttribute('aria-label',label);
                item.replaceChildren(node('span','ed-picker-name',quickNotation(v.name)),node('small','ed-picker-detail',v.label));
                item.disabled=Boolean(v.disabled);
                if(v.disabled)item.append(node('small','','Rename this variable or use the visual variable picker.'));
                list.append(item);
              }
            }
            if(!list.children.length)list.append(node('p','ed-note','No matching variables.'));
          }
          search.addEventListener('input',paintMenu);paintMenu();
        });
        menu.addEventListener('close',()=>{if(chosen&&input.isConnected)input.focus({preventScroll:true});},{once:true});
      },'ed-insert-variable');
      box.append(wrapper,insert,hint,error);
    } else if (key.startsWith('literal/')) {
      const type = key.slice(8);
      const control = startingValue(type, current, label, write);
      if(type!=='list')control.querySelector('label').classList.add('ed-vhidden');
      box.append(control);
    } else if (key === 'variable') {
      box.append(referenceControl(project,'variable',expected==='any'?[]:[expected],current.var,label+' variable',id=>write({var:id})));
    } else if (key === 'object') {
      const valueBox = node('div');
      const paintProps = () => {
        const obj = project.objects.find(o=>o.id===current.object);
        const allowed = obj ? properties(obj.type).filter(p=>accepts(propertyKind(project,obj.id,p))) : [];
        if (obj === undefined || !allowed.includes(current.property)) write({object:current.object,property:allowed[0] || ''});
        const choices = allowed.map(p=>[p,propertyNames[p] || p]);
        if(!choices.length)choices.push(['','Choose an object with a matching property']);
        const prop = choice(choices,current.property,label+' property',p=>write({object:current.object,property:p}));
        prop.required=true; valueBox.replaceChildren(field('Property',prop));
      };
      box.append(referenceControl(project,'object',[],current.object,label+' object',id=>{write({object:id,property:''});paintProps();}),valueBox);
      paintProps();
    } else if (current.op) {
      const op = expressions[current.op];
      for(const [i,type] of op.inputs.entries()) {
        const argLabel = operationArgs[op.id]?.[i] || (op.inputs.length===1?'Input':i===0?'First value':'Second value');
        box.append(expressionField(project,current.args[i],type,argLabel,child=>{
          const args=[...current.args];args[i]=child;write({op:op.id,args});
        },context,depth+1));
      }
    }
  }
  paint();return box;
}
