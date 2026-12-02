/** Arcade adapter for the pinned EmulatorJS 4.2.3 runtime. */
export const EMULATOR_VERSION = '4.2.3';
export const DEFAULT_CORE_BASE = `https://cdn.emulatorjs.org/${EMULATOR_VERSION}/data/`;
export const PLAYER_URL = new URL('./player.html', import.meta.url).href;

export const CORE_NAMES = Object.freeze([
  'mupen64plus_next', 'parallel_n64', 'fceumm', 'nestopia', 'snes9x', 'gambatte',
  'mgba', 'genesis_plus_gx', 'picodrive', 'pcsx_rearmed', 'mednafen_psx_hw',
  'melonds', 'desmume', 'desmume2015', 'ppsspp', 'stella2014', 'fbneo',
  'fbalpha2012_cps1', 'fbalpha2012_cps2', 'mame2003_plus', 'mame2003', 'dosbox_pure',
]);
const SYSTEM_CORES = Object.freeze({ n64:'mupen64plus_next', nes:'fceumm', snes:'snes9x',
  gb:'gambatte', gbc:'gambatte', gba:'mgba', segaMD:'genesis_plus_gx', genesis:'genesis_plus_gx',
  psx:'pcsx_rearmed', nds:'melonds', psp:'ppsspp', atari2600:'stella2014',
  arcade:'fbneo', mame:'mame2003_plus', dos:'dosbox_pure' });

export function resolveCore(game = {}) {
  const core = game.core || SYSTEM_CORES[game.system];
  if (!CORE_NAMES.includes(core)) throw new Error('Choose a supported console and emulator.');
  return core;
}

export function normalizeInput(port, index, value) {
  if (!Number.isInteger(port) || port < 0 || port > 3 || !Number.isInteger(index) || index < 0 || index > 23 || !Number.isFinite(value)) {
    throw new TypeError('Controller input must specify player 1–4 and a game button or analog axis.');
  }
  return [port, index, index < 16 ? (value > 0 ? 1 : 0) : Math.round(Math.max(0, Math.min(32767, value)))];
}

/** Stable cores have small native cheat buffers. Bound every native call. */
export function normalizeCheats(cheats = []) {
  if (!Array.isArray(cheats) || cheats.length > 128) throw new Error('Use at most 128 cheats per game.');
  return cheats.map((cheat) => {
    if (!cheat || typeof cheat.code !== 'string') throw new Error('Each cheat needs a code.');
    if (Number(cheat.handler || 0) !== 0) throw new Error('This cheat uses RetroArch memory editing, which this emulator cannot apply.');
    const code = cheat.code.trim().replace(/\r?\n/g, '+').replace(/\s*\+\s*/g, '+');
    if (!code || code.length > 240 || !/^[A-Za-z0-9 +:?.;,\-_]+$/.test(code)) {
      throw new Error('Use a valid native cheat code with at most 240 characters. Split unrelated codes into separate cheats.');
    }
    return { name: String(cheat.name || cheat.desc || 'Custom cheat').slice(0, 160), code, enabled: cheat.enabled === true || cheat.checked === true };
  });
}

export function normalizeCoreCheats(cheats,core) {
  const clean=normalizeCheats(cheats);
  if(!['mupen64plus_next','parallel_n64'].includes(core)) return clean;
  for(const cheat of clean.filter(entry=>entry.enabled)) {
    const pairs=cheat.code.split('+').map(line=>{
      const match=/^([0-9a-f]{8})\s+([0-9a-f]{4})$/i.exec(line.trim());
      if(!match) throw new Error('N64 GameShark codes use 8 hexadecimal address digits, a space, and 4 value digits per line.');
      return {address:Number.parseInt(match[1],16),value:Number.parseInt(match[2],16)};
    });
    const checkAddress=address=>{
      const type=address>>>24,offset=address&0xffffff;
      if([0x88,0x89,0xa8,0xa9,0xd8,0xd9,0xda,0xdb].includes(type)) throw new Error('This GameShark code requires the special GS button, which this player does not expose.');
      if(type>=0xf0) throw new Error('This GameShark code must run at boot, before the game starts. Live cheat changes cannot apply it.');
      if(type===0xee) return;
      if(![0x80,0x81,0xa0,0xa1,0xd0,0xd1,0xd2,0xd3].includes(type)) throw new Error('This N64 code type is not supported by the native GameShark adapter.');
      const width=[0x81,0xa1,0xd1,0xd3].includes(type)?2:1;
      if(offset+width>0x800000) throw new Error('This GameShark address is outside N64 game memory. Check the code and ROM revision.');
    };
    for(let i=0;i<pairs.length;i++) {
      const {address}=pairs[i];
      if((address>>>16)===0x5000) {
        const count=(address>>>8)&255,step=address&255,next=pairs[++i];
        if(!next) throw new Error('A GameShark repeater needs its following address and value line.');
        for(let n=0;n<count;n++) checkAddress(next.address+n*step);
      } else checkAddress(address);
    }
  }
  return clean;
}

export function coreAssetFiles(core) {
  if (!CORE_NAMES.includes(core)) throw new Error('Unknown emulator core.');
  const variants = core === 'ppsspp' ? ['-thread'] : core === 'dosbox_pure' ? ['-thread', '-thread-legacy'] : ['', '-legacy', '-thread', '-thread-legacy'];
  return [`cores/reports/${core}.json`, ...variants.map(v => `cores/${core}${v}-wasm.data`), ...(core === 'ppsspp' ? ['cores/ppsspp-assets.zip'] : [])];
}

export function stableGameName(game) {
  const identity = String(game.romHash || game.sha256 || game.id || '').replace(/[^a-z0-9_-]/ig, '');
  if (!identity) throw new Error('A stable game identity is required to keep saves separate.');
  const system=String(game.system || 'game').replace(/[^a-z0-9_-]/ig,'') || 'game';
  return `arcade-${system}-${identity}`;
}

export class RetroEmulator extends EventTarget {
  constructor(container, { onStatus, playerUrl = PLAYER_URL } = {}) {
    super();
    if (!container?.appendChild) throw new TypeError('The emulator needs a display container.');
    this.container = container;
    this.onStatus = onStatus;
    this.playerUrl = playerUrl;
    this.frame = null;
    this.bridge = null;
    this.capabilities = null;
    this.generation = 0;
    this.loadRequest = 0;
    this.captureRequest = 0;
    this.messageListener = null;
    this.cancelLoad = null;
  }

  emit(type, detail) {
    this.dispatchEvent(new CustomEvent(type, { detail }));
    if (type === 'status') this.onStatus?.(detail);
  }

  async load(options) {
    const request = ++this.loadRequest;
    await this.stop(false);
    if (request !== this.loadRequest) throw new DOMException('Loading cancelled.', 'AbortError');
    const generation = ++this.generation;
    const core = resolveCore(options?.game);
    const cheats = normalizeCheats(options?.cheats || []);
    if (!options?.rom || typeof options.rom.arrayBuffer !== 'function' || options.rom.size <= 0) throw new Error('Choose a ROM file first.');
    stableGameName(options.game);
    const frame = document.createElement('iframe');
    frame.title = `${options.game.title || 'Retro game'} emulator`;
    frame.src = this.playerUrl;
    frame.allow = 'autoplay; fullscreen; gamepad; screen-wake-lock';
    frame.setAttribute('sandbox', 'allow-scripts allow-same-origin allow-downloads');
    frame.setAttribute('allowfullscreen', '');
    Object.assign(frame.style, { display:'block', width:'100%', height:'100%', border:'0', background:'#080d17' });
    this.frame = frame;
    const ready = new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error('The emulator screen could not load. Refresh the Arcade and try again.')), 20000);
      this.cancelLoad = () => { clearTimeout(timer); reject(new DOMException('Loading cancelled.', 'AbortError')); };
      this.messageListener = (event) => {
        if (event.source !== frame.contentWindow || event.origin !== location.origin || event.data?.source !== 'arcade-retro-player') return;
        const { type, detail } = event.data;
        if (type === 'ready') { clearTimeout(timer); resolve(frame.contentWindow.ArcadeRetroPlayer); }
        else this.emit(type, detail);
      };
      window.addEventListener('message', this.messageListener);
    });
    this.container.appendChild(frame);
    try {
      this.bridge = await ready;
      if (generation !== this.generation) throw new DOMException('Loading cancelled.', 'AbortError');
      this.cancelLoad = null;
      const result = await this.bridge.load({ ...options, game:{...options.game,core}, cheats });
      if (generation !== this.generation) throw new DOMException('Loading cancelled.', 'AbortError');
      this.capabilities = result;
      return result;
    } catch (error) {
      if (generation === this.generation) await this.stop();
      throw error;
    }
  }

  requireBridge() {
    if (!this.bridge || !this.capabilities) throw new Error('Start a game first.');
    return this.bridge;
  }
  input(port, index, value) {
    const input = normalizeInput(port, index, value);
    if (!this.bridge || !this.capabilities) return false;
    return this.bridge.input(...input);
  }
  releasePort(port) { for (let index=0; index<24; index++) this.input(port,index,0); }
  releaseAll() { for (let port=0; port<4; port++) this.releasePort(port); }
  async captureStream(options = {}) {
    const bridge=this.requireBridge(),request=++this.captureRequest;
    const stream=await bridge.captureStream(options);
    if(bridge!==this.bridge || !this.capabilities || request!==this.captureRequest) {
      stream?.getTracks?.().forEach(track=>track.stop());
      throw new DOMException('Streaming cancelled.','AbortError');
    }
    return stream;
  }
  stopCapture() { this.captureRequest++; this.bridge?.stopCapture(); }
  saveState() { return new Uint8Array(this.requireBridge().saveState()); }
  loadState(bytes) { return this.requireBridge().loadState(new Uint8Array(bytes)); }
  async saveRam() { const bytes = await this.requireBridge().saveRam(); return bytes ? new Uint8Array(bytes) : null; }
  async importRam(bytes) { return this.requireBridge().importRam(new Uint8Array(bytes)); }
  pause() { this.releaseAll(); return this.requireBridge().pause(); }
  resume() { return this.requireBridge().resume(); }
  async applyCheats(cheats, options = {}) {
    const result = await this.requireBridge().applyCheats(normalizeCheats(cheats), options);
    return { ...result, backup:result.backup ? new Uint8Array(result.backup) : null };
  }
  setVolume(value) { return this.requireBridge().setVolume(value); }
  setCoreOption(name,value) { return this.requireBridge().setCoreOption(name,value); }
  getCoreOptions() { return this.requireBridge().getCoreOptions(); }
  setFastForward(enabled, ratio = 2) { return this.requireBridge().setFastForward(enabled,ratio); }
  setRewind(enabled) { return this.requireBridge().setRewind(enabled); }
  startNetplay(callbacks) { return this.requireBridge().startNetplay(callbacks); }
  resetNetplayFrame(frame = 0) { return this.requireBridge().resetNetplayFrame(frame); }
  loadNetplayState(bytes, frame = 0) { return this.requireBridge().loadNetplayState(new Uint8Array(bytes), frame); }
  stopNetplay() { return this.bridge?.stopNetplay?.() || false; }
  netplayStateHash() { return this.requireBridge().netplayStateHash(); }
  netplayState() { return new Uint8Array(this.requireBridge().netplayState()); }
  async stop(cancelLoads = true) {
    if (cancelLoads) this.loadRequest++;
    this.captureRequest++;
    this.generation++;
    this.cancelLoad?.(); this.cancelLoad = null;
    if (this.messageListener) window.removeEventListener('message',this.messageListener);
    this.messageListener = null;
    const bridge=this.bridge,frame=this.frame;
    this.frame = null; this.bridge = null; this.capabilities = null;
    try { if (bridge) await bridge.stop(); } finally { frame?.remove(); }
  }
  async destroy() { await this.stop(); }
}

export default RetroEmulator;
