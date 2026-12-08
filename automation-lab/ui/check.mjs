import { verifyAsync } from '../content/kit.mjs';
export function checkProject(definition,project,signal){
  if(window.ArcadeWindowsChild||typeof Worker==='undefined')return verifyAsync(definition,project,{signal});
  return new Promise(resolve=>{
    let worker;
    try{worker=new Worker(new URL('./check-worker.mjs',import.meta.url),{type:'module'});}
    catch{return resolve(verifyAsync(definition,project,{signal}));}
    const timer=setTimeout(()=>finish({pass:false,message:'This check took too long. Look at scripts that repeat and try again.'}),15000);
    const cancel=()=>finish({pass:false,message:'Check cancelled.'});
    function finish(result){clearTimeout(timer);signal.removeEventListener('abort',cancel);worker.terminate();resolve(result);}
    signal.addEventListener('abort',cancel,{once:true});
    worker.onmessage=({data})=>finish(data);
    worker.onerror=()=>{clearTimeout(timer);signal.removeEventListener('abort',cancel);worker.terminate();resolve(verifyAsync(definition,project,{signal}));};
    if(signal.aborted)cancel();else worker.postMessage({id:definition.id,project});
  });
}
