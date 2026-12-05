// Real launcher, local game iframe, Chat iframe, and actual Miniflare Worker.
import assert from "node:assert/strict";
import {spawn} from "node:child_process";
import {fileURLToPath} from "node:url";
import {chromium,browserLaunchOptions} from "./browser-runtime.mjs";
const root=fileURLToPath(new URL("../",import.meta.url));
const origin="http://127.0.0.1:8787",api="http://127.0.0.1:8788",remote="https://arcade-chess.jonathanjablon.workers.dev";
const fixture=spawn(process.execPath,["guess-who/test-server.mjs"],{cwd:root,stdio:["ignore","pipe","pipe"]});
let logs="",browser,stage="fixture";fixture.stdout.on("data",d=>logs+=d);fixture.stderr.on("data",d=>logs+=d);
const wait=ms=>new Promise(r=>setTimeout(r,ms));
async function request(path,body,token){
 const r=await fetch(api+path,{method:body===undefined?"GET":"POST",headers:{Origin:origin,...(token?{authorization:"Bearer "+token}:{}),...(body!==undefined?{"content-type":"application/json"}:{})},...(body!==undefined?{body:JSON.stringify(body)}:{})});
 const data=await r.json();assert.equal(r.ok,true,JSON.stringify(data));return data;
}
async function room(name){
 const host=await request("/api/arcade/rooms",{game:"chat",username:"Host "+name,chatProtocol:2});
 const guest=await request("/api/arcade/rooms/"+host.code+"/join",{username:"Reader "+name});
 return {host,guest,path:"/api/arcade/rooms/"+host.code}
}
try{
 for(let n=0;n<100;n++){try{if((await fetch(origin+"/index.html")).ok)break}catch{}if(fixture.exitCode!==null||n===99)throw Error("Fixture failed");await wait(100)}
 const one=await room("One"),two=await room("Two");
 const memberships=[{code:one.guest.code,token:one.guest.token,transport:"cloudflare",title:"Room One"},{code:two.guest.code,token:two.guest.token,transport:"cloudflare",title:"Room Two"},{code:"NEAR23",token:"n".repeat(32),transport:"nearby"}];
 browser=await chromium.launch(browserLaunchOptions);
 const context=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,userAgent:"Mozilla/5.0 (iPhone; CPU iPhone OS 26_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.1 Mobile/15E148 Safari/604.1"});
 await context.addInitScript(({memberships,remote,api})=>{
  if(!localStorage.getItem("arcadeChat_rooms_v2"))localStorage.setItem("arcadeChat_rooms_v2",JSON.stringify(memberships));
  if(!localStorage.getItem("arcadeChat_session_v1"))localStorage.setItem("arcadeChat_session_v1",JSON.stringify(memberships[0]));
  window.__summaryCalls=[];window.__chatChimes=0;
  const rawFetch=window.fetch.bind(window);
  window.fetch=(input,options)=>{
   const url=String(input);
   if(url.includes("/chat-summary"))window.__summaryCalls.push(url.split("/").at(-2));
   return rawFetch(typeof input==="string"?input.replace(remote,api):input,options);
  };
  const Native=window.WebSocket;window.WebSocket=class extends Native{constructor(url,protocols){const mapped=String(url).replace("wss://arcade-chess.jonathanjablon.workers.dev","ws://127.0.0.1:8788");if(protocols===undefined)super(mapped);else super(mapped,protocols)}};
  // Mock the hardware audio boundary, not alert state or delivery.
  class SoundContext{
   constructor(){this.state="running";this.currentTime=0;this.destination={}}
   resume(){return Promise.resolve()}
   createOscillator(){return {frequency:{setValueAtTime(){},exponentialRampToValueAtTime(){}},connect(){},disconnect(){},start(){window.__chatChimes++},stop(){}}}
   createGain(){return {gain:{setValueAtTime(){},exponentialRampToValueAtTime(){}},connect(){},disconnect(){}}}
  }
  Object.defineProperty(window,"AudioContext",{configurable:true,value:SoundContext});
 },{memberships,remote,api});
 const page=await context.newPage();page.setDefaultTimeout(25000);
 const errors=[];page.on("pageerror",e=>errors.push(e.message));
 stage="iPhone setup prompt";await page.goto(origin+"/index.html");
 await page.waitForFunction(()=>window.ArcadeShell&&document.querySelector('.card[data-arcade-folder="chat-room"]'));
 await page.waitForFunction(()=>document.querySelector("#arcadeChatBanner")?.textContent.includes("Get iPhone alerts")&&!document.querySelector("#arcadeChatBanner").hidden);
 await page.locator("#arcadeChatBanner .arcade-chat-banner-action").click();
 await page.locator("#arcadeIOSInstallGuide").waitFor({state:"visible"});assert.equal(await page.locator("#arcadeIOSInstallGuide").getAttribute("open"),"");
 assert.match(await page.locator("#arcadeIOSInstallGuide").textContent(),/Add to Home Screen/);
 await page.locator("#arcadeSettingsDone").click();await page.locator("#arcadeSettingsOverlay").waitFor({state:"hidden"});
 assert.ok((await page.evaluate(()=>window.__summaryCalls)).every(code=>code!=="NEAR23"));
 stage="alert over local game";await page.locator('.card[data-arcade-folder="tic-tac-toe"]').click();
 await page.waitForFunction(()=>document.querySelector("#shellGameFrame")?.src.includes("/tic-tac-toe/"));
 const priorChimes=await page.evaluate(()=>window.__chatChimes);
 await request(one.path+"/actions",{type:"chat",text:"SECRET do not show on the game screen"},one.host.token);
 await page.waitForFunction(()=>!document.querySelector("#arcadeChatBanner").hidden&&document.querySelector("#arcadeChatBanner").textContent.includes("New Arcade Chat message"),null,{timeout:25000});
 assert.doesNotMatch(await page.locator("#arcadeChatBanner").textContent(),/SECRET/);
 assert.equal(await page.locator(".chat-unread-badge").textContent(),"1");
 assert.equal(await page.evaluate(()=>window.__chatChimes),priorChimes+1);
 assert.ok(await page.locator("#shellGameFrame").getAttribute("src").then(s=>s.includes("tic-tac-toe")));
 const state=await request(one.path+"/state",undefined,one.host.token);
 assert.equal(state.room.presence[one.guest.playerId],false,"monitor does not join gameplay presence");
 stage="explicit navigation and read reset";
 page.once("dialog",dialog=>dialog.dismiss());await page.locator("#arcadeChatBanner .arcade-chat-banner-action").click();
 assert.ok((await page.locator("#shellGameFrame").getAttribute("src")).includes("tic-tac-toe"));
 page.once("dialog",dialog=>dialog.accept());await page.locator("#arcadeChatBanner .arcade-chat-banner-action").click();
 await page.waitForFunction(code=>document.querySelector("#shellGameFrame")?.src.includes("resumeChat="+code),one.guest.code);
 const chat=page.frameLocator("#shellGameFrame");await chat.locator("#roomCode").waitFor({state:"visible"});assert.equal(await chat.locator("#roomCode").textContent(),one.guest.code);
 await page.waitForFunction(code=>JSON.parse(localStorage.getItem("arcadeChat_unread_v1")||"{}")[code]?.unread===0,one.guest.code);
 assert.equal((await request(one.path+"/state",undefined,one.host.token)).room.members.length,2);
 await chat.locator("#homeBtn").click();await page.waitForFunction(()=>!document.querySelector("#shellGameFrame"));
 await page.waitForFunction(()=>!document.querySelector(".chat-unread-badge"));
 stage="multi-room counts, mute and opt-out";await page.locator("#manage").click();
 await page.locator("#chatAlertSoundSetting").click();assert.equal(await page.locator("#chatAlertSoundSetting").getAttribute("aria-pressed"),"false");
 await page.locator("#arcadeSettingsDone").click();await page.locator("#arcadeSettingsOverlay").waitFor({state:"hidden"});
 const mutedChimes=await page.evaluate(()=>window.__chatChimes);
 await request(one.path+"/actions",{type:"chat",text:"One more"},one.host.token);await request(two.path+"/actions",{type:"chat",text:"Another room"},two.host.token);
 await page.waitForFunction(()=>document.querySelector(".chat-unread-badge")?.textContent==="2",null,{timeout:25000});
 assert.equal(await page.evaluate(()=>window.__chatChimes),mutedChimes);
 const cache=await page.evaluate(()=>localStorage.getItem("arcadeChat_unread_v1"));
 assert.ok(!cache.includes(one.guest.token)&&!cache.includes("Another room"));
 if(await page.locator("#arcadeChatBanner").isVisible())await page.locator("#arcadeChatBanner .arcade-chat-banner-close").click();
 await page.locator("#manage").click();await page.locator("#chatAlertsSetting").click();assert.equal(await page.locator("#chatAlertsSetting").getAttribute("aria-pressed"),"false");
 await page.locator("#arcadeSettingsDone").click();await page.locator("#arcadeSettingsOverlay").waitFor({state:"hidden"});
 await page.waitForFunction(()=>!document.querySelector(".chat-unread-badge"));
 const calls=await page.evaluate(()=>window.__summaryCalls.length);await page.evaluate(()=>window.dispatchEvent(new Event("online")));await wait(1500);assert.equal(await page.evaluate(()=>window.__summaryCalls.length),calls);
 assert.deepEqual(errors,[]);
 console.log("Passed: iPhone UA installation guide, authenticated minimal summaries across two rooms, in-game banner/chime at simulated audio boundary, confirm/resume, unread badge clearing, mute and opt-out. Native iOS and physical OS audio not tested.");
 await context.close();
}catch(error){console.error("Stage:",stage,"Fixture:",logs.slice(-3000));throw error}
finally{await browser?.close();fixture.kill("SIGTERM")}
