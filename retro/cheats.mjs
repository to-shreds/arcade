export const MAX_CHEATS=10000;
export const MAX_ACTIVE_CHEATS=64;
export const MAX_CODE_LENGTH=1024;
const defaultStorage=()=>{try{return globalThis.localStorage;}catch{return null;}};
export function normalizeCheat(value,index=0){
  if(!value||typeof value!=='object')throw Error('Invalid cheat entry.');
  const name=String(value.name??value.description??`Cheat ${index+1}`).trim().slice(0,160);
  const code=String(value.code??value.value??'').replace(/\r/g,'').trim().toUpperCase();
  if(!name||!code||code.length>MAX_CODE_LENGTH||!/^[A-Z0-9\s:+?=_.,\-]+$/.test(code))throw Error(`Invalid or oversized code for ${name||'cheat'}.`);
  const handler=Number(value.handler??0);
  if(handler!==0&&handler!==1)throw Error('Unknown cheat handler.');
  const supported=handler===0&&!code.includes('?')&&code.length<=240;
  return {id:String(value.id??`cheat-${index}`).slice(0,160),name,code,handler,enabled:supported&&value.enabled===true,supported};
}
function unquote(value){
  const text=value.trim();if(text.startsWith('"')){if(!text.endsWith('"'))throw Error('Unclosed quote in cheat file.');return text.slice(1,-1).replace(/\\([\\"])/g,'$1');}return text;
}
export function parseCht(text){
  if(typeof text!=='string'||text.length>2*1024*1024)throw Error('Cheat file is too large.');
  const entries=new Map();let declared=null;
  for(const line of text.split(/\r?\n/)){
    if(/^\s*(?:#|;|$)/.test(line))continue;
    const total=/^\s*cheats\s*=\s*"?(\d+)"?\s*$/i.exec(line);if(total){declared=Number(total[1]);if(declared>MAX_CHEATS)throw Error(`Import up to ${MAX_CHEATS} cheats at a time.`);continue;}
    const match=/^\s*cheat(\d+)_(desc|code|enable|handler)\s*=\s*(.*?)\s*$/i.exec(line);if(!match)continue;
    const index=Number(match[1]);if(index>=MAX_CHEATS)throw Error(`Import up to ${MAX_CHEATS} cheats at a time.`);
    if(!entries.has(index))entries.set(index,{});entries.get(index)[match[2].toLowerCase()]=unquote(match[3]);
  }
  const result=[];let skipped=0;
  for(const[index,entry]of [...entries].sort((a,b)=>a[0]-b[0])){
    if(!entry.code){skipped++;continue;}
    try{result.push(normalizeCheat({name:entry.desc,code:entry.code,handler:entry.handler??0,enabled:false,id:`import-${index}`},index));}catch{skipped++;}
  }
  if(!result.length)throw Error('No compatible code entries found. Memory-search cheats cannot be imported as GameShark or Game Genie codes.');
  return {cheats:result,skipped,declared};
}
export function parseCheatFile(text,{sha256='',system=''}={}){
  if(text.length>2*1024*1024)throw Error('Cheat file is too large.');
  if(!text.trimStart().startsWith('{')&&!text.trimStart().startsWith('['))return parseCht(text);
  const json=JSON.parse(text);if(!Array.isArray(json)&&json.sha256&&String(json.sha256).toLowerCase()!==sha256.toLowerCase())throw Error('These cheats are for a different ROM revision.');
  if(!Array.isArray(json)&&json.system&&json.system!==system)throw Error('These cheats are for a different console.');
  const items=Array.isArray(json)?json:json.cheats;if(!Array.isArray(items)||items.length>MAX_CHEATS)throw Error(`Cheat file must contain up to ${MAX_CHEATS} entries.`);
  return {cheats:items.map((x,i)=>normalizeCheat(Array.isArray(x)?{name:x[0],code:x[1]}:{...x,enabled:false},i)),skipped:0};
}
export function exportCheats(cheats,game){return JSON.stringify({schema:1,system:game.system,sha256:game.sha256,title:game.title,cheats:cheats.map(c=>({...c,enabled:false}))},null,2);}
export function storedCheats(game,core,storage=defaultStorage()){
  try{const a=JSON.parse(storage?.getItem(`arcade.retro.cheats.v1.${game.id}.${core}`)||'[]');if(!Array.isArray(a)||a.length>MAX_CHEATS)return[];return a.map(normalizeCheat);}catch{return[];}
}
export function rememberCheats(game,core,cheats,storage=defaultStorage()){
  if(cheats.length>MAX_CHEATS)throw Error(`Use up to ${MAX_CHEATS} cheats at a time.`);
  storage?.setItem(`arcade.retro.cheats.v1.${game.id}.${core}`,JSON.stringify(cheats.map(normalizeCheat)));
}
export async function loadCheatIndex(fetcher=globalThis.fetch){
  const response=await fetcher(new URL('./cheat-index.json',import.meta.url));if(!response.ok)throw Error('The cheat catalog could not be opened.');
  const value=await response.json();if(value.schema!==1||!Array.isArray(value.games)||!/^([a-f0-9]{40})$/.test(value.commit))throw Error('Invalid cheat catalog.');return value;
}
export function findCheatGames(index,system,query='',limit=60){const words=query.toLowerCase().trim().split(/\s+/).filter(Boolean);return index.games.filter(g=>g.system===system&&words.every(word=>g.title.toLowerCase().includes(word))).slice(0,limit);}
export async function loadDatabaseCheats(index,entry,fetcher=globalThis.fetch){
  if(!index.games.some(g=>g.path===entry.path&&g.system===entry.system)||!entry.path.startsWith('cht/')||entry.path.includes('..'))throw Error('Unknown cheat database entry.');
  const url=`https://raw.githubusercontent.com/libretro/libretro-database/${index.commit}/${entry.path.split('/').map(encodeURIComponent).join('/')}`;
  const response=await fetcher(url);if(!response.ok)throw Error('The cheat file could not be downloaded.');const text=await response.text();return {...parseCht(text),source:url};
}
