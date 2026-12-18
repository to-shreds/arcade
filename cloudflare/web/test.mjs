import {strict as assert} from "node:assert";
import {createHash} from "node:crypto";
import {readFile} from "node:fs/promises";
import {fileURLToPath} from "node:url";
import {join} from "node:path";
import {createRequire} from "node:module";
import chess from "../chess-worker/src/index.js";

const root=fileURLToPath(new URL("../../",import.meta.url));
const origin="https://arcade.toshreds.com";
const legacy="https://to-shreds.github.io";
const api="https://games-api.toshreds.com";
const family="https://family.toshreds.com";
const service=process.env.ARCADE_TEST_URL || "http://127.0.0.1:8357";
const env={ALLOWED_ORIGINS:(await readFile(join(root,"cloudflare/chess-worker/wrangler.toml"),"utf8")).match(/ALLOWED_ORIGINS = "([^"]+)"/)[1]};
for (const trusted of [origin, legacy, "https://arcade.local","https://arcade.toshreds.com.attacker.invalid"]) {
  const response=await chess.fetch(new Request("https://example.invalid/api/arcade/rooms",{method:"OPTIONS",headers:{Origin:trusted}}),env);
  const reject=trusted.endsWith(".invalid");
  assert.equal(response.status,reject?403:204);
  assert.equal(response.headers.get("Access-Control-Allow-Origin"),reject?null:trusted);
}
const manifest=JSON.parse(await readFile(join(root,"cloudflare/web/dist/arcade/offline-manifest.json"),"utf8"));
assert.deepEqual(await (await fetch(service+"/arcade/offline-manifest.json")).json(),manifest);
const queue=[...manifest.files];
await Promise.all(Array.from({length:5},async()=>{
  while(queue.length){
    const item=queue.pop();
    const response=await fetch(service+"/arcade/"+item.path,{redirect:"error"});
    assert.equal(response.status,200,item.path);
    const bytes=Buffer.from(await response.arrayBuffer());
    assert.equal(bytes.length,item.bytes,item.path);
    assert.equal(createHash("sha256").update(bytes).digest("hex"),item.sha256,item.path);
    if (item.path.endsWith(".mjs")) assert.match(response.headers.get("content-type"),/javascript/);
    if (item.path.endsWith(".wasm")) assert.match(response.headers.get("content-type"),/application\/wasm/);
  }
}));
for(const [start,end] of [["/?game=tv","/arcade/?game=tv"],["/retro/","/arcade/retro/"],["/arcade/retro","/arcade/retro/"]]){
 const response=await fetch(service+start);
 assert.equal(response.status,200);
 assert.equal(response.url,service+end);
}
for(const path of ["/arcade/.git/config","/arcade/package.json","/arcade/tools/","/arcade/android-wrapper/","/arcade/releases/android-latest.json","/arcade/HANDOFF.md"]){
 assert.equal((await fetch(service+path)).status,404,path);
}
for(const [path,includes] of [["tv/core.mjs",api],["arcade-ai-client.js",api+"/api/arcade-setup"],["chat-room/index.html",api+"/api/game-bot"],["retro/storage-pairing.mjs",family],["retro/pair-page.mjs",family+"/devices"],["retro/native-launch.mjs",origin],["index.html",origin]]){
 assert.ok((await (await fetch(service+"/arcade/"+path)).text()).includes(includes),path);
}
console.log("Verified manifest, endpoints, old/new multiplayer CORS, aliases, withheld source and",manifest.fileCount,"deployed file hashes.");
if(process.env.ARCADE_SKIP_BROWSER) process.exit();
const {chromium}=createRequire(import.meta.url)("playwright-core");
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH || undefined,args:["--no-sandbox","--disable-dev-shm-usage"]});
try{
 const context=await browser.newContext({serviceWorkers:"block"});
 const errors=[];
 context.on("page",tab=>tab.on("pageerror",e=>errors.push(e.message)));
 await context.route("**/*",async route=>{
   const url=new URL(route.request().url());
   if(url.origin===origin) {
     const response=await fetch(service+url.pathname+url.search);
     const headers=Object.fromEntries(response.headers.entries());
     delete headers["content-encoding"];
     return route.fulfill({status:response.status,headers,body:Buffer.from(await response.arrayBuffer())});
   }
   if(url.origin===legacy && url.pathname.startsWith("/arcade/")) {
     const file=url.pathname.slice(8);
     if(file==="test.html")return route.fulfill({status:200,contentType:"text/html",body:"<!doctype html><title>Old storage</title>"});
     if(["retro/pair.html","retro/pair-page.mjs","retro/transfer.mjs"].includes(file))return route.fulfill({path:join(root,file)});
   }
   return route.abort();
 });
 const page=await context.newPage();
 page.setDefaultTimeout(8000);
 await page.goto(origin+"/arcade/");
 await page.waitForFunction(()=>window.ArcadeShell && document.body.innerText.includes("Emulator City"));
 await page.locator("#manage").click();
 await page.locator('a[href="/transfer.html"]').waitFor();
 await page.goto(origin+"/arcade/retro/");
 await page.waitForFunction(()=>document.querySelector("#gameCount") && document.getElementById("search") && document.body.innerText.includes("Emulator City"));
 assert.equal(await page.evaluate(async()=> (await import("./storage-pairing.mjs")).FAMILY_PORTAL),family);
 await page.goto(legacy+"/arcade/test.html");
 await page.evaluate(async()=>{
  localStorage.setItem("arcade.content-storage.v1","do-not-copy");
  localStorage.setItem("arcade.retro.preferences.v1",'{"favorites":["A"]}');
  localStorage.setItem("arcade.retro.controllers.v1","old");
  await new Promise((resolve,reject)=>{
   const req=indexedDB.open("arcade-retro-v1",1);
   req.onupgradeneeded=()=>{for(const name of ["catalog","roms","saves","settings"])req.result.createObjectStore(name,{keyPath:"id"});};
   req.onsuccess=()=>{const tx=req.result.transaction("saves","readwrite");tx.objectStore("saves").add({id:"core:1",blob:new Blob(["example save"])});tx.oncomplete=()=>{req.result.close();resolve();};tx.onabort=reject;};
  });
 });
 await page.goto(origin+"/transfer.html");
 await page.evaluate(()=>{localStorage.setItem("arcade.retro.controllers.v1","new"); localStorage.removeItem("arcade.retro.preferences.v1");});
 for(let run=0;run<2;run++){
   const childOpen=page.waitForEvent("popup");
   await page.locator("#copy").click();
   const source=await childOpen;
   await source.getByRole("button",{name:"Copy saved games"}).click({timeout:8000});
   await source.getByText(/Copy complete/).waitFor({timeout:8000});
   await page.waitForFunction(()=>document.getElementById("result").textContent.includes("return to Arcade"));
   assert.match(await page.locator("#result").textContent(),run?/Copied 0 records/:/Copied 2 records/);
   assert.equal(await source.evaluate(()=>localStorage.getItem("arcade.retro.controllers.v1")),"old");
   await source.close();
 }
 assert.deepEqual(await page.evaluate(async()=>{
   const blob=await new Promise((resolve,reject)=>{
    const req=indexedDB.open("arcade-retro-v1",1);
    req.onsuccess=()=>{const r=req.result.transaction("saves").objectStore("saves").get("core:1");r.onsuccess=()=>resolve(r.result.blob);r.onerror=reject;};
   });
   return [localStorage.getItem("arcade.content-storage.v1"),localStorage.getItem("arcade.retro.controllers.v1"),JSON.parse(localStorage.getItem("arcade.retro.preferences.v1")).favorites[0],await blob.text()];
 }),[null,"new","A","example save"]);
 assert.deepEqual(errors,[]);
 console.log("Browser hub, Emulator City, save transfer, replay, conflict preservation, and credential exclusion passed.");
}finally{await browser.close();}
