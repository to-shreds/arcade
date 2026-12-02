// Fullscreen must be requested during a user gesture. Android Arcade already
// uses an immersive activity, so use its existing orientation bridge there.
export function createPlayPresentation({document:doc,window:win,onChange=()=>{}}){
 let expanded=false,owned=false,locked=false,bridge=null,pending=null,generation=0;
 const target=doc.documentElement;
 const notify=()=>{target.classList.toggle('retro-expanded',expanded);onChange({expanded,native:Boolean(bridge),fullscreen:Boolean(doc.fullscreenElement)});};
 const unlock=()=>{if(locked){locked=false;try{win.screen?.orientation?.unlock?.();}catch{}}};
 const exit=()=>{if(owned){owned=false;if(doc.fullscreenElement===target)try{Promise.resolve(doc.exitFullscreen?.()).catch(()=>{});}catch{}}};
 const getBridge=()=>{try{const n=win.ArcadeNative||win.parent?.ArcadeNative;return typeof n?.setGameOrientation==='function'?n:null;}catch{return null;}};
 function leave(){
  generation++;expanded=false;unlock();exit();
  const n=bridge;bridge=null;if(n)try{n.setGameOrientation('any');}catch{}
  notify();
 }
 function enter(){
  if(expanded)return pending||Promise.resolve();
  expanded=true;const gen=++generation;bridge=getBridge();notify();
  if(bridge){try{bridge.setGameOrientation('landscape');}catch{}return Promise.resolve();}
  if(doc.fullscreenElement||doc.fullscreenEnabled===false||typeof target.requestFullscreen!=='function')return Promise.resolve();
  // Call synchronously, before the first await in ROM loading.
  let request;
  try{request=target.requestFullscreen();}catch{return Promise.resolve();}
  const task=Promise.resolve(request).then(async()=>{
   if(doc.fullscreenElement!==target)return;
   if(gen!==generation||!expanded){try{await doc.exitFullscreen?.();}catch{}return;}
   owned=true;notify();
   if(typeof win.screen?.orientation?.lock==='function'){
    try{
     await win.screen.orientation.lock('landscape');
     if(gen!==generation||!expanded){try{win.screen.orientation.unlock?.();}catch{}}
     else locked=true;
    }catch{}
   }
  }).catch(()=>{}).finally(()=>{if(pending===task)pending=null;});
  pending=task;return task;
 }
 const changed=()=>{if(owned&&doc.fullscreenElement!==target){owned=false;unlock();expanded=false;generation++;}notify();};
 doc.addEventListener('fullscreenchange',changed);
 return {enter,leave,toggle(){if(expanded)leave();else return enter();},get expanded(){return expanded;}};
}
