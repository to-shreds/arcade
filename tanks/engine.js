import { WEAPONS, weaponById } from './weapons.js';
import { excavateTerrain, weaponTerrainProfile, cutChannel, buildTerrain, terrainPatch } from './terrain-rules.js';

export const WIDTH = 1000;
export const HEIGHT = 560;
export const TANK_WIDTH = 30;
export const PIVOT_HEIGHT = 15, BARREL_LENGTH = 23;
export const MAX_MOVE = TANK_WIDTH * 5;
export const TERRAIN_SAMPLES = 251;
const STEP = WIDTH / (TERRAIN_SAMPLES - 1);
const MIN_X = 45, MAX_X = WIDTH - MIN_X, MIN_GROUND = 190, MAX_GROUND = 540;
export const GRAVITY = 110, DT = 1 / 30;
const MAX_TICKS = 360;
const MAX_POINTS = 1100, MAX_EFFECTS = 120, MAX_MINES = 64;
const COLORS = ['#35cbea', '#f877ad'];
const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
const round = value => Math.round(value * 100) / 100;
const clone = value => JSON.parse(JSON.stringify(value));
const finite = value => typeof value === 'number' && Number.isFinite(value);
const integer = value => Number.isSafeInteger(value);
function assert(ok, message) { if (!ok) throw new Error(message); }
function seedNumber(value) {
  if (integer(value)) return (value >>> 0) || 0x6d2b79f5;
  let result = 2166136261;
  for (const char of String(value ?? 'arcade-tanks')) result = Math.imul(result ^ char.charCodeAt(0), 16777619);
  return (result >>> 0) || 0x6d2b79f5;
}
function random(state) {
  let value = state.rng;
  value ^= value << 13; value ^= value >>> 17; value ^= value << 5;
  state.rng = value >>> 0;
  return state.rng / 4294967296;
}
function shuffle(state, values) {
  const output = values.slice();
  for (let index = output.length - 1; index > 0; index--) {
    const other = Math.floor(random(state) * (index + 1));
    [output[index], output[other]] = [output[other], output[index]];
  }
  return output;
}
export function groundAt(state, x) {
  const index = clamp(x, 0, WIDTH) / STEP, left = Math.floor(index), right = Math.min(TERRAIN_SAMPLES - 1, left + 1);
  return state.terrain[left] + (state.terrain[right] - state.terrain[left]) * (index - left);
}
function supportAt(state, x) {
  return round(Math.min(groundAt(state, x - TANK_WIDTH * .4), groundAt(state, x), groundAt(state, x + TANK_WIDTH * .4)));
}
function settle(state) { for (const tank of state.tanks) tank.y = supportAt(state, tank.x); }
// A hit can move a tank, not merely change the score. This is authoritative
// game state, resolved in the same deterministic order as other shot effects.
// The temporary hop is a rendering detail; saved tanks always rest on terrain.
const IMPULSE = Object.freeze({
  ballistic: 1, cluster: .95, burst: .95, bounce: 1.4,
  roller: 1.3, drill: .85, tunnel: .75, beam: .44,
  flame: .25, salvo: 1.2, builder: .5, carver: .62,
  lightning: .42, wave: 1.12
});
// Seats follow the turn order, which is independent of battlefield position.
function movementLimits(state, actor) {
  let left=MIN_X, right=MAX_X;
  const x=state.tanks[actor].x;
  for (const tank of state.tanks) {
    if (tank.hp===0) continue;
    if (tank.x<x) left=Math.max(left,tank.x+TANK_WIDTH*1.2);
    if (tank.x>x) right=Math.min(right,tank.x-TANK_WIDTH*1.2);
  }
  return [left,right];
}
function opposingSeat(state, actor) {
  if (!state.rules) return 1-actor;
  const me=state.tanks[actor];
  let target=-1, best=Infinity;
  state.tanks.forEach((t,i)=>{
    if (me.team===t.team || t.hp===0) return;
    const distance=Math.abs(me.x-t.x);
    if (distance<best){target=i;best=distance;}
  });
  return target<0 ? state.tanks.findIndex(t=>t.team!==me.team) : target;
}
function knockTank(state, actor, target, weapon, hitX, gain) {
  const force = gain * (IMPULSE[weapon?.kind] ?? 1);
  if (force < 33) return null; // small hits and grazing blows do not throw tanks
  const tank = state.tanks[target];
  const direction = Math.abs(tank.x - hitX) >= 4
    ? Math.sign(tank.x - hitX) : ((state.tanks[actor].team??actor) === 0 ? 1 : -1);
  const distance = Math.min(75, Math.round((force - 26) * .72));
  const [minimum,maximum]=movementLimits(state,target);
  const from = tank.x, to = round(clamp(from + direction * distance, minimum, maximum));
  if (Math.abs(to - from) < 2) return null;
  tank.x = to;
  tank.y = supportAt(state, to);
  const hop = round(clamp(8 + force * .27, 12, 42));
  return [target, from, to, hop];
}

function tankCenter(tank) { return { x: tank.x, y: tank.y - 12 }; }
function terrain(state, type) {
  const phase = random(state) * Math.PI * 2;
  const phase2 = random(state) * Math.PI * 2;
  const amplitude = 32 + random(state) * 35;
  for (let index = 0; index < TERRAIN_SAMPLES; index++) {
    const x = index * STEP;
    const base = type === 'flat' ? 400 : type === 'hilly'
      ? 402 + Math.sin(x / 155 + phase) * amplitude + Math.sin(x / 390 + phase2) * 24
      : 402 + Math.sin(x / 99 + phase) * 37 + Math.sin(x / 207 + phase2) * 52 + Math.cos(x / 44 + phase) * 12;
    state.terrain.push(round(clamp(base, 255, 495)));
  }
  // The initial platforms provide a clean muzzle and readable starting position.
  for (const center of (state.rules ? positions(state.rules) : [130, 870])) {
    const y = groundAt(state, center);
    for (let index = 0; index < TERRAIN_SAMPLES; index++) {
      const distance = Math.abs(index * STEP - center);
      if (distance < 26) state.terrain[index] = round(y);
    }
  }
}
const modeNames=['classic','deathmatch','survival'];
const sides=['1v1','1v2','2v1','2v2'];
const validLevel=value=>typeof value==='string' && cpuLevel(value).id===value;
export function validateBattleOptions(options) {
  assert(options && modeNames.includes(options.mode) && sides.includes(options.formation) &&
    typeof options.wind==='boolean' && Array.isArray(options.levels) && options.levels.length===2 &&
    options.levels.every(validLevel),'Invalid battle options.');
  return { mode:options.mode, formation:options.formation, wind:options.wind, levels:[...options.levels] };
}
function positions(rules) {
  const [left,right]=rules.formation.split('v');
  return [...(left==='2' ? [95,245] : [130]), ...(right==='2' ? [755,905] : [870])];
}
const withHP=state=>!!state.rules && state.rules.mode!=='classic';
const active=t=>t.hp!==0 && t.inventory.length>0;
function changeWind(state) {
  if (state.rules?.wind) state.wind=Math.floor(random(state)*17)-8;
}
export function createGame(options = {}) {
  const type = options.terrainType ?? 'random';
  assert(['flat', 'hilly', 'random'].includes(type), 'Choose flat, hilly, or random terrain.');
  const starter = options.starter ?? 0;
  assert(starter === 0 || starter === 1, 'Invalid starting player.');
  const seed = seedNumber(options.seed);
  const state = { schema: 1, seed, rng: seed, starter, terrainType: type, terrain: [], tanks: [], turn: starter,
    shotsTotal: 0, finished: false, winner: null, mines: [], lastShot: null, lastMove: null };
  const rules=options.rules?validateBattleOptions(options.rules):null;
  const starts=rules ? positions(rules) : [130,870];
  if (rules) {
    state.rules={...rules,wave:1};
    state.waveCleared=false;
  }
  terrain(state, type);
  for (let index = 0; index < starts.length; index++) {
    const left=Number(state.rules?.formation[0]||1), team=index<left?0:1;
    const cpu=state.rules && team===1 && (starts.length>2 || state.rules.mode==='survival' || options.solo)
      ? state.rules.levels[index-left] : false;
    const name = String(options.names?.[index] ?? (cpu?`CPU ${index-left+1}`:`Player ${index + 1}`)).trim().slice(0, 30) || `Player ${index + 1}`;
    const fallback=rules ? ['#39b9ff','#65eab2','#ff6b6b','#ffba53'][team*2+(team?index-left:index)] : COLORS[index];
    let color=/^#[\da-f]{6}$/i.test(options.colors?.[index] ?? '')?options.colors[index].toLowerCase():fallback;
    if(cpu && state.tanks.some(t=>t.color===color)){
      color=['#ffba53','#e693ff','#ff6b6b','#65eab2'].find(c=>!state.tanks.some(t=>t.color===c));
    }
    state.tanks.push({ x: starts[index], y: 0, name, color, score: 0, movesLeft: 4,
      ...(state.rules ? {team,cpu} : {}),
      ...(withHP(state)? {hp:state.rules.mode==='survival' && team ? 180 : 500} : {}),
      inventory: shuffle(state, WEAPONS.map(weapon => weapon.id)).slice(0, 10),
      shots: 0 });
  }
  settle(state);
  changeWind(state);
  return state;
}

function newTrace(state, actor, weapon, angle, power) {
  return { sequence: state.shotsTotal + 1, actor, weaponId: weapon.id, angle, power,
    terrainVersion: 1, scoreGain: state.tanks.map(()=>0), paths: [], effects: [], duration: 30 };
}
function addEffect(trace, kind, color, x, y, radius, tick, extra = {}) {
  trace.duration = Math.max(trace.duration, Math.min(MAX_TICKS, Math.ceil(tick) + 24));
  if (trace.effects.length < MAX_EFFECTS) trace.effects.push({ kind, color, x: round(x), y: round(y),
    radius: round(clamp(radius, 1, WIDTH)), tick: Math.round(clamp(tick, 0, MAX_TICKS - 24)), ...extra });
}
function addPath(trace, kind, color, points) {
  if (!points.length) return;
  const used = trace.paths.reduce((sum, path) => sum + path.points.length, 0);
  const remaining = MAX_POINTS - used;
  if (remaining < 2) return;
  const budget = Math.min(100, remaining), every = Math.max(1, Math.ceil(points.length / budget));
  const compact = points.filter((_, index) => index % every === 0).map(point => [round(point[0]), round(point[1]), Math.round(clamp(point[2], 0, MAX_TICKS))]);
  const last = points[points.length - 1];
  if (compact.length < budget && (compact[compact.length - 1][0] !== round(last[0]) || compact[compact.length - 1][1] !== round(last[1]))) {
    compact.push([round(last[0]), round(last[1]), Math.round(clamp(last[2], 0, MAX_TICKS))]);
  }
  trace.paths.push({ kind, color, points: compact });
  trace.duration = Math.max(trace.duration, Math.min(MAX_TICKS, Math.round(last[2]) + 24));
}
function crater(state, x, y, radius, scale = 1, profile = null) {
  excavateTerrain(state.terrain, x, y, radius, scale, profile);
}
function terrainEffect(state, trace, weapon, x, y, tick, radius, kind, mutate, extra = {}) {
  const before = state.terrain.slice();
  mutate();
  const patch = terrainPatch(before, state.terrain);
  addEffect(trace, kind, weapon.color, x, y, radius, tick, {
    duration: 20, ...(weapon.id ? {weaponId:weapon.id} : {}),
    ...(patch ? { terrain: patch, terrainDuration: 6 } : {}), ...extra
  });
  settle(state);
}

function blast(state, trace, actor, weapon, x, y, damage, radius, tick, kind = 'explosion', options = {}) {
  const color = options.color ?? weapon.color;
  const damageRadius = Math.max(5, radius, weapon.splash ?? 0);
  const scored = [];
  for (let target = 0; target < state.tanks.length; target++) {
    if(state.tanks[target].hp===0)continue;
    const center = tankCenter(state.tanks[target]);
    // Keep the old friendly-fire footprint. A more forgiving shot should
    // not also punish a child for aiming at a tank alongside a teammate.
    const friendly = target===actor || (state.rules && state.tanks[actor].team===state.tanks[target].team);
    // A buried explosion also propagates up the shaft to its original surface.
    const dy = center.y - (friendly ? y : clamp(center.y, options.surface ?? y, y));
    const distance = Math.max(0, Math.hypot(center.x - x, dy) - TANK_WIDTH * .42);
    const ratio = clamp(1 - distance / (friendly ? radius : damageRadius), 0, 1);
    if(weapon.direct && target!==options.contact)continue;
    const gain = options.contact===target?Math.round(damage):Math.round(Math.max(0, damage) * Math.pow(ratio, (friendly ? weapon.falloff : weapon.splashFalloff) ?? 1));
    const scorer = friendly ? opposingSeat(state,actor) : actor;
    state.tanks[scorer].score += gain;
    trace.scoreGain[scorer] += gain;
    if (gain > 0) scored.push([target, gain]);
  }
  const before = state.terrain.slice();
  const profile = options.profile || weaponTerrainProfile(weapon);
  if (options.carve !== false) crater(state, x, options.terrainY ?? y, radius, weapon.craterScale ?? 1, profile);
  const patch = terrainPatch(before, state.terrain);
  settle(state);
  const pushes = [];
  // Do not move tanks if the bounded trace cannot record the matching animation.
  if (weapon.motion==="Kick" && trace.effects.length < MAX_EFFECTS) for (const [target, gain] of scored) {
    const push = knockTank(state, actor, target, weapon, x, gain);
    if (push) pushes.push(push);
  }
  addEffect(trace, kind, color, x, y, damageRadius, tick, { duration: 24,
    groundWidth: options.carve === false ? 0 : profile.width,
    ...(weapon.id ? {weaponId: weapon.id} : {}),
    ...(pushes.length ? { pushes } : {}),
    ...(scored.length ? { damageHits: scored } : {}),
    ...(patch ? { terrain: patch, terrainDuration: 6 } : {}) });
}
export function muzzle(state, actor, angle) {
  const tank = state.tanks[actor], radians = angle * Math.PI / 180;
  return { x: tank.x + Math.cos(radians) * BARREL_LENGTH, y: tank.y - PIVOT_HEIGHT - Math.sin(radians) * BARREL_LENGTH };
}
// Keep the former ray weapons' distinct effective ranges while every
// initial projectile follows the same gravity-controlled ballistic rules.
export function launchSpeed(weapon, power) {
  const base = 60 + power * 4.4;
  return weapon?.kind === 'beam'
    ? base * clamp(Math.sqrt((weapon.reach ?? 650) / 650), .5, 1.35)
    : base;
}
function* flight(state, actor, weapon, angle, power, trace, options = {}) {
  const radians = angle * Math.PI / 180;
  const origin = options.origin ?? muzzle(state, actor, angle);
  const speed = launchSpeed(weapon, power);
  let x = origin.x, y = origin.y, vx = options.vx ?? Math.cos(radians) * speed, vy = options.vy ?? -Math.sin(radians) * speed;
  let bounces = options.bounces ?? 0;
  const start = options.startTick ?? trace.launchTick ?? 0, points = [[x, y, start]], limit = MAX_TICKS - start - 25;
  for (let step = 1; step <= limit; step++) {
    const previousX = x, previousY = y;
    vx += (state.wind || 0) * DT; vy += GRAVITY * DT;
    x += vx * DT; y += vy * DT;
    const tick = start + step;
    if (step % 2 === 0) points.push([x, y, tick]);
    if (options.splitAtApex && vy >= 0 && step >= 5) {
      points.push([x, y, tick]); addPath(trace, weapon.kind, weapon.color, points);
      return { x, y, vx, vy, tick, split: true, missed: false };
    }
    // Swept collision prevents fast, narrow weapons skipping a tank or ridge.
    const pieces = Math.max(1, Math.ceil(Math.hypot(x - previousX, y - previousY) / 5));
    let collision = null;
    for (let piece = 1; piece <= pieces; piece++) {
      const part = piece / pieces, px = previousX + (x - previousX) * part, py = previousY + (y - previousY) * part;
      for (let target = 0; target < state.tanks.length; target++) {
        if(state.tanks[target].hp===0)continue;
        if (target === actor && step < 5 && !options.origin) continue;
        const center = tankCenter(state.tanks[target]);
        if (Math.abs(px - center.x) <= 16 && Math.abs(py - center.y) <= 12) collision = { x: px, y: py, target };
      }
      if (!collision && px >= 0 && px <= WIDTH && py >= groundAt(state, px)) collision = { x: px, y: groundAt(state, px), target: null };
      if (collision) break;
    }
    if (collision) {
      x = collision.x; y = collision.y;
      if (bounces > 0 && collision.target === null && Math.abs(vx) > 10) {
        bounces--;
        const slope = (groundAt(state, x + 5) - groundAt(state, x - 5)) / 10;
        const nx = slope / Math.sqrt(1 + slope * slope), ny = -1 / Math.sqrt(1 + slope * slope);
        const dot = vx * nx + vy * ny;
        vx = (vx - 2 * dot * nx) * .76;
        vy = Math.min(-35, (vy - 2 * dot * ny) * .68);
        y -= 5;
        addEffect(trace, 'bounce', weapon.color, x, y, 10, tick);
        points.push([x, y, tick]);
        yield tick;
        continue;
      }
      points.push([x, y, tick]); addPath(trace, weapon.kind, weapon.color, points);
      return { x, y, vx, vy, tick, target: collision.target, missed: false };
    }
    if (x < -35 || x > WIDTH + 35 || y > HEIGHT + 35 || y < -1800) {
      points.push([clamp(x, -35, WIDTH + 35), clamp(y, -1800, HEIGHT + 35), tick]); addPath(trace, weapon.kind, weapon.color, points);
      return { x: clamp(x, 0, WIDTH), y: clamp(y, -1800, HEIGHT), vx, vy, tick, missed: true };
    }
    yield tick;
  }
  addPath(trace, weapon.kind, weapon.color, points);
  return { x: clamp(x, 0, WIDTH), y: clamp(y, -1800, HEIGHT), vx, vy, tick: MAX_TICKS - 25, missed: true };
}
function projectile(...args) {
  const iterator=flight(...args); let result;
  do { result=iterator.next(); } while(!result.done);
  return result.value;
}
// Advance all airborne shells on the same clock. An earlier hit can change the
// ground a later shell actually collides with, not a precomputed final surface.
function volley(state, trace, actor, weapon, shots, damage, radius) {
  const active=shots.map(o=>({start:o.startTick,iterator:flight(state,actor,weapon,o.angle,o.power,trace,o),done:false}));
  for(let tick=Math.min(...active.map(a=>a.start));tick<MAX_TICKS && active.some(a=>!a.done);tick++) {
    for(const a of active) {
      if(a.done || tick<a.start)continue;
      const next=a.iterator.next();
      if(!next.done)continue;
      a.done=true; const hit=next.value;
      if(hit.missed)addEffect(trace,'miss',weapon.color,hit.x,hit.y,8,hit.tick);
      else blast(state,trace,actor,weapon,hit.x,hit.y,damage,radius,hit.tick);
    }
  }
}
function markedImpact(state, trace, actor, weapon, angle, power, options) {
  const impact = projectile(state, actor, weapon, angle, power, trace, options);
  if (impact.missed) addEffect(trace, 'miss', weapon.color, impact.x, impact.y, 8, impact.tick);
  return impact;
}
// All energy weapons launch under gravity. Their different widths and
// terrain profiles define the burst AFTER the shell lands, never a direct ray.
function resolveArcBeam(state, trace, actor, weapon, angle, power) {
  const impact = markedImpact(state, trace, actor, weapon, angle, power, {});
  if (impact.missed) return;
  const profile = weaponTerrainProfile(weapon);
  const radius = Math.max(weapon.radius ?? 8, (weapon.width ?? 8) * .48);
  blast(state, trace, actor, weapon, impact.x, impact.y, weapon.damage, radius,
    impact.tick, 'spark', {contact:impact.target,profile: {...profile, connected: true}});
  // The cutting payload carves a trench AFTER the lobbed shell lands,
  // not along a straight line of fire from the muzzle.
  if (weapon.id === 'cutting-ray') {
    const direction = Math.sign(impact.vx) || ((state.tanks[actor].team??actor) === 0 ? 1 : -1);
    const length = 160 * (.5 + power / 200);
    const reference = state.terrain.slice();
    const finish = clamp(impact.x + direction * length, 0, WIDTH);
    const surface = groundAt(state, impact.x);
    terrainEffect(state, trace, weapon, impact.x, surface, impact.tick + 4,
      Math.max(7, profile.width), 'cut', () =>
        cutChannel(state.terrain, reference, impact.x, finish,
          Math.max(5, profile.width), profile.depth, 'flat'));
  }
}
// At 45 degrees, mirrored launch angles travel the same distance. Separate
// the speeds too, so a fan covers the ground even on that common aim.
function burstPower(weapon,angle,power,index){
  if (weapon.count <= 1) return power;
  const step = (index / (weapon.count-1) - .5) * (angle > 90 ? -1 : 1);
  return clamp(power + step * Math.min(6, weapon.spread / 3), 1, 100);
}
// Finish a shot once, after its last pellet. This keeps multi-hit weapons from
// kicking the target out of the remaining volley and caps the replay size.
function finishImpact(state,trace,w,initial) {
  const events=trace.effects;
  if(!events.length)return;
  const end=Math.max(...events.map(e=>e.tick));
  const direction=trace.angle<=90?1:-1;
  const actor=state.tanks[trace.actor], shooterX=actor.x;
  const crossed=state.crossing!==false;
  const at=Math.min(336,end+4);
  function ride(i,destination,style,free=false,partner=null){
    if(events.length>=MAX_EFFECTS)return;
    const tank=state.tanks[i],from=tank.x;
    const bounds=free?[MIN_X,MAX_X]:movementLimits(state,i);
    let to=round(clamp(destination,...bounds));
    if(free){
      const others=state.tanks.filter(t=>t!==tank&&t!==partner&&t.hp!==0);
      const options=[to,MIN_X,MAX_X,...others.flatMap(t=>[round(t.x-36),round(t.x+36)])]
        .filter(x=>x>=MIN_X&&x<=MAX_X&&others.every(t=>Math.abs(x-t.x)>=35.999));
      to=options.sort((a,b)=>Math.abs(a-to)-Math.abs(b-to))[0]??from;
    }
    const duration=['Dino','Fetch','Claw','UFO','Swing','Rocket'].includes(style)?38:
      ['Slide','Sink','Shove','Pin'].includes(style)?16:26;
    addEffect(trace,'ride',w.color,from,tank.y,8,at,{weaponId:w.id,duration,
      ride:{seat:i,from,to,style}});
    trace.duration=Math.min(MAX_TICKS,Math.max(trace.duration,at+duration));
    tank.x=to;tank.y=supportAt(state,to);
  }
  const struck=state.tanks.map((_,i)=>events.filter(e=>e.damageHits?.some(h=>h[0]===i)));
  const exchange=struck.findIndex((hits,i)=>hits.length&&i!==trace.actor);
  if(w.motion==='Swap' && crossed && exchange>=0 && events.length<=MAX_EFFECTS-2){
    const other=state.tanks[exchange],target=other.x;
    // Reserve both destinations before either tank moves.
    ride(trace.actor,target,'Swap',true,other);
    ride(exchange,shooterX,'Swap',true);
    return;
  }
  for(let i=0;i<state.tanks.length;i++){
    const tank=state.tanks[i],hits=struck[i];
    if(tank.hp===0||events.length>=MAX_EFFECTS)continue;
    const x=tank.x, bounds=movementLimits(state,i);
    const hit=hits.sort((a,b)=>Math.abs(x-a.x)-Math.abs(x-b.x))[0];
    const travel=hit?Math.sign(x-hit.x)||direction:direction;
    let style=w.motion;
    const sign=Math.sign(x-shooterX)||direction;
    // A newly undercut track cannot balance on a single point of dirt.
    // Search only freshly damaged soil so a distant miss never moves a tank.
    if(style==='Sink'||style==='Pull'||w.id==='earthquake'){
      let floor=tank.y,deep=x;
      const reach=style==='Pull'?w.distance:style==='Sink'?44:24;
      for(let j=Math.max(0,Math.ceil((x-reach)/STEP));j<=Math.min(state.terrain.length-1,(x+reach)/STEP);j++){
        const value=state.terrain[j];
        if(value>initial[j]+3&&value>floor){floor=value;deep=j*STEP;}
      }
      if(floor>tank.y+5&&(hit||Math.abs(x-deep)<=18)){
        const to=clamp(deep,...bounds),before=state.terrain.slice();
        for(let j=Math.floor((to-14)/STEP);j<=Math.ceil((to+14)/STEP);j++){
          state.terrain[j]=Math.max(state.terrain[j],floor);
        }
        const patch=terrainPatch(before,state.terrain);
        if(patch)addEffect(trace,'earth',w.color,to,floor,18,at,{weaponId:w.id,terrain:patch,terrainDuration:12,duration:16});
        ride(i,to,style==='Pull'?'Pull':'Sink');continue;
      }
    }
    if(!hit||style==='Kick'||style==='Pin'||style==='Sink')continue;
    const gain=hits.reduce((sum,e)=>sum+e.damageHits.find(h=>h[0]===i)[1],0);
    const distance=w.distance*(.55+.45*Math.min(1,gain/Math.max(1,w.damage*.65)));
    let to=x+travel*distance;
    if(style==='Swap'){style='Pull';to=x-sign*105;}
    else if(style==='Portal')to=crossed?shooterX-sign*95:x-sign*210;
    else if(style==='UFO')to=x<500?Math.max(655,x+distance):Math.min(345,x-distance);
    else if(style==='Claw')to=500+(x<500?40:-40);
    else if(style==='Fetch'||style==='Return')to=x-sign*distance;
    else if(style==='Pull')to=w.id==='magnet-mayhem'?x-sign*distance:hit.x;
    else if(style==='Slide'){
      const slope=groundAt(state,x+20)-groundAt(state,x-20);
      to=x+(Math.abs(slope)>2?Math.sign(slope):direction)*distance;
    }else if(['Shove','Roll','Launch','Bounce','Rocket','Dino','Vortex','Swing','Ripple'].includes(style))to=x+direction*distance;
    // Redirect throws at an edge instead of stranding the tank at the wall.
    if(Math.abs(clamp(to,...bounds)-x)<Math.min(25,distance*.35)&&!['Portal','Pull','UFO','Claw'].includes(style))to=x-(to-x);
    if(['Slide','Roll','Shove'].includes(style)){
      // Continue down a steep slope until the tracks have stable footing.
      to=clamp(to,...bounds);
      for(let n=0;n<16;n++){
        const next=clamp(to+Math.sign(to-x)*5,...bounds);
        if(supportAt(state,next)<supportAt(state,to)+3)break;
        to=next;
      }
    }
    ride(i,to,style,crossed&&['Portal','UFO','Fetch','Rocket','Claw','Dino','Launch','Swing','Float'].includes(style));
  }
  settle(state);
}

function resolveWeapon(state, trace, actor, weapon, angle, power) {
  const initial=state.terrain.slice();
  payloadImpact(state, trace, actor, weapon, angle, power);
  finishImpact(state,trace,weapon,initial);
}
function payloadImpact(state, trace, actor, weapon, angle, power) {
  const count = clamp(Math.round(weapon.count ?? 1), 1, 16), damage = weapon.damage ?? 60, radius = weapon.radius ?? 35;
  const spread = weapon.spread ?? 20, reach = weapon.reach ?? 180, depth = weapon.depth ?? 45;
  if (weapon.kind === 'beam') { resolveArcBeam(state, trace, actor, weapon, angle, power); return; }
  if (weapon.kind === 'burst') {
    volley(state, trace, actor, weapon, Array.from({length:count},(_,index)=>({
      angle:clamp(angle+(count===1?0:(index/(count-1)-.5)*spread),0,180), power:burstPower(weapon,angle,power,index),
      startTick:(trace.launchTick||0)+index*3
    })), damage/count, radius);
    return;
  }
  const impact = markedImpact(state, trace, actor, weapon, angle, power, { splitAtApex: weapon.kind === 'cluster', bounces: weapon.kind === 'bounce' ? weapon.bounces : 0 });
  if (impact.missed) return;
  const direction = Math.sign(impact.vx) || ((state.tanks[actor].team??actor) === 0 ? 1 : -1);
  if (weapon.kind === 'cluster' && impact.split) {
    const baseAngle=Math.atan2(impact.vy,impact.vx), speed=Math.hypot(impact.vx,impact.vy)*.72;
    volley(state,trace,actor,weapon,Array.from({length:count},(_,index)=>{
      const offset=(count===1?0:(index/(count-1)-.5)*spread)*Math.PI/180;
      return {angle,power,origin:impact,vx:Math.cos(baseAngle+offset)*speed,
        vy:Math.sin(baseAngle+offset)*speed+24,startTick:impact.tick};
    }),damage/count,radius);
    return;
  }
  if (weapon.kind === 'roller') {
    let x = impact.x, y = groundAt(state, x) - 4;
    const points = [[x, y, impact.tick]];
    const steps = Math.max(1, Math.ceil(reach / 8));
    for (let index = 1; index <= steps; index++) {
      const next = clamp(x + direction * 8, 5, WIDTH - 5), ground = groundAt(state, next);
      if (Math.abs(ground - y) > (weapon.climb ?? 50)) break;
      x = next; y = ground - 4;
      points.push([x, y, impact.tick + index]);
      if (state.tanks.some(tank => tank.hp!==0 && Math.abs(tank.x - x) < 19)) break;
    }
    if(weapon.motion==='Return'){
      const reverse=points.slice(0,-1).reverse();
      const far=points.at(-1);
      blast(state,trace,actor,weapon,far[0],far[1],damage/2,radius,far[2]);
      for(const [rx,ry] of reverse){
        points.push([rx,ry,points.at(-1)[2]+1]);
        if(state.tanks.some((t,i)=>i!==actor&&t.hp!==0&&Math.abs(t.x-rx)<18))break;
      }
      const back=points.at(-1);
      blast(state,trace,actor,weapon,back[0],back[1],damage/2,radius,back[2]);
      addPath(trace,'roller',weapon.color,points);return;
    }
    addPath(trace, 'roller', weapon.color, points);
    for (let index = 0; index < count; index++) {
      const point = points[count === 1 ? points.length - 1 : Math.round(index * (points.length - 1) / (count - 1))];
      blast(state, trace, actor, weapon, point[0], groundAt(state, point[0]) - 3, damage / count, radius, point[2]);
    }
    return;
  }
  if (weapon.kind === 'drill') {
    const reference=state.terrain.slice(), entry=groundAt(state,impact.x), profile=weaponTerrainProfile(weapon);
    const points=[[impact.x,impact.y,impact.tick]];
    // Bore first, explode at the declared depth. Single-charge drills no longer
    // manufacture a second, unadvertised surface explosion.
    for(let index=1;index<=count;index++) {
      const d=depth*index/count, y=Math.min(MAX_GROUND,entry+d), tick=Math.min(MAX_TICKS-25,impact.tick+8+index*Math.max(6,30/count));
      terrainEffect(state,trace,weapon,impact.x,y,tick-3,Math.min(9,profile.width/2),'bore',()=>
        cutChannel(state.terrain,reference,impact.x,impact.x,Math.min(9,profile.width/2),d,'flat'));
      points.push([impact.x,y,tick]);
      blast(state,trace,actor,weapon,impact.x,y,damage/count,radius,tick,'drill', {surface:entry,profile:{...profile,connected:true}});
    }
    addPath(trace,'drill',weapon.color,points);return;
  }
  if (weapon.kind === 'tunnel') {
    const reference=state.terrain.slice(), profile=weaponTerrainProfile(weapon), points=[[impact.x,impact.y,impact.tick]];
    const steps=Math.max(1,Math.ceil(reach/8)); let prior=impact.x, detonated=0;
    for(let index=0;index<=steps;index++) {
      const x=clamp(impact.x+direction*reach*index/steps,3,WIDTH-3);
      const y=Math.min(MAX_GROUND,groundAt({terrain:reference},x)+depth);
      const tick=Math.min(MAX_TICKS-25,impact.tick+5+index*2);
      terrainEffect(state,trace,weapon,x,y,tick,Math.max(4,profile.width*.45),'bore',()=>
        cutChannel(state.terrain,reference,prior,x,Math.max(4,profile.width*.45),depth,'flat'));
      points.push([x,y,tick]);prior=x;
      const due=count===1?index===steps:detonated<count && index>=Math.round(detonated*steps/(count-1));
      if(due){blast(state,trace,actor,weapon,x,y,damage/count,radius,tick,'tunnel',{surface:groundAt({terrain:reference},x),profile:{...profile,connected:true}});detonated++;}
    }
    addPath(trace,'tunnel',weapon.color,points);return;
  }
  if (weapon.kind === 'flame') {
    const reference = state.terrain.slice();
    for (let index = 0; index < count; index++) {
      const part = count === 1 ? .5 : index / (count - 1);
      const offset = direction * (reach * part * .45 + (part - .5) * spread * 1.4);
      const x = clamp(impact.x + offset, 0, WIDTH), surface = groundAt({terrain:reference}, x), y = surface - 8;
      blast(state, trace, actor, weapon, x, y, damage / count, radius, impact.tick + index * 4, 'flame', {terrainY:surface});
    }
    return;
  }
  if (weapon.kind === 'salvo') {
    // Resolve from the middle out, entirely within this shot. At an edge,
    // slide the fan inward so that several blasts cannot stack at one point.
    const half = count === 1 ? 0 : spread;
    const middle = clamp(impact.x, half + 3, WIDTH - half - 3);
    const offsets = Array.from({length:count},(_,i)=>count===1 ? 0 : (i*2/(count-1)-1)*half)
      .sort((a,b)=>Math.abs(a)-Math.abs(b));
    offsets.forEach((offset,i)=>{
      const x = round(middle + offset), surface = groundAt(state,x);
      blast(state,trace,actor,weapon,x,surface-3,damage/count,radius,impact.tick+i*2,'explosion',{terrainY:surface});
    });
    return;
  }
  if (weapon.kind === 'builder') {
    blast(state,trace,actor,weapon,impact.x,impact.y,damage,radius,impact.tick,'earth',{carve:false});
    const reference=state.terrain.slice(), size=Math.max(6,weapon.width/2), height=weapon.height;
    const shape=weapon.id==='mountain-maker'?'v':['wall-drop','earth-blanket','sandbar'].includes(weapon.id)?'flat':'bowl';
    terrainEffect(state,trace,weapon,impact.x,groundAt(state,impact.x),impact.tick+8,size,'earth',()=>
      buildTerrain(state.terrain,reference,impact.x,size,height,shape),{height,duration:28,terrainDuration:18});
    return;
  }
  if (weapon.kind === 'carver') {
    const reference=state.terrain.slice(), profile=weaponTerrainProfile(weapon);
    const length=weapon.id==='posthole'?0:Math.min(reach,400), steps=Math.max(1,Math.ceil(length/12));
    const points=[[impact.x,impact.y,impact.tick]];let prior=impact.x;
    for(let index=0;index<=steps;index++) {
      const x=clamp(impact.x+direction*length*index/steps,0,WIDTH), y=groundAt({terrain:reference},x);
      const tick=Math.min(MAX_TICKS-25,impact.tick+index*2);
      blast(state,trace,actor,weapon,x,groundAt(state,x),damage/(steps+1),radius,tick,'cut',{carve:false});
      // Keep the declared depth even on a very long pass. Overlapping samples
      // set a target floor; they never multiply or divide the excavation depth.
      const before=state.terrain.slice();
      cutChannel(state.terrain,reference,prior,x,weapon.id==='razor-groove'?profile.width+index*1.15:profile.width,profile.depth,profile.shape);
      const e=trace.effects[trace.effects.length-1],patch=terrainPatch(before,state.terrain);
      if(patch){e.terrain=patch;e.terrainDuration=6;}
      points.push([x,Math.min(MAX_GROUND,y+profile.depth),tick]);prior=x;settle(state);
    }
    addPath(trace,'drill',weapon.color,points);return;
  }
  if (weapon.kind === 'lightning') {
    const reference=state.terrain.slice(), strikes=[];
    for(let index=0;index<count;index++) {
      const x=clamp(impact.x+(count===1?0:index/(count-1)-.5)*spread*3,0,WIDTH);
      const y=groundAt({terrain:reference},x)-6, tick=impact.tick+index*6;
      const chains=Math.round(weapon.chain||0),share=damage/count;
      strikes.push({x,y,tick,damage:chains?share*.5:share,from:{x:impact.x,y:impact.y-35},width:8});
      let prior={x,y};
      for(let branch=1;branch<=chains;branch++) {
        const tx=state.tanks[opposingSeat(state,actor)].x,dir=Math.sign(tx-x)||direction;
        const bx=clamp(x+dir*Math.min(Math.abs(tx-x),(weapon.reach||chains*28)*branch/chains),0,WIDTH);
        const by=groundAt({terrain:reference},bx)-6;
        strikes.push({x:bx,y:by,tick:tick+branch*3,damage:share*.5/chains,from:prior,width:5});prior={x:bx,y:by};
      }
    }
    // Branches from different bolts overlap in time. Apply both scores and soil
    // in that order, rather than finishing an entire chain before the next bolt.
    strikes.sort((a,b)=>a.tick-b.tick);
    for(const s of strikes) {
      addEffect(trace,'lightning',weapon.color,s.from.x,s.from.y,s.width,s.tick,{x2:round(s.x),y2:round(s.y),duration:16});
      blast(state,trace,actor,weapon,s.x,s.y,s.damage,radius,s.tick,'spark',{terrainY:s.y+6});
    }
    return;
  }
  if (weapon.kind === 'wave') {
    const points = [], reference=state.terrain.slice();
    for (let index = 0; index < count; index++) {
      const x = clamp(impact.x + direction * reach * index / Math.max(1, count - 1), 0, WIDTH), y = groundAt({terrain:reference}, x) - 3;
      points.push([x, y, impact.tick + index * 7]);
      blast(state, trace, actor, weapon, x, y, damage / count, radius, impact.tick + index * 7, 'wave', {terrainY:y+3});
    }
    if(weapon.id==='earthquake'||weapon.id==='short-ripple'){
      terrainEffect(state,trace,weapon,impact.x,impact.y,points.at(-1)[2]+1,reach,'earth',()=>{
        if(weapon.id==='short-ripple'){
          cutChannel(state.terrain,reference,impact.x,impact.x,55,66,'bowl');
          buildTerrain(state.terrain,reference,impact.x+direction*reach,60,88,'v');
        }else for(let j=0;j<state.terrain.length;j++){
          const dx=j*STEP-impact.x;
          if(Math.abs(dx)>reach)continue;
          const ripple=52*Math.cos(dx/23)*(1-Math.abs(dx)/reach);
          state.terrain[j]=round(clamp(state.terrain[j]+ripple,190,540));
        }
      },{terrainDuration:14});
    }
    addPath(trace, 'wave', weapon.color, points); return;
  }
  blast(state, trace, actor, weapon, impact.x, impact.y, damage, radius, impact.tick,'explosion',{contact:impact.target});
}

export function moveDestination(state, actor, distance) {
  const tank = state.tanks[actor];
  const [left,right]=movementLimits(state,actor);
  return round(clamp(tank.x + distance, left, right));
}

// Score remains a record of points. Only HP modes apply hull damage,
// including friendly fire, center hits and large drops caused by digging.
function resolveHealth(state, trace, before) {
  if(!withHP(state))return;
  for (const e of trace.effects) {
    for(const hit of e.damageHits||[]) {
      const tank=state.tanks[hit[0]];
      const direct=e.kind==='explosion' && Math.abs(e.x-before.tanks[hit[0]].x)<=16 &&
        Math.abs(e.y-before.tanks[hit[0]].y+12)<=13;
      if(direct) { hit[1]=Math.ceil(hit[1]*1.2); e.critical=true; }
      hit[1]=Math.min(hit[1],tank.hp);
      tank.hp-=hit[1];
    }
    if(e.damageHits){
      e.damageHits=e.damageHits.filter(([,amount])=>amount>0);
      if(!e.damageHits.length)delete e.damageHits;
    }
  }
  state.tanks.forEach((tank,i)=>{
    const drop=tank.y-before.tanks[i].y;
    if(!tank.hp || drop<45)return;
    const damage=Math.min(tank.hp,Math.floor((drop-30)/2));
    tank.hp-=damage;
    addEffect(trace,'fall',tank.color,tank.x,tank.y,5,trace.duration,{damageHits:[[i,damage]]});
  });
}
export function nextSeat(state,from=state.turn){
  for(let d=1;d<state.tanks.length;d++){
    const i=(from+d)%state.tanks.length;
    if(active(state.tanks[i]))return i;
  }
  return null;
}
function outcome(state) {
  if (!withHP(state)) {
    const done=state.tanks.every(t=>t.inventory.length===0);
    const scores=state.tanks.map(t=>t.score);
    const top=Math.max(...scores);
    return {finished:done,waveCleared:false,winner:done && scores.indexOf(top)===scores.lastIndexOf(top)?scores.indexOf(top):null};
  }
  const first=[0,1].map(side=>state.tanks.findIndex(t=>t.team===side && t.hp>0));
  const waveCleared=state.rules.mode==='survival' && first[0]>=0 && first[1]<0;
  const done=!waveCleared && first.includes(-1);
  return {finished:done,waveCleared,winner:done?first.find(i=>i>=0)??null:null};
}
function finishStep(state,actor,fired) {
  const result=outcome(state);
  if(state.rules)state.waveCleared=result.waveCleared;
  state.finished=result.finished;
  state.winner=result.winner;
  if(!state.rules) { if(fired)state.turn=1-actor; return; }
  if(state.waveCleared)state.turn=state.tanks.findIndex(active);
  else if(!state.finished && (fired||!active(state.tanks[actor])))state.turn=nextSeat(state,actor);
  if(fired && !state.finished) changeWind(state);
}
function nextWave(state) {
  assert(state.waveCleared,'This wave is still in progress.');
  const next=createGame({seed:state.rng,terrainType:state.terrainType,rules:state.rules,
    names:state.tanks.map(t=>t.name),colors:state.tanks.map(t=>t.color)});
  if(state.crossing!==undefined)next.crossing=state.crossing;
  next.rules.wave=state.rules.wave+1;
  next.tanks.forEach((t,i)=>{
    if(t.team===1)t.hp=Math.min(500,180+40*state.rules.wave);
    else {
      t.hp=Math.min(500,state.tanks[i].hp+100);
      t.score=state.tanks[i].score;
    }
  });
  return next;
}
export function applyAction(snapshot, action, actor = snapshot?.turn) {
  const state = validateGame(snapshot);
  assert(!state.finished, 'This game has finished.');
  assert(actor === state.turn, 'It is the other player’s turn.');
  assert(action && typeof action === 'object', 'Missing tank action.');
  if(action.type==='nextWave')return nextWave(state);
  assert(!state.waveCleared,'Start the next wave first.');
  const tank = state.tanks[actor];
  if (action.type === 'move') {
    assert(finite(action.distance) && Math.abs(action.distance) >= 1 && Math.abs(action.distance) <= MAX_MOVE, 'Move between 1 and 150 units.');
    assert(tank.movesLeft > 0, 'No moves remain.');
    const from = tank.x;
    // Stop at the nearest boundary or opposing tank rather than rejecting
    // an otherwise valid move. Exactly one move is spent if we travel.
    const to = moveDestination(state, actor, action.distance);
    assert(Math.abs(to - from) >= 1, 'Your tank is already at the edge in that direction.');
    tank.x = to; tank.movesLeft--; settle(state);
    state.lastMove = { terrainVersion: 1, actor, from, to, effects: [], scoreGain: state.tanks.map(()=>0) };
    return state;
  }
  assert(action.type === 'fire', 'Unknown tank action.');
  assert(finite(action.angle) && action.angle >= 0 && action.angle <= 180, 'Angle must be between 0 and 180 degrees.');
  assert(finite(action.power) && action.power >= 1 && action.power <= 100, 'Power must be between 1 and 100.');
  assert(typeof action.weaponId === 'string' && tank.inventory.includes(action.weaponId), 'That weapon is not in your ammunition.');
  const weapon = weaponById(action.weaponId), angle = round(action.angle), power = round(action.power);
  const trace = newTrace(state, actor, weapon, angle, power);
  trace.launchTick = 0;
  resolveWeapon(state, trace, actor, weapon, angle, power);
  tank.inventory.splice(tank.inventory.indexOf(action.weaponId), 1); tank.shots++; state.shotsTotal++;
  state.lastMove = null;
  if(withHP(state) && !tank.inventory.length)tank.inventory=shuffle(state,WEAPONS.map(w=>w.id)).slice(0,10);
  resolveHealth(state,trace,snapshot);
  trace.effects.sort((a,b)=>a.tick-b.tick);
  state.lastShot = trace;
  finishStep(state,actor,true);
  return state;
}

function validEffect(effect,seats) {
  if(effect?.weaponId !== undefined)assert(!!weaponById(effect.weaponId),'Invalid effect weapon.');
  assert(effect && typeof effect === 'object' && typeof effect.kind === 'string' && effect.kind.length <= 20, 'Invalid effect.');
  assert(/^#[\da-f]{6}$/i.test(effect.color), 'Invalid effect color.');
  for (const key of ['x', 'y', 'radius', 'tick']) assert(finite(effect[key]), 'Invalid effect coordinate.');
  assert(effect.x >= -100 && effect.x <= WIDTH + 100 && effect.y >= -1800 && effect.y <= HEIGHT + 100 && effect.radius >= 1 && effect.radius <= WIDTH && integer(effect.tick) && effect.tick >= 0 && effect.tick <= MAX_TICKS, 'Effect out of bounds.');
  for (const key of ['x2', 'y2', 'height', 'duration', 'terrainDuration', 'groundWidth']) if (effect[key] !== undefined) assert(finite(effect[key]) && Math.abs(effect[key]) <= 2000, 'Invalid effect detail.');
  if (effect.damageHits !== undefined) {
    assert(Array.isArray(effect.damageHits) && effect.damageHits.length >= 1 && effect.damageHits.length <= seats, 'Invalid individual damage hit.');
    const targets = new Set();
    for (const hit of effect.damageHits) {
      assert(Array.isArray(hit) && hit.length === 2 && (integer(hit[0]) && hit[0]>=0 && hit[0]<seats) &&
        !targets.has(hit[0]) && integer(hit[1]) && hit[1] > 0 && hit[1] <= 1000000, 'Invalid individual damage hit.');
      targets.add(hit[0]);
    }
  }
  if(effect.ride!==undefined){
    const r=effect.ride, w=weaponById(effect.weaponId);
    assert(effect.kind==='ride'&&w&&r&&integer(r.seat)&&r.seat>=0&&r.seat<seats&&
      [r.from,r.to].every(x=>finite(x)&&x>=MIN_X&&x<=MAX_X)&&
      (r.style===w.motion||r.style==='Sink'||r.style==='Pull')&&
      integer(effect.duration)&&effect.duration>0&&effect.duration<=40,'Invalid tank ride.');
  }
  if (effect.pushes !== undefined) {
    assert(Array.isArray(effect.pushes) && effect.pushes.length >= 1 && effect.pushes.length <= seats, 'Invalid tank impact count.');
    const pushed = new Set();
    for (const push of effect.pushes) {
      assert(Array.isArray(push) && push.length === 4 &&
        (integer(push[0]) && push[0]>=0 && push[0]<seats) && !pushed.has(push[0]) &&
        finite(push[1]) && finite(push[2]) && finite(push[3]) &&
        push[1] >= MIN_X && push[1] <= MAX_X &&
        push[2] >= MIN_X && push[2] <= MAX_X &&
        Math.abs(push[2]-push[1]) >= 2 && Math.abs(push[2]-push[1]) <= 75 &&
        push[3] >= 12 && push[3] <= 42, 'Invalid tank impact displacement.');
      pushed.add(push[0]);
    }
  }
  if(effect.terrain != null) {
    const patch=effect.terrain;
    assert(Array.isArray(patch) && patch.length>=2 && patch.length<=TERRAIN_SAMPLES+1 && integer(patch[0]) && patch[0]>=0 && patch[0]+patch.length-1<=TERRAIN_SAMPLES && patch.slice(1).every(y=>finite(y)&&y>=MIN_GROUND&&y<=MAX_GROUND),'Invalid terrain animation patch.');
  }
}
export function validateGame(snapshot) {
  assert(snapshot && typeof snapshot === 'object' && !Array.isArray(snapshot), 'Invalid saved game.');
  assert(snapshot.schema === 1 && integer(snapshot.seed) && snapshot.seed > 0 && snapshot.seed <= 0xffffffff && integer(snapshot.rng) && snapshot.rng > 0 && snapshot.rng <= 0xffffffff, 'Unsupported saved game.');
  assert(snapshot.starter === 0 || snapshot.starter === 1, 'Invalid starting seat.');
  assert(['flat', 'hilly', 'random'].includes(snapshot.terrainType), 'Invalid terrain type.');
  assert(Array.isArray(snapshot.terrain) && snapshot.terrain.length === TERRAIN_SAMPLES && snapshot.terrain.every(y => finite(y) && y >= MIN_GROUND && y <= MAX_GROUND), 'Invalid terrain.');
  const rules=snapshot.rules && validateBattleOptions(snapshot.rules), hp=withHP(snapshot);
  const seats=rules?positions(rules).length:2;
  const seat=n=>integer(n)&&n>=0&&n<seats;
  assert(Array.isArray(snapshot.tanks) && snapshot.tanks.length===seats && seat(snapshot.turn),'Invalid tank count or turn.');
  if(rules){
    assert(integer(snapshot.rules.wave) && snapshot.rules.wave>=1 &&
      (rules.mode==='survival'||snapshot.rules.wave===1) && typeof snapshot.waveCleared==='boolean','Invalid wave.');
    const left=Number(rules.formation[0]);
    snapshot.tanks.forEach((t,i)=>{
      const team=i<left?0:1;
      assert(t.team===team && (hp ? integer(t.hp)&&t.hp>=0&&t.hp<=500 : t.hp===undefined),'Invalid team or health.');
      assert(team===0?t.cpu===false:(t.cpu===rules.levels[i-left] || seats===2 && rules.mode!=='survival' && t.cpu===false),'Invalid computer seat.');
    });
  }else assert(snapshot.tanks.every(t=>t.hp===undefined && t.cpu===undefined && t.team===undefined) && snapshot.waveCleared===undefined, 'Invalid default battle.');
  assert(rules?.wind ? integer(snapshot.wind)&&Math.abs(snapshot.wind)<=8 : snapshot.wind===undefined,'Invalid wind.');
  for (const tank of snapshot.tanks) {
    assert(tank && finite(tank.x) && tank.x >= MIN_X && tank.x <= MAX_X && finite(tank.y) && tank.y >= MIN_GROUND && tank.y <= MAX_GROUND, 'Invalid tank position.');
    assert(typeof tank.name === 'string' && tank.name.trim().length > 0 && tank.name.length <= 30 && /^#[\da-f]{6}$/i.test(tank.color), 'Invalid tank identity.');
    assert(integer(tank.score) && tank.score >= 0 && tank.score <= 1000000 && integer(tank.movesLeft) && tank.movesLeft >= 0 && tank.movesLeft <= 4 && integer(tank.shots) && tank.shots >= 0 && tank.shots <= (hp?100000:10), 'Invalid tank totals.');
    assert(Array.isArray(tank.inventory) && tank.inventory.length === 10 - (hp?tank.shots%10:tank.shots) && new Set(tank.inventory).size === tank.inventory.length && tank.inventory.every(id => typeof id === 'string' && weaponById(id)), 'Invalid tank ammunition.');
  }
  assert(snapshot.crossing===undefined||typeof snapshot.crossing==='boolean','Invalid movement mode.');
  const live=snapshot.tanks.filter(t=>t.hp!==0).map(t=>t.x);
  if(snapshot.crossing!==false)live.sort((a,b)=>a-b);
  assert(live.every((x,i)=>!i||x-live[i-1]>=TANK_WIDTH*1.2-.001),'Overlapping tanks.');
  assert(integer(snapshot.shotsTotal) && snapshot.shotsTotal===snapshot.tanks.reduce((n,t)=>n+t.shots,0),'Invalid shot count.');
  if(!hp){
    const rounds=Math.floor(snapshot.shotsTotal/seats), remainder=snapshot.shotsTotal%seats;
    assert(snapshot.tanks.every((t,i)=>t.shots===rounds+Number((i+seats-snapshot.starter)%seats<remainder))
      && (snapshot.turn===(snapshot.starter+snapshot.shotsTotal)%seats ||
        (rules && snapshot.finished && snapshot.turn===(snapshot.starter+snapshot.shotsTotal-1)%seats)),'Invalid turn sequence.');
  } else assert(snapshot.finished || active(snapshot.tanks[snapshot.turn]),'Eliminated tank cannot act.');
  const expected=outcome(snapshot);
  assert(snapshot.finished===expected.finished && (!rules||snapshot.waveCleared===expected.waveCleared),'Invalid completion status.');
  assert(snapshot.winner===expected.winner,'Invalid winner.');
  // Accept old checkpoints, validating the retired fields before discarding them.
  assert(Array.isArray(snapshot.mines) && snapshot.mines.length <= MAX_MINES && (!snapshot.finished || snapshot.mines.length === 0), 'Invalid mines.');
  const mineIds = new Set();
  for (const mine of snapshot.mines) {
    assert(mine && typeof mine.id === 'string' && mine.id.length <= 20 && !mineIds.has(mine.id), 'Invalid mine identifier.'); mineIds.add(mine.id);
    assert(seat(mine.owner) && finite(mine.x) && mine.x >= 0 && mine.x <= WIDTH && finite(mine.y) && mine.y >= MIN_GROUND - 5 && mine.y <= MAX_GROUND + 30 && finite(mine.damage) && mine.damage > 0 && mine.damage <= 200 && finite(mine.radius) && mine.radius >= 1 && mine.radius <= 200 && integer(mine.fuse) && mine.fuse >= 1 && mine.fuse <= 10 && /^#[\da-f]{6}$/i.test(mine.color), 'Invalid mine.');
    if(mine.weaponId!==undefined) assert(weaponById(mine.weaponId)?.kind==='salvo','Invalid mine weapon.');
    for (const key of ['depth', 'craterScale', 'falloff']) assert(finite(mine[key]) && mine[key] >= 0 && mine[key] <= 200, 'Invalid mine profile.');
  }
  if (snapshot.lastShot !== null) {
    const shot = snapshot.lastShot;
    assert(shot && shot.sequence === snapshot.shotsTotal && seat(shot.actor) && (hp || shot.actor===(snapshot.starter+snapshot.shotsTotal-1)%seats) && weaponById(shot.weaponId), 'Invalid shot record.');
    assert(finite(shot.angle) && shot.angle >= 0 && shot.angle <= 180 && finite(shot.power) && shot.power >= 1 && shot.power <= 100 && finite(shot.duration) && shot.duration >= 0 && shot.duration <= MAX_TICKS, 'Invalid shot settings.');
    assert(Array.isArray(shot.scoreGain) && shot.scoreGain.length === seats && shot.scoreGain.every((gain, index) => integer(gain) && gain >= 0 && gain <= snapshot.tanks[index].score), 'Invalid score record.');
    assert(Array.isArray(shot.paths) && shot.paths.length <= 20 && Array.isArray(shot.effects) && shot.effects.length <= MAX_EFFECTS, 'Invalid shot graphics.');
    let pointCount = 0;
    for (const path of shot.paths) {
      assert(path && typeof path.kind === 'string' && path.kind.length <= 20 && /^#[\da-f]{6}$/i.test(path.color) && Array.isArray(path.points), 'Invalid shot path.');
      pointCount += path.points.length;
      let previousTick = -1;
      for (const point of path.points) {
        assert(Array.isArray(point) && point.length === 3 && point.every(finite) && point[0] >= -100 && point[0] <= WIDTH + 100 && point[1] >= -1900 && point[1] <= HEIGHT + 100 && integer(point[2]) && point[2] >= previousTick && point[2] >= 0 && point[2] <= MAX_TICKS, 'Invalid path point.');
        previousTick = point[2];
      }
    }
    assert(pointCount <= MAX_POINTS, 'Shot graphics too large.');
    for (const effect of shot.effects) validEffect(effect,seats);
  } else assert(snapshot.shotsTotal === 0, 'Missing shot record.');
  if (snapshot.lastMove !== null) {
    const move = snapshot.lastMove;
    assert(move && seat(move.actor) && (move.actor===snapshot.turn || hp && (snapshot.tanks[move.actor].hp===0 || snapshot.waveCleared)) && finite(move.from) && move.from >= MIN_X && move.from <= MAX_X && finite(move.to) && move.to === snapshot.tanks[move.actor].x && finite(move.intendedTo ?? move.to) && (move.intendedTo ?? move.to) >= MIN_X && (move.intendedTo ?? move.to) <= MAX_X &&
      Math.abs((move.intendedTo ?? move.to) - move.from) >= 1 &&
      Math.abs((move.intendedTo ?? move.to) - move.from) <= MAX_MOVE &&
      (move.intendedTo === undefined || Math.abs(move.to - move.intendedTo) <= (hp?WIDTH:75)) && Array.isArray(move.effects) && move.effects.length <= MAX_EFFECTS && Array.isArray(move.scoreGain) && move.scoreGain.length === seats && move.scoreGain.every((gain, index) => integer(gain) && gain >= 0 && gain <= snapshot.tanks[index].score), 'Invalid movement record.');
    for (const effect of move.effects) validEffect(effect,seats);
  }
  assert(JSON.stringify(snapshot).length <= 65536, 'Saved game is too large.');
  const state = clone({ crossing:snapshot.crossing, schema: snapshot.schema, seed: snapshot.seed, rng: snapshot.rng, starter: snapshot.starter,
    terrainType: snapshot.terrainType, terrain: snapshot.terrain, tanks: snapshot.tanks, turn: snapshot.turn,
    shotsTotal: snapshot.shotsTotal, finished: snapshot.finished, winner: snapshot.winner, mines: [],
    lastShot: snapshot.lastShot, lastMove: snapshot.lastMove,
    ...(rules?{rules:{...rules,wave:snapshot.rules.wave},waveCleared:snapshot.waveCleared,...(rules.wind?{wind:snapshot.wind}:{})}:{}) });
  for (const tank of state.tanks) assert(Math.abs(tank.y - supportAt(state, tank.x)) <= .06, 'Tank is detached from terrain.');
  return state;
}

function predictLanding(state, actor, angle, power, weapon, initialFlightOnly=false) {
  if (!initialFlightOnly && (weapon?.kind === 'cluster' || weapon?.kind === 'bounce')) {
    const trace = newTrace(state, actor, weapon, angle, power);
    const impact = projectile(state, actor, weapon, angle, power, trace,
      { splitAtApex: weapon.kind === 'cluster', bounces: weapon.kind === 'bounce' ? weapon.bounces : 0 });
    if (impact.split) return projectile(state, actor, weapon, angle, power, trace,
      { origin: impact, vx: impact.vx * .72, vy: impact.vy * .72 + 24, startTick: impact.tick });
    return impact;
  }
  const target = tankCenter(state.tanks[opposingSeat(state,actor)]);
  const radians = angle * Math.PI / 180, origin = muzzle(state, actor, angle), speed = launchSpeed(weapon, power);
  let x = origin.x, y = origin.y, vx = Math.cos(radians) * speed, vy = -Math.sin(radians) * speed;
  for (let step = 0; step < 310; step++) {
    vx += (state.wind || 0) * DT; vy += GRAVITY * DT; x += vx * DT; y += vy * DT;
    if (x < 0 || x > WIDTH) return { x, y, missed: true };
    if (Math.abs(x - target.x) < 17 && Math.abs(y - target.y) < 13) return { x, y, missed: false };
    if (y >= groundAt(state, x)) return { x, y, missed: false };
  }
  return { x, y, missed: true };
}
// Show only the opening projectile, before any bounce, split or ground effect.
export function previewFlight(state, actor, { weaponId, angle, power }) {
  const weapon = weaponById(weaponId);
  const trace = newTrace(state, actor, weapon, angle, power);
  const firstAngle = weapon.kind === 'burst' && weapon.count > 1
    ? clamp(angle - (weapon.spread ?? 20) / 2, 0, 180) : angle;
  const firstPower = weapon.kind === 'burst' ? burstPower(weapon,angle,power,0) : power;
  const end = projectile(state, actor, weapon, firstAngle, firstPower, trace, { splitAtApex: weapon.kind === 'cluster' });
  return { points: trace.paths[0]?.points || [], x: end.x, y: end.y,
    kind: end.missed ? 'miss' : end.split ? 'split' : 'impact' };
}

function shotIntent(weapon, angle, power) {
  return { type: 'fire', weaponId: weapon.id, angle: round(angle), power };
}

// Keep the three existing save IDs and numeric engine presets as anchors.
// Each step sees a finer set of moves and tries for a larger share of its best score.
const cpuLevels = [
  { id:'easy',    step:9, choices:2, fraction:.26, moveBelow:62, moveGain:27 },
  { id:'casual',  step:8, choices:3, fraction:.36, moveBelow:62, moveGain:23 },
  { id:'normal',  step:6, choices:4, fraction:.51, moveBelow:62, moveGain:18 },
  { id:'skilled', step:5, choices:6, fraction:.70, moveBelow:70, moveGain:15 },
  { id:'hard',    step:3, choices:8, fraction:1,   moveBelow:78, moveGain:12 }
].map(Object.freeze);

export function cpuLevel(difficulty) {
  if (typeof difficulty === 'number') return cpuLevels[difficulty === 0 ? 0 : difficulty >= 2 ? 4 : 2];
  return cpuLevels.find(level => level.id === difficulty) ?? cpuLevels[2];
}

function humanizeAim(state, best, level) {
  const actor = state.turn;
  const seed = (Math.imul(state.rng ^ state.seed, 0x9e3779b1) ^ Math.imul(state.shotsTotal + 1, 0x85ebca6b)) >>> 0;
  const fraction = level.fraction + (seed % 100) / 100 * .22;
  const intent = shotIntent(best.weapon, best.angle, best.power);
  const gain = applyAction(state, intent).lastShot.scoreGain;
  if (gain[actor] < 14) return intent;
  const desired = gain[actor] * fraction;
  let chosen = intent, closest = Math.abs(gain[actor] - desired);
  for (const offset of [1, -1, 2, -2, 3, -3, 4, -4, 5, -5, 7, -7]) {
    const power = clamp(best.power + (seed & 1 ? offset : -offset), 1, 100);
    if (power === best.power) continue;
    const next = shotIntent(best.weapon, best.angle, power);
    const scores = applyAction(state, next).lastShot.scoreGain;
    const error = Math.abs(scores[actor] - desired) + Math.max(0, scores[opposingSeat(state,actor)] - gain[opposingSeat(state,actor)]) * 2;
    if (error < closest) { chosen = next; closest = error; }
  }
  return chosen;
}

// Online turns run synchronously inside the room. Bound the cost by tracking
// only the first flight of one weapon, without cloning a battlefield per shot.
function roomShot(state, inventory, level, target) {
  const actor=state.turn;
  const right=target.x>state.tanks[actor].x;
  const weight=w=>(w.damage+w.splash*.48+w.distance*.09)*(
    ['ballistic','beam','drill','lightning'].includes(w.kind)?1.5:1);
  const weapon=inventory.reduce((a,b)=>weight(b)>weight(a)?b:a);
  const advance=['roller','wave','tunnel','carver'].includes(weapon.kind)?weapon.reach*.5:0;
  const aimedX=target.x+(right?-advance:advance);
  let best;
  function consider(angle,power) {
    const hit=predictLanding(state,actor,angle,power,weapon,true);
    const cost=Math.hypot(hit.x-aimedX,hit.y-target.y)+(hit.missed?250:0);
    if(!best || cost<best.cost)best={angle,power,cost};
  }
  for(const elevation of [47,62,32,73,16]){
    for(let power=4;power<=100;power+=4)consider(right?elevation:180-elevation,power);
  }
  const {angle,power}=best;
  for(let offset=-3;offset<=3;offset++)consider(angle,clamp(power+offset,1,100));
  const noise=((state.rng^Math.imul(state.shotsTotal+1,0x85ebca6b))>>>0)%201/100-1;
  return shotIntent(weapon,best.angle,clamp(Math.round(best.power+noise*(1-level.fraction)*9),1,100));
}
export function chooseCpuAction(snapshot, difficulty = 'normal', options = {}) {
  const state = validateGame(snapshot);
  assert(!state.finished && !state.waveCleared, 'This battle is over.');
  const actor = state.turn, target = tankCenter(state.tanks[opposingSeat(state,actor)]);
  const level = cpuLevel(difficulty);
  const increment = options.quick ? 10 : level.step;
  const available = state.tanks[actor].inventory.map(weaponById);
  const filtered = options.weaponIds ? available.filter(weapon => options.weaponIds.includes(weapon.id)) : available;
  const inventory = filtered.length ? filtered : available;
  if(options.authority)return roomShot(state,inventory,level,target);
  const placement = Number.isFinite(options.targetX);
  const shortlist = [];
  for (const weapon of inventory) {
    const candidates = [];
    // The same arcing trajectory predictor is used for every weapon family.
    const direction = target.x > state.tanks[actor].x ? 1 : -1;
    const groundAdvance = ['roller', 'wave', 'tunnel', 'carver'].includes(weapon.kind) ? weapon.reach * .5 : weapon.kind === 'flame' ? weapon.reach * .2 : 0;
    const aimedX = placement ? clamp(options.targetX, 10, WIDTH - 10) : clamp(target.x - direction * groundAdvance, 10, WIDTH - 10);
    for (let aimed = 2; aimed <= 86; aimed += increment) {
      const angle = direction > 0 ? aimed : 180 - aimed;
      for (let power = 10; power <= 100; power += increment) {
        const impact = predictLanding(state, actor, angle, power, weapon);
        const cost = (placement ? Math.abs(impact.x - aimedX) : Math.hypot(impact.x - aimedX, impact.y - target.y)) + (impact.missed ? 250 : 0);
        candidates.push({ weapon, angle, power, cost });
      }
    }
    candidates.sort((left, right) => left.cost - right.cost || left.angle - right.angle || left.power - right.power);
    shortlist.push(...candidates.slice(0, options.quick ? 2 : level.choices));
  }
  let best = null;
  for (const candidate of shortlist) {
    const simulation = clone(state), trace = newTrace(simulation, actor, candidate.weapon, candidate.angle, candidate.power);
    resolveWeapon(simulation, trace, actor, candidate.weapon, candidate.angle, candidate.power);
    // Rank using the actual family simulator; trajectory closeness breaks zero-damage ties.
    const gain = trace.scoreGain[actor] - trace.scoreGain[opposingSeat(state,actor)] * 1.35;
    const victim=opposingSeat(state,actor);
    const moved=simulation.tanks[victim],old=state.tanks[victim];
    const position=Math.min(8,Math.abs(moved.x-old.x)*.032)+clamp((moved.y-old.y)*.1,-5,9);
    const rating = placement ? -candidate.cost - trace.scoreGain[opposingSeat(state,actor)] * 2 : (gain+position) * 1000 - candidate.cost;
    if (!best || rating > best.rating) best = { ...candidate, rating };
  }
  if (level.fraction < 1 && !placement && !options.accurate) return humanizeAim(state, best, level);
  return shotIntent(best.weapon, best.angle, best.power);
}
