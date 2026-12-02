#!/usr/bin/env node
import {execFileSync} from 'node:child_process';
import {writeFile,mkdir} from 'node:fs/promises';
import {resolve} from 'node:path';
const source=process.argv[2];if(!source)throw Error('Usage: node tools/build-retro-cheat-index.mjs <libretro-database-checkout>');
const run=args=>execFileSync('git',['-C',resolve(source),...args],{encoding:'utf8',maxBuffer:32*1024*1024});
const commit=run(['rev-parse','HEAD']).trim();
const map={'Nintendo - Nintendo 64':'n64','Nintendo - Nintendo Entertainment System':'nes','Nintendo - Super Nintendo Entertainment System':'snes','Nintendo - Game Boy':'gb','Nintendo - Game Boy Color':'gbc','Nintendo - Game Boy Advance':'gba','Sega - Mega Drive - Genesis':'segaMD','Sony - PlayStation':'psx','Nintendo - Nintendo DS':'nds','Sony - PlayStation Portable':'psp','Atari - 2600':'atari2600','FBNeo - Arcade Games':'arcade','DOS':'dos'};
const games=run(['ls-tree','-r','-z','--name-only','HEAD','cht']).split('\0').filter(p=>p.endsWith('.cht')&&map[p.split('/')[1]]).map(path=>({system:map[path.split('/')[1]],title:path.split('/').at(-1).slice(0,-4),path})).sort((a,b)=>a.system.localeCompare(b.system)||a.title.localeCompare(b.title));
await mkdir(new URL('../retro/',import.meta.url),{recursive:true});
await writeFile(new URL('../retro/cheat-index.json',import.meta.url),JSON.stringify({schema:1,source:'https://github.com/libretro/libretro-database',license:'CC-BY-SA-4.0',commit,games})+'\n');
await writeFile(new URL('../retro/CHEAT-DATABASE-LICENSE.txt',import.meta.url),run(['show','HEAD:LICENSE']));
console.log(JSON.stringify({commit,entries:games.length,consoles:[...new Set(games.map(x=>x.system))]}));
