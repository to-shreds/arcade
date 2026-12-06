import { newProject,makeVariable,makeObject,makeWorkflow,validateProject,walk } from '../core/model.mjs';
import { blocks,createBlock } from '../core/registry.mjs';
import { copy,ensure,identifier,same,randomSource,display } from '../core/values.mjs';
import { Runtime } from '../core/runtime.mjs';

export const v=id=>({var:id});
export const prop=(id,property)=>({object:id,property});
export const op=(op,...args)=>({op,args});
export const special=key=>({special:key});
export function b(type,args={},body=[],otherwise=[],elseIf=[]){
  const definition=blocks[type];ensure(definition,'Unknown curriculum instruction '+type);
  const block={id:identifier('b'),type,args:copy(args)};
  if(definition.structure)block.body=body;
  if(definition.structure==='branches'){block.otherwise=otherwise;block.elseIf=elseIf;}
  return block;
}
export function flow(id,name,trigger,blocks){return {...makeWorkflow(name,trigger,id),blocks};}
export function project(name,variables,objects,workflows){
  const p=newProject(name);
  p.variables=variables.map(([id,label,type,initial])=>({...makeVariable(label,type,initial,id),role:id}));
  p.objects=objects.map(([id,label,type,props],index)=>{
    const o=makeObject(label,type,index,id);Object.assign(o.props,props);o.role=id;return o;
  });
  p.workflows=workflows;
  for(const w of workflows)walk(w.blocks,block=>{block.args={...createBlock(block.type,p,block.id).args,...block.args};});
  return validateProject(p);
}
export const groups=['Sequential actions','Timing','Variables','Conditions','Logic gates','Loops','Events','Randomness','Combined logic','Independent mini-apps'];
export function challenge(number,title,objective,hint,solution,cases,starter){
  return {id:number,number,title,objective,hint,group:groups[Math.floor((number-1)/5)],solution,cases,
    starter:starter??(()=>{const p=solution();for(const w of p.workflows)w.blocks=[];return p;})};
}
function testContext(submission){
  const equal=(actual,expected,description='Result')=>{
    ensure(same(actual,expected),description+' — expected '+JSON.stringify(expected)?.slice(0,220)+', observed '+JSON.stringify(actual)?.slice(0,220)+'.');
  };
  function run({seed=1,inputs=[],initialVariables={},initialObjects={}}={}){
    const p=copy(submission),objects=new Map(p.objects.map(o=>[o.role??o.id,o])),variables=new Map(p.variables.map(v=>[v.role??v.id,v]));
    const getObject=role=>{const o=objects.get(role);ensure(o,'Restore the starting playground object “'+role+'”.');return o;};
    const getVariable=role=>{const v=variables.get(role);ensure(v,'Restore the starting variable “'+role+'”.');return v;};
    for(const [key,val] of Object.entries(initialVariables))getVariable(key).initial=copy(val);
    for(const [key,values] of Object.entries(initialObjects))Object.assign(getObject(key).props,copy(values));
    const records=[],answers=[...inputs];let observed=0, footprint=0;
    const runtime=new Runtime(p,{random:randomSource(seed),input:()=>answers.shift(),observe:entry=>{
      ensure(++observed<=60000,'This check produced too many actions. Look for a loop or repeated event.');
      footprint+=entry.message.length+(typeof entry.value==='string'?entry.value.length:0);
      if(Array.isArray(entry.value))for(const item of entry.value)footprint+=typeof item==='string'?item.length:16;
      ensure(footprint<=4194304,'This check produced too much output. Review repeats and output blocks.');
      records.push(entry);
    }});
    function settle(ms=0){
      runtime.advance(ms,30000);ensure(!runtime.error,runtime.error?.message);return probe;
    }
    const probe={runtime,press(role,value){runtime.interact(getObject(role).id,value);return settle();},tap(){runtime.interact(null);return settle();},
      wait:settle,answer(value){ensure(runtime.prompts.length,'The workflow did not ask for an answer.');runtime.answer(runtime.prompts[0].id,value);return settle();},
      read:(role,property)=>runtime.property(getObject(role).id,property),variable:role=>runtime.variable(getVariable(role).id),
      events:(kind,role)=>records.filter(e=>(kind===undefined||e.kind===kind)&&(role===undefined||e.target===(objects.get(role)??variables.get(role))?.id)),
      outputs:role=>probe.events('display',role).map(e=>e.value)};
    runtime.run();settle();return probe;
  }
  return {run,equal,ok:(ok,message)=>ensure(ok,message)};
}
export function verify(definition,submission){
  try{validateProject(submission);for(const check of definition.cases)check(testContext(submission));
    return {pass:true,message:definition.cases.length===1?'Behavior check passed.':'All '+definition.cases.length+' behavior checks passed.'};
  }catch(error){return {pass:false,message:error.message};}
}
export async function verifyAsync(definition,submission,{signal}={}){
  try{const snapshot=copy(validateProject(submission));
    for(const check of definition.cases){await new Promise(resolve=>setTimeout(resolve,0));ensure(!signal?.aborted,'Check cancelled.');check(testContext(snapshot));}
    return {pass:true,message:definition.cases.length===1?'Behavior check passed.':'All '+definition.cases.length+' behavior checks passed.'};
  }catch(error){return {pass:false,message:error.message};}
}
