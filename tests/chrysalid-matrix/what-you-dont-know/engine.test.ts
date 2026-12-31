import { expect, it } from "vitest";
import { applyAction, getLegalActions, getPlayerView, hashState, replayEvents } from "../../../packages/engine/src/index";
import { readChoiceBindings } from "../../../packages/shared/src/index";
import { assertReplay, choose, exposure, scopedExposureMinimal } from "./fixture";

it.each([false, true])("native scoped batch (paid prevention=%s) binds actual actions, positions, public views and replay", (prevent) => {
  const traces = ([491, 435] as const).map(otherDefinition => {
    const f = scopedExposureMinimal(prevent, otherDefinition);
    const opening = f.opened.eventLog.at(-1)!;
    expect(f.playOffer.costs[0]).toMatchObject({ credits: 1, clicks: 1 });
    expect(f.opened.runner.credits).toBe(f.s.runner.credits - 1);
    expect(f.opened.runner.clicks).toBe(f.s.runner.clicks - 1);
    expect(f.opened.runner.heap).toContain(f.source);
    expect(f.opened.pendingChoice).toMatchObject({
      source: "scoped_exposure.choose_ice_fort", side: "runner",
      sourceCardInstanceId: f.source, sourceCardDefinitionId: 1071,
      stateVersion: f.opened.stateVersion, visibility: "private_to_side",
      options: expect.arrayContaining([expect.objectContaining({
        id: "fort_r1", value: "r1", metadata: { amount: 2, targetServerId: "r1" },
      })]),
    });
    expect(opening.publicPayload).toMatchObject({
      actor: "runner", actionType: "play_event", cardDefinitionId: 1071,
      hiddenZoneAction: "scoped_exposure_choose_fort",
      actionCostClicks: 1,
      creditChanges: [{ side: "runner", before: f.s.runner.credits, after: f.s.runner.credits - 1 }],
    });
    expect(opening.publicPayload.turnActionOrdinalStart).toBe(1);
    expect(opening.publicPayload.turnActionOrdinalEnd).toBe(1);
    expect(opening.publicPayload.publicRevealDefinitionIds).toBeUndefined();
    expect(getPlayerView(f.opened, "corp").pendingChoice).toBeUndefined();

    if (prevent) {
      expect(f.selected.pendingChoice).toMatchObject({
        side: "corp", stateVersion: f.selected.stateVersion,
        source: expect.stringContaining("corp.expose_prevention"),
      });
      expect(readChoiceBindings(f.selected.pendingChoice?.source, "corp.expose_prevention")).toMatchObject({
        sourceCardId: f.source, sourceDefinitionId: 1071, targetCardId: f.inner, scope: "any_installed",
      });
      expect(f.selected.pendingScopedExposure).toMatchObject({
        stage:"prevention",processed:[],
        sourceCardId: f.source, sourceDefinitionId: 1071, current: f.inner,
        remaining: [{ cardId: f.outer, serverId: "r1", area: "ice", index: 1 }],
        revealed: [],
      });
      expect(f.blocked?.corp.credits).toBe(f.selected.corp.credits - 1);
      expect(f.blocked?.pendingScopedExposure).toMatchObject({
        stage:"prevention",processed:["prevented"],
        sourceCardId: f.source, sourceDefinitionId: 1071, current: f.outer,
        remaining: [], revealed: [],
      });
      expect(f.blocked?.pendingChoice).toMatchObject({
        side: "corp", stateVersion: f.blocked?.stateVersion,
        source: expect.stringContaining("corp.expose_prevention"),
      });
      expect(readChoiceBindings(f.blocked?.pendingChoice?.source, "corp.expose_prevention")).toMatchObject({
        sourceCardId: f.source, sourceDefinitionId: 1071, targetCardId: f.outer, scope: "any_installed",
      });
      expect(f.blocked?.eventLog.at(-1)?.publicPayload).toMatchObject({
        actor: "corp", actionType: "resolve_choice",
        creditChanges: [{ side: "corp", before: f.selected.corp.credits, after: f.selected.corp.credits - 1 }],
      });
      expect(f.reviewed.corp.credits).toBe(f.blocked?.corp.credits);
      expect(getPlayerView(f.blocked!, "runner").servers.find(s => s.id === "r1")?.ice.map(c => c.known)).toEqual([false, false]);
    }

    expect(f.reviewed.pendingScopedExposure).toMatchObject({stage:"review",remaining:[],revealed:prevent?[f.outer]:[f.inner,f.outer],processed:prevent?["prevented","revealed"]:["revealed","revealed"]});
    expect(f.reviewed.pendingScopedExposure?.current).toBeUndefined();
    expect(f.reviewed.pendingChoice).toMatchObject({
      source: expect.stringContaining("p3_36.expose_installed_cards_review"),
      side: "runner", stateVersion: f.reviewed.stateVersion,
      options: [{ id: "done", value: "done", label: "Ansehen beenden" }],
    });
    expect(readChoiceBindings(f.reviewed.pendingChoice?.source, "p3_36.expose_installed_cards_review")).toEqual({
      targetCardIds: prevent ? [f.outer] : [f.inner, f.outer],
      sourceCardId: f.source, sourceDefinitionId: 1071, stateVersion: f.reviewed.stateVersion,
    });
    const recorded = f.reviewed.eventLog.at(-1)!.publicPayload;
    const count = prevent ? 1 : 2;
    expect(recorded).toMatchObject({
      scopedFortExposureResolved: true, scopedFortExposureSourceDefinitionId: 1071,
      scopedFortExposureCount: count, publicRevealKind: "expose",
      publicRevealDefinitionIds: prevent ? "449" : "449,449",
      exposedServerIds: prevent ? "r1" : "r1,r1",
      exposedPositionKeys: prevent ? "ice:1" : "ice:0,ice:1",
    });
    expect(f.reviewed.cardInstances[f.inner]).toMatchObject({ faceup: false, rezzed: false });
    expect(f.reviewed.cardInstances[f.outer]).toMatchObject({ faceup: false, rezzed: false });
    const runner = getPlayerView(f.reviewed, "runner");
    const corp = getPlayerView(f.reviewed, "corp");
    expect(runner.servers.find(s => s.id === "r1")!.ice.map(c => c.definitionId)).toEqual(prevent ? [undefined, 449] : [449, 449]);
    expect(corp.servers.find(s => s.id === "r1")!.ice.map(c => c.definitionId)).toEqual([449, 449]);
    expect(runner.servers.find(s => s.id === "r1")!.root[0]!.known).toBe(false);
    expect(runner.servers.find(s => s.id === "rd")!.ice[0]!.known).toBe(false);
    expect(corp.servers.find(s => s.id === "rd")!.ice[0]!.definitionId).toBe(otherDefinition);
    expect(f.done.pendingChoice).toBeUndefined();
    expect(f.done.pendingScopedExposure).toBeUndefined();
    expect(f.done.runner.credits).toBe(f.opened.runner.credits);
    expect(f.done.runner.clicks).toBe(f.opened.runner.clicks);
    expect(f.done.corp.credits).toBe(f.s.corp.credits - (prevent ? 1 : 0));
    const events = f.done.eventLog.slice(f.s.eventLog.length);
    expect(events.map(e => e.publicPayload.hiddenZoneAction)).toEqual(prevent
      ? ["scoped_exposure_choose_fort", "expose_prevention_choice", "expose_prevention_choice", "scoped_fort_exposure", "schematics_search_engine_expose_installed_cards_finish"]
      : ["scoped_exposure_choose_fort", "scoped_fort_exposure", "schematics_search_engine_expose_installed_cards_finish"]);
    expect(events.map(e => e.stateVersionAfter)).toEqual(events.map((_, index) => f.s.stateVersion + index + 1));
    expect(events.filter(e => e.publicPayload.scopedFortExposureResolved === true)).toHaveLength(1);
    expect(events.filter(e => e.publicPayload.actionCostClicks !== undefined).map(e => e.publicPayload.actionCostClicks)).toEqual([1]);
    expect(events.at(-1)?.publicPayload.publicRevealDefinitionIds).toBeUndefined();
    expect(events.at(-1)?.publicPayload.sourceDefinitionId).toBe(1071);
    expect(f.done.randomCounter).toBe(f.s.randomCounter);
    const replay = replayEvents(f.s, events);
    expect(replay.ok).toBe(true);
    expect(hashState(replay.state)).toBe(hashState(f.done));
    const projection = (state: typeof f.done) => (["runner", "corp"] as const).map(side =>
      getPlayerView(state, side).publicEvents.filter(e => e.stateVersionAfter > f.s.stateVersion),
    );
    expect(projection(replay.state)).toEqual(projection(f.done));
    // Direct native state mutation changes only the controlled unselected
    // installation definition; both sides' public event projections agree.
    for (const projected of projection(f.done)) {
      expect(projected.find(e => e.publicPayload.scopedFortExposureResolved)?.publicPayload).toMatchObject({
        scopedFortExposureCount: count,
        publicRevealDefinitionIds: prevent ? "449" : "449,449",
        exposedPositionKeys: prevent ? "ice:1" : "ice:0,ice:1",
      });
      for (const event of projected)
        for (const hidden of [f.contents, f.other, ...(prevent ? [f.inner] : [])])
          expect(JSON.stringify(event.publicPayload)).not.toContain(hidden);
    }
    return projection(f.done);
  });
  expect(traces[0]).toEqual(traces[1]);
});

it("a legal empty Fort exposes nothing, and already-visible ICE adds no duplicate reveal", () => {
  const f = exposure({ known: true });
  const empty = choose(f.opened, "runner", "fort_archives");
  expect(empty.pendingChoice).toBeUndefined();
  const visible = choose(f.opened, "runner", "fort_r1");
  const e = getPlayerView(visible, "runner").publicEvents.find(
    (e) => e.publicPayload.scopedFortExposureResolved === true,
  )?.publicPayload;
  expect(e?.scopedFortExposureCount).toBe(1);
  expect(e?.publicRevealDefinitionIds).toBe("449");
  assertReplay(f.s, empty);
  assertReplay(f.s, visible);
});
it("rejects a mismatched current Fort option before exposing any card (controlled binding fault)", () => {
  const f = exposure({ duplicateIce: true });
  const changed = structuredClone(f.opened);
  const choice = changed.pendingChoice!;
  choice.options.find(o => o.id === "fort_r1")!.value = "rd";
  const offered = getLegalActions(changed, "runner").find(a => a.type === "resolve_choice");
  expect(offered).toBeDefined();
  const snapshot = structuredClone(changed);
  const result = applyAction(changed, {
    matchId: changed.matchId, side: "runner", actionId: offered!.actionId,
    clientKnownStateVersion: changed.stateVersion,
    selectedChoices: { choiceId: choice.choiceId, selectedOptionIds: ["fort_r1"] },
  });
  expect(result.ok).toBe(false);
  if (!result.ok) expect(result.error).toEqual({ code: "ERR_INVALID_TARGET", message: "scoped_exposure_fort_choice_invalid" });
  expect(changed).toEqual(snapshot);
  expect(result.state).toEqual(snapshot);
  for (const side of ["runner", "corp"] as const)
    expect(getPlayerView(result.state, side)).toEqual(getPlayerView(snapshot, side));
});

import { projectChronicleSequences,readChosenExposureReceipt,bindChoiceSource,type GameState,type ScopedExposureReceipt } from "../../../packages/shared/src/index";
import { scopedExposureVariants,secondScopePlay,assertScopeNative } from "./fixture";
const scope="all_ice_single_fort" as const;
const target=(index:number)=>({definitionId:449,serverId:"r1" as const,area:"ice" as const,index});
const open={kind:"exposure",phase:"scopeSelection",scope,paidCredits:1} as const;
const prevent = (reaction?:ScopedExposureReceipt["reaction"]):ScopedExposureReceipt=>({kind:"exposure",phase:"scopePrevention",scope,...(reaction&&{reaction})});
const review=(targets:ReturnType<typeof target>[],reaction?:ScopedExposureReceipt["reaction"]):ScopedExposureReceipt=>({kind:"exposure",phase:"scopeReview",scope,targets,...(reaction&&{reaction})});
const done={kind:"exposure",phase:"scopeClosed",scope} as const;
it.each([false,true])("Scope common receipt on actual duplicate-definition ICE, separate payment=%s",(paid)=>{
 const f=scopedExposureMinimal(paid);assertScopeNative(f.s,f.done,paid?[open,prevent(),prevent({decision:"use",sourceDefinitionId:114,paidCredits:1}),review([target(1)],{decision:"pass"}),done]:[open,review([target(0),target(1)]),done]);
 expect(f.opened.pendingScopedExposure?.origin).toMatchObject({sourceCardId:f.source,sourceDefinitionId:1071,actionId:f.playOffer.actionId,originStateVersion:f.opened.stateVersion,turnSerial:f.s.turnSerial,paidCredits:1});
});
it.each(["rez","allPrevented","empty","known"] as const)("Scope actual %s terminal path",mode=>{
 const f=scopedExposureVariants(mode);const pay={decision:"use",sourceDefinitionId:114,paidCredits:1} as const;
 const zero:ScopedExposureReceipt={kind:"exposure",phase:"scopeResolved",scope,targets:[]};
 const expected=mode==="rez"?[open,prevent(),prevent({decision:"rez",sourceDefinitionId:114,paidCredits:0}),prevent(pay),review([target(1)],{decision:"pass"}),done]:mode==="allPrevented"?[open,prevent(),prevent(pay),{...zero,reaction:pay} as ScopedExposureReceipt]:mode==="empty"?[open,zero]:[open,review([target(0)]),done];
 assertScopeNative(f.s,f.done,expected);
 expect(f.done.pendingScopedExposure).toBeUndefined();expect(f.done.pendingChoice).toBeUndefined();
 expect(f.done.corp.credits).toBe(f.s.corp.credits-(mode==="rez"?1:mode==="allPrevented"?2:0));
 expect(f.done.runner.credits).toBe(f.s.runner.credits-1);
 for(const state of f.steps)if(state.pendingChoice){const visible=getPlayerView(state,state.pendingChoice.side).pendingChoice;expect(JSON.stringify(visible)).not.toContain("scopedExposureOrigin");expect(JSON.stringify(visible)).not.toContain("scopedExposureSelection");expect(JSON.stringify(visible)).not.toContain("exposureChronicle");}
});
function rejectedScope(state:GameState,id:string,message:string){
 const choice=state.pendingChoice!,action=getLegalActions(state,choice.side).find(a=>a.type==="resolve_choice")!;
 expect(action).toBeDefined();expect(choice.options.some(o=>o.id===id)).toBe(true);
 const snapshot=structuredClone(state);const result=applyAction(state,{matchId:state.matchId,side:choice.side,actionId:action.actionId,clientKnownStateVersion:state.stateVersion,selectedChoices:{choiceId:choice.choiceId,selectedOptionIds:[id]}});
 expect(result.ok).toBe(false);if(!result.ok)expect(result.error).toEqual({code:"ERR_INVALID_TARGET",message});
 expect(result.state).toEqual(snapshot);expect(state).toEqual(snapshot);expect(hashState(result.state)).toBe(hashState(snapshot));
 for(const side of ["runner","corp"] as const)expect(getPlayerView(result.state,side)).toEqual(getPlayerView(snapshot,side));
}
it("two actual same-definition plays stay distinct; wrong older source fails at current owner",()=>{
 const first=scopedExposureMinimal(true,491,true),second=secondScopePlay(first);
 expect(second.source).not.toBe(first.source);expect(second.opened.runner.heap).toContain(first.source);expect(second.opened.runner.heap).toContain(second.source);
 const normal=choose(second.opened,"runner","fort_rd"),reviewed=choose(normal,"corp","pass"),finished=choose(reviewed,"runner","done");
 expect(finished.pendingChoice).toBeUndefined();assertReplay(first.s,finished);
 const twin=structuredClone(second.opened);twin.pendingChoice!.sourceCardInstanceId=first.source;
 rejectedScope(twin,"fort_rd","scoped_exposure_selection_origin_invalid");
 const changed=structuredClone(second.opened);changed.pendingScopedExposure!.origin!.actionId=first.playOffer.actionId;changed.pendingChoice!.scopedExposureOrigin!.actionId=first.playOffer.actionId;
 rejectedScope(changed,"fort_rd","scoped_exposure_origin_invalid");
 const wrongResponse=structuredClone(normal);wrongResponse.pendingChoice!.source=bindChoiceSource("corp.expose_prevention",{targetCardId:first.other,sourceCardId:first.source,sourceDefinitionId:1071,scope:"any_installed"});
 rejectedScope(wrongResponse,"pass","scoped_exposure_prevention_binding_invalid");
 const wrongReview=structuredClone(reviewed);wrongReview.pendingChoice!.source=bindChoiceSource("p3_36.expose_installed_cards_review",{targetCardIds:[first.other],sourceCardId:first.source,sourceDefinitionId:1071,stateVersion:wrongReview.stateVersion});
 rejectedScope(wrongReview,"done","scoped_exposure_review_binding_invalid");
 const later=getPlayerView(finished,"runner").publicEvents.filter(e=>e.stateVersionAfter>first.s.stateVersion);
 expect(projectChronicleSequences(later).sequences).toHaveLength(2);
});
it("current scope mutations reject before actual selection, prevention or review (synthetic binding fault)",()=>{
 const f=scopedExposureMinimal(true);
 const version=structuredClone(f.opened);version.pendingChoice!.exposureChronicle!.lastReportedStateVersion!-=1;
 expect(hashState(version)).not.toBe(hashState(f.opened));rejectedScope(version,"fort_r1","scoped_exposure_choice_origin_invalid");
 const turn=structuredClone(f.opened);turn.pendingScopedExposure!.origin!.turnSerial+=1;rejectedScope(turn,"fort_r1","scoped_exposure_origin_invalid");
 const scopeChanged=structuredClone(f.opened);scopeChanged.pendingScopedExposure!.origin!.profile="one_card_each_of_distinct_forts";rejectedScope(scopeChanged,"fort_r1","scoped_exposure_origin_invalid");
 const response=structuredClone(f.selected);response.pendingChoice!.source=bindChoiceSource("corp.expose_prevention",{targetCardId:f.outer,sourceCardId:f.source,sourceDefinitionId:1071,scope:"any_installed"});
 rejectedScope(response,"pass","scoped_exposure_prevention_binding_invalid");
 const old=structuredClone(f.selected);delete old.pendingScopedExposure!.origin;delete old.pendingChoice!.scopedExposureOrigin;
 rejectedScope(old,"pass","scoped_exposure_origin_invalid");
 const missingBatch=structuredClone(f.selected);delete missingBatch.pendingScopedExposure;delete missingBatch.pendingChoice!.scopedExposureOrigin;
 expect(missingBatch.pendingChoice!.scopedExposureSelection).toBeDefined();rejectedScope(missingBatch,"pass","scoped_exposure_origin_invalid");
 const legacyLooking=structuredClone(missingBatch);delete legacyLooking.pendingChoice!.scopedExposureSelection;
 rejectedScope(legacyLooking,"pass","scoped_exposure_origin_invalid");
 for(const field of ["origin","cursor","slot","selection"] as const){
   const corrupted=structuredClone(f.selected);
   const object=field==="origin"?corrupted.pendingChoice!.scopedExposureOrigin!:field==="cursor"?corrupted.pendingChoice!.exposureChronicle!:field==="slot"?corrupted.pendingChoice!.scopedExposureSelection!.slots[0]!:corrupted.pendingChoice!.scopedExposureSelection!;
   Object.assign(object,{contradictoryExtra:"must-not-be-erased"});
   expect(hashState(corrupted)).not.toBe(hashState(f.selected));rejectedScope(corrupted,"pass","scoped_exposure_choice_origin_invalid");
 }
 const canonical=structuredClone(f.selected);delete canonical.pendingScopedExposure!.chronicle;delete canonical.pendingChoice!.scopedExposureOrigin;delete canonical.pendingChoice!.scopedExposureSelection;delete canonical.pendingChoice!.exposureChronicle;
 expect(hashState(canonical)).toBe(hashState(f.selected));rejectedScope(canonical,"pass","scoped_exposure_origin_invalid");
 const invalidStep=structuredClone(f.selected);invalidStep.pendingScopedExposure!.chronicle!.step=-1;invalidStep.pendingChoice!.exposureChronicle!.step=-1;
 expect(hashState(invalidStep)).not.toBe(hashState(f.selected));rejectedScope(invalidStep,"pass","scoped_exposure_origin_invalid");
 const slot=structuredClone(f.selected);slot.pendingScopedExposure!.remaining[0]!.index=0;
 rejectedScope(slot,"pass","scoped_exposure_target_slot_changed");
 const close=structuredClone(f.reviewed);close.pendingChoice!.source=bindChoiceSource("p3_36.expose_installed_cards_review",{targetCardIds:[f.inner],sourceCardId:f.source,sourceDefinitionId:1071,stateVersion:close.stateVersion});
 rejectedScope(close,"done","scoped_exposure_review_binding_invalid");
});

it("N1 actual offered heap grant scope play and continuations (positive grip control)",()=>{
 const grip=scopedExposureMinimal(true);expect(grip.opened.runner.heap).toContain(grip.source);
 expect(grip.opened.pendingScopedExposure!.origin).not.toHaveProperty("heapPlayGrantSourceId");
 expect(grip.opened.pendingScopedExposure!.origin).not.toHaveProperty("heapPlayGrantDefinitionId");
 const f=scopedExposureMinimal(true,491,false,true);
 expect(f.playOffer.payload).toMatchObject({runnerHeapTopPlayGrantSourceId:f.grant,runnerHeapTopPlayGrantDefinitionId:1300});
 expect(f.opened.specialZones?.removedFromGame).toContain(f.source);
 expect(f.opened.cardInstances[f.source]?.playedFromHeapTurnSerial).toBe(f.s.turnSerial);
 expect(f.opened.pendingScopedExposure!.origin).toMatchObject({heapPlayGrantSourceId:f.grant,heapPlayGrantDefinitionId:1300,actionId:f.playOffer.actionId,turnSerial:f.s.turnSerial,sourceCardId:f.source});
 expect(f.opened.eventLog.at(-1)!.publicPayload).toMatchObject({actionCostClicks:1,turnActionOrdinalStart:1,turnActionOrdinalEnd:1,runnerHeapTopPrepRemoved:true});
 expect(f.done.pendingChoice).toBeUndefined();
 expect(f.done.runner.credits).toBe(f.s.runner.credits-1);expect(f.done.corp.credits).toBe(f.s.corp.credits-1);
 for(const side of ["runner","corp"] as const)for(const e of getPlayerView(f.done,side).publicEvents.filter(e=>e.stateVersionAfter>f.s.stateVersion)){
   const parts=JSON.stringify(e.publicPayload.chronicleParts);expect(parts).not.toContain(f.grant!);expect(parts).not.toContain(f.source);expect(parts).not.toContain("heapPlayGrant");
 }
 assertScopeNative(f.s,f.done,[open,prevent(),prevent({decision:"use",sourceDefinitionId:114,paidCredits:1}),review([target(1)],{decision:"pass"}),done]);
});

it("N1 true Heap grant zero result and actual same-turn older RFG source rejection",()=>{
 const zero=scopedExposureVariants("empty",true);
 assertScopeNative(zero.s,zero.done,[open,{kind:"exposure",phase:"scopeResolved",scope,targets:[]}]);
 expect(zero.done.pendingScopedExposure).toBeUndefined();expect(zero.done.specialZones?.removedFromGame).toContain(zero.source);
 const first=scopedExposureMinimal(true,491,true,true),second=secondScopePlay(first);
 expect(second.source).not.toBe(first.source);expect(second.playOffer.payload?.runnerHeapTopPlayGrantSourceId).toBe(first.grant);
 expect(second.opened.specialZones?.removedFromGame).toContain(first.source);expect(second.opened.specialZones?.removedFromGame).toContain(second.source);
 expect(second.opened.cardInstances[first.source]?.playedFromHeapTurnSerial).toBe(second.opened.turnSerial);
 expect(second.opened.cardInstances[second.source]?.playedFromHeapTurnSerial).toBe(second.opened.turnSerial);
 expect(second.opened.eventLog.at(-1)!.publicPayload).toMatchObject({actionCostClicks:1,turnActionOrdinalStart:2,turnActionOrdinalEnd:2});
 const prevention=choose(second.opened,"runner","fort_rd"),reviewed=choose(prevention,"corp","pass"),finished=choose(reviewed,"runner","done");
 assertReplay(first.s,finished);
 const old=structuredClone(second.opened);old.pendingChoice!.sourceCardInstanceId=first.source;
 rejectedScope(old,"fort_rd","scoped_exposure_selection_origin_invalid");
 const wrongAction=structuredClone(second.opened);wrongAction.pendingScopedExposure!.origin!.actionId=first.playOffer.actionId;wrongAction.pendingChoice!.scopedExposureOrigin!.actionId=first.playOffer.actionId;
 rejectedScope(wrongAction,"fort_rd","scoped_exposure_origin_invalid");
 const oldResponse=structuredClone(prevention);oldResponse.pendingChoice!.source=bindChoiceSource("corp.expose_prevention",{targetCardId:first.other,sourceCardId:first.source,sourceDefinitionId:1071,scope:"any_installed"});
 rejectedScope(oldResponse,"pass","scoped_exposure_prevention_binding_invalid");
 const oldReview=structuredClone(reviewed);oldReview.pendingChoice!.source=bindChoiceSource("p3_36.expose_installed_cards_review",{targetCardIds:[first.other],sourceCardId:first.source,sourceDefinitionId:1071,stateVersion:oldReview.stateVersion});
 rejectedScope(oldReview,"done","scoped_exposure_review_binding_invalid");
});
it("N1 disallows unproven RFG, stale turn, inactive or changed private heap grant before current selection/response",()=>{
 const f=scopedExposureMinimal(true,491,false,true);
 const missing=structuredClone(f.opened);delete missing.pendingScopedExposure!.origin!.heapPlayGrantSourceId;delete missing.pendingScopedExposure!.origin!.heapPlayGrantDefinitionId;delete missing.pendingChoice!.scopedExposureOrigin!.heapPlayGrantSourceId;delete missing.pendingChoice!.scopedExposureOrigin!.heapPlayGrantDefinitionId;
 expect(hashState(missing)).not.toBe(hashState(f.opened));rejectedScope(missing,"fort_r1","scoped_exposure_origin_invalid");
 const stale=structuredClone(f.opened);stale.cardInstances[f.source]!.playedFromHeapTurnSerial!-=1;
 rejectedScope(stale,"fort_r1","scoped_exposure_origin_invalid");
 const changedGrant=structuredClone(f.selected);changedGrant.pendingScopedExposure!.origin!.heapPlayGrantSourceId=f.source;changedGrant.pendingChoice!.scopedExposureOrigin!.heapPlayGrantSourceId=f.source;
 expect(hashState(changedGrant)).not.toBe(hashState(f.selected));rejectedScope(changedGrant,"pass","scoped_exposure_origin_invalid");
 const inactive=structuredClone(f.selected);inactive.cardInstances[f.grant!]!.faceup=false;
 rejectedScope(inactive,"pass","scoped_exposure_origin_invalid");
 const unsupported=structuredClone(f.selected);delete unsupported.cardInstances[f.source]!.playedFromHeapTurnSerial;
 rejectedScope(unsupported,"pass","scoped_exposure_origin_invalid");
 const mirrorOnly=structuredClone(f.selected);mirrorOnly.pendingChoice!.scopedExposureOrigin!.heapPlayGrantDefinitionId=1071;
 expect(hashState(mirrorOnly)).not.toBe(hashState(f.selected));rejectedScope(mirrorOnly,"pass","scoped_exposure_choice_origin_invalid");
 const halfPair=structuredClone(f.selected);delete halfPair.pendingChoice!.scopedExposureOrigin!.heapPlayGrantDefinitionId;
 expect(hashState(halfPair)).not.toBe(hashState(f.selected));rejectedScope(halfPair,"pass","scoped_exposure_choice_origin_invalid");
});
