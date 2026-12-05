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
export function propertyWrites(s,role,property) {
  return s.events('property',role).filter(entry=>entry.property===property);
}
export function expectPrompt(t,s,kind) {
  t.ok(s.runtime.prompts.length>0,'The workflow needs to ask for an answer here.');
  t.equal(s.runtime.prompts[0].kind,kind,'Check the type of answer the question accepts.');
}
export function answer(t,s,kind,value) {
  expectPrompt(t,s,kind);
  s.answer(value);
}
export function expectReads(t,s,checks) {
  for(const [role,property,expected,message] of checks)t.equal(s.read(role,property),expected,message);
}
