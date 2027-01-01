import {describe,it,expect} from "vitest";
import {applyAction,getLegalActions,getPlayerView,hashState,replayEvents} from "../../index";
import type {GameState,PublicGameEvent,PublicEventPayload,RunnerGripReturnMovement} from "@netgrid/shared";
import {CHRONICLE_START_SLOTS,projectChronicleSequences,readRunnerGripReturnLocal,readRunnerGripReturnReceipt,readRunnerGripReturnIndependentFacts} from "@netgrid/shared";
import {gripReturnAction,gripReturnApply,gripReturnZone,runnerGripReturnFixture,runnerGripReturnPosition} from "../../test-fixtures/runner-grip-return";

function painted(state:GameState,side:"runner"|"corp"){
  // Structurally malformed raw fixture projections are not evidence of a valid view.
  try {return {view:getPlayerView(state,side)};} catch(e){return {unprojectable:String(e)};}
}
function rejectUnchanged(state:GameState,actionId:string,side:"runner"|"corp"="runner",version=state.stateVersion){
  const input=structuredClone(state),hash=hashState(state);
  const views=(["runner","corp"] as const).map(s=>painted(state,s));
  const result=applyAction(state,{matchId:state.matchId,side,actionId,clientKnownStateVersion:version});
  expect(result.ok).toBe(false);
  expect(state).toEqual(input);
  expect(hashState(state)).toBe(hash);
  expect(result.state).toEqual(input);
  expect(hashState(result.state)).toBe(hash);
  for(const [i,s] of (["runner","corp"] as const).entries()){
    const before=views[i]!;
    if("unprojectable" in before)throw Error(`Unexpected unprojectable negative fixture (${s}): ${before.unprojectable}`);
    expect(painted(state,s)).toEqual(before);
    expect(painted(result.state,s)).toEqual(before);
  }
}
function publicEvent(state:GameState,side:"corp"|"runner"="corp"){return getPlayerView(state,side).publicEvents.at(-1)!;}
function own(p:PublicEventPayload){return p.runnerGripReturnLocal!;}

describe("actual atomic Runner Grip return receipt",()=>{
  it.each([377,343] as const)("%s actual repeated returns bind physical source, movement, payment, both views and replay",source=>{
    const f=runnerGripReturnFixture(source), zone=gripReturnZone(source), credits=source===377?1:0;
    const checkpoints=[f.after,f.completed];
    const events=checkpoints.map(s=>publicEvent(s));
    expect(f.offered!.payload!.targetCardId).toBe(f.targets[1]);
    expect(f.second.payload!.targetCardId).toBe(f.targets[0]);
    expect(f.before.runner.clicks-f.after.runner.clicks).toBe(1);
    expect(f.before.runner.credits-f.after.runner.credits).toBe(credits);
    expect(f.after.runner.clicks-f.completed.runner.clicks).toBe(1);
    expect(f.after.runner.credits-f.completed.runner.credits).toBe(credits);
    expect(f.after.runner.grip.slice(0,1)).toEqual([f.targets[1]]);
    expect(f.completed.runner.grip.slice(0,2)).toEqual(f.targets);
    expect(f.completed.pendingChoice).toBeUndefined();
    expect(f.completed.randomDrawRecords).toEqual(f.before.randomDrawRecords);
    expect(f.completed.runner.memoryUsed).toBe(f.before.runner.memoryUsed);
    if(source===377){expect(f.after.runner.heap).toEqual(f.before.runner.heap.slice(0,-1)); expect(f.completed.runner.heap).toEqual(f.before.runner.heap.slice(0,-2));}
    else {
      expect(f.after.cardInstances[f.targets[0]!]!.hostedOn).toBe(f.sourceCardId);
      expect(f.after.cardInstances[f.targets[0]!]!.microtechBackupOrder).toBe(1);
      expect(f.after.specialZones?.setAside).toEqual(f.before.specialZones?.setAside.filter(id=>id!==f.targets[1]));
      expect(f.completed.specialZones?.setAside).toEqual(f.before.specialZones?.setAside.filter(id=>!f.targets.includes(id)));
      for(const id of f.targets){expect(f.completed.cardInstances[id]!.hostedOn).toBeUndefined();expect(f.completed.cardInstances[id]!.microtechBackupOrder).toBeUndefined();}
    }
    for(const [i,state] of checkpoints.entries()){
      const target=f.targets[1-i]!,targetDefinition=f.targetDefinitions[1-i]!;
      expect(state.cardInstances[target]!.zone).toEqual({side:"runner",zone:"grip"});
      const native=state.eventLog.at(-1)!;
      const moved:RunnerGripReturnMovement=zone==="heap"?{sourceZone:zone,returnedDefinitionId:targetDefinition}:{sourceZone:zone,returnedDefinitionId:targetDefinition,hostedProgramCountAfter:1-i};
      const expected={kind:"runnerGripReturn",...moved,paidCredits:credits,paidClicks:1,sourceDefinitionId:source};
      const p=native.publicPayload;
      expect(p.normalCreditsSpent).toBe(credits);
      expect(p.actionCostClicks).toBe(1);
      expect(p.turnActionOrdinalStart).toBe(i+1);
      expect(p.returnedCount).toBe(1);
      expect(p.movedCardCount).toBe(1);
      expect(p.targets).toMatchObject({sourceDefinitionId:source,returnedCardDefinitionId:targetDefinition});
      expect(p.targets?.cardDefinitionId).toBeUndefined();
      expect(p.amounts).toMatchObject({returnedCount:1,movedCardCount:1});
      expect(p.amounts?.normalCreditsSpent).toBeUndefined();
      expect(p.searchedZone).toBe(source===377?"runner_heap":undefined);
      expect(p.hostedProgramCountAfter).toBe(source===343?1-i:undefined);
      expect(p.chronicleParts).toHaveLength(1);
      expect(p.chronicleParts![0]).toMatchObject({startId:CHRONICLE_START_SLOTS.runnerGripReturn,owner:"runner",status:"completed",step:0,originStateVersion:state.stateVersion});
      expect(readRunnerGripReturnReceipt(native,p.chronicleParts![0]!)).toEqual(expected);
      expect(JSON.stringify(p)).not.toContain(f.sourceCardId);
      for(const id of f.targets)expect(JSON.stringify(p)).not.toContain(id);
      for(const side of ["corp","runner"] as const){
        const e=publicEvent(state,side);
        expect(readRunnerGripReturnLocal(e)).toEqual(expected);
        expect(readRunnerGripReturnIndependentFacts(e)).toEqual({sourceDefinitionId:source,paidCredits:credits,paidClicks:1,actionUse:{clicks:1,start:i+1,end:i+1},payment:{credits,clicks:1},movement:moved});
        expect(JSON.stringify(e.publicPayload.runnerGripReturnLocal)).not.toContain(f.sourceCardId);
        for(const id of f.targets)expect(JSON.stringify(e.publicPayload.runnerGripReturnLocal)).not.toContain(id);
      }
    }
    expect(gripReturnAction(f.completed,f.sourceCardId)).toBeUndefined();
    const replay=replayEvents(f.before,f.completed.eventLog.slice(f.before.eventLog.length));
    expect(replay.ok).toBe(true);
    expect(hashState(replay.state)).toBe(hashState(f.completed));
    expect(hashState(gripReturnApply(JSON.parse(JSON.stringify(f.before)),f.offered!.actionId))).toBe(hashState(f.after));
    expect(projectChronicleSequences(events).sequences.map(s=>s.steps.map(x=>x.part.originStateVersion))).toEqual([[f.after.stateVersion],[f.completed.stateVersion]]);
  });
  it.each([377,343] as const)("%s rejects wrong side/version/source/current same-definition top drift and missing click without mutation",source=>{
    const f=runnerGripReturnPosition(source,0,true),id=f.offered!.actionId;
    rejectUnchanged(f.before,id,"corp");
    rejectUnchanged(f.before,id,"runner",f.before.stateVersion-1);
    const withoutSource=structuredClone(f.before);
    const rig=source===377?withoutSource.runner.rig.resources:withoutSource.runner.rig.hardware;
    rig.splice(rig.indexOf(f.sourceCardId),1);
    withoutSource.runner.grip.push(f.sourceCardId);
    withoutSource.cardInstances[f.sourceCardId]!.zone={side:"runner",zone:"grip"};
    rejectUnchanged(withoutSource,id);
    const drift=structuredClone(f.before);
    if(source===377)drift.runner.heap.splice(-2,2,f.targets[1]!,f.targets[0]!);
    else {
      drift.cardInstances[f.targets[0]!]!.microtechBackupOrder=2;
      drift.cardInstances[f.targets[1]!]!.microtechBackupOrder=1;
    }
    const changed=gripReturnAction(drift,f.sourceCardId)!;
    expect(changed.payload!.targetCardId).toBe(f.targets[0]);
    expect(changed.payload!.targetDefinitionId).toBe(f.offered!.payload!.targetDefinitionId);
    expect(changed.actionId).not.toBe(id);
    rejectUnchanged(drift,id);
    expect(gripReturnApply(drift,changed.actionId).runner.grip[0]).toBe(f.targets[0]);
    const concealedSource=structuredClone(f.before);
    concealedSource.cardInstances[f.sourceCardId]!.faceup=false;
    concealedSource.cardInstances[f.sourceCardId]!.rezzed=false;
    expect(gripReturnAction(concealedSource,f.sourceCardId)?.actionId).toBe(id);
    rejectUnchanged(concealedSource,id);
    const noClick=structuredClone(f.before);noClick.runner.clicks=0;
    expect(gripReturnAction(noClick,f.sourceCardId)).toBeUndefined();
    rejectUnchanged(noClick,id);
  });
  it("heap paid return unavailable when no credit; physically mislabeled top rejects before movement",()=>{
    const f=runnerGripReturnPosition(377),id=f.offered!.actionId;
    const noCredit=structuredClone(f.before);noCredit.runner.credits=0;
    expect(gripReturnAction(noCredit,f.sourceCardId)).toBeUndefined();
    rejectUnchanged(noCredit,id);
    const wrongZone=structuredClone(f.before);
    wrongZone.cardInstances[f.targets[1]!]!.zone={side:"runner",zone:"grip"};
    rejectUnchanged(wrongZone,id);
  });
  it("hosted actual zero credit remains offered; wrong host or nonpublic stored target rejects",()=>{
    const f=runnerGripReturnPosition(343),id=f.offered!.actionId;
    const noCredit=structuredClone(f.before);noCredit.runner.credits=0;
    expect(gripReturnAction(noCredit,f.sourceCardId)).toBeDefined();
    expect(gripReturnApply(noCredit,id).runner.credits).toBe(0);
    const wrongHost=structuredClone(f.before);wrongHost.cardInstances[f.targets[1]!]!.hostedOn=f.targets[0]!;
    rejectUnchanged(wrongHost,id);
    const hidden=structuredClone(f.before),target=hidden.cardInstances[f.targets[1]!]!;
    if(target.zone.side!=="special"||target.zone.zone!=="set_aside")throw Error("Native host fixture missing");
    target.zone.visibility="hidden";
    rejectUnchanged(hidden,id);
  });
  it.each([377,343] as const)("%s unrelated private hand twins do not change public return evidence",source=>{
    const a=runnerGripReturnFixture(source,1),b=runnerGripReturnFixture(source,2);
    expect(a.before.cardInstances[a.twinId]!.definitionId).not.toBe(b.before.cardInstances[b.twinId]!.definitionId);
    expect(publicEvent(a.completed)).toEqual(publicEvent(b.completed));
    expect(JSON.stringify(publicEvent(a.completed).publicPayload)).not.toContain(a.twinId);
  });
  it("synthetic contradictory own movement aliases and mirrors cannot legitimise a forged identity; retain true source and payment",()=>{
    const e=publicEvent(runnerGripReturnFixture(343).after),authentic=readRunnerGripReturnIndependentFacts(e);
    for(const mode of ["flat","targets","amounts"] as const){
      const bad=structuredClone(e),p=bad.publicPayload;
      if(mode==="flat")p.searchedZone="runner_heap";
      else Object.assign(p[mode]??={}, {searchedZone:"runner_heap"});
      expect(readRunnerGripReturnLocal(bad)).toBeUndefined();
      expect(readRunnerGripReturnIndependentFacts(bad)).toEqual(authentic);
    }
    for(const key of ["returnedDefinitionId","returnedDefinitionIds","sourceTitle"] as const){
      for(const location of ["flat","targets","amounts"] as const){
        const bad=structuredClone(e),p=bad.publicPayload,value=key==="returnedDefinitionId"?596:key==="returnedDefinitionIds"?"596":"Unknown forged source";
        if(location==="flat")p[key]=value;
        else Object.assign(p[location]??={}, {[key]:value});
        expect(readRunnerGripReturnLocal(bad)).toBeUndefined();
        expect(readRunnerGripReturnIndependentFacts(bad)).toEqual(authentic);
      }
    }
    for(const location of ["targets","amounts"] as const){
      const bad=structuredClone(e);Object.assign(bad.publicPayload[location]!,{sourceCardInstanceId:"forged-private-instance"});
      expect(readRunnerGripReturnLocal(bad)).toBeUndefined();
      expect(readRunnerGripReturnIndependentFacts(bad)).toEqual(authentic);
    }
    const forged=structuredClone(e),p=forged.publicPayload;
    own(p).receipt.returnedDefinitionId=596;p.returnedCardDefinitionId=596;p.targets!.returnedCardDefinitionId=596;
    expect(readRunnerGripReturnLocal(forged)).toBeUndefined();
    const {movement:_movement,...other}=authentic;
    expect(readRunnerGripReturnIndependentFacts(forged)).toEqual(other);
    const bad=structuredClone(e);bad.publicPayload.amounts!.returnedCount=2;
    expect(readRunnerGripReturnLocal(bad)).toBeUndefined();
    expect(readRunnerGripReturnIndependentFacts(bad)).toEqual(other);
  });
  it("synthetic source co-mutation with intact genuine part and equal non-native mirrors keeps independent actual movement",()=>{
    const e=publicEvent(runnerGripReturnFixture(377).after),authentic=readRunnerGripReturnIndependentFacts(e);
    const forged=structuredClone(e),p=forged.publicPayload;
    own(p).sourceDefinitionId=596;p.sourceDefinitionId=596;p.cardDefinitionId=596;p.targets!.sourceDefinitionId=596;
    expect(readRunnerGripReturnLocal(forged)).toBeUndefined();
    const {sourceDefinitionId:_source,...others}=authentic;
    expect(readRunnerGripReturnIndependentFacts(forged)).toEqual(others);
    for(const place of ["targets","amounts"] as const){
      const nested=structuredClone(e);nested.publicPayload[place]!.cardDefinitionId=377;
      expect(readRunnerGripReturnLocal(nested)).toBeUndefined();
      expect(readRunnerGripReturnIndependentFacts(nested)).toEqual(others);
    }
  });
  it("synthetic payment and action-mark errors do not erase genuine independent movement or corroborated credit costs",()=>{
    const e=publicEvent(runnerGripReturnFixture(343).after),original=readRunnerGripReturnIndependentFacts(e);
    const zeroMissing=structuredClone(e);delete zeroMissing.publicPayload.normalCreditsSpent;
    expect(readRunnerGripReturnLocal(zeroMissing)).toBeUndefined();
    expect(readRunnerGripReturnIndependentFacts(zeroMissing)).toMatchObject({movement:original.movement,actionUse:original.actionUse});
    expect(readRunnerGripReturnIndependentFacts(zeroMissing).paidCredits).toBeUndefined();
    const spoof=structuredClone(e);own(spoof.publicPayload).receipt.paidCredits=9;spoof.publicPayload.normalCreditsSpent=9;
    expect(readRunnerGripReturnLocal(spoof)).toBeUndefined();expect(readRunnerGripReturnIndependentFacts(spoof).paidCredits).toBeUndefined();
    for(const change of [
      (p:PublicEventPayload)=>{p.actionCostClicks=9;own(p).receipt.paidClicks=9;},
      (p:PublicEventPayload)=>{p.turnActionOrdinalEnd=9;},
      (p:PublicEventPayload)=>{p.targets!.turnActionOrdinalStart=1;},
    ]){
      const bad=structuredClone(e);change(bad.publicPayload);
      expect(readRunnerGripReturnLocal(bad)).toBeUndefined();
      expect(readRunnerGripReturnIndependentFacts(bad)).toMatchObject({movement:original.movement,sourceDefinitionId:343,paidCredits:0});
      expect(readRunnerGripReturnIndependentFacts(bad).actionUse).toBeUndefined();
    }
  });
  it.each([377,343] as const)("%s synthetic missing or malformed Local with genuine part and mirrors retains independent facts, not primary",source=>{
    const e=publicEvent(runnerGripReturnFixture(source).after),expected=readRunnerGripReturnIndependentFacts(e);
    for(const mode of ["absent","malformed","disputed","both absent"] as const){
      const bad=structuredClone(e);
      if(mode==="absent"||mode==="both absent")delete bad.publicPayload.runnerGripReturnLocal;
      if(mode==="both absent")delete bad.publicPayload.chronicleParts;
      if(mode==="malformed"||mode==="disputed")Object.assign(own(bad.publicPayload),{extra:"invalid shape"});
      if(mode==="disputed")own(bad.publicPayload).receipt.returnedDefinitionId=596;
      expect(readRunnerGripReturnLocal(bad)).toBeUndefined();
      if(bad.publicPayload.chronicleParts)expect(readRunnerGripReturnReceipt(bad,bad.publicPayload.chronicleParts[0]!)).toBeUndefined();
      if(mode==="both absent")expect(readRunnerGripReturnIndependentFacts(bad)).toEqual({});
      else if(mode==="disputed") {
        const {movement:_movement,...other}=expected;
        expect(readRunnerGripReturnIndependentFacts(bad)).toEqual(other);
      }else expect(readRunnerGripReturnIndependentFacts(bad)).toEqual(expected);
    }
  });
  it.each([377,343] as const)("%s damaged inner Local or Part cannot veto independently witnessed facts",source=>{
    const f=runnerGripReturnFixture(source),event=publicEvent(f.after),credits=source===377?1:0;
    const movement:RunnerGripReturnMovement=source===377?{sourceZone:"heap",returnedDefinitionId:281}:{sourceZone:"hosted_on_source",returnedDefinitionId:281,hostedProgramCountAfter:1};
    const expected={sourceDefinitionId:source,paidCredits:credits,paidClicks:1,actionUse:{clicks:1,start:1,end:1},payment:{credits,clicks:1},movement};
    // Native controls establish the expected facts; only copied public wire
    // values below are edited, never the source action, state or journal.
    expect(readRunnerGripReturnIndependentFacts(event)).toEqual(expected);
    const fields=["paidCredits","paidClicks","returnedDefinitionId",...(source===343?["hostedProgramCountAfter"]:[])] as const;
    for(const carrier of ["local","part"] as const)for(const field of fields)for(const invalid of ["absent","illTyped"] as const){
      const bad=structuredClone(event),p=bad.publicPayload;
      const r=carrier==="local"?own(p).receipt:p.chronicleParts![0]!.receipt;
      if(invalid==="absent")Reflect.deleteProperty(r,field);
      else Object.assign(r,{[field]:"not a native number"});
      expect(readRunnerGripReturnIndependentFacts(bad)).toEqual(expected);
      expect(readRunnerGripReturnReceipt(bad,p.chronicleParts![0]!)).toBeUndefined();
      const projected=projectChronicleSequences([bad]);
      expect(projected.sequences).toEqual([]);
      expect(projected.diagnostics).not.toHaveLength(0);
    }
    // A type-valid, currently bound contradictory field is evidence of a
    // dispute even if another field in that carrier fails. Only that fact
    // is withheld; the independently witnessed others survive.
    for(const carrier of ["local","part"] as const){
      const badCredit=structuredClone(event),credit=carrier==="local"?own(badCredit.publicPayload).receipt:badCredit.publicPayload.chronicleParts![0]!.receipt;
      Object.assign(credit,{paidCredits:9});Reflect.deleteProperty(credit,"returnedDefinitionId");
      const {paidCredits:_credits,payment:_payment,...withoutPayment}=expected;
      expect(readRunnerGripReturnIndependentFacts(badCredit)).toEqual(withoutPayment);
      const badTarget=structuredClone(event),target=carrier==="local"?own(badTarget.publicPayload).receipt:badTarget.publicPayload.chronicleParts![0]!.receipt;
      Object.assign(target,{returnedDefinitionId:596});Reflect.deleteProperty(target,"paidCredits");
      const {movement:_movement,...withoutMovement}=expected;
      expect(readRunnerGripReturnIndependentFacts(badTarget)).toEqual(withoutMovement);
      // A structurally disputed origin is not a contradictory witness for
      // any field. The other genuine, current carrier proves the facts.
      const actualTurnSerial=event.turnSerial;
      if(typeof actualTurnSerial!=="number")throw Error("Native event turn binding missing");
      const originEdits=carrier==="local"?
        [{originStateVersion:event.stateVersionBefore},{turnSerial:actualTurnSerial+1},{step:1}]:
        [{originStateVersion:event.stateVersionBefore},{owner:"corp"},{step:1},{startId:CHRONICLE_START_SLOTS.corpArchivesRecovery},{status:"open"}];
      for(const edit of originEdits){
        const badOrigin=structuredClone(event),p=badOrigin.publicPayload;
        const witness=carrier==="local"?own(p):p.chronicleParts![0]!;
        Object.assign(witness,edit);
        Object.assign(witness.receipt,{paidCredits:9,returnedDefinitionId:596});
        expect(readRunnerGripReturnIndependentFacts(badOrigin)).toEqual(expected);
        expect(readRunnerGripReturnReceipt(badOrigin,p.chronicleParts![0]!)).toBeUndefined();
      }
      const badSource=structuredClone(event),p=badSource.publicPayload;
      const witness=carrier==="local"?own(p):p.chronicleParts![0]!;
      Object.assign(witness,{sourceDefinitionId:596});Reflect.deleteProperty(witness.receipt,"paidCredits");
      const {sourceDefinitionId:_source,...withoutSource}=expected;
      expect(readRunnerGripReturnIndependentFacts(badSource)).toEqual(withoutSource);
    }
    // No receipt and flat mirrors alone cannot positively prove any facts.
    // One partially valid carrier may only establish the facts it actually
    // contains, not the missing cost from a printed price or balance.
    for(const carrier of ["local","part"] as const){
      const partial=structuredClone(event),p=partial.publicPayload;
      const r=carrier==="local"?own(p).receipt:p.chronicleParts![0]!.receipt;
      Reflect.deleteProperty(r,"paidCredits");
      if(carrier==="local")delete p.chronicleParts;
      else delete p.runnerGripReturnLocal;
      const {paidCredits:_credits,payment:_payment,...withoutPayment}=expected;
      expect(readRunnerGripReturnIndependentFacts(partial)).toEqual(withoutPayment);
      delete p.chronicleParts;delete p.runnerGripReturnLocal;
      expect(readRunnerGripReturnIndependentFacts(partial)).toEqual({});
    }
  });
  it("synthetic absent and duplicate family parts preserve true independent facts, reject duplicated primary in collector",()=>{
    const e=publicEvent(runnerGripReturnFixture(377).after);
    const expected=readRunnerGripReturnIndependentFacts(e);
    const absent=structuredClone(e);delete absent.publicPayload.chronicleParts;
    expect(readRunnerGripReturnIndependentFacts(absent)).toEqual(expected);
    const duplicate=structuredClone(e);duplicate.publicPayload.chronicleParts!.push(duplicate.publicPayload.chronicleParts![0]!);
    expect(readRunnerGripReturnIndependentFacts(duplicate)).toEqual(expected);
    expect(projectChronicleSequences([duplicate]).diagnostics.length).toBeGreaterThan(0);
  });
});
