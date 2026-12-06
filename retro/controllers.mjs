export const EMPTY_INPUT = () => ({buttons:Array(16).fill(0),axes:Array(4).fill(0)});
const defaultStorage=()=>{try{return globalThis.localStorage;}catch{return null;}};
const STANDARD_MAP = [8,0,9,1,10,11,12,13,2,3,14,15,4,5,6,7];
const N64_MAP = [0,1,21,23,10,11,12,22,2,3,14,15,4,5,6,7];
export const BUTTON_NAMES = ['B','Y','Select','Start','Up','Down','Left','Right','A','X','L','R','L2','R2','L3','R3'];
export function controlNames(system) {
  const labels=[...BUTTON_NAMES,'Left stick right','Left stick left','Left stick down','Left stick up','Right stick right','Right stick left','Right stick down','Right stick up'];
  if(system==='n64') { labels[0]='A';labels[1]='B';labels[12]='Z';labels[20]='C Right';labels[21]='C Left';labels[22]='C Down';labels[23]='C Up'; }
  return labels;
}
export function validSnapshot(value) {
  if(!value||!Array.isArray(value.buttons)||value.buttons.length!==16||!Array.isArray(value.axes)||value.axes.length!==4)return null;
  if([...value.buttons,...value.axes].some(x=>!Number.isFinite(x)))return null;
  return {buttons:value.buttons.map(x=>Math.max(0,Math.min(1,x))),axes:value.axes.map(x=>Math.max(-1,Math.min(1,x)))};
}
export function normalizeAxis(value,deadzone=.16,center=0) {
  const x=Math.max(-1,Math.min(1,(Number(value)||0)-(Number(center)||0))),d=Math.max(.05,Math.min(.45,Number(deadzone)||.16));
  return Math.abs(x)<=d?0:Math.sign(x)*Math.min(1,(Math.abs(x)-d)/(1-d));
}
export function defaultProfile(system='') { return {mapping:[...(system==='n64'?N64_MAP:STANDARD_MAP)],axes:[0,1,2,3],centers:[0,0,0,0],deadzone:.16}; }
export function validateProfile(profile,system='') {
  const p=defaultProfile(system);
  if(Array.isArray(profile?.mapping)&&profile.mapping.length===16)p.mapping=profile.mapping.map((x,i)=>Number.isInteger(x)&&x>=0&&x<24?x:p.mapping[i]);
  if(Array.isArray(profile?.axes)&&profile.axes.length===4)p.axes=profile.axes.map((x,i)=>Number.isInteger(x)&&x>=0&&x<=15?x:i);
  if(Array.isArray(profile?.centers)&&profile.centers.length===4)p.centers=profile.centers.map(x=>Number.isFinite(x)?Math.max(-.5,Math.min(.5,x)):0);
  if(Number.isFinite(profile?.deadzone))p.deadzone=Math.max(.05,Math.min(.45,profile.deadzone));
  return p;
}
export function padSnapshot(pad,profile,system='') {
  const p=validateProfile(profile,system),out=EMPTY_INPUT();
  out.axes=p.axes.map((axis,i)=>normalizeAxis(pad.axes?.[axis],p.deadzone,p.centers[i]));
  for(let i=0;i<16;i++){const button=pad.buttons?.[i],raw=typeof button==='number'?button:Number(button?.value)||(button?.pressed?1:0),value=Math.max(0,Math.min(1,raw||0)),target=p.mapping[i];if(target<16)out.buttons[target]=Math.max(out.buttons[target],value);else{const axis=Math.floor((target-16)/2),sign=target%2?-1:1;if(value>Math.abs(out.axes[axis]))out.axes[axis]=value*sign;}}
  if(DIGITAL_SYSTEMS.has(system)){const directions=directionButtons(...out.axes.slice(0,2));for(let i=0;i<4;i++)out.buttons[4+i]=Math.max(out.buttons[4+i],directions[i]);}
  return out;
}
// Older digital consoles need joypad directions, not analog-only axes.
const DIGITAL_SYSTEMS=new Set(['nes','snes','gb','gbc','gba','segaMD','atari2600','arcade','mame','dos','nds']);
export function directionButtons(x,y,threshold=.3){
  return [y < -threshold,y > threshold,x < -threshold,x > threshold].map(Number);
}
export function digitalDirections(x,y){
  const result=EMPTY_INPUT();result.buttons.splice(4,4,...directionButtons(x,y));return result;
}
export function inputValues(snapshot) {
  const s=validSnapshot(snapshot)||EMPTY_INPUT();
  const values=s.buttons.map(x=>x>.35?1:0);
  for(const a of s.axes)values.push(Math.round(Math.max(0,a)*32767),Math.round(Math.max(0,-a)*32767));
  return values;
}
export function mergeInputs(inputs) {
  const out=EMPTY_INPUT();
  for(const input of inputs){const s=validSnapshot(input);if(!s)continue;for(let i=0;i<16;i++)out.buttons[i]=Math.max(out.buttons[i],s.buttons[i]);for(let i=0;i<4;i++)if(Math.abs(s.axes[i])>Math.abs(out.axes[i]))out.axes[i]=s.axes[i];}
  return out;
}
const KEY_MAP={ArrowUp:4,ArrowDown:5,ArrowLeft:6,ArrowRight:7,Enter:3,ShiftRight:2,KeyZ:0,KeyX:8,KeyA:1,KeyS:9,KeyQ:10,KeyW:11,Space:12,KeyE:13};
const N64_KEY_MAP={...KEY_MAP,ArrowUp:19,ArrowDown:18,ArrowLeft:17,ArrowRight:16,KeyZ:0,KeyX:1,KeyA:21,KeyS:22,KeyD:20,KeyF:23,KeyI:4,KeyK:5,KeyJ:6,KeyL:7};

export class ControllerHub {
  constructor({onInput=()=>{},onChange=()=>{},onMenu=()=>{},onNavigate=()=>{},storage=defaultStorage(),window=globalThis.window}={}){
    this.onInput=onInput;this.onChange=onChange;this.onMenu=onMenu;this.onNavigate=onNavigate;this.storage=storage;this.window=window;this.system='';this.ports=[0,1,2,3];this.assignments=new Map();this.devices=[];this.sources=new Map();this.last=new Map();this.keys=EMPTY_INPUT();this.touch=EMPTY_INPUT();this.touchDirections=EMPTY_INPUT();this.stick=EMPTY_INPUT();this.inputPort=0;this.menuOpen=true;this.capture=null;this.menuLatch=new Map();this.previousButtons=new Map();this.navAt=0;this.focused=true;this.running=false;this.profiles={};
    try{this.profiles=JSON.parse(storage?.getItem('arcade.retro.controllers.v1')||'{}');if(!this.profiles||typeof this.profiles!=='object'||Array.isArray(this.profiles))this.profiles={};}catch{}
    this.heldKeys=new Set();this._key=e=>this.key(e);this._blur=()=>{if(window?.document.hasFocus?.()&&!window?.document.hidden)return;this.focused=false;this.clear();};this._focus=()=>{this.focused=true;};this._visibility=()=>{if(window?.document.hidden)this._blur();else this._focus();};
    window?.addEventListener('keydown',this._key);window?.addEventListener('keyup',this._key);window?.addEventListener('blur',this._blur);window?.addEventListener('focus',this._focus);window?.document.addEventListener('visibilitychange',this._visibility);
  }
  profile(pad){return validateProfile(this.profiles[`${this.system}|${pad.id}`],this.system);}
  saveProfile(pad,profile){this.profiles[`${this.system}|${pad.id}`]=validateProfile(profile,this.system);try{this.storage?.setItem('arcade.retro.controllers.v1',JSON.stringify(this.profiles));}catch{}this.onChange(this.devices);}
  calibrate(index){const pad=this.devices.find(p=>p.index===index);if(!pad)return;const p=this.profile(pad);p.centers=p.axes.map(a=>pad.axes?.[a]||0);this.saveProfile(pad,p);}
  setSystem(system){if(this.system===system)return;this.clear();this.system=system;this.onChange(this.devices);}
  setPorts(ports){this.ports=[...new Set(ports.filter(p=>Number.isInteger(p)&&p>=0&&p<4))];for(const [index,port]of this.assignments)if(!this.ports.includes(port))this.assignments.delete(index);if(!this.ports.includes(this.inputPort))this.inputPort=this.ports[0]??-1;this.clear();this.onChange(this.devices);}
  setInputPort(port){if(!this.ports.includes(port))return;this.clear();this.inputPort=port;this.onChange(this.devices);}
  assign(index,port){if(port!==null&&!this.ports.includes(port))throw Error('That player is assigned to another device.');for(const [other,value]of this.assignments)if(value===port)this.assignments.delete(other);if(port===null)this.assignments.delete(index);else this.assignments.set(index,port);this.clear();this.onChange(this.devices);}
  setMenuOpen(open){this.menuOpen=Boolean(open);this.clear();}
  remap(index,button,callback){this.capture={index,button,callback};}
  cancelRemap(){this.capture=null;}
  key(event){
    if(this.focused&&event.type==='keydown'&&event.code==='Escape'&&!event.repeat){this.onMenu();return;}
    const map=this.system==='n64'?N64_KEY_MAP:KEY_MAP,key=map[event.code];
    if(event.type==='keyup'&&key!==undefined){this.heldKeys.delete(event.code);this.updateKeys(map);this.publish();return;}
    if(this.menuOpen||!this.focused||event.target?.closest?.('input,textarea,select,[contenteditable="true"]'))return;
    if(key===undefined)return;event.preventDefault();this.heldKeys.add(event.code);this.updateKeys(map);this.publish();
  }
  updateKeys(map){this.keys=EMPTY_INPUT();for(const code of this.heldKeys){const key=map[code];if(key===undefined)continue;if(key<16)this.keys.buttons[key]=1;else this.keys.axes[Math.floor((key-16)/2)]+=key%2?-1:1;}this.keys.axes=this.keys.axes.map(value=>Math.max(-1,Math.min(1,value)));}
  touchButton(index,pressed){if(Number.isInteger(index)&&index>=0&&index<16){this.touch.buttons[index]=pressed?1:0;this.publish();}}
  activateTouch(){if(this.window?.document?.hidden||this.menuOpen)return false;this.focused=true;return true;}
  touchDpad(x,y){this.touchDirections=digitalDirections(x,y,.3);this.publish();}
  touchAxis(x,y){
    this.stick=EMPTY_INPUT();
    this.stick.axes[0]=Math.max(-1,Math.min(1,Number(x)||0));this.stick.axes[1]=Math.max(-1,Math.min(1,Number(y)||0));
    if(DIGITAL_SYSTEMS.has(this.system))this.stick.buttons.splice(4,4,...directionButtons(this.stick.axes[0],this.stick.axes[1]));
    this.publish();
  }
  clearTouch(){this.touch=EMPTY_INPUT();this.touchDirections=EMPTY_INPUT();this.stick=EMPTY_INPUT();this.publish();}
  clear(){this.heldKeys.clear();this.keys=EMPTY_INPUT();this.touch=EMPTY_INPUT();this.touchDirections=EMPTY_INPUT();this.stick=EMPTY_INPUT();this.sources.clear();for(let port=0;port<4;port++){this.last.set(port,{at:0,key:''});this.onInput(port,EMPTY_INPUT());}}
  publish(now=globalThis.performance?.now?.()||Date.now()){
    for(let port=0;port<4;port++){
      const inputs=[];if(this.focused&&!this.menuOpen&&this.ports.includes(port)){if(port===this.inputPort)inputs.push(this.keys,this.touch,this.touchDirections,this.stick);for(const[index,snapshot]of this.sources)if(this.assignments.get(index)===port)inputs.push(snapshot);}
      const snapshot=mergeInputs(inputs),key=JSON.stringify(snapshot),last=this.last.get(port);
      if(!last||key!==last.key||now-last.at>=100){this.last.set(port,{key,at:now});this.onInput(port,snapshot);}
    }
  }
  tick(now=0,pads){
    let connected;try{connected=Array.from(pads??this.window?.navigator.getGamepads?.()??[]).filter(p=>p&&p.connected!==false);}catch{connected=[];}
    const changed=connected.map(p=>`${p.index}:${p.id}`).join('|')!==this.devices.map(p=>`${p.index}:${p.id}`).join('|');this.devices=connected;
    for(const index of this.assignments.keys())if(!connected.some(p=>p.index===index)){this.assignments.delete(index);this.sources.delete(index);this.menuLatch.delete(index);this.previousButtons.delete(index);}
    for(const pad of connected){
      const down=Array.from(pad.buttons||[],b=>Boolean(typeof b==='number'?b>.5:b?.pressed||b?.value>.5)),prev=this.previousButtons.get(pad.index)||[],press=down.findIndex((v,i)=>v&&!prev[i]);
      const menu=down[16]||(down[8]&&down[9]);if(this.focused&&menu&&!this.menuLatch.get(pad.index)){this.onMenu();this.menuLatch.set(pad.index,true);}if(!menu)this.menuLatch.set(pad.index,false);
      let captured=false;
      if(this.focused&&this.capture?.index===pad.index&&press>=0&&press<16){const {button,callback}=this.capture,p=this.profile(pad),old=p.mapping.indexOf(button);if(old>=0)p.mapping[old]=p.mapping[press];p.mapping[press]=button;this.capture=null;captured=true;this.saveProfile(pad,p);callback?.();}
      else if(this.focused&&press>=0&&!menu&&!this.assignments.has(pad.index)){const available=this.ports.find(port=>![...this.assignments.values()].includes(port));if(available!==undefined){this.assignments.set(pad.index,available);this.onChange(this.devices);}}
      if(this.menuOpen&&this.focused&&!this.capture&&!captured&&!menu&&now-this.navAt>180){
        const x=Number(pad.axes?.[0])||0,y=Number(pad.axes?.[1])||0;let action=null;
        if(down[12]||y<-.6)action='up';else if(down[13]||y>.6)action='down';else if(down[14]||x<-.6)action='left';else if(down[15]||x>.6)action='right';else if(down[0]&&!prev[0])action='accept';else if(down[1]&&!prev[1])action='back';
        if(action){this.navAt=now;this.onNavigate(action);}
      }
      this.sources.set(pad.index,menu?EMPTY_INPUT():padSnapshot(pad,this.profile(pad),this.system));this.previousButtons.set(pad.index,down);
    }
    if(changed)this.onChange(this.devices);this.publish(now);
  }
  start(){if(this.running)return;this.running=true;const loop=now=>{if(!this.running)return;this.tick(now);this.raf=this.window.requestAnimationFrame(loop);};this.raf=this.window.requestAnimationFrame(loop);}
  destroy(){this.running=false;this.window?.cancelAnimationFrame(this.raf);this.clear();this.window?.removeEventListener('keydown',this._key);this.window?.removeEventListener('keyup',this._key);this.window?.removeEventListener('blur',this._blur);this.window?.removeEventListener('focus',this._focus);this.window?.document.removeEventListener('visibilitychange',this._visibility);}
}
