import {chromium,browserLaunchOptions} from './browser-runtime.mjs';
import {startStaticFixture} from './static-fixture.mjs';
const f=await startStaticFixture(),b=await chromium.launch(browserLaunchOptions);
try{
for (const [width,height] of [[844,390],[320,568],[360,740],[390,844],[740,360],[411,890],[890,411],[1280,720]]) for(const look of ['yellow','original']){
const p=await b.newPage({viewport:{width,height},hasTouch:true,reducedMotion:'reduce'});
try{
await p.addInitScript(l=>localStorage.setItem('arcade.look',l),look);
await p.goto(f.base+'/adventure/');await p.waitForFunction(()=>window.__LOGAN_CYOA_DEBUG__?.engine.isReady());await p.evaluate(()=>document.fonts.ready);
console.log(width,look,await p.evaluate(async()=>{
const E=__LOGAN_CYOA_DEBUG__.engine,A=__LOGAN_ADVENTURE__,clean=s=>s.replace(/\s+/g,' ').trim(),el=id=>document.getElementById(id);
let pages=0,scenes=0,done=0;
for(let k=0;k<6;k++){
 if(k)E.restart();
 for(let j=0;j<200;j++){
 const {nodeId,state}=E.snapshot(),node=A.STORY[nodeId],expected=clean(A.textLines(node,state).join(' ')),t=el('storyText'),v=el('storyViewport'),c=el('choices');let parts=[];scenes++;
 for(let i=0;i<100;i++){
 const {pages:pg,pageIndex}=E.pagination(),last=i===pg.length-1;
 if(pageIndex!==i||c.getAttribute('aria-hidden')!==String(!last)||(!last&&[...c.children].some(x=>x.tabIndex>=0)))throw Error('choices '+nodeId);
 if(t.scrollHeight>t.clientHeight+1||t.scrollWidth>t.clientWidth+1)throw Error('overflow '+nodeId+' '+[t.scrollHeight,t.clientHeight,t.scrollWidth,t.clientWidth,pg.length,i,pg[i].join(" ").split(" ").length,getComputedStyle(t.firstChild).fontSize]);
 parts.push(t.innerText);pages++;if(last)break;E.nextPage()
 }
 if(clean(parts.join(' '))!==expected)throw Error('word mismatch '+nodeId+' '+clean(parts.join(' ')).length+' vs '+expected.length);
 if(node.ending){done++;break}
 E.choose((j+k)%E.getVisibleChoices().length);await Promise.resolve();
 }
}
if(done!==6)throw Error('incomplete');return {pages,scenes,done}
}))
}catch(e){console.error(width,look,e.message.slice(0,180));process.exitCode=1}finally{await p.close()}
}
}finally{await b.close();await f.close()}
