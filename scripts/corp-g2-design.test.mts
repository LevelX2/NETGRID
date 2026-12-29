import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { test } from "node:test";
import {
  externalStrata,
  developmentStarts,
  familySimilarity,
  openExternalStarts,
  sealExternalStarts,
  type FrozenSelection,
  type Origin,
  type Scopes,
} from "./corp-g2-design.mts";

const designId = "g2-8ddc872261-ice-v1";
const groups = (side: "corp" | "runner", scope: "dev" | "final", n: number) =>
  Array.from({ length:n },(_,i)=>({
    deckId:`${scope}-${side}-${i}`,family:`${scope}-${side}-${i}`,
    guideHash:"deck-analysis:abcdef12",strategyIds:[],keyCardIds:[],
    side,cards:[{cardId:100+i,quantity:45}],contentHash:`fake-content-hash-${i}`,
    nativeDeckHash:`fnv1a-a-test-${i}`,version:"1",
  }));
const synthetic: Scopes={
  development:{corp:groups("corp","dev",12), runner:groups("runner","dev",10)},
  externalNew:{corp:groups("corp","final",8), runner:groups("runner","final",8)},
};
const key="a0".repeat(32);
const secret="b1".repeat(32);
const model=Buffer.from("synthetic unit-test candidate bytes");
const checksum=createHash("sha256").update(model).digest("hex");
const testSeal = () => sealExternalStarts(synthetic,designId,key,secret);

const rows = (items: readonly Origin[], field: "corpFamily"|"runnerFamily"|"stratum"): Record<string,number> => {
 const counts:Record<string,number>={};
 for (const item of items) {
  const group=item[field]; if(group!==undefined)counts[group]=(counts[group]??0)+1;
 }
 return counts;
};
const pairKeys = (items:readonly Origin[])=>new Set(items.map(x=>x.corpFamily+"/"+x.runnerFamily));

test("finds content aliases with a multiset and strategy-aware boundary",()=>{
  const deck=(quantities: number[], keyCardIds: number[], strategyIds:string[])=>({
    cards:quantities.flatMap((quantity,i)=>quantity>0?[{cardId:i+1,quantity}]:[]),
    keyCardIds,strategyIds,
  });
  const a=deck([3,3,3,1],[1,2],["pressure"]);
  assert.equal(familySimilarity(a,deck([3,3,1,0,3],[],[])).near,true);
  assert.equal(familySimilarity(a,deck([3,3,0,0,4],[],[])).near,false);
  assert.equal(familySimilarity(a,deck([3,3,0,0,4],[1,2],["pressure"])).near,true);
  assert.equal(familySimilarity(a,deck([3,3,0,0,4],[1,2],["different"])).near,false);
});
test("pilot has independent 40/40 origins plus a separate balanced 40-origin extension",()=>{
  const a=developmentStarts(synthetic,designId).pilot;
  const b=developmentStarts(synthetic,designId).pilot;
  assert.deepEqual(a,b);
  assert.equal(a.length,120);
  assert.equal(new Set(a.map(x=>x.seed)).size,120);
  assert.equal(pairKeys(a).size,120);
  const base=a.filter(x=>!x.reservedPilot), extra=a.filter(x=>x.reservedPilot);
  assert.deepEqual([1,2].map(n=>base.filter(x=>x.alternatives===n).length),[40,40]);
  assert.deepEqual([1,2].map(n=>extra.filter(x=>x.alternatives===n).length),[20,20]);
  for (let b=1;b<=6;b++) {
    const group=a.filter(x=>x.block===b);
    assert.deepEqual(group.map(x=>x.alternatives),Array.from({length:20},(_,i)=>1+i%2));
  }
  for (const n of [1,2]) {
    const arm=base.filter(x=>x.alternatives===n);
    assert.equal(new Set(arm.map(x=>x.corpFamily)).size,12);
    assert.equal(new Set(arm.map(x=>x.runnerFamily)).size,10);
    assert.equal(arm.filter(x=>x.sampling==="seeded").length,10);
    for (const count of Object.values(rows(arm,"runnerFamily"))) assert(count>=3&&count<=5);
  }
  assert(a.every(x=>x.phase==="pilot"&&x.seed!==x.simulationRngSeed));
});
test("six whole development rounds have all pairs, stable independent side folds and 25% unsteered",()=>{
  const d=developmentStarts(synthetic,designId);
  const all=Array.from({length:6},(_,i)=>d.trainingRound(i+1,2)).flat();
  assert.equal(all.length,720);
  assert.equal(new Set([...all,...d.pilot].map(x=>x.seed)).size,840);
  for(let i=1;i<=6;i++){
    const block=all.filter(x=>x.round===i);
    assert.deepEqual(
      pairKeys(block),
      new Set(
        synthetic.development.corp.flatMap((c) =>
          synthetic.development.runner.map((r) => c.family + "/" + r.family),
        ),
      ),
    );
    assert.deepEqual(new Set(Object.values(rows(block,"corpFamily"))),new Set([10]));
    assert.deepEqual(new Set(Object.values(rows(block,"runnerFamily"))),new Set([12]));
    assert.equal(block.filter(x=>x.sampling==="seeded").length,30);
    assert.deepEqual(d.trainingRound(i,1).map(x=>x.seed),block.map(x=>x.seed));
  }
  for(const field of ["corp","runner"] as const) {
    const mapping=new Map<string,Set<number>>();
    for(const a of all){
      const family=a[`${field}Family`], fold=a[`${field}Fold`]!;
      const prev=mapping.get(family) ?? new Set<number>();
      prev.add(fold);mapping.set(family,prev);
    }
    assert([...mapping.values()].every(s=>s.size===1));
    assert.deepEqual(new Set([...mapping.values()].flatMap(x=>[...x])),new Set([0,1,2,3,4]));
  }
});
function frozen(seal:ReturnType<typeof testSeal>, starts:120|180|240=240): FrozenSelection {
  return {schema:"corp-g2-frozen-evaluation-v1", designId,
    sealSha256:seal.sealSha256, modelSha256:checksum, starts, informativeOrigins:80, corpGains:30,corpLosses:29};
}
test("independent selection rejects wrong models, wrong design, insufficient evidence and altered key",()=>{
  const seal=testSeal(), pass=frozen(seal);
  assert(!JSON.stringify(seal).includes("final-corp-"));
  assert.throws(()=>openExternalStarts(seal,{...pass,corpLosses:9},model,key),/external gate not met/);
  assert.throws(()=>openExternalStarts(seal,{...pass,informativeOrigins:39},model,key),/external gate not met/);
  assert.throws(()=>openExternalStarts(seal,{...pass,sealSha256:"2".repeat(64)},model,key),/Expected values/);
  assert.throws(()=>openExternalStarts(seal,pass,new Uint8Array([0]),key),/frozen model mismatch/);
  assert.throws(()=>openExternalStarts(seal,pass,model,"00".repeat(32)));
  assert.throws(()=>openExternalStarts({...seal,tag:"ff".repeat(16)},pass,model,key));
});
test("independent start options maintain strata, all pairs and non-overlapping seeds",()=>{
  const seal=testSeal();
  const d=developmentStarts(synthetic,designId);
  const devSeeds = new Set([...d.pilot,...Array.from({length:6},(_,i)=>d.trainingRound(i+1,1)).flat()].map(x=>x.seed));
  for (const n of [120,180,240] as const) {
    const o=openExternalStarts(seal,frozen(seal,n),model,key);
    assert.equal(o.length,n);
    assert.deepEqual(externalStrata.map(s=>rows(o,"stratum")[s]),[n/5,n/5,n/5,n*2/5]);
    assert(o.every(x=>x.alternatives===0&&!devSeeds.has(x.seed)));
    assert.equal(new Set(o.map(x=>x.seed)).size,n);
    const novel=o.filter(x=>x.stratum==="new-new");
    assert.equal(pairKeys(novel).size, Math.min(64,n*2/5));
    for(let b=1;b<=n/15;b++)
      assert.deepEqual(externalStrata.map(s=>rows(o.filter(x=>x.block===b),"stratum")[s]),[3,3,3,6]);
  }
});
