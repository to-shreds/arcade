export function el(tag,attributes={},...children){
  const node=document.createElement(tag);
  for(const [key,val] of Object.entries(attributes||{})){
    if(val===undefined||val===null||val===false)continue;
    if(key==='class'||key==='className')node.className=val;
    else if(key==='dataset')Object.assign(node.dataset,val);
    else if(key==='style'&&typeof val==='object')Object.assign(node.style,val);
    else if(key.startsWith('on')&&typeof val==='function')node.addEventListener(key.slice(2).toLowerCase(),val);
    else if(key==='text'||key==='textContent')node.textContent=val;
    else if(['checked','disabled','selected','value','hidden','open','tabIndex','htmlFor'].includes(key))node[key]=val;
    else node.setAttribute(key,val===true?'':String(val));
  }
  for(const item of children.flat(Infinity))if(item!==null&&item!==undefined&&item!==false)node.append(item);
  return node;
}
export const button=(label,onClick,attrs={})=>el('button',{type:'button',...attrs,onclick:onClick},label);
let modalId=0;
export function dialog(title,build){
  const opener=document.activeElement,id='lab-dialog-'+(++modalId);
  const box=el('dialog',{'aria-labelledby':id,class:'lab-dialog'});
  const body=el('div',{class:'dialog-body'});
  const close=()=>{if(box.open)box.close();else box.remove();};
  const head=el('div',{class:'dialog-head'},el('h2',{id},title),button('Close',close,{'aria-label':'Close '+title}));
  box.append(head,body);document.body.append(box);
  box.addEventListener('close',()=>{box.remove();if(opener?.isConnected)opener.focus({preventScroll:true});},{once:true});
  try{build(body,close);box.showModal();}catch(error){box.remove();throw error;}
  return box;
}
