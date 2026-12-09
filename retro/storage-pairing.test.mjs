import test from 'node:test';
import assert from 'node:assert/strict';
import {makePairing,rememberPairing,restorePairing,forgetPairing,PENDING_PAIRING_KEY,FAMILY_PORTAL} from './storage-pairing.mjs';

function storage(){const values=new Map();return {getItem:key=>values.get(key)??null,setItem:(key,value)=>values.set(key,String(value)),removeItem:key=>values.delete(key)};}

test('pending approval restores the exact proof and rebuilds the trusted URL',async()=>{
 globalThis.sessionStorage=storage();const p=await makePairing('Family TV');
 assert.equal(rememberPairing({...p,link:'https://untrusted.invalid/'}),true);
 const restored=await restorePairing();assert.equal(restored.secret,p.secret);assert.equal(restored.challenge,p.challenge);assert.equal(restored.expiresAt,p.expiresAt);
 assert.equal(new URL(restored.link).origin,FAMILY_PORTAL);assert.equal(new URL(restored.link).searchParams.get('challenge'),p.challenge);assert.ok(!restored.link.includes(p.secret));
 assert.ok(!sessionStorage.getItem(PENDING_PAIRING_KEY).includes('untrusted.invalid'));
 forgetPairing(restored);assert.equal(await restorePairing(),null);
});

test('expired, extended, malformed, or mismatched saved proofs are discarded',async()=>{
 globalThis.sessionStorage=storage();const p=await makePairing('Phone');
 for(const change of [{expiresAt:Date.now()-1},{expiresAt:Date.now()+600000},{challenge:'0'.repeat(64)},{secret:'bad'},{version:2}]){
  sessionStorage.setItem(PENDING_PAIRING_KEY,JSON.stringify({version:1,...p,...change}));
  assert.equal(await restorePairing(),null);assert.equal(sessionStorage.getItem(PENDING_PAIRING_KEY),null);
 }
 for(const raw of ['{','x'.repeat(3000)]){sessionStorage.setItem(PENDING_PAIRING_KEY,raw);assert.equal(await restorePairing(),null);assert.equal(sessionStorage.getItem(PENDING_PAIRING_KEY),null);}
});

test('an older completion cannot erase a replacement connection',async()=>{
 globalThis.sessionStorage=storage();const previous=await makePairing(),replacement=await makePairing();
 rememberPairing(replacement);forgetPairing(previous);assert.equal((await restorePairing()).challenge,replacement.challenge);
});

test('unavailable session storage leaves the in-memory connection usable',async()=>{
 globalThis.sessionStorage={getItem(){throw Error('blocked');},setItem(){throw Error('blocked');},removeItem(){throw Error('blocked');}};
 const p=await makePairing();assert.equal(rememberPairing(p),false);assert.equal(await restorePairing(),null);assert.doesNotThrow(()=>forgetPairing(p));
 assert.ok(p.link.includes(p.challenge));delete globalThis.sessionStorage;
});
