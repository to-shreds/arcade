import test from "node:test";
import assert from "node:assert/strict";
import { GenericRoomModel } from "../src/generic-room-model.js";

class Storage {
  values = new Map();
  async get(key) { return structuredClone(this.values.get(key)); }
  async put(key, value) { this.values.set(key,structuredClone(value)); }
}
const act = (model, user, action) => model.act(user.token, action, new Set());
async function setup() {
  const model = new GenericRoomModel(new Storage());
  const host = await model.create({code:"CHAT23",game:"chat",username:"Host",maxPlayers:32,cloudChat:true});
  const guest = await model.join({username:"Guest"});
  return {model,host,guest};
}
test("expanded Internet chat removes the fixed seat limit but retains legacy caps",async()=>{
  const {model,host} = await setup();
  for (let i=2;i<45;i++) await model.join({username:"Person "+i});
  const room = await model.state(host.token,new Set());
  assert.equal(room.chatFeatures,2);
  assert.equal(room.maxPlayers,null);
  assert.equal(room.members.length,45);
  assert.equal(new Set(room.members.map(m=>m.seat)).size,45);
  const legacy = new GenericRoomModel(new Storage());
  const old = await legacy.create({code:"CHAT24",game:"chat",username:"Host",maxPlayers:2});
  await legacy.join({username:"Guest"});
  await assert.rejects(legacy.join({username:"Other"}), {status:409});
  assert.equal(old.room.chatFeatures,undefined);
});
test("chat style, reply, read receipt, reaction, edit and delete are validated by authority",async()=>{
  const {model,host,guest}=await setup();
  const style={color:"blue",font:"mono",size:"large"};
  await act(model,host,{type:"chat-style",style});
  const sent=await act(model,host,{type:"chat",text:"Hello"});
  const item=sent.chat[0];
  assert.deepEqual(item.style,style);
  assert.equal(item.sequence,1);
  await assert.rejects(act(model,guest,{type:"chat-edit",messageId:item.id,text:"Spoof"}),{status:403});
  await assert.rejects(act(model,guest,{type:"chat-style",style:{color:"url(evil)",font:"mono",size:"large"}}),{status:400});
  const reply=await act(model,guest,{type:"chat",text:"Hi",replyTo:item.id});
  assert.equal(reply.chat[1].replyTo,item.id);
  const read=await act(model,guest,{type:"chat-read",messageId:item.id});
  assert.equal(read.members.find(m=>m.playerId===guest.playerId).readThrough,item.sequence);
  const reacted=await act(model,guest,{type:"chat-react",messageId:item.id,emoji:"👍",selected:true});
  assert.deepEqual(reacted.chat[0].reactions,[{playerId:guest.playerId,emoji:"👍"}]);
  await new Promise(r=>setTimeout(r,180));
  const edit=await act(model,host,{type:"chat-edit",messageId:item.id,text:"Edited"});
  assert.equal(edit.chat[0].text,"Edited");
  assert.equal(edit.version,sent.version);
  await new Promise(r=>setTimeout(r,180));
  const gone=await act(model,host,{type:"chat-delete",messageId:item.id});
  assert.equal(gone.chat[0].text,"");
  assert.ok(gone.chat[0].deletedAt);
  assert.equal(gone.chat[0].reactions,undefined);
});
test("host controls, locking and revocation do not expose tokens",async()=>{
  const {model,host,guest}=await setup();
  await assert.rejects(act(model,guest,{type:"chat-lock",locked:true}),{status:403});
  await act(model,host,{type:"chat-lock",locked:true});
  await assert.rejects(model.join({username:"Other"}),{status:403});
  assert.equal((await model.join({reconnectToken:guest.token})).playerId,guest.playerId);
  await new Promise(r=>setTimeout(r,180));
  const kicked=await act(model,host,{type:"chat-kick",playerId:guest.playerId});
  assert.equal(kicked.members.length,1);
  assert.ok(!JSON.stringify(kicked).includes("tokenHash"));
  await assert.rejects(model.state(guest.token,new Set()),{status:401});
});
