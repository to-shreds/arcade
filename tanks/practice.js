import { applyAction, createGame, groundAt, WIDTH } from './engine.js';

export const CHALLENGES = Object.freeze([
  { id:'ridge', name:'Over the ridge', description:'Score a hit beyond the ridge in three shots.',
    shots:3, hits:1, weaponId:'cannonball', target:670, ridge:true },
  { id:'bounce', name:'Bank shot', description:'Score after a bounce in four shots.',
    shots:4, hits:1, weaponId:'rubber-duck-bounce', target:680, bounce:true },
  { id:'two-hits', name:'Two hits', description:'Score with two different shots in five tries.',
    shots:5, hits:2, weaponId:'cannonball', target:705 }
]);

export function practiceField(challenge) {
  const game = createGame({ seed:123456, terrainType:challenge ? 'flat' : 'hilly',
    names:['You','Target'] });
  if (challenge) game.tanks[1].x = challenge.target;
  if (challenge?.ridge) game.terrain = game.terrain.map((y,index) => {
    const x = index * WIDTH / (game.terrain.length - 1);
    return y - Math.max(0, 160 - Math.abs(x - 400) * 1.6);
  });
  settlePractice(game);
  return game;
}

function settlePractice(game) {
  for (const tank of game.tanks) {
    tank.y = Math.round(Math.min(groundAt(game,tank.x-12),groundAt(game,tank.x),groundAt(game,tank.x+12))*100)/100;
  }
}

export function firePractice(field, intent, challenge) {
  const before = practiceField(challenge);
  before.terrain = field.terrain.slice();
  before.mines = field.mines.map(mine => ({ ...mine }));
  before.tanks.forEach((tank,index) => { tank.x = field.tanks[index].x; });
  settlePractice(before);
  before.tanks[0].inventory = [intent.weaponId,...before.tanks[0].inventory.filter(id=>id!==intent.weaponId)].slice(0,10);
  return { before, after:applyAction(before,{ type:'fire', ...intent }) };
}

export function challengeHit(challenge, shot) {
  return shot.scoreGain[0] > 0 && (!challenge.bounce || shot.effects.some(effect=>effect.kind==='bounce'));
}
