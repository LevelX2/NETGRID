import {describe,it,expect} from "vitest";
import {getLegalActions,getPlayerView} from "../../index";
import {fixture,install,putInHeap,submit,runnerDeck} from "../../../../../tests/cards/acquisition-removal/fixture";
import {CHRONICLE_START_SLOTS,readDirectStackInstallReceipt} from "@netgrid/shared";

import {applyAction,hashState,replayEvents} from "../../index";
import {vi} from "vitest";
import type {GameState,PublicGameEvent,DirectHeapInstallReceipt,LegalAction} from "@netgrid/shared";
import {readDirectStackInstallIndependentFacts,projectChronicleSequences,readPublicChroniclePart,stripDirectStackInstallPrimary} from "@netgrid/shared";
import {directHeapInstallFixture,directHeapHostTargetPosition,directHeapSubtypePaymentPosition,directHeapRequiredRunFixture,heapActivationOffers,heapActivationApply,heapOfferMatches} from "../../test-fixtures/direct-heap-install-fixtures";
import * as installPrice from "../../game/payment/runner-install-cost";
import {projectLegalActionForQuote} from "../../game/action-quote-projection";
describe("atomic public Heap to Rig direct installation",()=>{
  it("binds the actual paid activation and installation as a completed step zero",()=>{
    const f=install(fixture(),662),target=putInHeap(f.state,223);
    const action=getLegalActions(f.state,"runner").find(a=>a.type==="activated_card_ability"&&a.source===f.id&&a.payload?.targetCardId===target)!;
    expect(action).toBeDefined();
    const result=submit(f.state,action);
    if(!result.ok)throw Error(result.error.message);
    for(const side of ["runner","corp"] as const){
      const e=getPlayerView(result.state,side).publicEvents.at(-1)!;
      const part=e.publicPayload.chronicleParts?.find(p=>p.receipt.kind==="directStackInstall");
      expect(part).toMatchObject({startId:CHRONICLE_START_SLOTS.directStackInstall,step:0,status:"completed",owner:"runner",sourceDefinitionId:662});
      expect(readDirectStackInstallReceipt(e,part!)).toMatchObject({kind:"directStackInstall",phase:"installed",installCost:"heap_discount",definitionId:223,paidClicks:1,paidCredits:0,creditsPaid:5,sourceRemoved:true,sourceDefinitionId:662});
    }
  });
});

function last(state:GameState,side:"runner"|"corp"="corp"){return getPlayerView(state,side).publicEvents.at(-1)!;}
function part(event:PublicGameEvent){return event.publicPayload.chronicleParts!.find(p=>p.receipt.kind==="directStackInstall")!;}
function receipt(state:GameState,expected:Omit<DirectHeapInstallReceipt,"kind"|"installCost"|"phase"|"paidCredits"|"paidClicks"|"sourceRemoved">){
  const wanted={kind:"directStackInstall",installCost:"heap_discount",phase:"installed",paidCredits:0,paidClicks:1,sourceRemoved:true,sourceDefinitionId:662,...expected};
  for(const side of ["runner","corp"] as const){
    const e=last(state,side),p=e.publicPayload,primary=part(e);
    expect(primary).toMatchObject({step:0,startId:CHRONICLE_START_SLOTS.directStackInstall,status:"completed",owner:"runner",originStateVersion:state.stateVersion});
    expect(readDirectStackInstallReceipt(e,primary)).toEqual(wanted);
    const independent=readDirectStackInstallIndependentFacts(e);
    expect(independent).toMatchObject({sourceDefinitionId:662,sourceRemoved:true,paidCredits:0,paidClicks:1,installCredits:expected.creditsPaid,installationPayment:expected.payment,
      movement:{definitionId:expected.definitionId,...(expected.target&&{target:expected.target}),...(expected.host&&{host:expected.host})}});
    expect(independent.actionUse).toEqual({clicks:1,start:p.turnActionOrdinalStart,end:p.turnActionOrdinalEnd});
    expect(p.installedProgramDefinitionId).toBe(expected.definitionId);
    expect(p.installedCardDefinitionId).toBe(expected.definitionId);
    expect(p.installedFromZone).toBe("runner_heap");
    expect(p.specialZone).toBe("removed_from_game");
    expect(p.specialZoneVisibility).toBe("public");
  }
}
function replayExact(before:GameState,after:GameState){
  const replay=replayEvents(before,after.eventLog.slice(before.eventLog.length));
  expect(replay.ok).toBe(true);
  expect(hashState(replay.state)).toBe(hashState(after));
  const history=after.eventLog.slice(before.eventLog.length-1);
  expect(replay.state.eventLog).toEqual(history);
  for(const side of ["runner","corp"] as const){
    const real=getPlayerView(after,side);
    expect(getPlayerView(replay.state,side)).toEqual({...real,publicEvents:real.publicEvents.filter(e=>history.some(h=>h.eventId===e.eventId))});
  }
}
function rejectUnchanged(state:GameState,action:LegalAction,version=state.stateVersion,side:"runner"|"corp"="runner"){
  const before=structuredClone(state),hash=hashState(state);
  const views=(["runner","corp"] as const).map(s=>getPlayerView(state,s));
  const result=applyAction(state,{matchId:state.matchId,side,actionId:action.actionId,clientKnownStateVersion:version});
  expect(result.ok).toBe(false);
  expect(state).toEqual(before);expect(result.state).toEqual(before);
  expect(hashState(state)).toBe(hash);expect(hashState(result.state)).toBe(hash);
  for(const [i,s] of (["runner","corp"] as const).entries()){
    expect(getPlayerView(state,s)).toEqual(views[i]);expect(getPlayerView(result.state,s)).toEqual(views[i]);
  }
}
const pool=(normal:number)=>({normal,hosted:0,recurring:0,temporary:0,sourceDefinitionIds:[]});
describe("native direct Heap install variants",()=>{
  it("two distinct physical activations: actual paid and zero, preserved independent effect, JSON/replay",()=>{
    const f=directHeapInstallFixture();
    expect(f.source).not.toBe(f.source2);expect(f.target2).not.toBe(f.source2);
    expect(f.before.runner.credits-f.after.runner.credits).toBe(5);
    expect(f.after.runner.credits-f.completed.runner.credits).toBe(0);
    expect(f.before.runner.clicks-f.completed.runner.clicks).toBe(2);
    expect(f.completed.specialZones?.removedFromGame).toEqual(expect.arrayContaining([f.source,f.source2]));
    expect(f.completed.runner.rig.programs).toEqual(expect.arrayContaining([f.target,f.target2]));
    expect(f.completed.runner.heap).toContain(f.hidden);
    expect(f.completed.randomCounter).toBe(f.before.randomCounter);
    expect(f.completed.randomDrawRecords).toEqual(f.before.randomDrawRecords);
    expect(f.completed.pendingChoice).toBeUndefined();
    receipt(f.after,{definitionId:223,creditsPaid:5,payment:pool(5),target:null,host:null});
    receipt(f.completed,{definitionId:662,creditsPaid:0,payment:pool(0),target:null,host:null});
    expect(last(f.after).publicPayload.resolvedEffects).toEqual([expect.objectContaining({kind:"add_hosted_credits",sourceDefinitionId:223,amount:3})]);
    const events=[last(f.after),last(f.completed)];
    expect(projectChronicleSequences(events).sequences.map(s=>s.steps.map(x=>x.part.originStateVersion))).toEqual([[f.after.stateVersion],[f.completed.stateVersion]]);
    for(const state of [f.after,f.completed]){
      const e=last(state);
      for(const id of [f.source,f.source2,f.target,f.target2,f.hidden])expect(JSON.stringify(e)).not.toContain(id);
    }
    const json=JSON.parse(JSON.stringify(f.before));
    expect(hashState(heapActivationApply(json,f.a))).toBe(hashState(f.after));
    replayExact(f.before,f.completed);
  });
  it("real hosted source and both daemon host positions × public and concealed ICE selection",()=>{
    const f=directHeapHostTargetPosition(),offers=heapActivationOffers(f.before,f.source,f.target);
    expect(offers).toHaveLength(4);
    for(const host of [f.host,f.host2])for(const ice of [f.ice,f.hiddenIce]){
      const action=offers.find(a=>heapOfferMatches(a,{host,ice}))!;
      expect(action).toBeDefined();
      const after=heapActivationApply(f.before,action);
      expect(after.cardInstances[f.source]!.hostedOn).toBeUndefined();
      expect(after.cardInstances[f.target]!.hostedOn).toBe(host);
      expect(after.cardInstances[f.target]!.selectedCardId).toBe(ice);
      expect(after.runner.memoryUsed).toBe(f.before.runner.memoryUsed);
      expect(f.before.runner.credits-after.runner.credits).toBe(7);
      receipt(after,{definitionId:138,creditsPaid:7,payment:pool(7),host:{definitionId:245,zone:"programs",position:host===f.host?1:2},
        target:ice===f.ice?{kind:"ice",serverId:"rd",position:1,definitionId:465}:{kind:"ice",serverId:"hq",position:1}});
      if(ice===f.hiddenIce){
        const e=last(after);expect(e.publicPayload.selectedTargetDefinitionId).toBeUndefined();
        expect(JSON.stringify(part(e))).not.toContain(f.hiddenIce);
      }
      replayExact(f.before,after);
    }
  });
  it("actual subtype × host/rig × all card-credit allocations remain selectable",()=>{
    const f=directHeapSubtypePaymentPosition(),offers=heapActivationOffers(f.before,f.source,f.target);
    expect(offers).toHaveLength(18);
    for(const subtype of ["code_gate","sentry","wall"])for(const hosted of [false,true])for(const payment of [0,1,2]){
      const action=offers.find(a=>heapOfferMatches(a,{subtype,payment})&&(String(a.payload?.heapInstallActionId).split(".").includes(f.host)===hosted))!;
      expect(action).toBeDefined();
      const after=heapActivationApply(f.before,action);
      expect(after.cardInstances[f.target]!.selectedSubtype).toBe(subtype);
      expect(after.cardInstances[f.target]!.hostedOn).toBe(hosted?f.host:undefined);
      expect(f.before.runner.credits-after.runner.credits).toBe(8-payment);
      expect((f.before.cardInstances[f.payer]!.counters?.bit??0)-(after.cardInstances[f.payer]!.counters?.bit??0)).toBe(payment);
      receipt(after,{definitionId:150,creditsPaid:8,payment:{normal:8-payment,hosted:payment,recurring:0,temporary:0,sourceDefinitionIds:payment?[287]:[]},
        target:{kind:"subtype",subtype},host:hosted?{definitionId:245,zone:"programs",position:1}:null});
      replayExact(f.before,after);
    }
  });
  it("actual hardware Daemon placement and zero-paid installation despite independent pool gain",()=>{
    const host=install(fixture("runner",{...runnerDeck,cards:[...runnerDeck.cards,{id:197,quantity:3},{id:150,quantity:3}]}),197),source=install(host.state,662);
    const target=putInHeap(source.state,150);source.state.runner.clicks=4;
    const a=heapActivationOffers(source.state,source.id,target).find(x=>heapOfferMatches(x,{host:host.id,subtype:"wall"}))!;
    expect(a).toBeDefined();
    const after=heapActivationApply(source.state,a);
    expect(after.cardInstances[target]!.hostedOn).toBe(host.id);
    receipt(after,{definitionId:150,creditsPaid:8,payment:pool(8),target:{kind:"subtype",subtype:"wall"},host:{definitionId:197,zone:"hardware",position:1}});
    replayExact(source.state,after);
    const g=install(fixture("runner",{...runnerDeck,cards:[...runnerDeck.cards,{id:1182,quantity:3}]}),662),gain=putInHeap(g.state,1182);
    g.state.runner.clicks=4;
    const gained=heapActivationApply(g.state,heapActivationOffers(g.state,g.id,gain)[0]!);
    expect(gained.runner.credits-g.state.runner.credits).toBe(1);
    expect(last(gained).publicPayload.resolvedEffects).toEqual([expect.objectContaining({kind:"gain_credits",sourceDefinitionId:1182,amount:1})]);
    receipt(gained,{definitionId:1182,creditsPaid:0,payment:pool(0),target:null,host:null});
    replayExact(g.state,gained);
  });
  it("native stale source/zone/face-up/version/affordability/side reject with complete unchanged state and projections",()=>{
    const f=directHeapInstallFixture();
    const hidden=structuredClone(f.before);hidden.cardInstances[f.target]!.faceup=false;
    rejectUnchanged(hidden,f.a);
    const source=structuredClone(f.before);source.cardInstances[f.source]!.faceup=false;source.cardInstances[f.source]!.rezzed=false;
    rejectUnchanged(source,f.a);
    const moved=structuredClone(f.before);moved.runner.heap=moved.runner.heap.filter(id=>id!==f.target);moved.runner.grip.push(f.target);
    moved.cardInstances[f.target]!.zone={side:"runner",zone:"grip"};
    rejectUnchanged(moved,f.a);
    const poor=structuredClone(f.before);poor.runner.credits=0;
    rejectUnchanged(poor,f.a);
    rejectUnchanged(f.after,f.a,f.before.stateVersion);
    rejectUnchanged(f.after,f.a);
    rejectUnchanged(f.before,f.a,f.before.stateVersion,"corp");
    const h=directHeapHostTargetPosition(),a=heapActivationOffers(h.before,h.source,h.target).find(x=>heapOfferMatches(x,{host:h.host2,ice:h.ice}))!;
    const noHost=structuredClone(h.before);
    noHost.runner.rig.programs=noHost.runner.rig.programs.filter(id=>id!==h.host2);
    noHost.runner.heap.push(h.host2);noHost.runner.memoryUsed--;
    noHost.cardInstances[h.host2]!.zone={side:"runner",zone:"heap"};
    rejectUnchanged(noHost,a);
    const noMemory=structuredClone(f.before);
    noMemory.cardInstances[f.hidden]!.faceup=true;noMemory.cardInstances[f.hidden]!.rezzed=true;
    noMemory.runner.memoryLimit=noMemory.runner.memoryUsed;
    expect(heapActivationOffers(noMemory,f.source,f.hidden)).toEqual([]);
    const p=directHeapSubtypePaymentPosition();
    const cardPay=heapActivationOffers(p.before,p.source,p.target).find(x=>heapOfferMatches(x,{subtype:"wall",payment:2}))!;
    const noCardPay=structuredClone(p.before);delete noCardPay.cardInstances[p.payer]!.counters;
    rejectUnchanged(noCardPay,cardPay);
  });
  it("controlled stale quoted price reaches the real resolver, not a synthetic PlayerAction price field",()=>{
    const f=directHeapInstallFixture(),before=structuredClone(f.before),hash=hashState(f.before),old=installPrice.runnerInstallCreditCost;
    const spy=vi.spyOn(installPrice,"runnerInstallCreditCost").mockImplementation((state,id,def)=>old(state,id,def)+(id===f.target?1:0));
    try{
      const changed=heapActivationOffers(f.before,f.source,f.target)[0]!;
      expect(changed.payload?.installCostPaid).toBe(6);
      expect(f.a.payload?.installCostPaid).toBe(5);
      expect(()=>projectLegalActionForQuote(f.before,f.a)).toThrow("heap_install_target_drift");
      expect(f.before).toEqual(before);expect(hashState(f.before)).toBe(hash);
    }finally{spy.mockRestore();}
  });
  it("actual mandatory OnInstall Run remains independent from atom, normal install contract unchanged",()=>{
    const f=directHeapRequiredRunFixture();
    receipt(f.after,{definitionId:1178,creditsPaid:0,payment:pool(0),target:null,host:null});
    expect(f.after.runnerTurnFlags?.requiredInstallRuns).toEqual([{sourceCardId:f.target,sourceDefinitionId:1178}]);
    expect(last(f.after).publicPayload.resolvedEffects).toEqual([expect.objectContaining({kind:"required_install_run_pending",sourceDefinitionId:1178})]);
    const next=getLegalActions(f.after,"runner").filter(a=>a.type==="start_run"&&a.payload?.requiredInstallRun==="start");
    expect(next.length).toBeGreaterThan(0);
    const resolved=heapActivationApply(f.after,next[0]!);
    expect(resolved.run).toBeDefined();
    expect(resolved.runner.clicks).toBe(f.after.runner.clicks);
    expect(resolved.runnerTurnFlags?.requiredInstallRuns).toBeUndefined();
    replayExact(f.before,resolved);
    const ordinary=install(fixture("runner",{...runnerDeck,cards:[...runnerDeck.cards,{id:1178,quantity:3}]}),1178);
    expect(ordinary.state.runnerTurnFlags?.requiredInstallRuns).toEqual([{sourceCardId:ordinary.id,sourceDefinitionId:1178}]);
    expect(last(ordinary.state).publicPayload.chronicleParts?.some(p=>p.receipt.kind==="directStackInstall")).not.toBe(true);
    expect(last(ordinary.state).publicPayload.resolvedEffects?.some(e=>e.kind==="required_install_run_pending")).not.toBe(true);
  });
  it("concealed alternative Heap identity cannot enter public receipt",()=>{
    const f=directHeapInstallFixture(),twin=structuredClone(f.before);
    // Controlled hidden alternative, not a played change. Exchange only the
    // hidden program's definition with a different nonselected hidden stack copy.
    const other=twin.runner.stack.find(id=>twin.cardInstances[id]!.definitionId===150)!;
    expect(other).toBeDefined();
    const h=twin.cardInstances[f.hidden]!,s=twin.cardInstances[other]!;
    expect(h.definitionId).not.toBe(s.definitionId);
    [h.definitionId,s.definitionId]=[s.definitionId,h.definitionId];
    const after=heapActivationApply(twin,heapActivationOffers(twin,f.source,f.target)[0]!);
    expect(last(after)).toEqual(last(f.after));
    // Current generic Heap projection treats all Heap cards as public even
    // this deliberately impossible face-down fixture. Verify exactly that
    // its preexisting different discard entry is carried through, with no
    // new identity in any other view field or event.
    const realView=getPlayerView(f.after,"corp"),twinView=getPlayerView(after,"corp");
    const realBefore=getPlayerView(f.before,"corp"),twinBefore=getPlayerView(twin,"corp");
    const beforeIndex=f.before.runner.heap.indexOf(f.hidden),afterIndex=f.after.runner.heap.indexOf(f.hidden);
    expect(realView.opponent.discardCards![afterIndex]).toEqual({...realBefore.opponent.discardCards![beforeIndex],instanceId:`heap-${afterIndex+1}`});
    expect(twinView.opponent.discardCards![afterIndex]).toEqual({...twinBefore.opponent.discardCards![beforeIndex],instanceId:`heap-${afterIndex+1}`});
    const expected=structuredClone(realView);
    expected.opponent.discardCards![afterIndex]=twinView.opponent.discardCards![afterIndex]!;
    expect(twinView).toEqual(expected);
  });
});

describe("controlled corrupted public Heap receipt (not a played mutation)",()=>{
  function inner(event:PublicGameEvent,carrier:"local"|"part"):Record<string,unknown>{
    return (carrier==="local"?(event.publicPayload.directStackInstallLocal as import("@netgrid/shared").DirectHeapInstallLocalFacts).receipt:part(event).receipt) as unknown as Record<string,unknown>;
  }
  it("either independently bound carrier preserves facts for missing/ill-typed inner fields incl true zero; neither absent supplies none",()=>{
    const f=directHeapInstallFixture();
    for(const state of [f.after,f.completed]){
      const e=last(state),facts=readDirectStackInstallIndependentFacts(e);
      for(const carrier of ["local","part"] as const){
        const only=structuredClone(e);
        if(carrier==="local")delete only.publicPayload.directStackInstallLocal;else delete only.publicPayload.chronicleParts;
        if(carrier==="local")expect(readDirectStackInstallReceipt(only,part(only))).toBeUndefined();
        expect(readDirectStackInstallIndependentFacts(only)).toEqual(facts);
        for(const field of ["paidCredits","paidClicks","creditsPaid","definitionId","sourceRemoved","payment","target","host"])for(const broken of ["missing","illtyped"]){
          const copy=structuredClone(e),raw=inner(copy,carrier);
          if(broken==="missing")delete raw[field];else raw[field]="invalid";
          expect(readDirectStackInstallReceipt(copy,part(copy))).toBeUndefined();
          expect(readDirectStackInstallIndependentFacts(copy)).toEqual(facts);
        }
      }
      const none=structuredClone(e);delete none.publicPayload.directStackInstallLocal;delete none.publicPayload.chronicleParts;
      expect(readDirectStackInstallIndependentFacts(none)).toEqual({});
      const foreign=structuredClone(e);
      foreign.publicPayload.runnerGripReturnLocal={unexpected:"unrelated"} as never;
      expect(readDirectStackInstallReceipt(foreign,part(foreign))).toEqual(readDirectStackInstallReceipt(e,part(e)));
      expect(readDirectStackInstallIndependentFacts(foreign)).toEqual(facts);
    }
  });
  it("type-valid contradictions suppress the specific fact, not actual independent action/installation",()=>{
    const f=directHeapInstallFixture(),e=last(f.after),facts=readDirectStackInstallIndependentFacts(e);
    for(const carrier of ["local","part"] as const){
      const cost=structuredClone(e);inner(cost,carrier).creditsPaid=6;
      expect(readDirectStackInstallReceipt(cost,part(cost))).toBeUndefined();
      const {installCredits:_cost,installationPayment:_split,...rest}=facts;
      expect(readDirectStackInstallIndependentFacts(cost)).toEqual(rest);
      const click=structuredClone(e);inner(click,carrier).paidClicks=2;
      expect(readDirectStackInstallReceipt(click,part(click))).toBeUndefined();
      const {paidClicks:_click,actionUse:_badge,...actionRest}=facts;
      expect(readDirectStackInstallIndependentFacts(click)).toEqual(actionRest);
      const removed=structuredClone(e);inner(removed,carrier).sourceRemoved=false;
      expect(readDirectStackInstallReceipt(removed,part(removed))).toBeUndefined();
      const {sourceRemoved:_removed,...removeRest}=facts;
      expect(readDirectStackInstallIndependentFacts(removed)).toEqual(removeRest);
      const move=structuredClone(e);inner(move,carrier).definitionId=35;
      expect(readDirectStackInstallReceipt(move,part(move))).toBeUndefined();
      const {movement:_move,...moveRest}=facts;
      expect(readDirectStackInstallIndependentFacts(move)).toEqual(moveRest);
      const invalidBreakdown=structuredClone(e);
      (inner(invalidBreakdown,carrier).payment as Record<string,unknown>).sourceDefinitionIds=[35];
      expect(readDirectStackInstallReceipt(invalidBreakdown,part(invalidBreakdown))).toBeUndefined();
      const {installationPayment:_payment,...paymentRest}=facts;
      expect(readDirectStackInstallIndependentFacts(invalidBreakdown)).toEqual(paymentRest);
    }
  });
  it("true null placement disputes selected target or host; missing field cannot; no private ICE aliases",()=>{
    const f=directHeapHostTargetPosition(),chosen=heapActivationOffers(f.before,f.source,f.target).find(a=>heapOfferMatches(a,{host:f.host2,ice:f.hiddenIce}))!,
      e=last(heapActivationApply(f.before,chosen)),facts=readDirectStackInstallIndependentFacts(e);
    expect(facts.movement).toEqual({definitionId:138,target:{kind:"ice",serverId:"hq",position:1},host:{definitionId:245,zone:"programs",position:2}});
    for(const carrier of ["local","part"] as const){
      for(const key of ["target","host"] as const){
        const missing=structuredClone(e);delete inner(missing,carrier)[key];
        expect(readDirectStackInstallReceipt(missing,part(missing))).toBeUndefined();
        expect(readDirectStackInstallIndependentFacts(missing)).toEqual(facts);
        const wrong=structuredClone(e);inner(wrong,carrier)[key]=null;
        expect(readDirectStackInstallReceipt(wrong,part(wrong))).toBeUndefined();
        const expected=structuredClone(facts);delete expected.movement![key];
        expect(readDirectStackInstallIndependentFacts(wrong)).toEqual(expected);
      }
    }
    for(const at of ["flat","targets","amounts"] as const){
      const wrong=structuredClone(e),p=wrong.publicPayload;
      if(at==="flat")p.targetIceDefinitionId=469;
      else (p[at]??={}).targetIceDefinitionId=469;
      expect(readDirectStackInstallReceipt(wrong,part(wrong))).toBeUndefined();
      expect(readDirectStackInstallIndependentFacts(wrong)).toEqual(facts);
      const clean=stripDirectStackInstallPrimary(p);
      expect(clean.targetIceDefinitionId).toBeUndefined();
      expect(clean.targets?.targetIceDefinitionId).toBeUndefined();
      expect(clean.amounts?.targetIceDefinitionId).toBeUndefined();
    }
    for(const raw of [{...part(e),step:1},{...part(e),status:"open"},{...part(e),receipt:{...part(e).receipt,phase:"selection"}}])expect(readPublicChroniclePart(raw)).toBeUndefined();
  });
});
