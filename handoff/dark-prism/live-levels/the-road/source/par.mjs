// node par.mjs file.mjs : plays every version with every player, 4 at a time
import {Worker,isMainThread,parentPort,workerData} from 'worker_threads';import {fileURLToPath,pathToFileURL} from 'url';import path from 'path';
const me=fileURLToPath(import.meta.url);
if(isMainThread){const f=path.resolve(process.argv[2]),{V,P}=await import(pathToFileURL(f));const jobs=[];for(const n of Object.keys(V))for(const k of Object.keys(P))jobs.push([n,k]);const out={};let i=0;
 await Promise.all([0,1,2,3].map(()=>new Promise(res=>{const w=new Worker(me,{workerData:f});const next=()=>i<jobs.length?w.postMessage(jobs[i++]):(w.terminate(),res());w.on('message',([a,b,t])=>{out[a+b]=t;next()});w.on('error',e=>{console.log(e);res()});next()})));
 for(const n of Object.keys(V)){console.log('##',n);for(const k of Object.keys(P))console.log(k.padEnd(20),out[n+k])}
}else{const {many}=await import('./bots.mjs');const {V,P}=await import(pathToFileURL(workerData));parentPort.on('message',([n,k])=>{const [o,N]=P[k];parentPort.postMessage([n,k,many(V[n],o,N,7)])})}
