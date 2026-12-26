// Prepare a self-contained offline Node test from this exact Arcade tree.
// Use the release's locked build dependency, then review the generated file.
// node tools/build-catalog-stress.mjs OUTPUT.cjs
import {readFileSync,writeFileSync} from 'node:fs';
import {buildSync} from '../cloudflare/chess-worker/node_modules/esbuild/lib/main.js';
import {fileURLToPath} from 'node:url';
const root=fileURLToPath(new URL('../',import.meta.url));
const read=path=>readFileSync(root+path,'utf8');
function extract(path,begin,end){
  const text=read(path), start=text.indexOf(begin), stop=text.indexOf(end,start+begin.length);
  if(start<0||stop<0||text.indexOf(begin,start+1)>=0)throw Error('Review '+path+' from '+begin);
  return text.slice(start,stop);
}
const home=(a,b)=>extract('index.html',a,b);
const save=(a,b)=>extract('arcade-save.js',a,b);
const story=[...read('adventure/index.html').matchAll(/<script\b[^>]*>([\s\S]*?)<\/script\s*>/gi)].map(m=>m[1]).find(s=>s.includes('__LOGAN_ADVENTURE__'));
if(!story)throw Error('Story model missing');
const vault=read('retro-vault/index.html');
const cabinets=[...vault.split('const games=[')[1].split('].map((')[0].matchAll(/\['([^']+)',/g)].map(m=>m[1]);
const vaultLogic=vault.split('<script>')[2].split('</script>')[0].replace(/^function buildExtras[^\n]*/m,'').replace(/^document.addEventListener[^\n]*/m,'');
const playBody=extract('retro-vault/scenario.test.mjs',"const play = Function('Math', ", '\u0060)(random);').split('\u0060').slice(1).join('\u0060')
  .replace(/^  \$\{html.match.*$/m,()=>vault.match(/function cpuSpotsPlay\(\)[^\n]+/)[0])
  .replace('${logic}',()=>vaultLogic);
const source=[
  story,
  'const cabinets='+JSON.stringify(cabinets)+';const cabinetPlayer=(Math)=>{'+playBody+'};',
  extract('multiplayer/models/generic-transition-validators.test.js','function room(', 'test("Tic Tac Toe'),
  'const mouseProgress=()=>{',
  extract('mouse-lab/app.js','const STORAGE_KEY =','const reducedMotion =').replace(/, (clickTargets|sortTiles|tracePath|holdPad|doubleClick|rightClick|scrollBox|desktop)\]/g,']'),
  extract('mouse-lab/app.js','function readProgress()', 'function saveProgress()'),
  'return {readProgress,lessons,STORAGE_KEY}};',
  'const parseMonster=(()=>{',
  extract('monster-forge/game.js','const sceneNames=', 'const originalCatalog='),
  extract('monster-forge/game.js','const catalog=', 'const bigParts='),
  extract('monster-forge/game.js','const HABITATS=','function remember()'),
  'return safeModel})();',
  'const deal=(()=>{',
  read('upwords/dictionary.js').match(/export const DICTIONARY_ID = [^;]+;/)[0].replace('export ',''),
  extract('upwords/engine.js','export const BOARD_SIZE','function lineAt(').replaceAll('export ',''),
  'return createGame})();',

  home('const recentLimit=', 'function readRecent('),
  home('function byFolder(', 'function updatePins('),
  home('function recordRecent(', 'const accents='),
  home('const searchText=', 'function launch('),
  save('var REGISTRY_KEY =','var adapter ='),
  save('function clone(value)', 'function safeCall('),
  save('function deriveId()', 'function openDb('),
  save('function savedTime(', 'function readEntry('),
  save('function compatible(', 'function stripResumeQuery('),
  extract('bowling/index.html','function frameComplete(', 'function renderScoreboard('),
  read('tools/catalog-cases.mjs')
].join('\n');
const {outputFiles:[out],warnings}=buildSync({
  stdin:{contents:source,resolveDir:root,sourcefile:'catalog-run.mjs'},bundle:true,
  platform:'node',target:'node22',format:'cjs',minify:true,write:false,legalComments:'none'
});
if(warnings.length)throw Error('Inspect build warnings');
if(!process.argv[2])throw Error('Supply an output path');
writeFileSync(process.argv[2],out.contents);
