import { makeObject, validName } from '../core/model.mjs';
import { colors, images, shapes, objectLabels, validProps } from '../core/playground.mjs';
import { copy, identifier, initialValue, kinds, display } from '../core/values.mjs';
import { expressionField, referenceControl, variableForm } from './value-editor.mjs';
import { objectText } from './kid.mjs';
import { formatExpression } from './editor-tree.mjs';
import { referencesTo } from './editor-tree.mjs';
import { button, dialog, el } from './dom.mjs';

const palette = { cyan:'#69e2ea', green:'#7de5a3', amber:'#ffd278', red:'#ff858a', blue:'#8ab4ff', purple:'#bc9cfa', pink:'#ff9fcd', white:'#f4f4f6' };
const capitalize = value => value[0].toUpperCase() + value.slice(1);
function label(title, input) {
  input.setAttribute('aria-label',title);
  return el('label',{class:'studio-field'},el('span',{},title),input);
}
function select(choices,initial,labels={}) {
  const input=el('select');
  for(const value of choices)input.append(el('option',{value},labels[value] ?? capitalize(value)));
  input.value=initial;
  return input;
}
function vacant(project,start=0) {
  const occupied = new Set(project.objects.map(o=>o.props.y*4+o.props.x));
  for(let i=0;i<48;i++){const slot=(i+start)%48;if(!occupied.has(slot))return slot;}
  return start%48;
}
function uniqueName(project,base){
  const names=new Set(project.objects.map(o=>o.name));
  if(!names.has(base))return base;
  let n=2;while(names.has(base+' '+n))n++;return base+' '+n;
}
function text(node,value){const result=String(value);if(node.textContent!==result)node.textContent=result;}

/** All changes in this dialog form a single undoable project edit. */
export function configureObject(api, existing=null) {
  if(api.running)return;
  const project=api.project,staged=copy(project),kid=api.kid,offered=api.features?.objects;
  const slot=vacant(project);
  dialog(existing?'Edit '+existing.name:'Add object',(body,close)=>{
    const form=el('form',{class:'studio-object-form'});
    const nameInput=el('input',{type:'text',required:true,maxlength:100});
    const typeChoices=Object.keys(objectLabels).filter(type=>!offered||offered.has(type)||type===existing?.type);
    const typeInput=select(typeChoices,existing?.type??'button',objectLabels);
    // Kid mode chooses the type from pictures; the select stays as the single source of truth.
    const typeTiles=kid&&!existing?el('div',{class:'studio-type-tiles',role:'group','aria-label':'Object type'}):null;
    if(typeTiles)for(const type of typeChoices){
      const tile=button('',()=>{typeInput.value=type;typeInput.dispatchEvent(new Event('change'));},{class:'studio-type-tile','data-object-type-choice':type,'aria-label':objectText[type].label});
      tile.append(el('span',{class:'studio-type-icon','aria-hidden':'true'},objectText[type].icon),el('span',{},objectText[type].short??objectText[type].label));
      typeTiles.append(tile);
    }
    const markType=()=>{if(typeTiles)for(const tile of typeTiles.children)tile.setAttribute('aria-pressed',String(tile.dataset.objectTypeChoice===typeInput.value));};
    const formFields=el('div',{class:'studio-property-fields'});
    const pressFields=el('section',{class:'studio-press-settings',hidden:true});
    const error=el('p',{class:'studio-form-error',role:'alert',hidden:true});
    let inputs={},press=existing?.onPress?copy(existing.onPress):null;
    const actionTypes={none:'No direct action',set:'Set variable',clear:'Clear variable',move:'Move object'};
    function paintPress(){
      pressFields.hidden=typeInput.value!=='button';
      pressFields.replaceChildren();
      if(pressFields.hidden)return;
      const selector=select(Object.keys(actionTypes),press?.type??'none',actionTypes);
      selector.addEventListener('change',()=>{
        const type=selector.value,v=staged.variables[0];
        press=type==='none'?null:type==='move'?{type,target:staged.objects.find(o=>o.type==='character')?.id??staged.objects.find(o=>o.type!=='button')?.id??'',direction:'left'}:type==='set'?{type,variable:v?.id??'',value:initialValue(v?.type??'text')}:{type,variable:v?.id??''};
        paintPress();
      });
      pressFields.append(el('h3',{},'When pressed'),label('Button action',selector));
      if(!press){pressFields.append(el('p',{class:'ed-note'},'Choose an action, or use a script that starts when this button is pressed.'));return;}
      if(press.type==='move'){
        pressFields.append(referenceControl(staged,'object',[],press.target,'Move object',id=>press.target=id));
        const direction=select(['left','right','up','down'],press.direction);
        direction.addEventListener('change',()=>press.direction=direction.value);
        pressFields.append(label('Direction',direction),el('p',{class:'ed-note'},'Moves one square and stops at the edge.'));
      }else{
        const valueHost=el('div',{class:'studio-press-value'});
        function paintValue(){
          valueHost.replaceChildren();
          const v=staged.variables.find(v=>v.id===press.variable);
          if(!v)return;
          if(press.type==='set')valueHost.append(expressionField(staged,press.value,v.type,'Value',value=>press.value=value,{event:false,item:false,iteration:false,kid,features:api.features,booleans:kid?['Yes','No']:null}));
          else valueHost.append(el('p',{class:'ed-note'},'Clears to '+formatExpression(initialValue(v.type),staged)+'.'));
        }
        pressFields.append(referenceControl(staged,'variable',[],press.variable,'Variable',id=>{
          const changed=press.variable!==id;press.variable=id;
          if(changed&&press.type==='set')press.value=initialValue(staged.variables.find(v=>v.id===id)?.type??'text');
          paintValue();
        }),valueHost);paintValue();
      }
      pressFields.append(el('p',{class:'ed-note'},'Runs once per press, as well as any scripts that start when this button is pressed.'));
    }
    function populate(){
      const type=typeInput.value;
      const def=existing ?? makeObject(uniqueName(project,objectLabels[type]),type,slot);
      nameInput.value=def.name;inputs={};formFields.replaceChildren();markType();
      if(type!=='button')press=null;paintPress();
      const props=def.props;
      const more=kid?el('details',{class:'studio-more-settings'},el('summary',{},'More')):null;
      function inputFor(key,title,input,host=formFields) {
        inputs[key]=input;
        if(input.type==='checkbox')input.checked=props[key];
        else input.value=String(props[key]);
        if(host)host.append(label(title,input));
      }
      if(Object.hasOwn(props,'text'))inputFor('text',type==='button'?'Button label':'Starting text',el('textarea',{rows:2,maxlength:4096}));
      if(Object.hasOwn(props,'on'))inputFor('on','On at start',el('input',{type:'checkbox'}));
      if(Object.hasOwn(props,'duration'))inputFor('duration','Length in seconds (0 for a stopwatch)',el('input',{type:'number',min:0,max:86400,step:'any',required:true}));
      for(const [key,title] of [['min','Minimum'],['max','Maximum'],['value','Starting value']]){
        if(Object.hasOwn(props,key))inputFor(key,title,el('input',{type:'number',step:'any',required:true}));
      }
      if(Object.hasOwn(props,'image'))inputFor('image','Picture',select(images,props.image));
      if(Object.hasOwn(props,'shape'))inputFor('shape','Shape',select(shapes,props.shape));
      if(kid){
        const color=select(colors,props.color);inputs.color=color;
        const swatches=el('div',{class:'studio-swatches',role:'group','aria-label':'Color'});
        const markColor=()=>{for(const swatch of swatches.children)swatch.setAttribute('aria-pressed',String(swatch.dataset.color===color.value));};
        for(const name of colors){
          const swatch=button('',()=>{color.value=name;markColor();},{class:'studio-swatch','data-color':name,'aria-label':capitalize(name)});
          swatch.style.setProperty('--swatch',palette[name]);swatches.append(swatch);
        }
        markColor();formFields.append(el('div',{class:'studio-field'},el('span',{},'Color'),swatches));
        // Tap a square instead of typing a column and row.
        inputFor('x','Column',el('input',{type:'number',min:0,max:3,step:1,required:true}),null);
        inputFor('y','Row',el('input',{type:'number',min:0,max:11,step:1,required:true}),null);
        const rows=Math.min(12,Math.max(3,...project.objects.map(o=>o.props.y+2),props.y+2));
        const grid=el('div',{class:'studio-place-grid',role:'group','aria-label':'Starting square'});
        grid.style.setProperty('--rows',rows);
        const markSquare=()=>{const icon=objectText[typeInput.value]?.icon??'•';for(const cell of grid.children){const on=Number(cell.dataset.x)===inputs.x.valueAsNumber&&Number(cell.dataset.y)===inputs.y.valueAsNumber;cell.setAttribute('aria-pressed',String(on));cell.textContent=(cell.dataset.here??'')+(on?icon:'');}};
        for(let y=0;y<rows;y++)for(let x=0;x<4;x++){
          const here=project.objects.filter(o=>o.id!==existing?.id&&o.props.x===x&&o.props.y===y);
          const cell=button(here.map(o=>objectText[o.type]?.icon??'•').join(''),()=>{inputs.x.value=String(x);inputs.y.value=String(y);markSquare();},
            {class:'studio-place-cell','data-x':x,'data-y':y,'data-here':here.map(o=>objectText[o.type]?.icon??'•').join(''),'aria-label':'Column '+(x+1)+', row '+(y+1)+(here.length?' (has '+here.map(o=>o.name).join(', ')+')':'')});
          grid.append(cell);
        }
        markSquare();
        formFields.append(el('div',{class:'studio-field studio-place'},el('span',{},'Where does it start? Tap a square.'),grid));
        formFields.append(more);
        inputFor('size','Size (%)',el('input',{type:'number',min:50,max:150,step:'any',required:true}),more);
        inputFor('rotation','Turn (degrees)',el('input',{type:'number',step:'any',required:true}),more);
        inputFor('visible','Visible at start',el('input',{type:'checkbox'}),more);
        return;
      }
      inputFor('color','Color',select(colors,props.color));
      formFields.append(el('p',{class:'studio-start-position ed-note'},'Starting position · use Move by or Set position blocks to move during a run.'));
      inputFor('x','Column (0–3)',el('input',{type:'number',min:0,max:3,step:1,required:true}));
      inputFor('y','Row (0–11)',el('input',{type:'number',min:0,max:11,step:1,required:true}));
      inputFor('size','Size (%)',el('input',{type:'number',min:50,max:150,step:'any',required:true}));
      inputFor('rotation','Rotation (degrees)',el('input',{type:'number',step:'any',required:true}));
      inputFor('visible','Visible at start',el('input',{type:'checkbox'}));
    }
    typeInput.addEventListener('change',populate);
    typeInput.disabled=Boolean(existing);
    populate();
    const actions=el('div',{class:'studio-form-actions'},el('button',{type:'submit',class:'studio-primary'},existing?'Apply changes':'Add object'));
    if(existing){
      actions.append(button('Duplicate',()=>{
        const clone=copy(existing);clone.id=identifier('o');clone.name=uniqueName(project,existing.name+' copy');delete clone.role;
        const spot=vacant(project,existing.props.y*4+existing.props.x+1);clone.props.x=spot%4;clone.props.y=Math.floor(spot/4);
        if(api.edit(p=>{p.objects.push(clone);})!==false)close();
      }),button('Remove',()=>{
        const uses=referencesTo(project,'object',existing.id);
        if(uses.length){showError(existing.name+' is used by '+uses.join(', ')+'. Choose a different object in those instructions first.');return;}
        if(api.edit(p=>{p.objects=p.objects.filter(o=>o.id!==existing.id);})!==false)close();
      },{class:'studio-destructive'}));
    }
    function showError(message){error.hidden=false;text(error,message);}
    form.addEventListener('submit',event=>{
      event.preventDefault();
      try{
        const name=validName(nameInput.value.trim()),type=typeInput.value;
        const obj=existing?copy(existing):makeObject(name,type,slot);
        obj.name=name;
        for(const [key,input] of Object.entries(inputs)){
          obj.props[key]=input.type==='checkbox'?input.checked:input.type==='number'?input.valueAsNumber:input.value;
        }
        validProps(type,obj.props);
        if(type==='button'&&press)obj.onPress=copy(press);else delete obj.onPress;
        if(api.edit(p=>{
          for(const key of ['variables','objects','workflows']){
            const originalIds=new Set(project[key].map(e=>e.id));
            for(const e of staged[key])if(!originalIds.has(e.id))p[key].push(copy(e));
          }
          if(existing)p.objects[p.objects.findIndex(o=>o.id===existing.id)]=obj;
          else p.objects.push(obj);
        },{throwOnError:true})!==false)close();
      }catch(err){showError(err.message);}
    });
    if(typeTiles)form.append(el('div',{class:'studio-field'},el('span',{},'What kind?'),typeTiles),label('Name',nameInput),pressFields,formFields,error,actions);
    else if(kid)form.append(el('p',{class:'ed-note'},objectText[existing.type].icon+' '+objectText[existing.type].label),label('Name',nameInput),pressFields,formFields,error,actions);
    else form.append(label('Object type',typeInput),label('Object name',nameInput),pressFields,formFields,error,actions);
    body.append(form);
  });
}

function objectList(api){
  dialog('Playground objects',(body,close)=>{
    const list=el('div',{class:'studio-object-list'});
    if(!api.project.objects.length)list.append(el('p',{},'Add an object to your playground.'));
    for(const o of api.project.objects){
      const label=o.name+' · '+objectLabels[o.type]+' · ('+o.props.x+', '+o.props.y+')'+(o.props.visible?'':' · Hidden');
      list.append(button(label,()=>{close();configureObject(api,o);}));
    }
    body.append(list);
  });
}

function addTile(board,o,apiProvider,interact) {
  const tile=el('div',{class:'studio-object','data-object-id':o.id,'data-object-name':o.name,'data-object-type':o.type});
  const name=el('span',{class:'studio-object-name'},o.name);
  const graphic=el('span',{class:'studio-object-graphic','aria-hidden':'true'});
  const value=el('span',{class:'studio-object-value','data-object-value':true});
  const face=el('span',{class:'studio-object-face'},graphic,value);
  const control=button('',()=>{
    const api=apiProvider();
    if(!api.running)configureObject(api,o);
    else if(api.runtime.status==='running')interact(o.id);
  },{'data-object-control':true});
  control.append(name,face);
  tile.append(control);
  let range=null,meter=null,picture=null,timerState=null;
  if(o.type==='slider'){
    range=el('input',{type:'range','aria-label':o.name,'data-object-slider':true});
    let changedOnPointer=false;
    range.addEventListener('pointerdown',()=>{changedOnPointer=false;});
    range.addEventListener('input',()=>{if(apiProvider().runtime?.status==='running'){changedOnPointer=true;interact(o.id,range.valueAsNumber);}});
    range.addEventListener('click',()=>{if(!changedOnPointer&&apiProvider().runtime?.status==='running')interact(o.id,range.valueAsNumber);});
    tile.append(range);
  }
  if(o.type==='progress'){meter=el('progress',{'aria-label':o.name});tile.append(meter);}
  if(o.type==='image'||o.type==='character'){
    picture=el('img',{alt:'',draggable:false,width:40,height:40});graphic.append(picture);
  }
  if(o.type==='light')graphic.classList.add('studio-lamp');
  if(o.type==='switch')graphic.classList.add('studio-toggle');
  if(o.type==='shape')graphic.classList.add('studio-shape');
  if(o.type==='timer'){
    text(graphic,'◷');timerState=el('small',{class:'studio-object-state'});control.append(timerState);
  }
  tile.addEventListener('dragstart',e=>{
    if(apiProvider().running||!e.dataTransfer){e.preventDefault();return;}
    e.dataTransfer.setData('application/x-automation-lab-object',o.id);e.dataTransfer.effectAllowed='move';
  });
  let pictureKey=null,previousProps=null,previousStatus=null,previousTime='';
  return {tile,update(p,api){
    const rt=api.runtime,live=api.running,canPress=rt?.status==='running';
    tile.classList.toggle('studio-object-error',rt?.error?.objectId===o.id);
    const time=o.type==='timer'?((rt?.property(o.id,'elapsed')??0).toFixed(1)+'/'+rt?.timers.get(o.id)?.state):'';
    if(previousProps===p && previousStatus===rt?.status && previousTime===time)return;
    previousProps=p;previousStatus=rt?.status;previousTime=time;
    tile.draggable=!live;
    tile.style.setProperty('--object-color',palette[p.color]);
    face.style.setProperty('--object-rotation',p.rotation+'deg');
    face.style.setProperty('--object-scale',String(p.size/100));
    if(picture && pictureKey!==p.image){
      pictureKey=p.image;picture.src=new URL('../assets/'+p.image+'.png',import.meta.url).href;
    }
    if(o.type==='shape')graphic.dataset.shape=p.shape;
    const type=o.type;
    let shown='';
    if(type==='light'||type==='switch'){shown=p.on?'On':'Off';if(type==='light'&&!api.kid)shown+=' · '+capitalize(p.color);}
    else if(type==='timer'){
      const seconds=rt?.property(o.id,'elapsed')??0;
      const elapsed=p.duration>0?Math.max(0,p.duration-seconds):seconds;
      shown=elapsed.toFixed(1)+' s';
      const state=rt?.timers.get(o.id)?.state;
      const reading=p.duration>0?'Remaining · '+seconds.toFixed(1)+' s elapsed':'Elapsed';
      text(timerState,reading+(state&&live?' · '+capitalize(state):''));
    }else if(Object.hasOwn(p,'text'))shown=p.text;
    else if(Object.hasOwn(p,'value'))shown=String(p.value);
    else if(type==='shape')shown=capitalize(p.shape);
    else shown=o.name;
    text(value,shown);
    // Show the name once: a button labelled with its own name, or a character, needs no second caption.
    name.hidden=shown===o.name;
    tile.dataset.on=String(Boolean(p.on));
    control.setAttribute('aria-label',live?(type==='button'?(p.text && p.text!==o.name?o.name+' · '+p.text:o.name):o.name+' · '+shown):'Edit '+o.name);
    if(!live&&o.onPress){const a=o.onPress;const target=a.type==='move'?api.project.objects.find(x=>x.id===a.target)?.name:api.project.variables.find(x=>x.id===a.variable)?.name;control.title='When pressed: '+(a.type==='move'?'Move '+target+' '+a.direction:a.type==='clear'?'Clear '+target:'Set '+target+' to '+formatExpression(a.value,api.project));}else control.removeAttribute('title');
    control.disabled=live && (!canPress||type==='slider');
    if(type==='switch'&&live)control.setAttribute('aria-pressed',String(p.on));else control.removeAttribute('aria-pressed');
    if(range){
      range.min=String(p.min);range.max=String(p.max);range.step='any';
      if(range.valueAsNumber!==p.value)range.value=String(p.value);
      range.disabled=!canPress;
    }
    if(meter){meter.max=p.max-p.min;meter.value=p.value-p.min;}
    // Accessibility targets keep their physical size while the visual content rotates and scales.
    tile.hidden=!p.visible;
    return shown;
  }};
}

/** Keep ranges and controls in the DOM as values, position and visibility change. */
export function createPlayground(container, apiProvider, interact) {
  const bar=el('div',{class:'studio-panel-heading'},el('h2',{},'Playground'));
  const tools=el('div',{class:'studio-panel-tools'});
  const add=button('Add object',()=>configureObject(apiProvider()),{class:'studio-secondary'});
  if(apiProvider().kid){add.textContent='+ Add object';add.setAttribute('aria-label','Add object');}
  const objects=button('Objects',()=>objectList(apiProvider()));
  const tap=button('Tap playground',()=>interact(null));
  tools.append(add,objects,tap);bar.append(tools);
  const board=el('div',{class:'studio-board','data-playground-board':true,'aria-label':'Playground grid'});
  const scroll=el('div',{class:'studio-board-scroll'},board);
  const empty=el('p',{class:'studio-board-empty'},'Add a button, light, display, or another object.');
  board.addEventListener('click',event=>{
    if(apiProvider().runtime?.status==='running' && !event.target.closest('[data-object-id]'))interact(null);
  });
  board.addEventListener('dragover',e=>{if(!apiProvider().running&&e.dataTransfer?.types.includes('application/x-automation-lab-object'))e.preventDefault();});
  board.addEventListener('drop',e=>{
    const id=e.dataTransfer?.getData('application/x-automation-lab-object');
    const api=apiProvider();
    if(!id||api.running||!api.project.objects.some(o=>o.id===id))return;
    e.preventDefault();const rect=board.getBoundingClientRect();
    const x=Math.min(3,Math.max(0,Math.floor((e.clientX-rect.left)/rect.width*4)));
    const rowRects=[...board.children].map(node=>({row:Number(node.dataset.row),rect:node.getBoundingClientRect()}));
    const exact=rowRects.find(item=>e.clientY>=item.rect.top&&e.clientY<=item.rect.bottom);
    const visibleRows=Number(board.dataset.rows);
    const y=exact?.row??Math.min(11,Math.max(0,Math.floor((e.clientY-rect.top)/rect.height*visibleRows)));
    api.edit(project=>{const o=project.objects.find(o=>o.id===id);o.props.x=x;o.props.y=y;});
  });
  // Kid mode shows variables as live boxes under the playground instead of a separate tab.
  const monitors=el('section',{class:'studio-monitors','aria-label':'Variables',hidden:true});
  container.replaceChildren(bar,scroll,empty,monitors);
  let definition=null,tiles=new Map(),groups=new Map(),layoutKey='',monitorKey='',values=new Map();
  function paintMonitors(api){
    const project=api.project,key=JSON.stringify([api.running,project.variables.map(v=>[v.id,v.name])]);
    if(key===monitorKey)return;
    monitorKey=key;values=new Map();monitors.replaceChildren(el('h3',{class:'studio-monitors-title'},'📦 Variables'));
    const list=el('div',{class:'studio-monitor-list'});
    for(const v of project.variables){
      const value=el('output',{class:'studio-monitor-value','data-monitor-value':v.id});values.set(v.id,value);
      const chip=button('',()=>{
        const now=apiProvider();if(now.running)return;
        variableForm(now.project,v,kinds,updated=>now.edit(p=>{p.variables[p.variables.findIndex(item=>item.id===v.id)]=copy(updated);}),[]);
      },{class:'studio-monitor','data-monitor':v.id,'aria-label':v.name,disabled:api.running});
      chip.append(el('span',{class:'studio-monitor-name'},v.name),value);list.append(chip);
    }
    if(!api.running){
      const create=button('+ Variable',()=>{
        const now=apiProvider();
        variableForm(now.project,null,kinds,variable=>now.edit(p=>{p.variables.push(copy(variable));}));
      },{class:'studio-monitor-add','aria-label':'New variable'});
      list.append(create);
    }
    if(!project.variables.length&&api.running)list.append(el('p',{class:'ed-note'},'No variables yet.'));
    monitors.append(list);
  }
  function update(){
    const api=apiProvider(),project=api.project,rt=api.runtime;
    if(project!==definition){
      definition=project;board.replaceChildren();tiles=new Map();groups=new Map();layoutKey='';
      for(const o of project.objects)tiles.set(o.id,addTile(board,o,apiProvider,interact));
    }
    const positions=[];
    for(const o of project.objects){
      const p=rt?.state.objects[o.id]??o.props;
      tiles.get(o.id).update(p,api);
      if(p.visible)positions.push({o,x:p.x,y:p.y});
    }
    const key=JSON.stringify(positions.map(({o,x,y})=>[o.id,x,y]));
    if(key!==layoutKey){
      layoutKey=key;
      const occupied=new Set(positions.map(item=>item.y*4+item.x));
      const maxY=positions.reduce((max,item)=>Math.max(max,item.y),1);
      board.style.gridTemplateRows='repeat('+(maxY+1)+', minmax(var(--studio-cell-height), auto))';
      board.dataset.rows=String(maxY+1);
      for(const {o,x,y} of positions){
        const slot=y*4+x;
        if(!groups.has(slot)){
          const group=el('div',{class:'studio-cell','data-row':y,'data-column':x});
          groups.set(slot,group);board.append(group);
        }
        const group=groups.get(slot),node=tiles.get(o.id).tile;
        if(node.parentNode!==group)group.append(node);
        let width=1;
        // A display uses otherwise empty space to make longer output easy to read.
        if(['text','number','counter','timer','progress'].includes(o.type)){
          while(x+width<4&&!occupied.has(slot+width))width++;
        }
        group.style.gridColumn=(x+1)+' / span '+width;group.style.gridRow=String(y+1);
      }
      for(const [slot,group] of groups){if(!occupied.has(slot)){group.remove();groups.delete(slot);}}
    }
    empty.hidden=project.objects.length>0;
    monitors.hidden=!api.kid;
    if(api.kid){
      paintMonitors(api);
      for(const v of project.variables){
        const live=rt?.state?.variables,shown=live&&Object.hasOwn(live,v.id)?live[v.id]:v.initial;
        const node=values.get(v.id);if(node)text(node,Array.isArray(shown)?'['+display(shown)+']':display(shown));
      }
    }
    add.hidden=api.running;objects.hidden=api.running;
    tap.hidden=rt?.status!=='running'||!project.workflows.some(w=>w.trigger.type==='tap');
    scroll.dataset.live=String(api.running);
  }
  update();
  return {update};
}
