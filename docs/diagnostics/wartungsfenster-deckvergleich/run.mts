import assert from "node:assert/strict";
import { mkdirSync,readFileSync,writeFileSync,existsSync,renameSync } from "node:fs";
import { spawn,execFileSync } from "node:child_process";
import { resolve,join } from "node:path";
import { fileURLToPath } from "node:url";
import { performance } from "node:perf_hooks";
import { control,games,inputs,key,plan,product,sha,snapshots } from "./plan.mts";
const timeoutMs=900000;
const own=fileURLToPath(import.meta.url);
const fileIdentity=Object.fromEntries(["plan.mts","observe.mts","run.mts"].map(n=>[n,sha(readFileSync(new URL(n,import.meta.url)))]));
const identity=sha(JSON.stringify({product,inputs,config:plan.config,fileIdentity,node:process.version,timeoutMs}));
const [mode,dir,encoded]=process.argv.slice(2);
const pilot=["B","C","D","X","Y","HB","HC"].map(g=>g==="B"||g==="C"?games.find(x=>x.group===g&&x.pair===1&&x.seed==="fluss-1812-1-7"):games.find(x=>x.group===g));
function put(path:string,value:any){
 const tmp=path+"."+process.pid+".tmp";writeFileSync(tmp,JSON.stringify(value)+"\n",{flag:"wx",mode:0o600});renameSync(tmp,path);
}
const all=[...games,control];
const artifact=(x:any,kind="")=>resolve(dir,x.group+"_"+x.pair+"_"+x.seed+kind+".json");
function bind(x:any){
 const known=all.find(g=>key(g)===key(x));
 assert(known);return known;
}
function read(x:any){
 const f=artifact(x);if(!existsSync(f))return null;
 const v=JSON.parse(readFileSync(f,"utf8"));assert.equal(v.identity,identity);assert.equal(v.key,key(x));return v;
}
async function compute(x:any,observed=true){
 const {simulateAiGame}=await import("../../../packages/ai/src/product-simulation");
 const {observer}=await import("./observe.mts");
 const ss=snapshots(); const deckSnapshots={runner:ss.get(x.runner+"/"+x.runnerList),corp:ss.get(x.corp+"/"+x.corpList)};
 const o=observer();
 const start=performance.now();
 const s=simulateAiGame({...plan.config,deckSnapshots,seed:x.seed,matchId:"selfplay:"+x.seed,
  ...(observed?{diagnosticAppliedActionCapture:o.capture}:{})});
 const status=s.terminationKind==="action_limit"?"action_limit":
  s.terminationKind!=="game_result"?"runtime_failure":
  !s.replayOk?"replay_failure":s.errors.length||s.metrics.illegalActions||s.metrics.runtimeFailures?"integrity_failure":
  s.actionSequence.some(y=>y.fallbackUsed||y.timeoutUsed)||s.metrics.fallbackRate||s.metrics.timeoutRate?"ai_fallback_or_timeout":"valid";
 const firstFailure=s.runtimeFailures?.[0];
 return {identity,key:key(x),status,actions:s.actions,winner:status==="valid"?s.winner:null,
  endReason:s.gameEndReason??null,replayOk:s.replayOk,points:s.finalAgendaPoints,finalHash:s.finalStateHash,
  termination:s.terminationKind,engineErrors:s.errors.length,replayErrors:s.replayErrors.length,
  fallback:s.actionSequence.filter(y=>y.fallbackUsed).length,timeout:s.actionSequence.filter(y=>y.timeoutUsed).length,
  lastStep:firstFailure? s.actions:null,sec:(performance.now()-start)/1000,rssMiB:process.resourceUsage().maxRSS/1024,
  ...(observed?o.finish():{})};
}
if(mode==="worker"||mode==="unobserved"){
 const x=bind(JSON.parse(encoded));
 const v=await compute(x,mode==="worker");
 put(artifact(x,mode==="worker"?"":"_unobserved"),v);
} else {
 assert(dir, "run.mts validate|pilot|run|status PRIVATE_DIR");
 const s=snapshots();
 if(mode==="validate"){
  console.log(JSON.stringify({product,inputs,identity,decks:[...s].map(([key,v])=>({key,hash:v.deckHash})),games:games.length}));
 } else if(mode==="status"){
  console.log(JSON.stringify(Object.fromEntries([...new Set(all.map(x=>x.group))].map(g=>[g,all.filter(x=>x.group===g).reduce((a,x)=>{const k=read(x)?.status??"pending";a[k]=(a[k]??0)+1;return a;},{} as Record<string,number>)]))));
 } else {
  assert(mode==="pilot"||mode==="run");
  const git=(...args:string[])=>execFileSync("git",args,{encoding:"utf8"}).trim();
  git("merge-base","--is-ancestor",product,"HEAD");
  assert.equal(git("diff","--name-only",product,"HEAD","--","packages","apps","data","scripts","package.json","pnpm-lock.yaml"),"");
  assert.equal(git("diff","--name-only","HEAD","--","packages","apps","data","scripts","package.json","pnpm-lock.yaml"),"");
  mkdirSync(dir,{recursive:true,mode:0o700});
  const lock=join(dir,"identity.json");
  if(existsSync(lock)) assert.equal(JSON.parse(readFileSync(lock,"utf8")).identity,identity);
  else put(lock,{identity,product,inputs,fileIdentity,config:plan.config,timeoutMs,node:process.version,head:git("rev-parse","HEAD")});
  if(mode==="run")assert(existsSync(join(dir,"observer-check.json")),"observer check missing; run pilot");
  async function launch(x:any,unobserved=false){
   if(!unobserved&&read(x))return;
   const start=performance.now();
   const path=artifact(x,unobserved?"_unobserved":"");
   const child=spawn(process.execPath,["--import","tsx",own,unobserved?"unobserved":"worker",dir,JSON.stringify(x)],{stdio:["ignore","ignore","pipe"]});
   let diagnostics="";
   child.stderr?.on("data",b=>{diagnostics=(diagnostics+b).slice(-20000);});
   let limited=false;
   const timeout=setTimeout(()=>{limited=true;child.kill("SIGKILL");},timeoutMs);
   const exit=await new Promise<{code:number|null,signal:string|null}>(resolve=>child.once("close",(code,signal)=>resolve({code,signal})));
   clearTimeout(timeout);
   if(!existsSync(path)){
    writeFileSync(path+".stderr",diagnostics,{mode:0o600});
    put(path,{identity,key:key(x),status:limited?"timeout":"worker_error",sec:(performance.now()-start)/1000,...exit});
   }
   const v=JSON.parse(readFileSync(path,"utf8"));
   console.log(JSON.stringify({key:key(x),check:unobserved,status:v.status,actions:v.actions,sec:v.sec}));
  }
  if(mode==="pilot"){
   await Promise.all([launch(pilot[0]),launch(pilot[0],true)]);
   const a=read(pilot[0]), b=JSON.parse(readFileSync(artifact(pilot[0],"_unobserved"),"utf8"));
   for(const k of ["status","actions","winner","finalHash","replayOk"]) assert.equal(a[k],b[k],k);
   assert.equal(a.status,"valid");
   put(join(dir,"observer-check.json"),{key:key(pilot[0]),identity,finalHash:a.finalHash,actions:a.actions,status:a.status});
  }
  const parallel=Number(process.env.MW46_WORKERS??"3");
  assert(Number.isInteger(parallel)&&parallel>=1&&parallel<=6);
  for(const block of (mode==="pilot"?[[...pilot.slice(1),control]]:
   [games.filter(x=>x.group==="B"||x.group==="C").sort((a,b)=>a.pair-b.pair||a.seed.localeCompare(b.seed)||a.group.localeCompare(b.group)),
    games.filter(x=>x.group==="D"),games.filter(x=>x.group==="X"||x.group==="Y"),games.filter(x=>x.group==="HB"||x.group==="HC"),[control]])){
   let i=0;
   await Promise.all(Array.from({length:parallel},async()=>{while(i<block.length)await launch(block[i++]);}));
  }
 }
}
