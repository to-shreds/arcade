import { firstChallenges } from './first.mjs';
import { secondChallenges } from './second.mjs';
export { lessons } from './learn.mjs';
export { fixes } from './fix.mjs';
export const challenges=[...firstChallenges,...secondChallenges].sort((a,b)=>a.number-b.number);
const byNumber=new Map(challenges.map(c=>[c.number,c]));
const titles=[[12,'Count to 10'],[9,'Traffic light'],[33,'Stopwatch'],[8,'Countdown timer'],[41,'Digital combination lock'],[43,'Calculator'],[37,'Dice roller'],[39,'Random choice generator'],[46,'Reaction-time game'],[34,'Character movement controller'],[45,'Quiz game'],[48,'Simon Says-style game']];
export const examples=titles.map(([number,title])=>{
  const c=byNumber.get(number);
  return {id:'example-'+number,title,get objective(){return c.objective;},get hint(){return c.hint;},get cases(){return c.cases;},
    starter(){const p=c.solution();p.name=title;return p;}};
});
