import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Miniflare, Response} from 'miniflare';

// Exercise real Worker fetch options without contacting a provider.
test('push works under the configured runtime and refuses provider redirects', async () => {
  const source = readFileSync(new URL('../src/chat-push.js', import.meta.url), 'utf8');
  const compatibilityDate = readFileSync(new URL('../wrangler.toml', import.meta.url),'utf8')
    .match(/compatibility_date\s*=\s*"(.*?)"/)[1];
  const urls = [];
  const mf = new Miniflare({
    compatibilityDate, modules:[
      {type:'ESModule',path:'fixture.js',contents:`
      import {sendPush, generateVapid} from './chat-push.js';
      export default {async fetch(request) {
        const sub = {endpoint:'https://fcm.googleapis.com/fcm/send/test',
          keys:{p256dh:'BCVxsr7N_eNgVRqvHtD0zTZsEc6-VV-JvLexhqUzORcxaOzi6-AYWXvTBHm4bjyPjs7Vd8pZGH6SRpkNtoIAiw4',auth:'BTBZMqHH6r4Tts7J_aSIgg'}};
        try {
          return Response.json(await sendPush(await generateVapid(),sub,{code:'CHAT23',body:'test'}));
        } catch (err) {return Response.json(err.message)}
      }};`},
      {type:"ESModule",path:"chat-push.js",contents:source},
    ],
    outboundService: async request => {
      urls.push(request.url);
      await request.arrayBuffer();
      return urls.length===1 ? new Response(null,{status:201}) :
        new Response(null,{status:307,headers:{Location:'https://example.invalid/blocked'}});
    },
  });
  try {
    const run = async () => (await mf.dispatchFetch('https://example.test')).json();
    assert.equal(await run(),201);
    assert.equal(await run(),'Push redirect refused');
    assert.deepEqual(urls,Array(2).fill('https://fcm.googleapis.com/fcm/send/test'));
  } finally {await mf.dispose();}
});
