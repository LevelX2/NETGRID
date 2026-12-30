import { expect, it } from "vitest";
import { CARD_DEFINITIONS_BY_ID, getLegalActions, getPlayerView, hashState, replayEvents } from "../../index";
import { CHRONICLE_DYNAMIC_START_BASE, type GameState, type StackInspectionOrigin } from "@netgrid/shared";
import { apply, applyChoices, installRunnerResourceForTest } from "../../test-fixtures/mechanic-smoke-fixtures";
import { stackInspectionFixture, inspectedStack } from "../../test-fixtures/stack-inspection";

function opening(definition=1236) {
  const f=stackInspectionFixture("inspection-current-origin",[363,387]);
  const source=definition===1236?f.sourceId:installRunnerResourceForTest(f.state,definition);
  inspectedStack(f.state,[381,227,602,1236,591]);
  const state=apply(f.state,"runner",a=>a.source===source&&a.type===(definition===1236?"install_card":"activated_card_ability"));
  return {initial:f.state,state,source};
}
function finish(state:GameState) {
  const chosen=state.pendingChoice!.options.find(o=>o.selectable!==false)!;
  let next=applyChoices(state,"runner",[chosen.id]);
  if(next.pendingChoice) next=applyChoices(next,"runner",next.pendingChoice.options.map(o=>o.id).reverse());
  return next;
}

it.each([363,381,387,1236])("retains the current native authority and complete parameters of actual profile %i",definition=>{
  const f=opening(definition),choice=f.state.pendingChoice!,origin=choice.stackInspectionOrigin!;
  expect(origin).toBeDefined();
  const cursor = choice.stackInspectionChronicle!;
  expect(cursor).toEqual({ originStateVersion: f.state.stateVersion, startId: CHRONICLE_DYNAMIC_START_BASE, step: 0 });
  const withoutCursor = structuredClone(f.state);
  delete withoutCursor.pendingChoice!.stackInspectionChronicle;
  expect(hashState(withoutCursor)).toBe(hashState(f.state));
  for (const side of ["runner", "corp"] as const)
    expect(getPlayerView(withoutCursor, side)).toEqual(getPlayerView(f.state, side));
  expect(origin).toMatchObject({sourceCardInstanceId:f.source,sourceDefinitionId:definition,
    openedAtStateVersion:f.state.stateVersion,authority:{kind:definition===1236?"on_install":"activated",effectIndex:0}});
  const allowed=choice.options.filter(o=>o.selectable!==false);
  expect(allowed.length).toBeGreaterThan(0);
  expect(allowed.every(o=>origin.allowedTypes.some(t=>CARD_DEFINITIONS_BY_ID[f.state.cardInstances[String(o.value)]!.definitionId]!.type===t))).toBe(true);
  const done=finish(f.state);
  expect(done.pendingChoice).toBeUndefined();
  expect(replayEvents(f.initial,done.eventLog.slice(f.initial.eventLog.length)).actualFinalStateHash).toBe(hashState(done));
  const snapshot=JSON.parse(JSON.stringify(f.state)) as GameState;
  snapshot.eventLog=[];
  expect(hashState(finish(snapshot))).toBe(hashState(done));
});

it("carries the same authority into private remainder ordering and resumes without history",()=>{
  const f=opening();
  const origin=f.state.pendingChoice!.stackInspectionOrigin!;
  const selected=f.state.pendingChoice!.options.find(o=>o.selectable!==false)!;
  const remainder=applyChoices(f.state,"runner",[selected.id]);
  expect(remainder.pendingChoice!.stackInspectionOrigin).toEqual(origin);
  expect(remainder.pendingChoice!.stackInspectionChronicle).toEqual(f.state.pendingChoice!.stackInspectionChronicle);
  const snapshot=JSON.parse(JSON.stringify(remainder)) as GameState;
  snapshot.eventLog=[];
  const counter=snapshot.randomCounter;
  const order=snapshot.pendingChoice!.options.map(o=>o.id).reverse();
  const expected=snapshot.pendingChoice!.options.map(o=>String(o.value)).reverse();
  const done=applyChoices(snapshot,"runner",order);
  expect(done.runner.stack.slice(-expected.length)).toEqual(expected);
  expect(done.randomCounter).toBe(counter);
});

it.each(["selection","remainder"] as const)("rejects missing or contradictory %s provenance before mutation",stage=>{
  const f=opening(),selected=f.state.pendingChoice!.options.find(o=>o.selectable!==false)!;
  const current=stage==="selection"?f.state:applyChoices(f.state,"runner",[selected.id]);
  const mutate:((s:GameState)=>void)[]=[
    s=>{delete s.pendingChoice!.stackInspectionOrigin;},
    s=>{s.pendingChoice!.stackInspectionOrigin!.count++;},
    s=>{s.pendingChoice!.stackInspectionOrigin!.openedAtStateVersion--;},
    s=>{s.pendingChoice!.stackInspectionOrigin!.costPerTaken++;},
    s=>{s.pendingChoice!.stackInspectionOrigin!.maxTaken=2;},
    s=>{s.pendingChoice!.stackInspectionOrigin!.allowedTypes=["program"];},
    s=>{delete (s.pendingChoice!.stackInspectionOrigin as Partial<StackInspectionOrigin>).allowedTypes;},
    s=>{(s.pendingChoice!.stackInspectionOrigin as {allowedTypes:unknown}).allowedTypes=null;},
    s=>{s.pendingChoice!.stackInspectionOrigin!.authority={kind:"activated",sourceAbilityId:0 as never,effectIndex:0};},
    s=>{s.pendingChoice!.stackInspectionOrigin!.sourceDefinitionId=381;},
    s=>{s.pendingChoice!.stackInspectionOrigin!.authority.effectIndex=1;},
  ];
  for(const change of mutate){
    const state=JSON.parse(JSON.stringify(current)) as GameState;change(state);
    const before=hashState(state),counter=state.randomCounter;
    const ids=stage==="selection"?[selected.id]:state.pendingChoice!.options.map(o=>o.id);
    expect(()=>applyChoices(state,"runner",ids)).toThrow(/stack_inspection_origin_invalid/);
    expect(hashState(state)).toBe(before);
    expect(state.randomCounter).toBe(counter);
  }
  const changed=JSON.parse(JSON.stringify(current)) as GameState;
  changed.pendingChoice!.stackInspectionOrigin!.count++;
  expect(hashState(changed)).not.toBe(hashState(current));
});

// Native legality for all three actual activated profiles, on an empty stack.
it("does not offer any actual activated inspection on an empty stack", () => {
  const { state } = stackInspectionFixture("empty-activated-inspection", [363, 387]);
  const sources = [363, 381, 387].map(definition => installRunnerResourceForTest(state, definition));
  for (const id of state.runner.stack.splice(0)) {
    state.runner.heap.push(id);
    state.cardInstances[id]!.zone = { side: "runner", zone: "heap" };
  }
  expect(getLegalActions(state, "runner").filter(a => a.type === "activated_card_ability" && sources.includes(a.source))).toEqual([]);
});
