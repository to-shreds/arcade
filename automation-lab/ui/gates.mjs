import { el,button } from './dom.mjs';
import { gateValue,gates } from '../core/expressions.mjs';
import { project,flow,b as block,op,prop } from '../content/kit.mjs';
const ns='http://www.w3.org/2000/svg';
function svgPart(tag,attrs){
  const node=document.createElementNS(ns,tag);for(const [key,value] of Object.entries(attrs))node.setAttribute(key,value);return node;
}
function diagram(gate,a,b,out){
  const svg=svgPart('svg',{viewBox:'0 0 256 118',role:'img','aria-label':gate+' gate. Output '+(out?'on':'off')});
  function path(d,active=false,fill='none'){svg.append(svgPart('path',{d,fill,stroke:active?'#6af1ca':'#a9b9d2','stroke-width':3,'stroke-linecap':'round','stroke-linejoin':'round'}));}
  const inverse=['NOT','NOR','NAND'].includes(gate);
  if(gate==='NOT')path('M12 59H77',a);
  else{path('M12 32H78',a);path('M12 86H78',b);}
  if(gate==='NOT')path('M77 17L158 59L77 101Z',true,'#172d37');
  else if(gate==='AND'||gate==='NAND')path('M75 13H109C176 13 176 105 109 105H75Z',true,'#172d37');
  else{path('M63 15Q87 59 63 103Q127 111 162 59Q127 7 63 15Z',true,'#172d37');if(gate==='XOR')path('M52 15Q76 59 52 103',true);}
  const end=gate==='AND'||gate==='NAND'?160:162;
  if(inverse)svg.append(svgPart('circle',{cx:end+6,cy:59,r:6,fill:'#111e30',stroke:'#6af1ca','stroke-width':3}));
  path('M'+(end+(inverse?12:0))+' 59H244',out);
  for(const [x,y,state] of gate==='NOT'?[[12,59,a],[244,59,out]]:[[12,32,a],[12,86,b],[244,59,out]])svg.append(svgPart('circle',{cx:x,cy:y,r:5,fill:state?'#6af1ca':'#111e30',stroke:'#c7d7e5','stroke-width':2}));
  return svg;
}
const stateWord=state=>state?'On · 1':'Off · 0';
export function gateLab(host,onBack,onBuild){
  let a=false,b=false;
  const chain=[{gate:'AND',left:'A',right:'B'}];
  const render=(focusKey)=>{
    host.replaceChildren();
    const screen=el('section',{class:'library-screen gate-screen'},button('← Learn',onBack),el('h1',{},'Logic gates'),el('p',{},'A gate reads its inputs and produces one true or false output.'));
    const controls=el('div',{class:'gate-inputs'});
    for(const input of ['A','B']){
      const current=input==='A'?a:b;
      controls.append(button(input+' · '+stateWord(current),()=>{if(input==='A')a=!a;else b=!b;render('input-'+input);},{'aria-pressed':String(current),'data-gate-key':'input-'+input}));
    }
    screen.append(controls);
    function choose(label,options,current,key,change){
      const select=el('select',{'aria-label':label,'data-gate-key':key},...options.map(value=>el('option',{value},value)));
      select.value=current;select.onchange=()=>{change(select.value);render(key);};return el('label',{},label,select);
    }
    const values={A:a,B:b},expressions={A:prop('a','on'),B:prop('b','on')};
    for(const [i,stage] of chain.entries()){
      const name='Gate '+(i+1),sources=Object.keys(values),left=values[stage.left],right=values[stage.right];
      const out=gateValue(stage.gate,left,right);
      const card=el('article',{class:'gate-card'},el('h2',{},name),choose('Gate type',Object.keys(gates),stage.gate,'gate-'+i,v=>stage.gate=v));
      if(chain.length>1){card.append(choose('First input',sources,stage.left,'left-'+i,v=>stage.left=v));if(stage.gate!=='NOT')card.append(choose('Second input',sources,stage.right,'right-'+i,v=>stage.right=v));}
      card.append(diagram(stage.gate,left,right,out),el('strong',{},'Output · '+stateWord(out)),el('p',{},gates[stage.gate]));
      const table=el('table',{},el('caption',{},'Truth table'),el('thead',{},el('tr',{},...[stage.left,...(stage.gate==='NOT'?[]:[stage.right]),'Output'].map(l=>el('th',{scope:'col'},l)))));
      const body=el('tbody');
      for(const first of [false,true])for(const second of stage.gate==='NOT'?[false]:[false,true]){
        const selected=first===left&&(stage.gate==='NOT'||second===right);
        const states=[first,...(stage.gate==='NOT'?[]:[second]),gateValue(stage.gate,first,second)];
        body.append(el('tr',{class:selected?'current-row':'','aria-current':selected?'true':null},...states.map((v,k)=>el('td',{},stateWord(v)+(selected&&k===states.length-1?' ✓':'')))));
      }
      table.append(body);card.append(table);screen.append(card);values[name]=out;
      expressions[name]=op(stage.gate,expressions[stage.left],...(stage.gate==='NOT'?[]:[expressions[stage.right]]));
    }
    const tools=el('div',{class:'actions'});
    if(chain.length<6)tools.append(button('Add a gate',()=>{chain.push({gate:'NOT',left:'Gate '+chain.length,right:'B'});render('gate-'+(chain.length-1));}));
    if(chain.length>1)tools.append(button('Remove last gate',()=>{chain.pop();render();}));
    tools.append(button('Open as workflow',()=>{
      const outputs=[block('light',{target:'lamp',value:expressions['Gate '+chain.length]})];
      const flows=[flow('main','Start',{type:'start'},[block('call',{workflow:'check'})]),
        ...['a','b'].map(id=>flow('flip-'+id,'Switch '+id.toUpperCase(),{type:'switch',source:id},[block('call',{workflow:'check'})])),
        flow('check','Evaluate circuit',{type:'manual'},outputs)];
      onBuild(project('Gate circuit',[],[['a','Input A','switch',{on:a}],['b','Input B','switch',{on:b}],['lamp','Output','light']],flows));
    }));
    screen.append(tools);host.append(screen);if(focusKey)host.querySelector('[data-gate-key="'+focusKey+'"]')?.focus({preventScroll:true});
  };
  render();
}
