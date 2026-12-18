// Build a self-contained offline copy of the Arcade activity, including local two-player play.
import {readFileSync as read,writeFileSync as write,readdirSync} from 'node:fs';
import {build} from '../cloudflare/chess-worker/node_modules/esbuild/lib/main.js';
import {fileURLToPath} from 'node:url';
process.chdir(fileURLToPath(new URL('../',import.meta.url)));
const get=p=>read(p,'utf8');
const packs={};
for(const p of ['catalog.json','words.json',...readdirSync('reference/packs/words').map(x=>'words/'+x)])
  packs[p]=JSON.parse(get('reference/packs/'+p));
const js=await build({bundle:true, minify:true,format:'iife',platform:'browser',write:false,
  stdin:{contents:"import './arcade-save.js';import './arcade-speech.js';import './arcade-reference.js';import './upwords/missions.js';import './upwords/game.js'",resolveDir:process.cwd()},
  define:{'import.meta.url':JSON.stringify('https://offline.invalid/reference/library.mjs'),'Worker':'undefined'},
  plugins:[{name:'offline',setup(b){
    b.onLoad({filter:/arcade-reference\.js$/},()=>({contents:get('arcade-reference.js')
      .replace('document.currentScript.src','location.href')
      .replace('function canGoOnline() {','function canGoOnline() { return false;')
      .replace('fetcher:url => request(url, 5000).then(data => ({ok:true, json:async () => data}))',
         'fetcher:async url=>({ok:true,json:async()=>packs[url.pathname.split("/packs/")[1]]})')
      .replace("url:new URL('dictionary/index.html#word=' + encodeURIComponent(word.headword), base).href","url:''"),
      resolveDir:process.cwd()}));
    b.onLoad({filter:/arcade-coach\.mjs$/},()=>({contents:'export function available(){return false} export async function ask(){return null}'}));
    b.onLoad({filter:/upwords\/game\.js$/},()=>({contents:get('upwords/game.js')
      .replace('async function home() {','async function home() { await save?.saveNow(); showSetup(); return;')
      .replace('new URLSearchParams(location.search)','new URLSearchParams()'),resolveDir:process.cwd()+'/upwords'}));
  }}]});
const content='const packs='+JSON.stringify(packs)+';'+js.outputFiles[0].text;
const html=get('upwords/index.html')
  .replace(/<link rel="stylesheet".*?>/g,'')
  .replace('</head>','<style>'+['arcade-ui.css','upwords/style.css','upwords/missions.css'].map(get).join('\n')+'</style></head>')
  .replace('src="icon.svg"','src="data:image/svg+xml;base64,'+read('upwords/icon.svg').toString('base64')+'"')
  .replace('<option value="network">Multiplayer room</option>','')
  .replace('id="setupHome"','id="setupHome" hidden')
  .replace('aria-label="Arcade home"','aria-label="Game menu"')
  .replace(/<script src="[.][.]\/arcade-save.js">[\s\S]*?<\/body>/,()=>'<script>'+content.replace(/<\/script/gi,'<\\/script')+'</script>\n</body>')
  .replace('</html>','<!--\n'+get('upwords/LICENSE.dictionary.txt').replaceAll('--','- -')+'\n-->\n</html>');
write(process.argv[2]||'Word-Practice.html',html);
