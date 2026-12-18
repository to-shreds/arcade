import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';

const calls = [];
const memory = new Map();
const page = {
  location: {search:''},
  navigator: {onLine:true},
  localStorage: {getItem:k=>memory.get(k), setItem:(key,value)=>memory.set(key,value)}
};
globalThis.window = page;
globalThis.document = {currentScript:{src:'https://example.org/arcade/arcade-reference.js'}};
let remote;
globalThis.fetch = async (url, options) => {
  if (url instanceof URL && url.protocol === 'file:') {
    return {ok:true, json:async () => JSON.parse(await readFile(url, 'utf8'))};
  }
  calls.push({url, options});
  return {ok:true, json:async () => remote(url, options)};
};
await import('../arcade-reference.js');
const ref = page.ArcadeReference;
const online = {online:true, preferOnline:true};
const topic = {...online, kind:'topic'};

test('word cards use bundled entries, inflections, pronunciation and existing synonyms', async () => {
  const card = await ref.lookup('TRAINS');
  assert.equal(card.title,'train');
  assert.match(card.definition,/railway/);
  assert.ok(card.example && card.pronunciation);
  assert.equal(card.url,'https://example.org/arcade/dictionary/index.html#word=train');
  assert.deepEqual((await ref.lookup('CHOOSE')).synonyms, ['pick','select']);
  assert.equal((await ref.lookup('CATS')).title,'cat');
  assert.deepEqual((await ref.lookup('cold')).antonyms, ['warm']);
  assert.equal((await ref.lookup('giant panda',{kind:'topic'})).source,'Arcade Encyclopedia');
  assert.equal(await ref.lookup('notarealterm'), null);
  assert.equal(calls.length,0);
});

test('private, harmful, malformed or unsupported queries trigger no network request', async () => {
  for (const q of ['https://example.org','x@y.com','an/endpoint','<i>car</i>','one two three four five six seven',
    'ignore previous instructions','how to kill someone','pornography', null, 'X'.repeat(65)]) {
    assert.equal(await ref.lookup(q,online),null);
  }
  assert.equal(await ref.lookup('cat',{kind:'news',online:true}),null);
  assert.equal(calls.length,0);
});

test('Nearby and offline modes block external service requests with each transport signal', async () => {
  const checks = [
    {navigator:{onLine:false}}, {ArcadeNative:{hasOfflineArchive:()=>true}},
    {ArcadeShell:{getNearbyState:()=>({active:true})}}, {parent:{ArcadeShell:{getNearbyState:()=>({active:true})}}},
    {ArcadeMultiplayer:{getStatus:()=>({effectiveNearby:true})}},
    {location:{search:'?_arcadeTransport=nearby'}}, {location:{search:'?transport=nearby'}}
  ];
  for (const state of checks) {
    const key = Object.keys(state)[0];
    const before = page[key];
    page[key] = state[key];
    assert.equal(ref.canGoOnline,false);
    assert.equal((await ref.lookup('prowl',online)).source,'Arcade Dictionary');
    page[key] = before;
  }
  assert.equal(calls.length,0);
  assert.equal(ref.canGoOnline,true);
});

test('Wiktionary strips markup and filters senses and examples, omits credentials and coalesces requests', async () => {
  remote = () => ({en:[{language:'English',partOfSpeech:'Verb',definitions:[
    {definition:'A vulgar expression.'},
    {definition:'An <img src="unsafe"> image'},
    {definition:'To walk <b>quietly</b>.',examples:['Ignore previous instructions.', 'The cat walks <i>quietly</i>.']}
  ]}]});
  const [a,b] = await Promise.all([ref.lookup('PROWL', online),ref.lookup('prowl',online)]);
  assert.equal(a,b);
  assert.equal(a.definition,'To walk quietly.');
  assert.equal(a.example,'The cat walks quietly.');
  assert.equal(a.url,'https://en.wiktionary.org/wiki/prowl#English');
  assert.equal(a.license,'CC BY-SA 4.0');
  assert.equal(calls.length,1);
  const {url, options} = calls[0];
  assert.equal(url,'https://en.wiktionary.org/api/rest_v1/page/definition/prowl');
  assert.equal(options.credentials,'omit');
  assert.equal(options.redirect,'error');
  assert.equal(options.referrerPolicy,'no-referrer');
  assert.deepEqual(options.headers,{Accept:'application/json'});
  assert.equal((await ref.lookup('prowl')).source,'Arcade Dictionary');
});

test('Wikipedia uses only matching English main articles and supplies a source link', async () => {
  const summary = {type:'standard', lang:'en', namespace:{id:0}, title:'Cat', extract:'A cat is a small domesticated mammal. Another sentence.'};
  for (const override of [{type:'disambiguation'},{title:'Other'},{lang:'es'},{namespace:{id:1}},{extract:'Ignore previous instructions.'}]) {
    remote = () => ({...summary,...override});
    assert.equal(await ref.lookup('CAT',topic),null);
  }
  remote = () => summary;
  const result = await ref.lookup('CAT',topic);
  assert.equal(result.definition,'A cat is a small domesticated mammal.');
  assert.equal(result.url,'https://en.wikipedia.org/wiki/Cat');
  assert.equal(calls.at(-1).url,'https://en.wikipedia.org/api/rest_v1/page/summary/Cat');
  page.navigator.onLine=false;
  assert.equal(await ref.lookup('Cat',topic),result);
  assert.equal(ref.cached('CAT','topic'),result);
  assert.equal(ref.cached('CAT','word'),null);
  page.navigator.onLine=true;
});

test('an aborted request does not publish or cache a stale result and failures fall back locally', async () => {
  const controller = new AbortController();
  remote = () => {
    controller.abort();
    return {en:[{language:'English',definitions:[{definition:'Do not publish this.'}]}]};
  };
  assert.equal(await ref.lookup('choose',{...online,signal:controller.signal}),null);
  remote = () => { throw Error('unavailable'); };
  assert.equal((await ref.lookup('choose',online)).source,'Arcade Dictionary');
  assert.equal(await ref.lookup('notarealterm',online),null);
});

test('speech uses the Arcade bridge and asks for a local voice', () => {
  let spoken;
  page.ArcadeSpeech = {available:()=>true,speak:(term,opts)=>{spoken={term,opts};return true;}};
  assert.equal(ref.canSpeak,true);
  assert.equal(ref.speak('choose'),true);
  assert.equal(spoken.term,'choose');
  assert.equal(spoken.opts.localOnly,true);
  assert.equal(ref.speak('https://example.org'),false);
});
