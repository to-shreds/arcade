import { button, dialog, el } from './dom.mjs';

// The same compact, keyboard-accessible category and tile picker for blocks and values.
export function openPalette({title,searchLabel,categories,items,initial='all',onChoose,extras,categoryLabel='Category'}) {
  return dialog(title,(body,close)=>{
    let selected=initial;
    const search=el('input',{type:'search',placeholder:searchLabel,'aria-label':searchLabel});
    const bar=el('div',{class:'lab-palette-categories',role:'group','aria-label':categoryLabel});
    const results=el('div',{class:'lab-palette-results'});
    const heading=el('div',{class:'lab-palette-heading'});
    const controls=new Map();
    const all=[{id:'all',label:'All'},...categories];
    function choose(item){close();onChoose(item);}
    for(const cat of all){
      const control=button(cat.label,()=>{selected=cat.id;search.value='';paint();},{class:'lab-palette-category','data-palette-category':cat.id,'aria-pressed':'false'});
      controls.set(cat.id,control);bar.append(control);
    }
    function paint(){
      const query=search.value.trim().toLowerCase();
      for(const [id,control] of controls)control.setAttribute('aria-pressed',String(!query&&id===selected));
      const matching=items.filter(item=>query?(item.label+' '+(item.detail||'')+' '+item.group+' '+(item.search||'')).toLowerCase().includes(query):selected==='all'||item.group===selected||selected==='recent'&&item.recent||selected==='common'&&item.common);
      heading.textContent=query?'Search results':all.find(c=>c.id===selected)?.label||'All';
      results.replaceChildren();
      const groups=new Map();
      for(const item of matching){const group=['recent','common'].includes(selected)&&!query?selected:item.group;if(!groups.has(group))groups.set(group,[]);groups.get(group).push(item);}
      for(const [group,choices] of groups){
        const name=all.find(c=>c.id===group)?.label||group;
        if(groups.size>1)results.append(el('h3',{class:'lab-palette-label'},name));
        const grid=el('div',{class:'lab-palette-grid'});
        for(const item of choices){
          const tile=button('',()=>choose(item),{class:'lab-palette-tile','aria-label':item.label,'data-palette-choice':item.id,'data-category':item.color||item.group,disabled:Boolean(item.disabled),title:item.detail||item.label});
          if(item.block)tile.dataset.libraryBlock=item.id;
          tile.append(el('span',{class:'lab-palette-name'},item.label));
          if(item.detail)tile.append(el('small',{},item.detail));
          grid.append(tile);
        }
        results.append(grid);
      }
      if(!matching.length)results.append(el('p',{class:'ed-note'},'No matches. Try another category or search.'));
    }
    search.addEventListener('input',paint);
    body.append(search,bar);
    if(extras)extras(body,close);
    body.append(heading,results);paint();
    body.closest('dialog').classList.add('lab-palette-dialog');
  });
}
