import { challenges,fixes } from '../content/catalog.mjs';
import { verify } from '../content/kit.mjs';
self.onmessage=({data})=>{
  const definition=[...challenges,...fixes].find(x=>x.id===data.id);
  self.postMessage(definition?verify(definition,data.project):{pass:false,message:'This exercise is unavailable.'});
};
