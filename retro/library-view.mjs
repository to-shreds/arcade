// Library presentation and AI catalog preparation; no network or stored secrets.
import {filterGames} from './library.mjs';
import {getSystem} from './systems.mjs';
export const PAGE_SIZE=100;
const collator=new Intl.Collator(undefined,{numeric:true,sensitivity:'base'});
const identity=g=>JSON.stringify([g.r2Endpoint,g.r2Key,g.r2Version]);
const remoteIdentity=g=>JSON.stringify([g.endpoint,g.key,g.version]);
export function libraryRows(games,remote,{query='',system='',view='all',favorites=[],recent=[],recentSources={},downloaded=[],online=true}={}){
 const cached=new Set(downloaded),existing=new Set(games.filter(g=>g.r2Endpoint&&g.r2Key&&g.r2Version).map(identity));
 const source=view==='offline'?games.filter(g=>cached.has(g.id)):games;
 const rows=filterGames(source,{query,system,view,favorites,recent}).map(game=>({game,remote:false,title:game.title,system:game.system}));
 const needle=String(query).trim().toLocaleLowerCase(),history=new Map(recent.map((id,index)=>[id,index])),remoteHistory=new Map();
 for(const id of recent){const s=recentSources[id];if(s&&!remoteHistory.has(identity(s)))remoteHistory.set(identity(s),history.get(id));}
 if((view==='all'||view==='recent')&&online)for(const game of remote){
  if(view==='recent'&&!remoteHistory.has(remoteIdentity(game)))continue;
  if((system&&game.system!==system)||existing.has(remoteIdentity(game))||(game.sha256&&games.some(g=>g.system===game.system&&g.sha256===game.sha256)))continue;
  if(needle&&!((game.title+' '+(getSystem(game.system)?.label||'')).toLocaleLowerCase().includes(needle)))continue;
  rows.push({game,remote:true,title:game.title,system:game.system});
 }
 if(view==='recent'){const rank=row=>row.remote?remoteHistory.get(remoteIdentity(row.game)):history.get(row.game.id);rows.sort((a,b)=>rank(a)-rank(b));}
 else rows.sort((a,b)=>collator.compare(a.title,b.title)||collator.compare(a.system,b.system));
 return rows;
}
export function pageRows(rows,page=0){
 const pages=Math.max(1,Math.ceil(rows.length/PAGE_SIZE));
 const index=Math.min(pages-1,Math.max(0,Number.isInteger(page)?page:0));
 return {index,pages,total:rows.length,rows:rows.slice(index*PAGE_SIZE,(index+1)*PAGE_SIZE)};
}
export function recommendationCatalog(rows,system){
 const selected=getSystem(system);
 if(!selected)throw Error('Choose a console first.');
 const candidates=rows.filter(row=>row.system===selected.id);
 const titles=new Map();
 for(const row of candidates){
  const title=String(row.title||'').trim().slice(0,255);
  if(!title)continue;
  const key=title.normalize('NFKC').toLocaleLowerCase();
  if(!titles.has(key))titles.set(key,{title,row});
 }
 const entries=[],byId=new Map();
 let truncated=false,characters=JSON.stringify({console:selected.label,entries:[]}).length;
 for(const {title,row} of titles.values()){
  if(entries.length>=1800){truncated=true;break;}
  const entry={id:entries.length+1,title},length=JSON.stringify(entry).length+(entries.length?1:0);
  if(characters+length>100000){truncated=true;break;}
  characters+=length;entries.push(entry);byId.set(entry.id,row);
 }
 return {context:JSON.stringify({console:selected.label,entries}),byId,count:entries.length,total:titles.size,truncated};
}
export function resolveRecommendations(value,catalog){
 if(!value||typeof value.summary!=='string'||value.summary.length>1500||!Array.isArray(value.recommendations)||value.recommendations.length>8)throw Error('The AI returned invalid recommendations.');
 const used=new Set();
 const recommendations=value.recommendations.map(rec=>{
  if(!rec||!Number.isInteger(rec.id)||used.has(rec.id)||!catalog.byId.has(rec.id)||typeof rec.reason!=='string'||!rec.reason.trim()||rec.reason.length>450)throw Error('The AI suggested a game outside the selected library. Try again.');
  used.add(rec.id);return {row:catalog.byId.get(rec.id),reason:rec.reason};
 });
 return {summary:value.summary,recommendations};
}
