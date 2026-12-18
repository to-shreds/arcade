// Shared local tutor. No third-party providers, arbitrary prompts, or API keys.
import { readConfig, storageInternetAllowed } from './retro/r2-library.mjs';
import { DEFAULT_PRIVATE_ENDPOINT, DEVICE_TOKEN } from './retro/storage-pairing.mjs';
const url = 'https://arcade.toshreds.com/api/arcade/coach';
const pending = new Map(), cache = new Map();
const keys = {
  simplify: ['term','text','kind'], hint: ['word'], theme: ['theme'],
  banter: ['personality','word','points'], review: ['word','points','betterWord','betterPoints']
};
function authorization() {
  if (!storageInternetAllowed()) return null;
  const config = readConfig();
  return config?.endpoint === DEFAULT_PRIVATE_ENDPOINT && DEVICE_TOKEN.test(config.token) ? config.token : null;
}
export function available() { return !!authorization(); }
function short(value, max = 220) {
  return typeof value === 'string' && value.length <= max && !/[<>\x00-\x1f]|https?:|www\.|\b(?:sex|kill|stupid|idiot|loser|dumb|hate|suck|damn|shit|fuck)\w*/i.test(value) ? value.trim() : '';
}
function validate(task, data, body) {
  if (!data || typeof data !== 'object') return null;
  const list = (xs, n) => Array.isArray(xs) ? xs.map(x=>short(x,30)).filter(Boolean).slice(0,n) : [];
  if (task === 'theme') {
    const words = list(data.words, 30).filter(x => /^[A-Za-z]{2,10}$/.test(x)).map(x=>x.toUpperCase());
    return words.length ? {words} : null;
  }
  if (task === 'simplify') {
    const definition = short(data.definition,360);
    return definition ? {definition, example:short(data.example), fact:short(data.fact),
      synonyms:list(data.synonyms,3), antonyms:list(data.antonyms,3)} : null;
  }
  const field = {hint:'clue',banter:'line',review:'explanation'}[task];
  const value = short(data[field], task === 'review' ? 320 : 140);
  if (!value || (task === 'hint' && value.toUpperCase().replace(/[^A-Z]/g,'').includes(body.word.toUpperCase()))) return null;
  return {[field]:value};
}
let retryAt = 0;
async function request(token, body, key) {
  const ctrl = new AbortController(), timer = setTimeout(()=>ctrl.abort(), 27500);
  try {
    const response = await fetch(url, {method:'POST', signal:ctrl.signal, cache:'no-store', redirect:'error',
      credentials:'omit',referrerPolicy:'origin',headers:{'Content-Type':'application/json',Authorization:'Bearer '+token},body:key});
    if (!response.ok) {
      if ([404,429,502,503,504].includes(response.status)) retryAt=Date.now()+60000;
      return null;
    }
    const result = validate(body.task, await response.json(), body);
    if (result && body.task !== 'banter') {
      if (cache.size >= 96) cache.delete(cache.keys().next().value);
      cache.set(key,result);
    }
    return result;
  } catch { retryAt=Date.now()+15000; return null; }
  finally { clearTimeout(timer); pending.delete(key); }
}
// Invoked after a user request, or a player's opt-in to automatic commentary.
export async function ask(task, fields, {signal}={}) {
  try {
    if (!Object.hasOwn(keys,task) || signal?.aborted) return null;
    const token=authorization();
    if (!token) return null;
    const body={task,consent:true};
    for(const name of keys[task]) {
      const value=fields[name];
      if (typeof value !== 'string' && !Number.isInteger(value)) return null;
      if (['word','betterWord'].includes(name) && !/^[a-z]{2,14}$/i.test(value)) return null;
      body[name]=name==='text'?value.slice(0,700):value;
    }
    const key=JSON.stringify(body);
    if (key.length>1500) return null;
    if (cache.has(key)) return cache.get(key);
    if (Date.now()<retryAt || pending.size>=3) return null;
    if (!pending.has(key)) pending.set(key,request(token,body,key));
    const result=await pending.get(key);
    return signal?.aborted || authorization()!==token ? null : result;
  } catch { return null; }
}
