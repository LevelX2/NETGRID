import { bindChoiceSource, projectChronicleSequences, readTemporaryProgramInstallReceipt, readTemporaryProgramInstallLocal, readTemporaryProgramInstallIndependentFacts, type GameState, type PublicGameEvent } from "@netgrid/shared";
import { describe, expect, it } from "vitest";
import { applyAction, getLegalActions, getPlayerView, hashState, replayEvents, validateGameState } from "../../index";
import { trashRunnerInstalledProgram } from "../../game/state/runner-program-trash";
import { placeProgramsOnMicrotechBackupDrive } from "../../game/state/microtech-backup";
import { apply, applyChoice, installRunnerHardwareForTest, removeEverywhere } from "../../test-fixtures/mechanic-smoke-fixtures";
import {
  endTemporaryTurn,
  installOnHost,
  temporaryProgramInstall,
  temporaryProgramDeparture,
} from "../../test-fixtures/temporary-program-install";

function expectStable(before: GameState, after: GameState) {
  expect(validateGameState(after).ok).toBe(true);
  const events = JSON.parse(JSON.stringify(after.eventLog.slice(before.eventLog.length)));
  const replay = replayEvents(before, events);
  expect(replay.ok).toBe(true);
  expect(hashState(replay.state)).toBe(hashState(after));
}

describe("Sneak Preview program return", () => {
  it.each(["stack", "heap"] as const)("returns Afreet from %s and trashes its guest", (origin) => {
    const { before, installed, target, guest } = temporaryProgramInstall(origin);
    const hosted = installOnHost(installed, guest, target);
    expect(hosted.cardInstances[guest]?.hostedOn).toBe(target);
    expect(hosted.runner.memoryUsed).toBe(1);
    const after = endTemporaryTurn(hosted);
    expect(after.runner.grip).toContain(target);
    expect(after.runner.heap).toContain(guest);
    expect(after.cardInstances[guest]?.hostedOn).toBeUndefined();
    expect(after.runner.rig.programs).toEqual([]);
    expect(after.runner.memoryUsed).toBe(0);
    expect(after.runner.credits).toBe(hosted.runner.credits);
    expect(after.randomDrawRecords).toEqual(hosted.randomDrawRecords);
    expect(after.temporaryProgramInstallReturns).toEqual([]);
    const result=after.eventLog.at(-1)!.publicPayload.temporaryProgramInstallLocal!.receipt;
    expect(result).toEqual({kind:"temporaryProgramInstall",phase:"returned",boundary:{endingSide:"runner",endingTurnSerial:installed.turnSerial,completionAction:"end_turn",completionActor:"runner"},results:[{sourceDefinitionId:322,installationOriginStateVersion:installed.temporaryProgramInstallReturns![0]!.chronicle!.installationOriginStateVersion,definitionId:213,trashedDefinitionIds:[591]}]});
    for (const side of ["runner", "corp"] as const) {
      const event = getPlayerView(after, side).publicEvents.at(-1)!;
      expect(event.publicPayload).toMatchObject({
        hiddenZoneAction: "temporary_program_install_end_turn_return",
        returnedCount: 1,
        returnedCardDefinitionIds: "213",
        trashedCount: 1,
        trashedCardDefinitionIds: "591",
      });
      expect(event.publicPayload).not.toHaveProperty("actionCostClicks");
      expect(JSON.stringify(event)).not.toContain(target);
    }
    expectStable(before, after);
  });

  it("trashes nested guests once, returning only the outer host to the grip", () => {
    const { before, installed, target, guest, secondHost } = temporaryProgramInstall("stack");
    const nested = installOnHost(installed, secondHost, target);
    const after = endTemporaryTurn(installOnHost(nested, guest, secondHost));
    expect(after.runner.grip).toContain(target);
    expect(after.runner.rig.programs).toEqual([]);
    expect(after.runner.memoryUsed).toBe(0);
    for (const id of [secondHost, guest]) {
      expect(after.runner.heap.filter((card) => card === id)).toHaveLength(1);
      expect(after.cardInstances[id]?.hostedOn).toBeUndefined();
    }
    expect(after.eventLog.at(-1)?.publicPayload).toMatchObject({
      returnedCardDefinitionIds: "213",
      trashedCount: 2,
      trashedCardDefinitionIds: "591,213",
    });
    expect(after.eventLog.at(-1)!.publicPayload.temporaryProgramInstallLocal!.receipt).toMatchObject({phase:"returned",results:[{definitionId:213,trashedDefinitionIds:[591,213]}]});
    expectStable(before, after);
  });

  it("returns an ordinary program without reporting trash", () => {
    const { before, installed, target } = temporaryProgramInstall("stack", 597);
    const after = endTemporaryTurn(installed);
    expect(after.runner.grip).toContain(target);
    expect(after.runner.memoryUsed).toBe(0);
    expect(after.eventLog.at(-1)?.publicPayload.returnedCardDefinitionIds).toBe("597");
    expect(after.eventLog.at(-1)?.publicPayload).not.toHaveProperty("trashedCardDefinitionIds");
    expectStable(before, after);
  });

  it("direct departure owner probe: does not trash a departed guest twice", () => {
    const { installed, target, guest } = temporaryProgramInstall("heap");
    const hosted = installOnHost(installed, guest, target);
    trashRunnerInstalledProgram(hosted, guest);
    const after = endTemporaryTurn(hosted);
    expect(after.runner.grip).toContain(target);
    expect(after.runner.heap).toEqual(hosted.runner.heap);
    expect(after.eventLog.at(-1)?.publicPayload).not.toHaveProperty("trashedCardDefinitionIds");
    expectStable(hosted, after);
  });

  it("direct departure owner probe: does not recover a host that already left play", () => {
    const { installed, target, guest } = temporaryProgramInstall("stack");
    const departed = installOnHost(installed, guest, target);
    trashRunnerInstalledProgram(departed, target);
    expect(departed.temporaryProgramInstallReturns).toEqual([]);
    const after = endTemporaryTurn(departed);
    expect(after.runner.heap).toEqual(departed.runner.heap);
    expect(after.runner.heap).toEqual(expect.arrayContaining([target, guest]));
    expect(after.runner.grip).not.toContain(target);
    expect(after.runner.memoryUsed).toBe(0);
    expect(after.eventLog.at(-1)?.publicPayload).not.toHaveProperty("returnedCount");
    expectStable(departed, after);
  });

  it("direct storage owner probe: leaves a fresh installation of the same card alone after Microtech storage", () => {
    const { installed, target } = temporaryProgramInstall("stack");
    const drive = installRunnerHardwareForTest(installed, 343);
    placeProgramsOnMicrotechBackupDrive(installed, drive, [target]);
    expect(installed.temporaryProgramInstallReturns).toEqual([]);
    const recovered = apply(installed, "runner", (a) =>
      a.type === "activated_card_ability" && a.payload?.cardId === drive,
    );
    expect(recovered.runner.grip).toContain(target);
    const reinstalled = apply(recovered, "runner", (a) =>
      a.type === "install_card" && a.payload?.cardId === target,
    );
    const after = endTemporaryTurn(reinstalled);
    expect(after.runner.grip).not.toContain(target);
    expect(after.runner.rig.programs).toContain(target);
    expect(after.runner.memoryUsed).toBe(1);
    expect(after.eventLog.at(-1)?.publicPayload).not.toHaveProperty("returnedCount");
    expectStable(installed, after);
  });
});

// Actual native Play/Choice offers, with only the indicated authoritative mirror
// mutated deliberately. The original fixture's initial deck arrangement is synthetic.
describe("Temporary program installation native origin",()=>{
  it.each([false,true])("binds paid Play and current grant=%s", (grant)=>{
    const {before,played,chosen,installed,preview}=temporaryProgramInstall("heap",213,grant);
    const origin=played.pendingChoice!.temporaryProgramInstallOrigin!;
    expect(origin.sourceCardId).toBe(preview);
    expect(origin.paidCredits).toBe(3);
    expect(origin.paidClicks).toBe(1);
    expect(origin.actionId).toBe(getLegalActions(before,"runner").find(a=>a.type==="play_event"&&a.payload?.cardId===preview)!.actionId);
    expect(origin.disposition.kind).toBe(grant?"played_grant":"played_heap");
    expect(chosen.pendingChoice!.temporaryProgramInstallOrigin).toEqual(origin);
    expect(chosen.pendingChoice!.temporaryProgramInstallZone).toBe("heap");
    expect(installed.runner.credits).toBe(before.runner.credits-3);
    expect(installed.randomDrawRecords.length).toBeGreaterThan(chosen.randomDrawRecords.length);
    expectStable(before,installed);
  });
  it.each(["stack","heap"] as const)("keeps current program/zone/grant bound across actual MU choice from %s",(zone)=>{
    const {before,played,selected,installed,target,installedBefore}=temporaryProgramInstall(zone,213,true,true);
    expect(selected.pendingChoice?.temporaryProgramInstallOrigin).toEqual(played.pendingChoice?.temporaryProgramInstallOrigin);
    expect(selected.pendingChoice?.temporaryProgramInstallSelection?.programId).toBe(target);
    expect(installed.runner.rig.programs).toContain(target);
    expect(installed.runner.heap).toContain(installedBefore[0]);
    expect(installed.runner.memoryUsed).toBe(before.runner.memoryUsed);
    const request={matchId:selected.matchId,side:"runner" as const,actionId:getLegalActions(selected,"runner").find(a=>a.type==="resolve_choice")!.actionId,clientKnownStateVersion:selected.stateVersion,idempotencyKey:"counterprobe-mu",selectedChoices:{choiceId:selected.pendingChoice!.choiceId,selectedOptionIds:[`card_${installedBefore[0]}`]}};
    for (const change of [(s:GameState)=>{s.pendingChoice!.temporaryProgramInstallSelection!.programId=installedBefore[0]!;},(s:GameState)=>{const o=s.pendingChoice!.temporaryProgramInstallOrigin!;if(o.disposition.kind==="played_grant")o.disposition.grantSourceId=target;},(s:GameState)=>{s.pendingChoice!.temporaryProgramInstallZone=zone==="heap"?"stack":"heap";},(s:GameState)=>{s.pendingChoice!.sourceCardInstanceId=target;},(s:GameState)=>{s.pendingChoice!.cardSearchPresentation={sourceZone:zone,selectableFilter:"program",destination:"install_program",reveal:"hidden",shuffleAfter:false,showNonMatchingCards:true};}]){
      const damaged:GameState=JSON.parse(JSON.stringify(selected));change(damaged);const input=JSON.parse(JSON.stringify(damaged));
      const result=applyAction(damaged,request);expect(result.ok).toBe(false);expect(result.state).toEqual(input);expect(damaged).toEqual(input);
    }
    expectStable(before,installed);
  });
  it.each(["grip-grip","grant-grip","grip-grant"] as const)("rejects obsolete earlier same-definition Play after two actual Plays in the same turn: %s",(combination)=>{
    const firstGrant=combination==="grant-grip",secondGrant=combination==="grip-grant";
    const {before,played,installed,otherPreview,guest}=temporaryProgramInstall("stack",213,firstGrant,false,true,firstGrant||secondGrant);
    expect(otherPreview).toBeDefined();
    let secondReady=installed;
    if(secondGrant){
      // Actual Organ Donor trash, then the actual Heap grant Play offer.
      secondReady=apply(installed,"runner",a=>a.type==="play_event"&&installed.cardInstances[a.source]?.definitionId===315);
      const discard=secondReady.pendingChoice!.options.find(o=>o.value===otherPreview)!;
      secondReady=applyChoice(secondReady,"runner",discard.id);
      expect(secondReady.runner.heap.at(-1)).toBe(otherPreview);
    }
    const next=apply(secondReady,"runner",a=>a.type==="play_event"&&a.payload?.cardId===otherPreview);
    expectStable(before,next);
    const actual=next.pendingChoice!.temporaryProgramInstallOrigin!;
    const first=played.pendingChoice!.temporaryProgramInstallOrigin!;
    expect(actual.sourceCardId).not.toBe(first.sourceCardId);
    expect(first.disposition.kind).toBe(firstGrant?"played_grant":"played_heap");
    expect(actual.disposition.kind).toBe(secondGrant?"played_grant":"played_heap");
    expect(installed.cardInstances[first.sourceCardId]!.temporaryProgramInstallOriginVersion).toBeUndefined();
    expect(next.cardInstances[actual.sourceCardId]!.temporaryProgramInstallOriginVersion).toBe(actual.originStateVersion);
    expect(JSON.stringify(next.eventLog)).not.toContain("temporaryProgramInstallOriginVersion");
    for(const side of ["runner","corp"] as const)expect(JSON.stringify(getPlayerView(next,side))).not.toContain("temporaryProgramInstallOriginVersion");
    const markerMissing:GameState=JSON.parse(JSON.stringify(next));delete markerMissing.cardInstances[actual.sourceCardId]!.temporaryProgramInstallOriginVersion;
    expect(hashState(markerMissing)).not.toBe(hashState(next));
    const actionId=getLegalActions(next,"runner").find(a=>a.type==="resolve_choice")!.actionId;
    const request={matchId:next.matchId,side:"runner" as const,actionId,clientKnownStateVersion:next.stateVersion,idempotencyKey:"counterprobe-old-source",selectedChoices:{choiceId:next.pendingChoice!.choiceId,selectedOptionIds:["source_stack"]}};
    expect(applyAction(next,request).ok).toBe(true);
    const damaged:GameState=JSON.parse(JSON.stringify(next));
    const c=damaged.pendingChoice!;
    c.temporaryProgramInstallOrigin={...first,originStateVersion:actual.originStateVersion};
    c.sourceCardInstanceId=first.sourceCardId;c.source=bindChoiceSource("p3_38.stack_or_trash_program_install_source",{sourceCardId:first.sourceCardId,sourceDefinitionId:first.sourceDefinitionId,stateVersion:next.stateVersion});
    const input=JSON.parse(JSON.stringify(damaged));
    const result=applyAction(damaged,request);expect(result.ok).toBe(false);expect(result.state).toEqual(input);expect(damaged).toEqual(input);
    const chosen=applyChoice(next,"runner","source_stack");
    const target=chosen.pendingChoice!.options.find(o=>o.selectable!==false&&chosen.cardInstances[o.value as string]?.definitionId===597)!;
    const second=applyChoice(chosen,"runner",target.id);
    const returned=endTemporaryTurn(second);
    expect(returned.eventLog.at(-1)!.publicPayload.temporaryProgramInstallLocal!.receipt).toEqual({kind:"temporaryProgramInstall",phase:"returned",boundary:{endingSide:"runner",endingTurnSerial:second.turnSerial,completionAction:"end_turn",completionActor:"runner"},results:[{sourceDefinitionId:322,installationOriginStateVersion:first.originStateVersion,definitionId:213,trashedDefinitionIds:[]},{sourceDefinitionId:322,installationOriginStateVersion:actual.originStateVersion,definitionId:597,trashedDefinitionIds:[]}]});
    // Two obligations from two actual Plays: corrupt either one independently.
    const requestReturn={matchId:second.matchId,side:"runner" as const,actionId:getLegalActions(second,"runner").find(a=>a.type==="end_turn")!.actionId,clientKnownStateVersion:second.stateVersion,idempotencyKey:"counterprobe-mixed-duties"};
    expect(second.temporaryProgramInstallReturns).toHaveLength(2);
    for(const index of [0,1]){
      const damaged:GameState=JSON.parse(JSON.stringify(second));
      const duty=damaged.temporaryProgramInstallReturns![index]!;
      delete damaged.cardInstances[duty.cardId]!.temporaryProgramReturnAnchor;delete duty.chronicle;
      const snapshot:GameState=JSON.parse(JSON.stringify(damaged));
      const views=(["runner","corp"] as const).map(side=>getPlayerView(damaged,side));
      const rejected=applyAction(damaged,requestReturn);
      expect(rejected.ok).toBe(false);expect(damaged).toEqual(snapshot);expect(rejected.state).toEqual(snapshot);
      expect(rejected.state.pendingChoice).toEqual(snapshot.pendingChoice);expect(rejected.state.eventLog).toEqual(snapshot.eventLog);expect(rejected.state.stateVersion).toBe(snapshot.stateVersion);
      expect((["runner","corp"] as const).map(side=>getPlayerView(rejected.state,side))).toEqual(views);
    }
    if(!secondGrant){
    const hosted=installOnHost(second,guest,second.runner.rig.programs.find(id=>second.cardInstances[id]!.definitionId===213)!);
    const withGuest=endTemporaryTurn(hosted);
    const actualReturn=getPlayerView(withGuest,"corp").publicEvents.at(-1)!;
    const validPart=actualReturn.publicPayload.chronicleParts!.find(p=>p.receipt.kind==="temporaryProgramInstall")!;
    expect(readTemporaryProgramInstallReceipt(actualReturn,validPart)).toBeDefined();
    const damageTwo=(mutate:(r:Extract<import("@netgrid/shared").TemporaryProgramInstallReceipt,{phase:"returned"}>)=>void)=>{
      const damaged:PublicGameEvent=JSON.parse(JSON.stringify(actualReturn));const r=damaged.publicPayload.temporaryProgramInstallLocal!.receipt;
      if(r.phase!=="returned")throw Error("missing return");mutate(r);
      expect(readTemporaryProgramInstallReceipt(damaged,damaged.publicPayload.chronicleParts!.find(p=>p.receipt.kind==="temporaryProgramInstall")!)).toBeUndefined();
      expect(readTemporaryProgramInstallIndependentFacts(damaged)).toEqual({returnedDefinitionIds:[213,597],hostTrashedDefinitionIds:[591]});
    };
    damageTwo(r=>{r.results[1]!.sourceDefinitionId=315;});
    damageTwo(r=>{r.results[1]!.trashedDefinitionIds=r.results[0]!.trashedDefinitionIds;r.results[0]!.trashedDefinitionIds=[];});
    }
    expectStable(before,returned);
  });
  it.each(["source","program"] as const)("rejects damaged current %s binding before committing",(phase)=>{
    const {played,chosen,target}=temporaryProgramInstall("stack");
    const original=phase==="source"?played:chosen;
    const request={matchId:original.matchId,side:"runner" as const,actionId:getLegalActions(original,"runner").find(a=>a.type==="resolve_choice")!.actionId,clientKnownStateVersion:original.stateVersion,idempotencyKey:"counterprobe",selectedChoices:{choiceId:original.pendingChoice!.choiceId,selectedOptionIds:[phase==="source"?"source_stack":`card_${target}`]}};
    expect(applyAction(original,request).ok).toBe(true);
    const changes:((s:GameState)=>void)[]=[
      s=>{delete s.pendingChoice!.temporaryProgramInstallOrigin;},
      s=>{s.pendingChoice!.temporaryProgramInstallOrigin!.turnSerial+=1;},
      s=>{s.pendingChoice!.temporaryProgramInstallOrigin!.actionId="foreign";},
      s=>{s.pendingChoice!.temporaryProgramInstallOrigin!.paidCredits+=1;},
      s=>{s.pendingChoice!.temporaryProgramInstallChronicle!.step+=1;},
      s=>{s.pendingChoice!.options.pop();},
    ];
    if(phase==="program") changes.push(
      s=>{s.pendingChoice!.temporaryProgramInstallZone="heap";},
      s=>{s.pendingChoice!.cardSearchPresentation!.reveal="hidden";},
      s=>{s.pendingChoice!.cardSearchPresentation!.shuffleAfter=false;},
      s=>{s.pendingChoice!.cardSearchPresentation!.showNonMatchingCards=false;},
      s=>{const c=s.pendingChoice!;c.source=bindChoiceSource("v1911.temporary_program_install_stack_install",{stateVersion:s.stateVersion});delete c.temporaryProgramInstallOrigin;delete c.temporaryProgramInstallChronicle;delete c.temporaryProgramInstallZone;},
    ); else changes.push(s=>{s.pendingChoice!.cardSearchPresentation=chosen.pendingChoice!.cardSearchPresentation!;});
    for(const change of changes){
      const damaged:GameState=JSON.parse(JSON.stringify(original));change(damaged);
      const before=JSON.parse(JSON.stringify(damaged));
      if(damaged.pendingChoice!.temporaryProgramInstallChronicle){const stripped:GameState=JSON.parse(JSON.stringify(damaged));delete stripped.pendingChoice!.temporaryProgramInstallChronicle;expect(hashState(damaged)).not.toBe(hashState(stripped));}
      const views=[getPlayerView(damaged,"runner"),getPlayerView(damaged,"corp")];
      const result=applyAction(damaged,request);
      expect(result.ok).toBe(false);
      expect(damaged).toEqual(before);
      expect(result.state).toEqual(before);
      expect([getPlayerView(result.state,"runner"),getPlayerView(result.state,"corp")]).toEqual(views);
    }
  });
});


describe("Temporary program native Shared receipts",()=>{
  it.each(["stack","heap"] as const)("carries actual visible receipts through paid Grip/Heap grant, MU, replay and return from %s",(zone)=>{
    const {before,played,chosen,selected,installed,target}=temporaryProgramInstall(zone,213,true,true);
    const ended=endTemporaryTurn(installed);
    const expected=[
      {kind:"temporaryProgramInstall",phase:"source",paidCredits:3,paidClicks:1},
      {kind:"temporaryProgramInstall",phase:"selection"},
      {kind:"temporaryProgramInstall",phase:"memory"},
      {kind:"temporaryProgramInstall",phase:"installed",zone,definitionId:213,creditsPaid:0,shuffled:true,muTrashedDefinitionIds:[597]},
      {kind:"temporaryProgramInstall",phase:"returned",boundary:{endingSide:"runner",endingTurnSerial:installed.turnSerial,completionAction:"end_turn",completionActor:"runner"},results:[{sourceDefinitionId:322,installationOriginStateVersion:played.stateVersion,definitionId:213,trashedDefinitionIds:[]}]},
    ];
    const states=[played,chosen,selected,installed,ended];
    for(const side of ["runner","corp"] as const){
      const events=states.map(state=>getPlayerView(state,side).publicEvents.at(-1)!);
      for(const [i,event] of events.entries()){
        const p=event.publicPayload,part=p.chronicleParts!.find(x=>x.receipt.kind==="temporaryProgramInstall")!;
        expect(part.receipt).toEqual(expected[i]);
        expect(readTemporaryProgramInstallReceipt(event,part)).toEqual({...expected[i],sourceDefinitionId:322});
        expect(readTemporaryProgramInstallLocal(event)).toEqual({...expected[i],sourceDefinitionId:322});
        expect(JSON.stringify(part)).not.toContain(target);
        expect(JSON.stringify(p.temporaryProgramInstallLocal)).not.toContain(target);
        if(i<3)expect(part.receipt).not.toHaveProperty("definitionId");
      }
      const plan=projectChronicleSequences(events);
      expect(plan.diagnostics).toEqual([]);
      const own=plan.sequences.filter(x=>x.steps.some(s=>s.part.receipt.kind==="temporaryProgramInstall"));
      expect(own.map(x=>[x.condition,x.steps.length])).toEqual([["continuous",4],["continuous",1]]);
      expect(own[0]!.steps.at(-1)!.part.status).toBe("completed");
      expect(own[1]!.steps[0]!.part.status).toBe("completed");
      const replay=replayEvents(before,JSON.parse(JSON.stringify(ended.eventLog.slice(before.eventLog.length))));
      expect(replay.ok).toBe(true);
      expect(getPlayerView(replay.state,side).publicEvents.slice(-5)).toEqual(events);
    }
  });
  it("binds the actual paid three-credit Play across pool and restricted hosted credit",()=>{
    const {before,played,installed}=temporaryProgramInstall("stack",213,false,false,false,false,true);
    expect(played.runner.credits).toBe(before.runner.credits-2);
    const event=getPlayerView(played,"corp").publicEvents.at(-1)!;
    expect(event.publicPayload).toMatchObject({normalCreditsSpent:2,hostedCreditsSpent:1});
    const part=event.publicPayload.chronicleParts!.find(p=>p.receipt.kind==="temporaryProgramInstall")!;
    expect(readTemporaryProgramInstallReceipt(event,part)).toMatchObject({phase:"source",paidCredits:3,paidClicks:1});
    expect(readTemporaryProgramInstallIndependentFacts(event).payment).toEqual({credits:3,clicks:1});
    expectStable(before,installed);
  });
  it("admits only actual source zones and offers no Play without a legal target",()=>{
    const only=temporaryProgramInstall("stack");expect(only.played.pendingChoice!.options.map(o=>o.value)).toEqual(["stack"]);
    const both=temporaryProgramInstall("heap");expect(both.played.pendingChoice!.options.map(o=>o.value)).toEqual(["heap","stack"]);
    const absent:GameState=JSON.parse(JSON.stringify(only.before));
    for(const id of [...absent.runner.stack,...absent.runner.heap]){removeEverywhere(absent,id);absent.runner.grip.push(id);absent.cardInstances[id]!.zone={side:"runner",zone:"grip"};}
    expect(getLegalActions(absent,"runner").some(a=>a.type==="play_event"&&a.payload?.cardId===only.preview)).toBe(false);
  });
  it("concealed candidate twins retain the same public progress, then disclose only the actual installed card",()=>{
    const {before,chosen,selected,installed,target,installedBefore}=temporaryProgramInstall("stack",213,false,true);
    const alternate=chosen.pendingChoice!.options.find(o=>o.selectable!==false&&chosen.cardInstances[o.value as string]?.definitionId===591)!;
    expect(alternate.value).not.toBe(target);
    const altSelected=applyChoice(chosen,"runner",alternate.id);
    expect(altSelected.pendingChoice!.temporaryProgramInstallSelection!.definitionId).toBe(591);
    expect(selected.pendingChoice!.temporaryProgramInstallSelection!.definitionId).toBe(213);
    const altInstalled=applyChoice(altSelected,"runner",`card_${installedBefore[0]}`);
    for(const side of ["runner","corp"] as const){
      const first=getPlayerView(selected,side).publicEvents.at(-1)!;
      const twin=getPlayerView(altSelected,side).publicEvents.at(-1)!;
      expect(first).toEqual(twin);
      expect(first.publicPayload.temporaryProgramInstallLocal!.receipt).toEqual({kind:"temporaryProgramInstall",phase:"memory"});
      const revealed=getPlayerView(installed,side).publicEvents.at(-1)!;
      const altReveal=getPlayerView(altInstalled,side).publicEvents.at(-1)!;
      expect(revealed.publicPayload.publicRevealDefinitionId).toBe(213);
      expect(altReveal.publicPayload.publicRevealDefinitionId).toBe(591);
    }
    expectStable(before,altInstalled);
  });
  it("reports return only after an actual interrupted end-turn tag choice resolves",()=>{
    const {before,installed,target}=temporaryProgramInstall("stack",213,false,false,false,false,false,true);
    const pending=endTemporaryTurn(installed);
    expect(pending.pendingAddTagContinuation?.kind).toBe("end_turn_tag");
    expect(pending.runner.rig.programs).toContain(target);
    expect(pending.eventLog.at(-1)!.publicPayload.temporaryProgramInstallLocal).toBeUndefined();
    const resumed=applyChoice(pending,"runner","pass");
    expect(resumed.runner.grip).toContain(target);
    const event=getPlayerView(resumed,"corp").publicEvents.at(-1)!;
    const part=event.publicPayload.chronicleParts!.find(p=>p.receipt.kind==="temporaryProgramInstall")!;
    expect(readTemporaryProgramInstallReceipt(event,part)).toMatchObject({phase:"returned",boundary:{endingSide:"runner",endingTurnSerial:installed.turnSerial,completionAction:"resolve_choice",completionActor:"runner"},results:[{definitionId:213}]});
    const wrong:PublicGameEvent=JSON.parse(JSON.stringify(event));wrong.publicPayload.actionType="end_turn";
    expect(readTemporaryProgramInstallReceipt(wrong,wrong.publicPayload.chronicleParts!.find(p=>p.receipt.kind==="temporaryProgramInstall")!)).toBeUndefined();
    expectStable(before,resumed);
  });
  it("reports return after actual delayed damage reward continuation, not a tag-specific heuristic",()=>{
    const {before,installed,target}=temporaryProgramInstall("stack",213,false,false,false,false,false,false,true);
    const scheduled=apply(installed,"runner",a=>a.type==="trigger_ability"&&a.payload?.runnerUtilityAbility==="optional_extra_action_with_delayed_damage");
    const pending=endTemporaryTurn(scheduled);
    expect(pending.pendingFirstDamageRewards?.resumeTurn).toBe("runner_end");
    expect(pending.runner.rig.programs).toContain(target);
    expect(pending.eventLog.at(-1)!.publicPayload.temporaryProgramInstallLocal).toBeUndefined();
    const resumed=applyChoice(pending,"runner","draw");
    expect(resumed.pendingFirstDamageRewards).toBeUndefined();
    expect(resumed.runner.grip).toContain(target);
    const event=getPlayerView(resumed,"corp").publicEvents.at(-1)!;
    const part=event.publicPayload.chronicleParts!.find(p=>p.receipt.kind==="temporaryProgramInstall")!;
    expect(readTemporaryProgramInstallReceipt(event,part)).toMatchObject({phase:"returned",boundary:{endingSide:"runner",endingTurnSerial:scheduled.turnSerial,completionAction:"resolve_choice",completionActor:"runner"},results:[{definitionId:213}]});
    expect(event.publicPayload.abilityId).not.toBe("end_turn_tag_if_runner_received_tag");
    expectStable(before,resumed);
  });
  it("rejects current return duty with damaged source or phase coordinates without altering the input",()=>{
    const f=temporaryProgramInstall("stack");
    const installed=installOnHost(f.installed,f.secondHost,f.target);
    expect(installed.cardInstances[f.target]!.temporaryProgramReturnAnchor).toEqual({originStateVersion:f.played.stateVersion,installedStateVersion:f.installed.stateVersion});
    expect(installed.cardInstances[f.secondHost]!.temporaryProgramReturnAnchor).toBeUndefined();
    for(const side of ["runner","corp"] as const)expect(JSON.stringify(getPlayerView(installed,side))).not.toContain("temporaryProgramReturnAnchor");
    expect(JSON.stringify(installed.eventLog)).not.toContain("temporaryProgramReturnAnchor");
    const actionId=getLegalActions(installed,"runner").find(a=>a.type==="end_turn")!.actionId;
    const request={matchId:installed.matchId,side:"runner" as const,actionId,clientKnownStateVersion:installed.stateVersion,idempotencyKey:"counterprobe-duty"};
    const good=applyAction(installed,request);expect(good.ok).toBe(true);expect(good.state.cardInstances[f.target]!.temporaryProgramReturnAnchor).toBeUndefined();
    for(const mutate of [(s:GameState)=>{delete s.cardInstances[f.target]!.temporaryProgramReturnAnchor;delete s.temporaryProgramInstallReturns![0]!.chronicle;},(s:GameState)=>{s.temporaryProgramInstallReturns!.push({cardId:f.target,sourceCardDefinitionId:322});},(s:GameState)=>{s.temporaryProgramInstallReturns=[];},(s:GameState)=>{delete s.temporaryProgramInstallReturns![0]!.chronicle;},(s:GameState)=>{delete s.cardInstances[f.target]!.temporaryProgramReturnAnchor;},(s:GameState)=>{s.temporaryProgramInstallReturns![0]!.cardId=f.secondHost;},(s:GameState)=>{s.temporaryProgramInstallReturns![0]!.sourceCardDefinitionId=315;},(s:GameState)=>{s.temporaryProgramInstallReturns![0]!.chronicle!.sourceDefinitionId=315;},(s:GameState)=>{s.temporaryProgramInstallReturns![0]!.chronicle!.installedStateVersion+=1;},(s:GameState)=>{s.temporaryProgramInstallReturns![0]!.chronicle!.installationOriginStateVersion-=2;}]){
      const damaged:GameState=JSON.parse(JSON.stringify(installed));mutate(damaged);const input=JSON.parse(JSON.stringify(damaged));
      const views=(["runner","corp"] as const).map(side=>getPlayerView(damaged,side));
      const result=applyAction(damaged,request);expect(result.ok,mutate.toString()).toBe(false);expect(result.state).toEqual(input);expect(damaged).toEqual(input);
      expect(result.state.pendingChoice).toEqual(input.pendingChoice);expect(result.state.eventLog).toEqual(input.eventLog);expect(result.state.stateVersion).toBe(input.stateVersion);
      expect((["runner","corp"] as const).map(side=>getPlayerView(result.state,side))).toEqual(views);
    }
  });
  it("rejects contradictory selection mirrors and premature public identities",()=>{
    const {chosen,selected}=temporaryProgramInstall("stack",213,false,true);
    for(const state of [chosen,selected]){
      const event=getPlayerView(state,"corp").publicEvents.at(-1)!;
      const part=event.publicPayload.chronicleParts!.find(p=>p.receipt.kind==="temporaryProgramInstall")!;
      expect(readTemporaryProgramInstallReceipt(event,part)).toBeDefined();
      const corruptions:((p:PublicGameEvent["publicPayload"])=>void)[]=[
        p=>{p.publicRevealTitles=["private title"];},p=>{p.revealedCardInstanceIds=["private candidate"];},p=>{p.cardDefinitionId=597;},p=>{p.targets!.cardDefinitionId=597;},p=>{p.targets!.publicRevealTitles="private title";},p=>{p.targets!.revealedCardInstanceIds="private candidate";},
      ];
      if(state===chosen)corruptions.push(p=>{p.targets!.hiddenZoneAction="foreign";});
      for(const mutate of corruptions){const bad:PublicGameEvent=JSON.parse(JSON.stringify(event));mutate(bad.publicPayload);expect(readTemporaryProgramInstallReceipt(bad,bad.publicPayload.chronicleParts!.find(p=>p.receipt.kind==="temporaryProgramInstall")!)).toBeUndefined();}
    }
  });
  it("keeps independent actual monetary/installation/MU and hosted trash facts under corrupted primary mirrors",()=>{
    const {played,installed}=temporaryProgramInstall("stack",213,false,true);
    const source=getPlayerView(played,"corp").publicEvents.at(-1)!;
    const done=getPlayerView(installed,"corp").publicEvents.at(-1)!;
    const copy=(e:PublicGameEvent):PublicGameEvent=>JSON.parse(JSON.stringify(e));
    const bad=copy(source);bad.publicPayload.chronicleParts![0]!.step=1;
    expect(readTemporaryProgramInstallReceipt(bad,bad.publicPayload.chronicleParts![0]!)).toBeUndefined();
    expect(readTemporaryProgramInstallIndependentFacts(bad).payment).toEqual({credits:3,clicks:1});
    for(const nested of [false,true]){
      const badSource=copy(source);
      if(nested)badSource.publicPayload.targets!.sourceDefinitionId=315;
      else badSource.publicPayload.sourceDefinitionId=315;
      expect(readTemporaryProgramInstallLocal(badSource)).toBeUndefined();
      expect(readTemporaryProgramInstallReceipt(badSource,badSource.publicPayload.chronicleParts![0]!)).toBeUndefined();
      expect(readTemporaryProgramInstallIndependentFacts(badSource).payment).toEqual({credits:3,clicks:1});
      const badInstallSource=copy(done);
      if(nested)badInstallSource.publicPayload.targets!.sourceDefinitionId=315;
      else badInstallSource.publicPayload.sourceDefinitionId=315;
      expect(readTemporaryProgramInstallLocal(badInstallSource)).toBeUndefined();
      expect(readTemporaryProgramInstallReceipt(badInstallSource,badInstallSource.publicPayload.chronicleParts![0]!)).toBeUndefined();
      expect(readTemporaryProgramInstallIndependentFacts(badInstallSource)).toEqual({installed:{zone:"stack",definitionId:213,creditsPaid:0,shuffled:true},muTrashedDefinitionIds:[597]});
    }
    const badInstall=copy(done);badInstall.publicPayload.targets!.installedProgramDefinitionId=597;
    expect(readTemporaryProgramInstallLocal(badInstall)).toBeUndefined();
    expect(readTemporaryProgramInstallIndependentFacts(badInstall)).toEqual({muTrashedDefinitionIds:[597]});
    const badMu=copy(done);badMu.publicPayload.trashedCount=2;
    expect(readTemporaryProgramInstallLocal(badMu)).toBeUndefined();
    expect(readTemporaryProgramInstallIndependentFacts(badMu)).toEqual({installed:{zone:"stack",definitionId:213,creditsPaid:0,shuffled:true}});
    const f=temporaryProgramInstall("stack");const ended=endTemporaryTurn(installOnHost(f.installed,f.guest,f.target));
    const returned=getPlayerView(ended,"corp").publicEvents.at(-1)!;
    const badReturn=copy(returned);badReturn.publicPayload.returnedCardDefinitionIds="597";
    expect(readTemporaryProgramInstallLocal(badReturn)).toBeUndefined();
    expect(readTemporaryProgramInstallIndependentFacts(badReturn)).toEqual({hostTrashedDefinitionIds:[591]});
    const badGuest=copy(returned);badGuest.publicPayload.trashedCount=2;
    expect(readTemporaryProgramInstallLocal(badGuest)).toBeUndefined();
    expect(readTemporaryProgramInstallIndependentFacts(badGuest).returnedDefinitionIds).toEqual([213]);
  });
});

describe("Temporary program native Shared N1 mirrors",()=>{
  it("rejects all non-emitted Heap card aliases and contradictory actor/action mirrors while preserving independent facts",()=>{
    const fixture=temporaryProgramInstall("heap",213,false,true);
    const copy=(e:PublicGameEvent):PublicGameEvent=>JSON.parse(JSON.stringify(e));
    const own=(e:PublicGameEvent)=>e.publicPayload.chronicleParts!.find(p=>p.receipt.kind==="temporaryProgramInstall")!;
    for(const side of ["runner","corp"] as const){
      const installed=getPlayerView(fixture.installed,side).publicEvents.at(-1)!;
      expect(installed.publicPayload.cardDefinitionId).toBeUndefined();
      expect(readTemporaryProgramInstallReceipt(installed,own(installed))).toMatchObject({phase:"installed",definitionId:213});
      const independentInstall={installed:{zone:"heap",definitionId:213,creditsPaid:0,shuffled:true},muTrashedDefinitionIds:[597]};
      for(const value of [213,597]){
        const mutations:((p:PublicGameEvent["publicPayload"])=>void)[]=[
          p=>{p.cardDefinitionId=value;},
          p=>{p.targets={...p.targets,cardDefinitionId:value};},
          p=>{p.amounts={...p.amounts,cardDefinitionId:value};},
          p=>{p.cardDefinitionId=value;p.targets={...p.targets,cardDefinitionId:value};},
        ];
        for(const mutate of mutations){
          const damaged=copy(installed);mutate(damaged.publicPayload);
          expect(readTemporaryProgramInstallLocal(damaged)).toBeUndefined();
          expect(readTemporaryProgramInstallReceipt(damaged,own(damaged))).toBeUndefined();
          expect(readTemporaryProgramInstallIndependentFacts(damaged)).toEqual(independentInstall);
        }
      }
      for(const stage of ["played","chosen","selected","installed"] as const){
        const original=getPlayerView(fixture[stage],side).publicEvents.at(-1)!;
        expect(readTemporaryProgramInstallLocal(original)).toBeDefined();
        expect(readTemporaryProgramInstallReceipt(original,own(original))).toBeDefined();
        for(const field of ["actor","actionType"] as const){
          const damaged=copy(original);
          damaged.publicPayload.targets={...damaged.publicPayload.targets,[field]:field==="actor"?"corp":"end_turn"};
          expect(readTemporaryProgramInstallLocal(damaged)).toBeUndefined();
          expect(readTemporaryProgramInstallReceipt(damaged,own(damaged))).toBeUndefined();
          if(stage==="played")expect(readTemporaryProgramInstallIndependentFacts(damaged).payment).toEqual({credits:3,clicks:1});
          if(stage==="installed")expect(readTemporaryProgramInstallIndependentFacts(damaged)).toEqual(independentInstall);
        }
      }
    }
  });
});

describe("Temporary program actual departure lifecycle",()=>{
  it.each(["guest","host","microtech"] as const)("uses real trash/backup offers and proves end-turn outcome after %s departure",kind=>{
    const f=temporaryProgramDeparture(kind);
    expect(f.hosted.cardInstances[f.guest]!.hostedOn).toBe(f.target);
    expect(f.hosted.temporaryProgramInstallReturns).toHaveLength(1);
    expect(f.ended.runner.heap).toContain(f.guest);
    if(kind==="guest"){
      expect(f.departed.runner.heap).toContain(f.guest);
      expect(f.departed.temporaryProgramInstallReturns).toHaveLength(1);
      expect(f.ended.runner.grip).toContain(f.target);
      expect(f.ended.eventLog.at(-1)!.publicPayload.temporaryProgramInstallLocal!.receipt).toMatchObject({phase:"returned",results:[{definitionId:213,trashedDefinitionIds:[]}]});
    }else{
      expect(f.departed.temporaryProgramInstallReturns).toEqual([]);
      expect(f.departed.cardInstances[f.target]!.temporaryProgramReturnAnchor).toBeUndefined();
      expect(f.ended.eventLog.at(-1)!.publicPayload.temporaryProgramInstallLocal).toBeUndefined();
      expect(f.ended.runner.grip).not.toContain(f.target);
      if(kind==="host")expect(f.ended.runner.heap).toContain(f.target);
      else{
        expect(f.backup!.specialZones!.setAside).toContain(f.target);
        expect(f.recovered!.runner.grip).toContain(f.target);
        expect(f.reinstalled!.runner.rig.programs).toContain(f.target);
        expect(f.ended.runner.rig.programs).toContain(f.target);
        expect(f.ended.cardInstances[f.target]!.temporaryProgramReturnAnchor).toBeUndefined();
      }
    }
    expect(f.ended.temporaryProgramInstallReturns).toEqual([]);
    expectStable(f.before,f.ended);
  });
});

describe("Temporary program native Shared N2 phase aliases",()=>{
  it("rejects alternate install/search aliases from either source while preserving independently bound real consequences",()=>{
    for(const zone of ["stack","heap"] as const){
      const f=temporaryProgramInstall(zone,213,false,true);
      for(const side of ["runner","corp"] as const){
        const e=getPlayerView(f.installed,side).publicEvents.at(-1)!;
        const own=(event:PublicGameEvent)=>event.publicPayload.chronicleParts!.find(p=>p.receipt.kind==="temporaryProgramInstall")!;
        const expected={installed:{zone,definitionId:213,creditsPaid:0,shuffled:true},muTrashedDefinitionIds:[597]};
        expect(readTemporaryProgramInstallLocal(e)).toMatchObject({phase:"installed",zone,definitionId:213});
        expect(readTemporaryProgramInstallReceipt(e,own(e))).toMatchObject({phase:"installed",zone,definitionId:213});
        expect(readTemporaryProgramInstallIndependentFacts(e)).toEqual(expected);
        for(const [field,values] of [["installedCardDefinitionId",[213,597]],["searchedZone",["runner_stack","runner_heap"]]] as const){
          expect(e.publicPayload[field]).toBeUndefined();expect(e.publicPayload.targets?.[field]).toBeUndefined();expect(e.publicPayload.amounts?.[field]).toBeUndefined();
          for(const [slot,value] of (["flat","targets","amounts"] as const).flatMap(slot=>(field==="searchedZone"&&slot==="amounts"?[1]:[...values]).map(value=>[slot,value] as const))){
            const bad:PublicGameEvent=JSON.parse(JSON.stringify(e));
            if(slot==="flat")bad.publicPayload[field]=value;
            else if(slot==="targets")bad.publicPayload.targets={...bad.publicPayload.targets,[field]:value};
            else bad.publicPayload.amounts={...bad.publicPayload.amounts,[field]:Number(value)};
            expect(readTemporaryProgramInstallLocal(bad)).toBeUndefined();
            expect(readTemporaryProgramInstallReceipt(bad,own(bad))).toBeUndefined();
            expect(readTemporaryProgramInstallIndependentFacts(bad)).toEqual(expected);
          }
        }
      }
    }
  });
});
