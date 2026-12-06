// Core identifiers are pinned to EmulatorJS v4.2.3, data/src/emulator.js.
// https://github.com/EmulatorJS/EmulatorJS/blob/v4.2.3/data/src/emulator.js
export const EMULATOR_VERSION = '4.2.3';
export const SYSTEMS = Object.freeze([
  {id:'n64',label:'Nintendo 64',folder:'N64',core:'parallel_n64',cores:['parallel_n64','mupen64plus_next'],extensions:['z64','n64','v64','zip','7z'],maxPlayers:4,cheats:['GameShark'],note:'ParaLLEl N64 is the default. Try Mupen64Plus-Next for games that run better with it or to access its existing saves.'},
  {id:'nes',label:'Nintendo',folder:'NES',core:'fceumm',cores:['fceumm','nestopia'],extensions:['nes','fds','unf','unif','zip','7z'],maxPlayers:4,cheats:['Game Genie','Pro Action Replay']},
  {id:'snes',label:'Super Nintendo',folder:'SNES',core:'snes9x',cores:['snes9x'],extensions:['sfc','smc','fig','swc','zip','7z'],maxPlayers:4,cheats:['Game Genie','Pro Action Replay']},
  {id:'gb',label:'Game Boy',folder:'GameBoy',core:'gambatte',cores:['gambatte'],extensions:['gb','dmg','zip','7z'],maxPlayers:1,cheats:['Game Genie','GameShark'],note:'Link-cable multiplayer is not provided by streamed controller ports.'},
  {id:'gbc',label:'Game Boy Color',folder:'GameBoyColor',core:'gambatte',cores:['gambatte'],extensions:['gbc','cgb','zip','7z'],maxPlayers:1,cheats:['Game Genie','GameShark'],note:'Link-cable multiplayer is not provided by streamed controller ports.'},
  {id:'gba',label:'Game Boy Advance',folder:'GameBoyAdvance',core:'mgba',cores:['mgba'],extensions:['gba','agb','zip','7z'],maxPlayers:1,cheats:['GameShark','CodeBreaker','Action Replay'],note:'Link-cable multiplayer is not provided by streamed controller ports.'},
  {id:'segaMD',label:'Sega Genesis',folder:'Genesis',core:'genesis_plus_gx',cores:['genesis_plus_gx','picodrive'],extensions:['md','gen','smd','bin','zip','7z'],maxPlayers:4,cheats:['Game Genie','Pro Action Replay']},
  {id:'psx',label:'PlayStation',folder:'PlayStation',core:'pcsx_rearmed',cores:['pcsx_rearmed','mednafen_psx_hw'],extensions:['chd','pbp','iso','img','zip','7z'],maxPlayers:4,cheats:['GameShark','Action Replay'],bios:true,note:'A compatible BIOS may be required. Package a CUE sheet and all its BIN tracks together in one ZIP, or use a supported single-file disc image.'},
  {id:'nds',label:'Nintendo DS',folder:'NintendoDS',core:'melonds',cores:['melonds','desmume','desmume2015'],extensions:['nds','zip','7z'],maxPlayers:1,cheats:['Action Replay'],note:'Streaming shares one DS. Wireless or link multiplayer between emulators is not included.'},
  {id:'psp',label:'PlayStation Portable',folder:'PSP',core:'ppsspp',cores:['ppsspp'],extensions:['iso','cso','pbp','zip','7z'],maxPlayers:1,cheats:['CWCheat'],threads:true,webgl2:true,experimental:true,note:'Experimental. Requires a cross-origin isolated page and WebGL 2; the normal GitHub Pages Arcade cannot enable this core.'},
  {id:'atari2600',label:'Atari 2600',folder:'Atari',core:'stella2014',cores:['stella2014'],extensions:['a26','bin','zip','7z'],maxPlayers:2,cheats:[]},
  {id:'arcade',label:'Arcade',folder:'Arcade',core:'fbneo',cores:['fbneo','fbalpha2012_cps1','fbalpha2012_cps2'],extensions:['zip','7z'],maxPlayers:4,cheats:[],note:'Arcade ROM sets must match the selected core. Some games require a parent set or BIOS.'},
  {id:'mame',label:'MAME 2003',folder:'MAME',core:'mame2003_plus',cores:['mame2003_plus','mame2003'],extensions:['zip','7z'],maxPlayers:4,cheats:[],note:'Use a ROM set compatible with the selected MAME 2003 core.'},
  {id:'dos',label:'MS-DOS',folder:'DOS',core:'dosbox_pure',cores:['dosbox_pure'],extensions:['zip','dosz','iso'],maxPlayers:2,cheats:[],threads:true,experimental:true,note:'Experimental. Requires a cross-origin isolated page; the normal GitHub Pages Arcade cannot enable this core. Keyboard and mouse requirements vary by game.'}
].map(system => Object.freeze({...system, cores:Object.freeze(system.cores), extensions:Object.freeze(system.extensions), cheats:Object.freeze(system.cheats)})));

const byId = new Map(SYSTEMS.map(system => [system.id,system]));
const aliases = new Map(SYSTEMS.flatMap(system => [[system.id.toLowerCase(),system.id],[system.folder.toLowerCase(),system.id]]));
for (const [alias,id] of Object.entries({genesis:'segaMD',megadrive:'segaMD',ps1:'psx',playstation:'psx',gameboy:'gb',gameboycolor:'gbc',gameboyadvance:'gba',nintendods:'nds',atari:'atari2600'})) aliases.set(alias,id);

export function getSystem(id) {
  return byId.get(aliases.get(String(id || '').toLowerCase())) || null;
}
export function extensionOf(name) {
  return /\.([^.\/\\]+)$/.exec(String(name || ''))?.[1]?.toLowerCase() || '';
}
export function systemForFile(name) {
  const extension = extensionOf(name);
  const candidates = SYSTEMS.filter(system => system.extensions.includes(extension));
  return candidates.length === 1 ? candidates[0] : null;
}
export function systemsForFile(name) {
  const extension = extensionOf(name);
  return SYSTEMS.filter(system => system.extensions.includes(extension));
}
export function validateCore(systemId, core) {
  const system = getSystem(systemId);
  return Boolean(system && system.cores.includes(core));
}
export function coreCapability(systemId, core, capabilities = {}) {
  const system = getSystem(systemId);
  if (!system || !validateCore(systemId, core || system?.core)) return {supported:false,reason:'This emulator core does not match the selected console.'};
  if (system.threads && !capabilities.crossOriginIsolated) return {supported:false,reason:`${system.label} needs browser threads and a cross-origin isolated page. This Arcade page does not provide them.`};
  if (system.webgl2 && !capabilities.webgl2) return {supported:false,reason:`${system.label} needs WebGL 2, which is unavailable on this device.`};
  return {supported:true,reason:system.experimental ? system.note : ''};
}
