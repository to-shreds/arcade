// Compile typed shorthand to portable stable-ID references and existing expression nodes.
import { globalVariable, globalType, globalVariables } from '../core/globals.mjs';

export function quickNotation(name,braced=false) {
  return !braced&&/^[A-Za-z_][A-Za-z0-9_]*$/.test(name)
    ? '%'+name : '%{'+name.replace(/\\/g,'\\\\').replace(/}/g,'\\}')+'}';
}
const fold=name=>name.toLowerCase();
const tokenStart=c=>Boolean(c&&/[{A-Za-z_]/.test(c));
export function literalNotation(value) {
  // Ordinary percent signs (even repeated ones) are literal. Only escape actual token starts.
  return value.replace(/\\/g,'\\\\').replace(/%(?=[{A-Za-z_])/g,'\\%');
}
export function checkVariableName(variables,name,id) {
  if(globalVariable(name))throw new Error('%'+name+' is a built-in variable. Choose another name.');
  if(variables.some(v=>v.id!==id&&fold(v.name)===fold(name)))throw new Error('A variable with this name already exists. Capital letters do not make a new variable.');
}
function lookupVariable(variables,name) {
  const builtin=globalVariable(name);
  if(builtin)return {special:builtin.name};
  const matches=variables.filter(v=>fold(v.name)===fold(name));
  if(matches.length>1)throw new Error('More than one variable is named '+name+'. Choose it from the variable list or rename it.');
  if(!matches.length)throw new Error('No variable named '+name+'. Create it in Variables or check the spelling.');
  return {var:matches[0].id};
}
function variableType(ref,variables) {
  return ref.special?globalType(ref.special):variables.find(v=>v.id===ref.var)?.type;
}
export function variableChoices(variables,expected='any',mode='text') {
  const compatible=type=>mode==='number'?type==='number':expected==='any'||expected==='text'||expected===type;
  const custom=variables.filter(v=>compatible(v.type)).map(v=>({
    name:v.name,type:v.type,label:v.type,
    disabled:Boolean(globalVariable(v.name)||variables.filter(x=>fold(x.name)===fold(v.name)).length!==1)
  }));
  return [{label:'Project variables',items:custom},{label:'Built-in variables (read-only)',items:globalVariables.filter(v=>compatible(v.type))}];
}
export function parseQuickValue(source,variables,expected='any',literal='text') {
  const parts=[];let buffer='';
  const flush=()=>{if(buffer){parts.push(buffer);buffer='';}};
  for(let i=0;i<source.length;){
    if(source[i]==='\\'&&(source[i+1]==='\\'||(source[i+1]==='%'&&tokenStart(source[i+2])))){
      buffer+=source[i+1];i+=2;continue;
    }
    if(source[i]!=='%'){buffer+=source[i++];continue;}
    const next=source[i+1];
    let name;
    if(next==='{'){
      let j=i+2;name='';
      while(j<source.length&&source[j]!=='}'){
        if(source[j]==='\\'&&(source[j+1]==='\\'||source[j+1]==='}')){name+=source[j+1];j+=2;}
        else name+=source[j++];
      }
      if(j===source.length)throw new Error('Finish the variable name with }.');
      i=j+1;
    }else{
      const match=source.slice(i+1).match(/^[A-Za-z_][A-Za-z0-9_]*/);
      if(!match){buffer+='%';i++;continue;}
      name=match[0];i+=name.length+1;
    }
    const ref=lookupVariable(variables,name);
    flush();parts.push(ref);
  }
  flush();
  const refs=parts.filter(p=>typeof p==='object');
  if(refs.length===1&&parts.length===1){
    const ref=refs[0],type=variableType(ref,variables);
    const need=literal==='number'?'number':expected;
    if(need==='any'||need===type)return ref;
    if(need==='text')return {op:'join',args:['',ref]};
    const name=ref.special||variables.find(v=>v.id===ref.var)?.name;
    throw new Error('This field needs a '+need+' variable. '+name+' contains '+type+'.');
  }
  if(refs.length){
    if(expected!=='text'&&expected!=='any'||literal==='number'||literal==='reference')throw new Error('Use a single %variable in this field, without extra text.');
    function join(list){if(list.length===1)return list[0];const mid=Math.floor(list.length/2);return {op:'join',args:[join(list.slice(0,mid)),join(list.slice(mid))]};}
    return join(parts);
  }
  const value=parts.join('');
  if(literal==='reference')throw new Error('Type % followed by a variable name, such as %Count.');
  if(literal==='number'){
    if(!/^[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i.test(value.trim())||!Number.isFinite(Number(value)))throw new Error('Enter a number or a %variable.');
    return Number(value);
  }
  return value;
}
export function quickExpressionText(value,variables) {
  const parts=[];
  function flatten(v){
    if(typeof v==='string'){
      if(typeof parts.at(-1)==='string')parts[parts.length-1]+=v;else parts.push(v);
      return true;
    }
    if(!v||typeof v!=='object'||Array.isArray(v))return false;
    if(v.var){
      const variable=variables.find(item=>item.id===v.var);
      if(!variable||globalVariable(variable.name)||variables.filter(item=>fold(item.name)===fold(variable.name)).length!==1)return false;
      parts.push({name:variable.name});return true;
    }
    if(v.special&&globalType(v.special)){parts.push({name:v.special});return true;}
    return v.op==='join'&&v.args.length===2&&flatten(v.args[0])&&flatten(v.args[1]);
  }
  if(!flatten(value))return null;
  return parts.map(part=>typeof part==='string'?literalNotation(part):quickNotation(part.name,Boolean(value?.op==='join'))).join('');
}
