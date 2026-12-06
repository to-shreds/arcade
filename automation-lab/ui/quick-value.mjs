// Editor-only shorthand. Compile to the existing portable AST; no runtime or schema changes.
export function quickNotation(name,braced=false) {
  return !braced&&/^[A-Za-z_][A-Za-z0-9_]*$/.test(name)
    ? '%'+name : '%{'+name.replace(/\\/g,'\\\\').replace(/}/g,'\\}')+'}';
}

export function literalNotation(value) { return value.replace(/%(?=[%{A-Za-z_])/g,'%%'); }

function lookupVariable(variables,name) {
  const exact=variables.filter(v=>v.name===name);
  const matches=exact.length?exact:variables.filter(v=>v.name.toLowerCase()===name.toLowerCase());
  if(matches.length>1)throw new Error('More than one variable is named '+name+'. Choose it from the variable list or rename it.');
  if(!matches.length)throw new Error('No variable named '+name+'. Create it in Variables or check the spelling.');
  return matches[0];
}

export function parseQuickValue(source,variables,expected='any',literal='text') {
  const parts=[];let buffer='';
  const flush=()=>{if(buffer){parts.push(buffer);buffer='';}};
  for(let i=0;i<source.length;){
    if(source[i]!=='%'){buffer+=source[i++];continue;}
    const next=source[i+1];
    if(next==='%'){buffer+='%';i+=2;continue;}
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
    const variable=lookupVariable(variables,name);
    flush();parts.push({var:variable.id});
  }
  flush();
  const refs=parts.filter(p=>typeof p==='object');
  if(refs.length===1&&parts.length===1){
    const ref=refs[0],type=variables.find(v=>v.id===ref.var).type;
    if(expected==='any'||expected===type)return ref;
    if(expected==='text')return {op:'join',args:['',ref]};
    throw new Error('This field needs a '+expected+' variable. '+variables.find(v=>v.id===ref.var).name+' contains '+type+'.');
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
  function format(v,template=false){
    // In a template, escape every percent: a trailing literal % can meet a following token.
    if(typeof v==='string')return template?v.replace(/%/g,'%%'):literalNotation(v);
    if(!v||typeof v!=='object'||Array.isArray(v))return null;
    if(v.var){
      const variable=variables.find(item=>item.id===v.var);
      if(!variable||variables.filter(item=>item.name===variable.name).length!==1)return null;
      return quickNotation(variable.name,template);
    }
    if(v.op!=='join'||v.args.length!==2)return null;
    const a=format(v.args[0],true),b=format(v.args[1],true);
    return a===null||b===null?null:a+b;
  }
  return format(value);
}
