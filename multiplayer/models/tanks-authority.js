import { createGame, applyAction, validateGame, validateBattleOptions, chooseCpuAction } from '../../tanks/engine.js';

export const TANKS_AUTHORITY = Object.freeze({
  id: 'tanks-authority-v1', ruleValidated: true, completionVerified: true,
  scope: 'authority-selected terrain and ammunition, deterministic shots, movement limits, scores, and mutual rematches'
});
const TERRAIN_TYPES = new Set(['flat', 'hilly', 'random']);
const COLOR_PATTERN = /^#[0-9a-f]{6}$/i;
const ACTION_FIELDS = Object.freeze({
  configure: ['color', 'terrainType', 'rules', 'crossing'], start: [], rematch: [], cpu: [], nextWave: [],
  select:['weaponId'], fire: ['weaponId', 'angle', 'power'], move: ['distance']
});
export function createTanksState() {
  return { schema: 1, phase: 'lobby', round: 0, terrainType: 'hilly',
    colors: { 0: '#39b9ff', 1: '#ff6b6b' }, starterSeat: 0, game: null, rematchVotes: [] };
}
function fail(status, message) { throw Object.assign(new Error(message), { status }); }
function requireValue(condition, status, message) { if (!condition) fail(status, message); }
function roomOptions(options) {
  let rules;
  try { rules=validateBattleOptions(options); }
  catch { fail(400,'Invalid tank mode or teams'); }
  requireValue(rules.formation!=='1v2' && (rules.mode!=='survival'||rules.formation!=='1v1'),400,'Select two human seats for this room');
  return rules;
}
function battleResult(game) {
  const winnerSeat=game.winner===null||game.winner>1?null:game.winner;
  const reason=game.rules?.mode==='deathmatch'?'deathmatch':game.rules?.mode==='survival'?'survival':'ten-shots';
  return {reason,winnerSeat};
}
// The transport has two authenticated seats. A CPU slot never owns a token.
// While the CPU is up, either client can request its server-computed shot.
function playerForTurn(game){ return game.tanks[game.turn].cpu ? 0 : game.turn; }
function playersIn(room) { return room.members.filter(p => !p.leftAt).sort((a, b) => a.seat - b.seat); }
function onlyKeys(action, extras) {
  const allowed = new Set(['type', 'expectedVersion', ...extras]);
  requireValue(Object.keys(action).every(key => allowed.has(key)), 400, 'Unsupported Tanks action fields');
}

// Both transports preflight the same intent contract. Game resolution happens
// once, synchronously, inside GenericRoomModel, without accepting snapshots.
export function validateTanksAction(room, member, action) {
  requireValue(action && typeof action === 'object' && !Array.isArray(action), 400, 'Action must be an object');
  if (action.type === 'rename') fail(403, 'Names are locked after joining Tanks');
  requireValue(typeof action.type === 'string' && Object.hasOwn(ACTION_FIELDS, action.type), 400, 'Unsupported Tanks action');
  onlyKeys(action, ACTION_FIELDS[action.type]);
  requireValue(typeof action.expectedVersion === 'number' && Number.isInteger(action.expectedVersion) && action.expectedVersion === room.version, 409, 'Room state changed; refresh and try again');
  const players = playersIn(room);
  requireValue(players.some(p => p.playerId === member?.playerId && p.seat === member.seat), 401, 'Invalid room player');
  if (action.type === 'configure') {
    if(Object.hasOwn(action,'crossing'))requireValue(action.crossing===true,400,'Invalid movement option');
    requireValue(room.status === 'lobby', 409, 'Tank settings are locked after the game starts');
    requireValue(Object.hasOwn(action, 'rules') || Object.hasOwn(action, 'color') || Object.hasOwn(action, 'terrainType'), 400, 'Choose a tank color or terrain');
    if (Object.hasOwn(action, 'color')) requireValue(typeof action.color === 'string' && COLOR_PATTERN.test(action.color), 400, 'Choose a valid tank color');
    if (Object.hasOwn(action, 'rules')) {
      requireValue(member.playerId===room.hostPlayerId,403,'Only the room host can choose battle rules');
      roomOptions(action.rules);
    }
    if (Object.hasOwn(action, 'terrainType')) {
      requireValue(member.playerId === room.hostPlayerId, 403, 'Only the room host can choose terrain');
      requireValue(TERRAIN_TYPES.has(action.terrainType), 400, 'Choose flat, hilly, or random terrain');
    }
    return TANKS_AUTHORITY;
  }
  requireValue(players.length === 2 && players[0].seat === 0 && players[1].seat === 1, 409, 'Tanks needs two players');
  if (action.type === 'start') {
    requireValue(member.playerId === room.hostPlayerId, 403, 'Only the room host can start the game');
    requireValue(room.status === 'lobby', 409, 'The game has already started');
    return TANKS_AUTHORITY;
  }
  if (action.type === 'rematch') {
    requireValue(room.status === 'finished' && room.result?.type === 'tanks', 409, 'Finish this round before a rematch');
    requireValue(!room.state.rematchVotes.includes(member.playerId), 409, 'Your rematch request is already recorded');
    return TANKS_AUTHORITY;
  }
  requireValue(room.status === 'active' && room.state.phase === 'playing' && room.state.game && !room.state.game.finished, 409, 'The round is not active');
  const game=room.state.game;
  if(action.type==='nextWave'){
    requireValue(game.waveCleared===true,409,'Finish the wave first');
    return TANKS_AUTHORITY;
  }
  requireValue(!game.waveCleared,409,'Start the next wave');
  if(action.type==='cpu'){
    requireValue(!!game.tanks[game.turn].cpu,403,'Not a computer turn');
    return TANKS_AUTHORITY;
  }
  requireValue(!game.tanks[game.turn].cpu,403,'Wait for the computer');
  requireValue(room.turn?.playerId === member.playerId && room.state.game.turn === member.seat, 403, 'It is not your turn');
  if(action.type==='select'){
    requireValue(game.tanks[game.turn].inventory.includes(action.weaponId),400,'Choose an available weapon');
    return TANKS_AUTHORITY;
  }
  if (action.type === 'fire') {
    requireValue(typeof action.weaponId === 'string' && action.weaponId.length >= 1 && action.weaponId.length <= 80, 400, 'Choose an available weapon');
    requireValue(typeof action.angle === 'number' && Number.isFinite(action.angle) && action.angle >= 0 && action.angle <= 180, 400, 'Angle must be between 0 and 180');
    requireValue(typeof action.power === 'number' && Number.isFinite(action.power) && action.power >= 1 && action.power <= 100, 400, 'Power must be between 1 and 100');
  } else {
    requireValue(typeof action.distance === 'number' && Number.isFinite(action.distance) && action.distance !== 0 && Math.abs(action.distance) <= 150, 400, 'Move up to five tank lengths');
  }
  return TANKS_AUTHORITY;
}

function beginRound(room, players, rematch) {
  const previous = room.state;
  const random = crypto.getRandomValues(new Uint32Array(2));
  const starterSeat = rematch ? 1 - previous.starterSeat : random[1] & 1;
  const game = createGame({ rules:previous.rules,seed: random[0], terrainType: previous.terrainType,
    names: players.map(p => p.username), colors: players.map(p => previous.colors[p.seat]), starter: starterSeat });
  // Older clients require left-to-right seat order. Only allow crossings
  // when both seats advertised support before starting this round.
  game.crossing=players.every(p=>previous.crossingSeats?.[p.seat]===p.playerId);
  validateGame(game);
  room.state = { ...previous, selectedWeapon:null, phase: 'playing', round: previous.round + 1, starterSeat,
    colors: { ...previous.colors }, game, rematchVotes: [] };
  room.status = 'active';
  room.result = null;
  const first = players[starterSeat];
  room.turn = { playerId: first.playerId, seat: first.seat, number: 1 };
}

// No non-storage await may reopen the Durable Object input gate during a shot.
export function applyTanksAction(room, member, action) {
  validateTanksAction(room, member, action);
  const players = playersIn(room), state = room.state;
  if (action.type === 'configure') {
    if(action.crossing)(state.crossingSeats??={})[member.seat]=member.playerId;
    if (Object.hasOwn(action, 'rules')) state.rules=roomOptions(action.rules);
    if (Object.hasOwn(action, 'color')) state.colors[member.seat] = action.color.toLowerCase();
    if (Object.hasOwn(action, 'terrainType')) state.terrainType = action.terrainType;
    return;
  }
  if (action.type === 'start') { beginRound(room, players, false); return; }
  if (action.type === 'rematch') {
    state.rematchVotes.push(member.playerId);
    if (state.rematchVotes.length === 2) beginRound(room, players, true);
    return;
  }
  if(action.type==='select'){state.selectedWeapon=action.weaponId;return;}
  let game;
  try {
    const current=state.game.crossing===undefined?{...state.game,crossing:false}:state.game;
    const intent = action.type==='cpu'
      ? chooseCpuAction(current,current.tanks[current.turn].cpu,{quick:true,authority:true})
      : action.type==='nextWave'?{type:'nextWave'}:action.type === 'fire'
      ? { type: 'fire', weaponId: action.weaponId, angle: action.angle, power: action.power }
      : { type: 'move', distance: action.distance };
    game = applyAction(current, intent, current.turn);
    validateGame(game);
  } catch (error) { fail(400, error.message || 'Illegal Tanks action'); }
  state.game = game;
  if(action.type!=='move')state.selectedWeapon=null;
  if (game.finished) {
    const scores = game.tanks.map(tank => tank.score);
    const {reason,winnerSeat}=battleResult(game);
    room.status = 'finished';
    state.phase = 'finished';
    room.turn = null;
    room.result = { type: 'tanks', reason, scores,
      winnerSeat, winnerPlayerId: winnerSeat === null ? null : players[winnerSeat].playerId };
  } else if (action.type !== 'move' || playerForTurn(game)!==room.turn.seat) {
    const next = players[playerForTurn(game)];
    room.turn = { playerId: next.playerId, seat: next.seat, number: room.turn.number + 1 };
  }
}

export function publicTanksState(room) {
  const state = room.state;
  return { schema: 1, supportsCrossing:true, selectedWeapon:state.selectedWeapon??null, phase: room.status === 'finished' ? 'finished' : state.phase,
    round: state.round, terrainType: state.terrainType, colors: { ...state.colors },
    starterSeat: state.starterSeat, ...(state.rules?{rules:structuredClone(state.rules)}:{}), game: state.game ? structuredClone(state.game) : null,
    rematchVotes: [...state.rematchVotes] };
}

// Nearby saves contain authority checkpoints, never a client gameplay action.
// Validate this game's checkpoint before binding any restored room to peers.
export function validateTanksRoomCheckpoint(room) {
  const state = room.state;
  requireValue(state && state.schema === 1 && ['lobby', 'playing', 'finished'].includes(state.phase), 400, 'Invalid Tanks checkpoint');
  requireValue(Number.isInteger(state.round) && state.round >= 0 && Number.isInteger(state.starterSeat) && [0, 1].includes(state.starterSeat), 400, 'Invalid Tanks round');
  requireValue(TERRAIN_TYPES.has(state.terrainType) && state.colors && [0, 1].every(seat => typeof state.colors[seat] === 'string' && COLOR_PATTERN.test(state.colors[seat])), 400, 'Invalid Tanks settings');
  requireValue(Array.isArray(state.rematchVotes) && state.rematchVotes.length <= 2 && new Set(state.rematchVotes).size === state.rematchVotes.length && state.rematchVotes.every(id => room.members.some(p => p.playerId === id)), 400, 'Invalid Tanks rematch votes');
  if(state.rules)roomOptions(state.rules);
  if(state.selectedWeapon!=null)requireValue(state.game?.tanks?.[state.game.turn]?.inventory?.includes(state.selectedWeapon),400,'Invalid equipped weapon');
  if(state.crossingSeats)requireValue(Object.entries(state.crossingSeats).every(([seat,id])=>['0','1'].includes(seat)&&typeof id==='string'&&id.length<=100),400,'Invalid movement seats');
  if (room.status === 'lobby') {
    requireValue(state.phase === 'lobby' && state.round === 0 && state.game === null && room.turn === null && room.result === null && state.rematchVotes.length === 0, 400, 'Invalid Tanks lobby');
    return;
  }
  // A lobby abandoned by its only member also has no game to restore.
  if (room.status === 'finished' && room.result?.type === 'abandoned' && state.game === null) return;
  let game;
  try { game = validateGame(state.game); }
  catch { fail(400, 'Invalid saved Tanks game'); }
  requireValue(JSON.stringify(game.rules?roomOptions(game.rules):null)===JSON.stringify(state.rules?roomOptions(state.rules):null)
    && game.tanks.slice(0,2).every(t=>!t.cpu),400,'Invalid online team settings');
  requireValue(state.round >= 1 && (game.starter === state.starterSeat || game.rules?.wave>1) && game.terrainType === state.terrainType, 400, 'Tanks checkpoint settings do not match its game');
  requireValue([0, 1].every(seat => game.tanks[seat].color === state.colors[seat] && room.members.some(p => p.seat === seat && p.username === game.tanks[seat].name)), 400, 'Tanks checkpoint player identities do not match');
  if (room.status === 'active') {
    const current = playersIn(room).find(p => p.seat === playerForTurn(game));
    requireValue(state.phase === 'playing' && !game.finished && current && room.turn?.seat === playerForTurn(game) && room.turn?.playerId === current.playerId && room.result === null && state.rematchVotes.length === 0, 400, 'Invalid saved Tanks turn');
  } else {
    requireValue(room.status === 'finished' && room.turn === null, 400, 'Invalid saved Tanks lifecycle');
    if (room.result?.type === 'tanks') {
      const scores = game.tanks.map(tank => tank.score);
      const {reason,winnerSeat}=battleResult(game);
      requireValue(state.phase === 'finished' && game.finished && room.result.reason === reason && JSON.stringify(room.result.scores) === JSON.stringify(scores) && room.result.winnerSeat === winnerSeat && (winnerSeat === null ? room.result.winnerPlayerId === null : room.members.some(p => p.seat === winnerSeat && p.playerId === room.result.winnerPlayerId)), 400, 'Invalid saved Tanks result');
    } else requireValue(room.result?.type === 'abandoned', 400, 'Invalid saved Tanks result');
  }
}
