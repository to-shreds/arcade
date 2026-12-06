import {b,flow} from './kit.mjs';

export const button = (id,label,props={}) => [id,label,'button',{text:label,...props}];
export const textDisplay = (id,label,initial='') => [id,label,'text',{text:initial}];
export const numberDisplay = (id,label) => [id,label,'number',{}];
export const slider = (id,label,min,max,value) => [id,label,'slider',{min,max,value}];
export const onPress = (source,name,body) => flow('when-'+source,name,{type:'button',source},body);
export const show = (target,value) => b('display',{target,value});
export const assign = (variable,value) => b('set',{variable,value});
export const change = (variable,amount) => b('change',{variable,amount});
export const ask = (kind,variable,question,choices=[]) => b('ask',{kind,variable,question,choices});
export const branch = (condition,yes,no=[]) => b('if',{condition},yes,no);
export const broadcast = (name,value='') => b('send',{name,value});
export const wait = seconds => b('wait',{seconds});
export const sumRange = limit => Array.from({length:limit},(_,i)=>i+1).reduce((a,x)=>a+x,0);
export const seeds = [169, 7219, 31234, 987654, 3481721536];
// Read the playground as a player would. A light can be hidden while it is
// off, and a cleared message can disappear between visible messages.
export function scene(t,options) {
  const s=t.run(options);
  return {...s,read(role,property){
    const value=s.read(role,property);
    const blank=(property==='on'&&value===false)||(property==='text'&&value==='');
    if(property!=='visible'&&!blank){
      const object=s.runtime.project.objects.find(o=>(o.role??o.id)===role);
      t.ok(s.read(role,'visible'),object.name+' should be visible when the player reads it.');
    }
    return value;
  }};
}
export function propertyWrites(s,role,property) {
  const object=s.runtime.project.objects.find(o=>(o.role??o.id)===role);
  if(!object)throw new Error('Restore the starting playground object “'+role+'”.');
  let visible=object.props.visible,current=object.props[property];
  const records=[];
  for(const entry of s.events('property',role)){
    if(entry.property===property){
      current=entry.value;
      if(visible)records.push(entry);
    }else if(entry.property==='visible'){
      if(!visible&&entry.value)records.push({...entry,property,value:current,changed:true});
      visible=entry.value;
    }
  }
  return records;
}
export function expectPrompt(t,s,kind) {
  t.ok(s.runtime.prompts.length>0,'The workflow needs to ask for an answer here.');
  t.equal(s.runtime.prompts[0].kind,kind,'Check the type of answer the question accepts.');
}
export function answer(t,s,kind,value) {
  expectPrompt(t,s,kind);
  s.answer(value);
}
