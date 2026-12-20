import test from 'node:test';
import assert from 'node:assert/strict';
import {teamInput,validateSharedActivityAction} from '../multiplayer/models/shared-activity-validator.js';
const room={game:'shared-activity',status:'active',turn:{playerId:'one'},members:[{playerId:'one'},{playerId:'two'},{playerId:'gone',leftAt:1}],state:{activity:'balloons',sequence:40}};
const action={type:'team-input',owner:'one',events:[[0,1,1000,9000,401]],seq:39};
test('only guest playfield events reach the owner, without changing room state',()=>{
 const original=structuredClone(room);
 for(const activity of ['balloons','bug-squish','firefighter-frenzy','monster-dentist','orb-slicer','paint-lab','jigsaw','minesweeper','music-maker']){
   const data=teamInput({...room,state:{...room.state,activity}},'two',{...action,sender:'fake',state:'bad'},{});
   assert.deepEqual(JSON.parse(data),{type:'team-input',sender:'two',events:action.events});
 }
 assert.deepEqual(room,original);
});
test('reject invalid, stale, unrelated and unauthorized inputs',()=>{
 for(const id of ['one','gone','unknown',null])assert.equal(teamInput(room,id,action,{}),undefined);
 for(const change of [{owner:'old'},{seq:1},{seq:41},{events:[[5,1,2,3,4]]},{events:[[0,1,-1,4,1]]},{events:Array(17).fill(action.events[0])},{events:[[0,1,2,3,'#reset']]}])assert.equal(teamInput(room,'two',{...action,...change},{}),undefined);
 for(const change of [{status:'finished'},{game:'chat'},{state:{activity:'bowling',sequence:40}}])assert.equal(teamInput({...room,...change},'two',action,{}),undefined);
 assert.throws(()=>validateSharedActivityAction(room,room.members[1],{type:'state',state:{schema:1,codec:'json',data:'{}',decodedBytes:2,sequence:40,activity:'balloons'}}),/controller/);
});
test('rate limit resets without affecting host publishes',()=>{
 const budget={};
 for(let i=0;i<40;i++)assert.ok(teamInput(room,'two',action,budget,123));
 assert.equal(teamInput(room,'two',action,budget,124),undefined);
 assert.ok(teamInput(room,'two',action,budget,1124));
});
