// Read-only, permission-free built-ins shared by the editor, validator and interpreter.
const pad=n=>String(n).padStart(2,'0');
const weekdays=['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'];
const months=['January','February','March','April','May','June','July','August','September','October','November','December'];
const entries=[
  ['TIME','text','Local time (24-hour HH.mm)',d=>pad(d.getHours())+'.'+pad(d.getMinutes())],
  ['TIMES','number','Unix time in seconds',d=>Math.floor(d.getTime()/1000)],
  ['TIMEMS','number','Unix time in milliseconds',d=>d.getTime()],
  ['DATE','text','Local date (YYYY-MM-DD)',d=>String(d.getFullYear()).padStart(4,'0')+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate())],
  ['DAY','text','Day of the week',d=>weekdays[d.getDay()]],
  ['DAYM','number','Day of the month (1–31)',d=>d.getDate()],
  ['DAYW','number','Day of the week (Sunday = 1)',d=>d.getDay()+1],
  ['MONTH','number','Month number (1–12)',d=>d.getMonth()+1],
  ['MONTHNAME','text','Month name',d=>months[d.getMonth()]],
  ['YEAR','number','Year',d=>d.getFullYear()],
  ['HOUR','number','Hour (0–23)',d=>d.getHours()],
  ['MINUTE','number','Minute (0–59)',d=>d.getMinutes()],
  ['SECOND','number','Second (0–59)',d=>d.getSeconds()],
  ['ELAPSED','number','Seconds since Run (simulation time)',(d,ms)=>ms/1000]
];
export const globalVariables=Object.freeze(entries.map(([name,type,label])=>Object.freeze({name,type,label})));
const definitions=new Map(entries.map(([name,type,label,read])=>[name,{type,read}]));
export function globalVariable(name){return globalVariables.find(v=>v.name===String(name).toUpperCase());}
export function globalType(key){return definitions.get(key)?.type;}
export function globalValue(key,now,elapsed){
  const entry=definitions.get(key);
  if(!entry)throw new Error('Unknown built-in variable.');
  const date=new Date(now);
  if(!Number.isFinite(date.getTime()))throw new Error('The clock is unavailable.');
  return entry.read(date,elapsed);
}
