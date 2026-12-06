#!/usr/bin/env node
import {createHash} from 'node:crypto';
import {createReadStream} from 'node:fs';
import {readFile,writeFile,mkdir,readdir,stat,realpath,rename} from 'node:fs/promises';
import {resolve,relative,dirname,basename,sep} from 'node:path';
import {fileURLToPath} from 'node:url';
import {SYSTEMS,getSystem,extensionOf} from '../retro/systems.mjs';
import {validateManifest,normalizeGame,displayTitle,gameId,safeAssetUrl,validateCheatPack,MAX_MANIFEST_BYTES} from '../retro/library.mjs';

async function hashFile(path){const hash=createHash('sha256');for await(const chunk of createReadStream(path))hash.update(chunk);return hash.digest('hex');}
async function jsonFile(path,max=1024*1024){const info=await stat(path);if(info.size>max)throw new Error(`Metadata file is too large: ${path}`);return JSON.parse(await readFile(path,'utf8'));}
async function exists(path){try{return await stat(path);}catch(error){if(error.code==='ENOENT')return null;throw error;}}
const asPosix=path=>path.split(sep).join('/');
const pathUrl=path=>path.split('/').map(encodeURIComponent).join('/');
function isInside(root,path){const rel=relative(root,path);return rel!==''&&!rel.startsWith(`..${sep}`)&&rel!=='..'&&!rel.startsWith(sep);}

/** Build deterministic identities from exact input bytes. A malformed entry is
 * fatal; a partial replacement index must never hide previously valid games. */
export async function buildLibrary({root,repository='to-shreds/Misc',ref='main',generatedAt=new Date().toISOString()}={}){
  if(!root)throw new Error('A ROMs root directory is required.');
  const rootPath=await realpath(resolve(root));
  if(!/^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(repository))throw new Error('Invalid repository.');
  if(!/^[A-Za-z0-9_.\/-]+$/.test(ref)||ref.includes('..'))throw new Error('Invalid revision.');
  const rawBase=`https://raw.githubusercontent.com/${repository}/${ref}/ROMs/`;
  const games=[],warnings=[],knownIds=new Map();
  async function asset(assetValue,parentPath,label){
    if(!assetValue)return null;
    if(typeof assetValue!=='string')throw new Error(`Invalid ${label} path.`);
    if(/^https:\/\//.test(assetValue))return safeAssetUrl(assetValue);
    const target=resolve(parentPath,assetValue);
    if(!isInside(rootPath,target))throw new Error(`${label} must stay inside ROMs: ${assetValue}`);
    const canonical=await realpath(target);
    if(!isInside(rootPath,canonical))throw new Error(`${label} cannot point outside ROMs.`);
    if(!(await stat(canonical)).isFile())throw new Error(`${label} is not a file.`);
    return rawBase+pathUrl(asPosix(relative(rootPath,target)));
  }
  function add(game){
    const existing=knownIds.get(game.id);
    if(existing){warnings.push(`Duplicate ROM bytes: ${game.path||game.fileName} also appears as ${existing.path||existing.fileName}. Keeping the first entry.`);return;}
    knownIds.set(game.id,game);games.push(game);
  }
  async function scan(directory,system){
    for(const entry of (await readdir(directory,{withFileTypes:true})).sort((a,b)=>a.name.localeCompare(b.name))){
      if(entry.name.startsWith('.')||entry.name.startsWith('_'))continue;
      const path=resolve(directory,entry.name);
      if(entry.isSymbolicLink())throw new Error(`ROM folders cannot contain symbolic links: ${path}`);
      if(entry.isDirectory()){await scan(path,system);continue;}
      if(!entry.isFile())continue;
      const extension=extensionOf(entry.name);
      if(!system.extensions.includes(extension)){
        if(['cue','m3u','bin'].includes(extension)&&system.id==='psx')warnings.push(`Package ${asPosix(relative(rootPath,path))} and its disc tracks in one ZIP; individual disc components are not library entries.`);
        continue;
      }
      const info=await stat(path);
      if(!info.size)throw new Error(`Empty ROM: ${path}`);
      if(info.size<1024&&(await readFile(path,'utf8')).startsWith('version https://git-lfs.github.com/spec/'))throw new Error(`Git LFS pointer is not a ROM: ${path}`);
      const sidecar=`${path}.json`, metadata=(await exists(sidecar))?await jsonFile(sidecar,256*1024):{};
      if(!metadata||typeof metadata!=='object'||Array.isArray(metadata))throw new Error(`Invalid game metadata: ${sidecar}`);
      const sha256=await hashFile(path),filePath=asPosix(relative(rootPath,path));
      if(metadata.sha256&&metadata.sha256!==sha256)throw new Error(`Metadata checksum does not match ROM: ${path}`);
      const game={id:gameId(system.id,sha256),system:system.id,core:metadata.core||system.core,title:metadata.title||displayTitle(entry.name),fileName:entry.name,path:`ROMs/${filePath}`,sha256,size:info.size,players:metadata.players??system.maxPlayers,region:metadata.region||'',revision:metadata.revision||'',url:rawBase+pathUrl(filePath)};
      if(metadata.description)game.description=metadata.description;
      for(const [key,field] of [['cover','coverUrl'],['cheats','cheatsUrl'],['bios','biosUrl']]){const url=await asset(metadata[key]||metadata[field],directory,key);if(url)game[field]=url;}
      if(metadata.biosSha256)game.biosSha256=metadata.biosSha256;
      if(metadata.cheats&&!/^https:\/\//.test(metadata.cheats))validateCheatPack(await jsonFile(resolve(directory,metadata.cheats)),game);
      add(normalizeGame(game,{base:rawBase}));
    }
  }
  for(const system of SYSTEMS){const directory=resolve(rootPath,system.folder);if((await exists(directory))?.isDirectory())await scan(directory,system);}
  const externalPath=resolve(rootPath,'external-games.json');
  if(await exists(externalPath)){
    const external=await jsonFile(externalPath,MAX_MANIFEST_BYTES);
    if(!external||external.version!==1||!Array.isArray(external.games))throw new Error('external-games.json must contain version: 1 and a games array.');
    for(const record of external.games){
      const game=normalizeGame(record,{base:rawBase});
      // No external fetch during indexing. The browser verifies this checksum
      // before launching; maintainers supply the original file hash and size.
      game.source='external';add(game);
    }
  }
  const manifest=validateManifest({version:1,generatedAt,games,warnings},{base:rawBase});
  if(Buffer.byteLength(JSON.stringify(manifest))>MAX_MANIFEST_BYTES)throw new Error('Generated library exceeds its metadata size limit.');
  return manifest;
}

async function main(){
  const args=process.argv.slice(2),options={};
  for(let i=0;i<args.length;i++){const name=args[i];if(!['--root','--output','--repository','--ref','--generated-at'].includes(name)||!args[i+1])throw new Error('Usage: node build-retro-library.mjs --root <ROMs directory> [--output <file>] [--repository owner/repo] [--ref commit]');options[name.slice(2)]=args[++i];}
  const root=resolve(options.root||'ROMs'),output=resolve(options.output||`${root}/library.json`);
  const manifest=await buildLibrary({root,repository:options.repository,ref:options.ref,generatedAt:options['generated-at']});
  await mkdir(dirname(output),{recursive:true});
  const temp=`${output}.tmp`;await writeFile(temp,`${JSON.stringify(manifest,null,2)}\n`);await rename(temp,output);
  console.log(`Indexed ${manifest.games.length} games; ${manifest.warnings.length} notices.`);
  for(const warning of manifest.warnings)console.log(warning);
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url))main().catch(error=>{console.error(error.message);process.exitCode=1;});
