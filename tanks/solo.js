import { applyAction, chooseCpuAction, cpuLevel, groundAt, moveDestination, TANK_WIDTH, WIDTH } from './engine.js';
import { weaponById } from './weapons.js';

const terrainKinds = new Set(['builder', 'carver', 'drill', 'tunnel']);
const starterKinds = new Set(['ballistic', 'bounce', 'beam']);

function netPoints(trace, actor) {
  return trace.scoreGain[actor] - trace.scoreGain[1 - actor];
}

export function openingSuggestion(game) {
  const inventory = game.tanks[game.turn].inventory;
  const simple = inventory.filter(id => starterKinds.has(weaponById(id).kind));
  return chooseCpuAction(game, 'normal', { weaponIds: simple, accurate: true });
}

function forecastNextTurn(after, actor) {
  let value = netPoints(after.lastShot, actor);
  if (after.finished || !after.tanks[actor].inventory.length) return value;
  const opponent = chooseCpuAction(after, 'normal', { quick: true, accurate: true });
  const response = applyAction(after, opponent);
  value -= .65 * netPoints(response.lastShot, 1 - actor);
  if (!response.finished) {
    const followUp = chooseCpuAction(response, 'hard', { quick: true });
    value += .8 * netPoints(applyAction(response, followUp).lastShot, actor);
  }
  return value;
}

function considerSetup(game, direct, actor) {
  const tank = game.tanks[actor], opponent = game.tanks[1 - actor];
  if (tank.inventory.length < 2) return direct;
  const terrainTools = tank.inventory.filter(id => terrainKinds.has(weaponById(id).kind));
  const mines = tank.inventory.filter(id => weaponById(id).kind === 'mine');
  if (!terrainTools.length && !mines.length) return direct;
  const path = game.terrain;
  let obstacle = (tank.x + opponent.x) / 2;
  for (let index = 0; index < path.length; index++) {
    const x = index * WIDTH / (path.length - 1);
    if (x > Math.min(tank.x, opponent.x) + 45 && x < Math.max(tank.x, opponent.x) - 45 &&
        path[index] < groundAt(game, obstacle)) obstacle = x;
  }
  const candidates = [];
  if (terrainTools.length) candidates.push(chooseCpuAction(game, 'hard', {
    weaponIds: terrainTools, quick: true, targetX: obstacle
  }));
  if (mines.length) candidates.push(chooseCpuAction(game, 'hard', {
    weaponIds: mines, quick: true, targetX: opponent.x + (tank.x > opponent.x ? 1 : -1) * TANK_WIDTH * 1.3
  }));
  const directState = applyAction(game, direct);
  let bestValue = forecastNextTurn(directState, actor) + 9;
  let best = direct;
  for (const candidate of candidates) {
    const after = applyAction(game, candidate);
    if (!after.terrain.some((y, index) => y !== path[index]) && after.mines.length <= game.mines.length) continue;
    const value = forecastNextTurn(after, actor);
    if (value > bestValue) { best = candidate; bestValue = value; }
  }
  return best;
}

export function planSoloTurn(game, difficulty) {
  const level = cpuLevel(difficulty);
  const actor = game.turn, tank = game.tanks[actor];
  const direct = chooseCpuAction(game, difficulty);
  if (game.rules) return direct;
  const before = netPoints(applyAction(game, direct).lastShot, actor);
  const movedThisTurn = game.lastMove?.actor === actor;
  if (!movedThisTurn && tank.movesLeft && before < level.moveBelow) {
    const toward = Math.sign(game.tanks[1 - actor].x - tank.x);
    let bestValue = before + level.moveGain;
    let best;
    for (const lengths of [2, 4, -3]) {
      const distance = lengths * toward * TANK_WIDTH;
      if (Math.abs(moveDestination(game, actor, distance) - tank.x) < TANK_WIDTH / 2) continue;
      const move = { type: 'move', distance };
      const after = applyAction(game, move);
      const reply = chooseCpuAction(after, difficulty, { quick: true });
      const value = netPoints(after.lastMove, actor) + netPoints(applyAction(after, reply).lastShot, actor);
      if (value > bestValue) { bestValue = value; best = move; }
    }
    if (best) return best;
  }
  return level.id === 'hard' ? considerSetup(game, direct, actor) : direct;
}
