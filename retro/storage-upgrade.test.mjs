import test from 'node:test';import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {mergePrivateRomSources,matchingPrivateSource,fetchPreferredRom} from './rom-sources.mjs';
import {FavoriteDownloadQueue} from './favorite-cache.mjs';
import {pairingChallenge,pairPost,makePairing,claimPairing,portalApprovalLink,DEFAULT_PRIVATE_ENDPOINT,FAMILY_PORTAL} from './storage-pairing.mjs';
const bytes=new Uint8Array([1,2,3,4]),sha256=createHash('sha256').update(bytes).digest('hex');
const r2={key:'ROMS/NES/Fixture.zip',fileName:'Fixture.zip',system:'nes',size:4,version:'v1',etag:'e'};
const mirror={...r2,source:'github-private',sha256,version:'github-'+'a'.repeat(40),etag:sha256};
test('GitHub first; exact R2 fallback and distinct unmapped rows',async()=>{
 const [m,other]=mergePrivateRomSources([r2,{...r2,key:'ROMS/NES/Other.zip',fileName:'Other.zip'}],[mirror]);
 assert.equal(m.source,'github-private');assert.deepEqual(m.fallback,r2);assert.equal(other.fileName,'Other.zip');
 assert.equal(matchingPrivateSource({...r2,sha256},[m]),m);
 let calls=[];const download=async(_c,item)=>{calls.push(item.source||'r2');return new Blob([bytes]);};
 await fetchPreferredRom({},m,{download});assert.deepEqual(calls,['github-private']);
 calls=[];await fetchPreferredRom({},m,{download:async(_c,item)=>{calls.push(item.source||'r2');if(item.source)throw Error('Unavailable');return new Blob([bytes]);}});assert.deepEqual(calls,['github-private','r2']);
 await assert.rejects(fetchPreferredRom({},m,{download:async()=>new Blob([new Uint8Array([9,9,9,9])])}),/checksum/);
 assert.equal(matchingPrivateSource({...r2,sha256},[{...r2,sha256:'b'.repeat(64)}]),null);
});
test('favorite queue deduplicates and serializes',async()=>{
 const calls=[],resolves=[];const q=new FavoriteDownloadQueue(async(g,c,signal)=>{calls.push(g.id);await new Promise(r=>resolves.push(r));if(signal.aborted)throw new DOMException('Cancelled','AbortError');});
 const a=q.enqueue({id:'a'},'nes'),same=q.enqueue({id:'a'},'nes'),b=q.enqueue({id:'b'},'nes');
 assert.equal(a,same);await new Promise(r=>setTimeout(r,0));assert.deepEqual(calls,['a']);resolves.shift()();await a;
 await new Promise(r=>setTimeout(r,0));assert.deepEqual(calls,['a','b']);q.abort();resolves.shift()();await assert.rejects(b,{name:'AbortError'});assert.equal(q.has('a'),false);
});
test('family portal approval contains only challenge and name, and device claim returns only its own credential',async()=>{
 assert.equal(pairingChallenge('#challenge='+'a'.repeat(64)),'a'.repeat(64));assert.equal(pairingChallenge('#challenge=bad'),null);
 const p=await makePairing('TV');const url=new URL(p.link);assert.equal(url.origin,FAMILY_PORTAL);assert.equal(url.pathname,'/devices');assert.equal(url.searchParams.get('challenge'),p.challenge);assert.ok(!p.link.includes(p.secret));
 assert.throws(()=>portalApprovalLink('bad'));
 const fetchImpl=async(url,opts)=>{assert.equal(url,DEFAULT_PRIVATE_ENDPOINT+'/__arcade_library/v1/device-claim');assert.equal(opts.method,'POST');assert.ok(!url.includes(p.secret));assert.equal(opts.redirect,'error');assert.deepEqual(JSON.parse(opts.body),{secret:p.secret});return Response.json({token:'arcdev1_'+p.secret,deviceId:p.challenge});};
 assert.equal(await claimPairing(p,{fetchImpl}),'arcdev1_'+p.secret);
 await assert.rejects(claimPairing(p,{fetchImpl:async()=>Response.json({token:'master-key',deviceId:p.challenge})}),/verified/);
 await assert.rejects(pairPost('pair-approve',{},{}),/Unknown/);
});
