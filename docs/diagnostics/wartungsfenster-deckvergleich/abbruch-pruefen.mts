/** Replay a recorded technical interruption without adding a result row. */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { control,games,key,plan,snapshots } from "./plan.mts";
import { simulateAiGame } from "../../../packages/ai/src/product-simulation";
const [dir,group,pair,seed]=process.argv.slice(2);
const g=[...games,control].find(x=>x.group===group&&String(x.pair)===pair&&x.seed===seed);
assert(g,"expected an original comparison key");
const stored=JSON.parse(readFileSync(resolve(dir,`${g.group}_${g.pair}_${g.seed}.json`),"utf8"));
assert.equal(stored.key,key(g));
assert(["runtime_failure","replay_failure","integrity_failure","ai_fallback_or_timeout"].includes(stored.status));
const ss=snapshots();
const deckSnapshots={runner:ss.get(g.runner+"/"+g.runnerList),corp:ss.get(g.corp+"/"+g.corpList)};
const s=simulateAiGame({...plan.config,deckSnapshots,seed,matchId:"selfplay:"+seed});
assert.equal(s.finalStateHash,stored.finalHash);
assert.equal(s.actions,stored.actions);
assert.equal(s.terminationKind,stored.termination);
assert.equal(s.replayOk,stored.replayOk);
const token=(raw:unknown)=>typeof raw==="string"&&/^[a-zA-Z0-9_.:-]{1,160}$/.test(raw)?raw:undefined;
const failures=(s.runtimeFailures??[]).map(r=>({code:token(r.code),owner:token(r.owner),side:r.side,
 stateVersion:r.stateVersion,timingPoint:token(r.timingPoint),classified:r.classified,illegalAction:r.illegalAction??false}));
console.log(JSON.stringify({key:key(g),reproduced:true,status:stored.status,actions:s.actions,
 replayOk:s.replayOk,finalBaseGames:0,failures},null,2));
