import { readDirectStackInstallReceipt, bindChoiceSource, readCompleteChoiceBindings, type CardInstanceId, type GameState } from "../../../packages/shared/src/index";
import { expect, it } from "vitest";
import {
  getLegalActions,
  applyAction,
  hashState,
  getPlayerView,
} from "../../../packages/engine/src/index";
import { apply, offer, assertReplay, paid, pick, ready, search } from "./fixture";

it("uses exactly two real program returns and spends at most two credits only on the chosen Stack install", () => {
  const f = paid();
  expect(() => pick(f.played, [f.programs[0]!, f.programs[0]!])).toThrow();
  for (const id of f.programs) expect(f.searched.runner.stack).toContain(id);
  expect(f.searched.runner.credits).toBe(3);
  expect(f.searched.runner.memoryUsed).toBe(0);
  expect(f.searched.randomCounter).toBeGreaterThan(f.played.randomCounter);
  expect(getPlayerView(f.searched, "corp").pendingChoice).toBeUndefined();
  expect(f.after.runner.rig.programs).toEqual([f.expensive]);
  expect(f.after.runner.credits).toBe(0);
  expect(f.after.runner.clicks).toBe(f.s.runner.clicks - 1);
  expect(f.after.runner.stack).not.toContain(f.expensive);
  expect(f.after.randomCounter).toBeGreaterThan(f.searched.randomCounter);
  expect(f.after.eventLog.at(-1)?.publicPayload).toMatchObject({
    runnerRecombinedReserveSpent: 2,
    runnerRecombinedReserveReturned: 0,
  });
  assertReplay(f.s, f.after);
  assertDirectReceipt(f.after,["prepare","selection","installed"]);
});

it("does not disclose or install an unaffordable selection and returns all unused credits on a cheap install", () => {
  const f = search(ready({ credits: 0 }));
  const fail = pick(f.searched, [f.expensive]);
  expect(fail.runner.stack).toContain(f.expensive);
  expect(fail.runner.rig.programs).toHaveLength(0);
  expect(fail.runner.credits).toBe(0);
  expect(
    fail.eventLog.at(-1)?.publicPayload.publicRevealDefinitionId,
  ).toBeUndefined();
  expect(fail.eventLog.at(-1)?.publicPayload).toMatchObject({
    runnerRecombinedInstalled: false,
  });
  expect(fail.randomCounter).toBeGreaterThan(f.searched.randomCounter);
  const cheap = pick(f.searched, [f.programs[1]!]);
  expect(cheap.runner.rig.programs).toContain(f.programs[1]);
  expect(cheap.runner.credits).toBe(0);
  expect(cheap.eventLog.at(-1)?.publicPayload).toMatchObject({
    runnerRecombinedReserveSpent: 1,
    runnerRecombinedReserveReturned: 1,
  });
  assertReplay(f.s, fail);
  assertReplay(f.s, cheap);
  assertDirectReceipt(fail,["prepare","selection","unavailable"]);
  assertDirectReceipt(cheap,["prepare","selection","installed"]);
});

it("reuses the canonical mandatory MU choice without making the reserve liquid", () => {
  const f = search(ready({ installed: 3, memory: 2, hosted: true }));
  const openedMu = pick(f.searched, [f.expensive]);
  expect(openedMu.pendingChoice?.source).toContain(
    "runner.program_install_memory",
  );
  expect(openedMu.runner.credits).toBe(3);
  reject(openedMu,c=>{c.pendingChoice!.directStackInstallSelection!.fullPrice++;},[`card_${f.programs[2]}`]);
  reject(openedMu,c=>{c.pendingChoice!.options[0]!.value=f.expensive;},[`card_${f.programs[2]}`]);
  const after = pick(openedMu, [f.programs[2]!]);
  expect(after.runner.rig.programs.slice().sort()).toEqual(
    [f.host, f.expensive].sort(),
  );
  expect(after.runner.heap).toContain(f.programs[2]);
  expect(after.runner.credits).toBe(0);
  assertReplay(f.s, after);
  assertDirectReceipt(after,["prepare","selection","memory","installed"]);
});

it("offers no event with fewer than two eligible own programs", () => {
  const f = ready({ installed: 1 });
  expect(
    getLegalActions(f.s, "runner").some((a) => a.source === f.source),
  ).toBe(false);
});

function assertDirectReceipt(state:GameState,phases:string[]) {
  const events=state.eventLog.filter(e=>e.publicPayload.directStackInstallPhase!==undefined);
  expect(events.map(e=>e.publicPayload.directStackInstallPhase)).toEqual(phases);
  for(const event of events){
    const part=event.publicPayload.chronicleParts?.find(p=>p.receipt.kind==="directStackInstall");
    expect(part).toBeDefined();
    expect(readDirectStackInstallReceipt(event,part!),JSON.stringify(event.publicPayload)).toBeDefined();
  }
}

it("binds the actual Heap-play grant through both deinstallations and the common direct install owner",()=>{
  const readyHeap=ready({heapGrant:true});
  const offer=getLegalActions(readyHeap.s,"runner").find(a=>a.type==="play_event"&&a.source===readyHeap.source)!;
  expect(offer.payload).toMatchObject({runnerHeapTopPlayGrantSourceId:readyHeap.grant,runnerHeapTopPlayGrantDefinitionId:1300});
  const f=search(readyHeap);
  expect(f.played.specialZones?.removedFromGame).toContain(f.source);
  expect(f.played.pendingChoice?.directStackInstallOrigin).toMatchObject({sourceDisposition:"played_grant",heapPlayGrantSourceId:f.grant});
  for(const s of [f.played,f.searched])for(const side of ["runner","corp"] as const){const view=JSON.stringify(getPlayerView(s,side));for(const field of ["directStackInstallOrigin","directStackInstallSelection","directStackInstallChronicle"])expect(view).not.toContain(`"${field}"`);}

  for(const s of [f.played,f.searched]){
    const ids=s===f.played?f.programs.slice(0,2):[f.expensive];
    reject(s,c=>{delete c.pendingChoice!.directStackInstallOrigin!.heapPlayGrantDefinitionId;},ids.map(id=>`card_${id}`));
    reject(s,c=>{c.cardInstances[f.source]!.playedFromHeapTurnSerial=0;},ids.map(id=>`card_${id}`));
    reject(s,c=>{c.pendingChoice!.directStackInstallOrigin!.heapPlayGrantSourceId=f.source;},ids.map(id=>`card_${id}`));
    reject(s,c=>{c.pendingChoice!.stateVersion--;},ids.map(id=>`card_${id}`));
  }
  const after=pick(f.searched,[f.expensive]);
  expect(after.runner.rig.programs).toContain(f.expensive);expect(after.runner.credits).toBe(0);
  assertReplay(f.s,after);assertDirectReceipt(after,["prepare","selection","installed"]);
});

it.each([{targetProgram:138,publicIce:false},{targetProgram:138,publicIce:true},{targetProgram:150,publicIce:false}])("keeps the selected program private until a real target choice is installed: $targetProgram visible ICE=$publicIce",({targetProgram,publicIce})=>{
  const f=search(ready({credits:20,targetProgram,publicIce}));
  const pending=pick(f.searched,[f.expensive]);
  expect(pending.pendingChoice?.kind).toBe("select_option");
  expect(pending.eventLog.at(-1)?.publicPayload.publicRevealDefinitionId).toBeUndefined();
  const original=pending.eventLog.at(-1)!;const corrupt={...original,publicPayload:{...original.publicPayload,selectedTargetServerId:"rd"}};
  const claim=corrupt.publicPayload.chronicleParts?.find(p=>p.receipt.kind==="directStackInstall")!;
  expect(readDirectStackInstallReceipt(corrupt,claim)).toBeUndefined();
  const option=pending.pendingChoice!.options.find(o=>targetProgram===138?o.installIceId===f.ice:o.metadata?.delayedInstallSubtype==="sentry")!;
  expect(option).toBeDefined();
  reject(pending,c=>{c.pendingChoice!.directStackInstallSelection!.fullPrice++;},[option.id]);
  reject(pending,c=>{const o=c.pendingChoice!.options.find(x=>x.id===option.id)!;o.metadata={...o.metadata,targetDefinitionId:226};},[option.id],"search_program_install_target_missing");
  const after=apply(pending,offer(pending,"runner",a=>a.type==="resolve_choice"),{choiceId:pending.pendingChoice!.choiceId,selectedOptionIds:[option.id]});
  expect(after.runner.rig.programs).toContain(f.expensive);
  const receipt=after.eventLog.at(-1)?.publicPayload.chronicleParts?.find(p=>p.receipt.kind==="directStackInstall")?.receipt;
  expect(receipt).toMatchObject({kind:"directStackInstall",phase:"installed",definitionId:targetProgram,target:targetProgram===138?{kind:"ice",serverId:"rd",position:1,...(publicIce&&{definitionId:589})}:{kind:"subtype",subtype:"sentry"}});
  if(targetProgram===138){expect(JSON.stringify(receipt)).not.toContain(String(f.ice));if(!publicIce)expect(receipt?.kind==="directStackInstall"&&receipt.phase==="installed"&&receipt.target?.kind==="ice"?receipt.target.definitionId:undefined).toBeUndefined();}
  assertReplay(f.s,after);assertDirectReceipt(after,["prepare","selection","target","installed"]);
});
function reject(s:GameState,mutate:(x:GameState)=>void,optionIds:string[],reason?:string){
    const action=getLegalActions(s,"runner").find(a=>a.type==="resolve_choice")!;
    const candidate=structuredClone(s);mutate(candidate);const before=structuredClone(candidate);
    const result=applyAction(candidate,{matchId:candidate.matchId,side:"runner",actionId:action.actionId,clientKnownStateVersion:candidate.stateVersion,selectedChoices:{choiceId:candidate.pendingChoice!.choiceId,selectedOptionIds:optionIds}});
    expect(result.ok).toBe(false);if(!result.ok){if(reason)expect(result.error.message).toBe(reason);else expect(result.error.message).toMatch(/direct_stack_install/);}
    expect(candidate).toEqual(before);expect(result.state).toEqual(before);expect(hashState(result.state)).toBe(hashState(before));
    for(const side of ["runner","corp"] as const)expect(getPlayerView(result.state,side)).toEqual(getPlayerView(before,side));
}

it("unselected and unaffordable concealed program twins do not disclose the selected identity",()=>{
  const seed=ready({credits:0});
  const twin={...seed,s:structuredClone(seed.s)};
  twin.s.cardInstances[twin.expensive]!.definitionId=150;
  twin.s.cardInstances[twin.other]!.definitionId=138;
  const a=search(seed),b=search(twin);
  const x=pick(a.searched,[a.expensive]),y=pick(b.searched,[b.expensive]);
  for(const side of ["runner","corp"] as const){
    const events=(state:GameState)=>getPlayerView(state,side).publicEvents.filter(e=>e.stateVersionAfter>seed.s.stateVersion);
    expect(events(x)).toEqual(events(y));
  }
  assertReplay(a.s,x);assertReplay(b.s,y);
});


function forgedFree(s:GameState,sourceId:CardInstanceId,sourceVersion:number) {
  const c=s.pendingChoice!;
  const free=bindChoiceSource("p3_38.search_stack_install",{sourceCardId:sourceId,sourceDefinitionId:1068,filter:"program",installCost:"free",shuffle:"shuffle",stateVersion:sourceVersion});
  const memory=readCompleteChoiceBindings(c.source,"runner.program_install_memory");
  c.source=memory?bindChoiceSource("runner.program_install_memory",{...memory,originalChoiceSource:free}):free;
  delete c.directStackInstallOrigin;delete c.directStackInstallChronicle;delete c.directStackInstallSelection;
}
it("requires actual paid source even when all provenance is removed and selection, memory or target source recoded free",()=>{
  const basic=search(ready()),mf=search(ready({installed:3,memory:2,hosted:true})),tf=search(ready({credits:20,targetProgram:138,publicIce:false}));
  const memory=pick(mf.searched,[mf.expensive]),target=pick(tf.searched,[tf.expensive]);
  expect(memory.pendingChoice?.source).toContain("runner.program_install_memory");expect(target.pendingChoice?.kind).toBe("select_option");
  const targetId=target.pendingChoice!.options.find(o=>o.installIceId===tf.ice)!.id;
  for (const [s,id,ids,version] of [[basic.searched,basic.source,[`card_${basic.expensive}`],basic.searched.stateVersion],[memory,mf.source,[`card_${mf.programs[2]}`],memory.stateVersion-1],[target,tf.source,[targetId],target.stateVersion]] as const) {
    const offer=getLegalActions(s,"runner").find(a=>a.type==="resolve_choice")!;
    const input={matchId:s.matchId,side:"runner" as const,actionId:offer.actionId,clientKnownStateVersion:s.stateVersion,selectedChoices:{choiceId:s.pendingChoice!.choiceId,selectedOptionIds:[...ids]}};
    const positive=applyAction(s,input);expect(positive.ok).toBe(true);
    const changed=structuredClone(s);forgedFree(changed,id,version);expect(getLegalActions(changed,"runner").some(a=>a.actionId===offer.actionId)).toBe(true);
    const before=structuredClone(changed),bad=applyAction(changed,input);expect(bad.ok).toBe(false);
    if(!bad.ok){expect(bad.error.code).toBe("ERR_INVALID_TARGET");expect(bad.error.message).toMatch(/direct_stack_install/);}
    expect(changed).toEqual(before);expect(bad.state).toEqual(before);expect(hashState(bad.state)).toBe(hashState(before));
    for(const side of ["runner","corp"] as const)expect(getPlayerView(bad.state,side)).toEqual(getPlayerView(before,side));
  }
});
it("canonicalizes only valid redundant direct-stack cursor; no cursor is still not executable",()=>{
  const f=search(ready({installed:3,memory:2,hosted:true})),memory=pick(f.searched,[f.expensive]);
  const t=search(ready({credits:20,targetProgram:138,publicIce:false})),target=pick(t.searched,[t.expensive]);
  const targetId=target.pendingChoice!.options.find(o=>o.installIceId===t.ice)!.id;
  for(const [s,ids] of [[f.played,f.programs.slice(0,2).map(id=>`card_${id}`)],[f.searched,[`card_${f.expensive}`]],[memory,[`card_${f.programs[2]}`]],[target,[targetId]]] as const){
    const canonical=structuredClone(s);delete canonical.pendingChoice!.directStackInstallChronicle;expect(hashState(s)).toBe(hashState(canonical));
    const contradictory=structuredClone(s);contradictory.pendingChoice!.directStackInstallChronicle!.step++;expect(hashState(contradictory)).not.toBe(hashState(s));
    const extra=structuredClone(s);Object.assign(extra.pendingChoice!.directStackInstallChronicle!,{unexpected:"not-redundant"});expect(hashState(extra)).not.toBe(hashState(s));
    const origin=structuredClone(s);origin.pendingChoice!.directStackInstallOrigin!.sourceDefinitionId=271;expect(hashState(origin)).not.toBe(hashState(s));
    reject(s,c=>{delete c.pendingChoice!.directStackInstallChronicle;},[...ids],"direct_stack_install_origin_invalid");
    reject(s,c=>{Object.assign(c.pendingChoice!.directStackInstallChronicle!,{unexpected:"not-redundant"});},[...ids],"direct_stack_install_origin_invalid");
  }
  reject(f.searched,c=>{c.pendingChoice!.source+= ":extra";},[`card_${f.expensive}`],"direct_stack_install_origin_invalid");
});
