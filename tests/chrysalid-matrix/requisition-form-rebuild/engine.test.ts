import { expect, it } from "vitest";
import {
  toCorpTurnFromRunnerMain,
  toRunnerTurnFromCorpMain,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { getPlayerView } from "../../../packages/engine/src/index";
import {
  archives,
  assertReplay,
  choose,
  hasPlay,
  opened,
  scenario,
} from "./fixture";

it("requires a successful Archives run from the current Runner turn", () => {
  const f = scenario();
  expect(hasPlay(f.state, f.source)).toBe(false);
  const success = archives(f.state);
  expect(success.runnerTurnRunHistory?.current).toContain("archives");
  expect(hasPlay(success, f.source)).toBe(true);
  assertReplay(f.state, success);
  const next = toRunnerTurnFromCorpMain(toCorpTurnFromRunnerMain(success));
  expect(hasPlay(next, f.source)).toBe(false);
});

it("caps different Forts at five; rejects same-Fort, duplicate, and stale slots", () => {
  const f = opened();
  expect(f.opened.runner.credits).toBe(f.success.runner.credits - 2);
  const choice = f.opened.pendingChoice!;
  expect(choice.maxSelections).toBe(5);
  const options = getPlayerView(f.opened, "runner").pendingChoice!.options;
  expect(getPlayerView(f.opened, "corp").pendingChoice).toBeUndefined();
  expect(
    JSON.stringify(getPlayerView(f.opened, "runner").pendingChoice),
  ).not.toContain(f.ice);
  const pair = options.filter((o) => o.metadata?.targetServerId === "r1");
  expect(pair).toHaveLength(2);
  expect(() =>
    choose(
      f.opened,
      pair.map((o) => o.id),
    ),
  ).toThrow();
  expect(() => choose(f.opened, [pair[0]!.id, pair[0]!.id])).toThrow();
  const distinct = [
    ...new Map(options.map((o) => [o.metadata?.targetServerId, o.id])).values(),
  ];
  expect(distinct).toHaveLength(6);
  expect(() => choose(f.opened, distinct)).toThrow();
  const stale = structuredClone(f.opened);
  stale.cardInstances[f.ice]!.rezzed = true;
  const ice = pair.find((o) => o.metadata?.optionKind === "ice")!;
  expect(() => choose(stale, [ice.id])).toThrow(/slot_changed|Ungültig/);
});

it("allows no selection or exact root and ICE slots without exposing their neighbours", () => {
  const f = opened();
  const options = getPlayerView(f.opened, "runner").pendingChoice!.options;
  const root = options.find((o) => o.metadata?.optionKind === "root")!;
  const rd = options.find((o) => o.metadata?.targetServerId === "rd")!;
  const after = choose(f.opened, [root.id, rd.id]);
  const review = getPlayerView(after, "runner").publicEvents.find(
    (e) => e.publicPayload.scopedFortExposureResolved === true,
  )?.publicPayload;
  expect(review?.scopedFortExposureCount).toBe(2);
  expect(review?.publicRevealDefinitionIds).toBe("1001,435");
  expect(
    getPlayerView(after, "runner").servers.find((s) => s.id === "r1")?.ice[0]
      ?.known,
  ).toBe(false);
  const zero = choose(f.opened, []);
  expect(zero.pendingChoice).toBeUndefined();
  expect(
    getPlayerView(zero, "runner").publicEvents.at(-1)?.publicPayload
      .scopedFortExposureCount,
  ).toBe(0);
  assertReplay(f.state, zero);
  assertReplay(f.state, after);
});

import { scopedDistinctMinimal } from "./fixture";
import { assertScopeNative } from "../what-you-dont-know/fixture";
import type { ScopedExposureReceipt } from "../../../packages/shared/src/index";
const scope="one_card_each_of_distinct_forts" as const;
const opening={kind:"exposure",phase:"scopeSelection",scope,paidCredits:2} as const;
const root={definitionId:1001,serverId:"r1" as const,area:"root" as const,index:0};
const rd={definitionId:435,serverId:"rd" as const,area:"ice" as const,index:0};
const complete={kind:"exposure",phase:"scopeClosed",scope} as const;
it.each(["mixed","multiple","zero","none"] as const)("distinct actual current Archives and %s continuation",mode=>{
 const outcomes=([false,true] as const).map(twin=>{
  const f=scopedDistinctMinimal(mode,twin);expect(f.success.runnerTurnRunHistory?.current).toContain("archives");
  const expected:ScopedExposureReceipt[]=mode==="mixed"?[opening,{kind:"exposure",phase:"scopePrevention",scope},{kind:"exposure",phase:"scopePrevention",scope,reaction:{decision:"use",sourceDefinitionId:114,paidCredits:1}},{kind:"exposure",phase:"scopeReview",scope,targets:[rd],reaction:{decision:"pass"}},complete]:mode==="multiple"?[opening,{kind:"exposure",phase:"scopeReview",scope,targets:[root,rd]},complete]:mode==="zero"?[opening,{kind:"exposure",phase:"scopeResolved",scope,targets:[]}]:[{kind:"exposure",phase:"scopeResolved",scope,targets:[],paidCredits:2}];
  assertScopeNative(f.success,f.done,expected);expect(f.done.runner.credits).toBe(f.success.runner.credits-2);expect(f.done.pendingChoice).toBeUndefined();
  return (["runner","corp"] as const).map(side=>getPlayerView(f.done,side).publicEvents.filter(e=>e.stateVersionAfter>f.success.stateVersion));
 });expect(outcomes[0]).toEqual(outcomes[1]);
});

import { applyAction,getLegalActions,hashState } from "../../../packages/engine/src/index";
it("rejects an independently substituted original distinct slot and queue on current prevention (controlled fault)",()=>{
 const f=scopedDistinctMinimal("mixed"),state=structuredClone(f.steps[1]!);const choice=state.pendingChoice!;
 const batch=state.pendingScopedExposure!;const other=batch.candidates!.find(t=>t.serverId==="r2")!;
 expect(other.cardId).not.toBe(batch.remaining[0]!.cardId);batch.remaining[0]={...other};batch.selected![1]={...other};
 expect(choice.scopedExposureSelection!.slots[1]!.cardId).not.toBe(other.cardId);
 const snapshot=structuredClone(state),action=getLegalActions(state,"corp").find(a=>a.type==="resolve_choice")!;
 const result=applyAction(state,{matchId:state.matchId,side:"corp",actionId:action.actionId,clientKnownStateVersion:state.stateVersion,selectedChoices:{choiceId:choice.choiceId,selectedOptionIds:["pass"]}});
 expect(result.ok).toBe(false);if(!result.ok)expect(result.error).toEqual({code:"ERR_INVALID_TARGET",message:"scoped_exposure_choice_origin_invalid"});
 expect(state).toEqual(snapshot);expect(result.state).toEqual(snapshot);expect(hashState(result.state)).toBe(hashState(snapshot));
 for(const side of ["runner","corp"] as const)expect(getPlayerView(result.state,side)).toEqual(getPlayerView(snapshot,side));
});

it("N1 actual offered heap grant Distinct scope after successful Archives (positive grip control)",()=>{
 const grip=scopedDistinctMinimal("mixed");expect(grip.opened.runner.heap).toContain(grip.source);
 expect(grip.opened.pendingScopedExposure!.origin).not.toHaveProperty("heapPlayGrantSourceId");
 const f=scopedDistinctMinimal("mixed",false,true);
 expect(f.success.runnerTurnRunHistory?.current).toContain("archives");
 expect(f.playOffer.payload).toMatchObject({runnerHeapTopPlayGrantSourceId:f.grant,runnerHeapTopPlayGrantDefinitionId:1300});
 expect(f.opened.specialZones?.removedFromGame).toContain(f.source);
 expect(f.opened.cardInstances[f.source]?.playedFromHeapTurnSerial).toBe(f.success.turnSerial);
 expect(f.opened.pendingScopedExposure!.origin).toMatchObject({heapPlayGrantSourceId:f.grant,heapPlayGrantDefinitionId:1300,sourceCardId:f.source,actionId:f.playOffer.actionId,turnSerial:f.success.turnSerial});
 expect(f.opened.eventLog.at(-1)!.publicPayload).toMatchObject({actionCostClicks:1,turnActionOrdinalStart:2,turnActionOrdinalEnd:2,runnerHeapTopPrepRemoved:true});
 expect(f.done.runner.credits).toBe(f.success.runner.credits-2);expect(f.done.corp.credits).toBe(f.success.corp.credits-1);
 for(const side of ["runner","corp"] as const)for(const e of getPlayerView(f.done,side).publicEvents.filter(e=>e.stateVersionAfter>f.success.stateVersion)){
   const parts=JSON.stringify(e.publicPayload.chronicleParts);expect(parts).not.toContain(f.grant!);expect(parts).not.toContain(f.source);expect(parts).not.toContain("heapPlayGrant");
 }
 assertScopeNative(f.success,f.done,[opening,{kind:"exposure",phase:"scopePrevention",scope},{kind:"exposure",phase:"scopePrevention",scope,reaction:{decision:"use",sourceDefinitionId:114,paidCredits:1}},{kind:"exposure",phase:"scopeReview",scope,targets:[rd],reaction:{decision:"pass"}},complete]);
});

it.each(["zero","none"] as const)("N1 actual Heap grant Distinct %s closes without review",mode=>{
 const f=scopedDistinctMinimal(mode,false,true);
 expect(f.opened.specialZones?.removedFromGame).toContain(f.source);
 expect(f.done.pendingChoice).toBeUndefined();expect(f.done.pendingScopedExposure).toBeUndefined();
 expect(f.opened.eventLog.at(-1)!.publicPayload).toMatchObject({actionCostClicks:1,turnActionOrdinalStart:2,turnActionOrdinalEnd:2,runnerHeapTopPrepRemoved:true});
 assertScopeNative(f.success,f.done,mode==="zero"?[opening,{kind:"exposure",phase:"scopeResolved",scope,targets:[]}]:[{kind:"exposure",phase:"scopeResolved",scope,targets:[],paidCredits:2}]);
});
