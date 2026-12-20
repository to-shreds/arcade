// Local test fixture. The WebView smoke test routes REST calls to this in-memory
// Worker. No production room, API key, persistent data or external request.
import { createServer } from 'node:http';
import worker, { ChessRoom, ArcadeRoom } from '../cloudflare/chess-worker/src/index.js';
import { MemoryStorage } from '../multiplayer/models/room-model.js';

function namespace(Class) {
  const items = new Map();
  return {
    idFromName: code => code,
    get(code) {
      if (!items.has(code)) items.set(code,new Class({storage:new MemoryStorage(),getWebSockets:()=>[]},{}));
      return {fetch:(url,options)=>items.get(code).fetch(new Request(url,options))};
    },
    forTest: items
  };
}

export function testWorker(origin='http://127.0.0.1:8787') {
  const env={ALLOWED_ORIGINS:origin,CHESS_ROOMS:namespace(ChessRoom),ARCADE_ROOMS:namespace(ArcadeRoom)};
  async function request(path,body,headers={}) {
    const init={headers:{...headers,origin,'content-type':'application/json'}};
    if(body!==undefined)Object.assign(init,{method:'POST',body:JSON.stringify(body)});
    const result=await worker.fetch(new Request('https://worker.invalid'+path,init),env);
    return {status:result.status,body:await result.json()};
  }
  return {env,request};
}

if (import.meta.main) {
  const {request}=testWorker();
  createServer(async(req,res)=>{
    try {
      let raw='';for await(const item of req)raw+=item;
      const result=await request(req.url,raw?JSON.parse(raw):undefined,req.headers);
      res.writeHead(result.status,{'content-type':'application/json','access-control-allow-origin':'*','cache-control':'no-store'});
      res.end(JSON.stringify(result.body));
    }catch{res.writeHead(400);res.end();}
  }).listen(Number(process.argv[2] ?? 8295),'127.0.0.1',function(){ console.log(this.address().port); });
}
