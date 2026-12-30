import { expect, it } from "vitest";
import { canonicalCapabilityId, engineCardByDefinitionId } from "@netgrid/cards/engine";
import { getLegalActions, getPlayerView, hashState, replayEvents } from "../../index";
import { readRevealedSearchInstallReceipt } from "@netgrid/shared";
import { apply, applyChoices, installRunnerResourceForTest } from "../../test-fixtures/mechanic-smoke-fixtures";
import { gripTrashSearchFixture } from "../../test-fixtures/grip-trash-search";
import { hiddenTwin, exchangeReferences } from "../../test-fixtures/hidden-information-twin";
import type { GameState } from "@netgrid/shared";

it.each([[2,3], [2,1], [0,3], [2,0]])("binds actual grip trash %i and private search capacity %i through one native receipt", (gripCount, stackCount) => {
  const f = gripTrashSearchFixture(gripCount, stackCount);
  const opened = apply(f.state, "runner", a => a.type === "play_event" && a.source === f.source);
  expect(opened.runner.credits).toBe(f.state.runner.credits - 7);
  expect(opened.runner.clicks).toBe(f.state.runner.clicks - 1);
  expect(opened.runner.grip).toEqual([]);
  expect(opened.runner.heap).toEqual(expect.arrayContaining([f.source, ...f.trashed]));
  const count = Math.min(gripCount, stackCount);
  const part = opened.eventLog.at(-1)!.publicPayload.chronicleParts![0]!;
  expect(part).toMatchObject({ startId:7, step:0, status:count ? "open" : "completed",
    receipt:{kind:"revealedSearchInstall",phase:count ? "opened" : "searched", searchVisibility:"private",gripTrashedCount:gripCount} });
  let done = opened;
  if (count) {
    const capability = engineCardByDefinitionId(38)!.engine.runnerEventLongtail!;
    expect(opened.pendingChoice).toMatchObject({minSelections:count,maxSelections:count,
      revealedSearchOrigin:{sourceAbilityId:canonicalCapabilityId(38,capability.capabilityKey),
        sourceActionType:"play_event", sourceDefinitionId:38, gripTrashedCount:gripCount,
        selectionCount:count, maxSelections:count, openedAtStateVersion:opened.stateVersion}});
    done = applyChoices(opened,"runner",f.selected.map(id => "card_" + id));
    expect(done.pendingChoice).toBeUndefined();
    expect(done.runner.grip).toEqual(expect.arrayContaining(f.selected));
    expect(done.runner.grip).toHaveLength(count);
    expect(done.eventLog.at(-1)!.publicPayload.chronicleParts![0]!).toMatchObject({step:1,status:"completed",
      receipt:{phase:"searched",searchVisibility:"private",foundCount:count}});
  } else expect(opened.pendingChoice).toBeUndefined();
  expect(done.runner.credits).toBe(opened.runner.credits);
  expect(done.runner.clicks).toBe(opened.runner.clicks);
  expect(done.eventLog.at(-1)!.publicPayload.shufflePerformed).toBe(true);
  expect(replayEvents(f.state,done.eventLog.slice(f.state.eventLog.length)).actualFinalStateHash).toBe(hashState(done));
  for (const side of ["runner","corp","observer"] as const) {
    const view=getPlayerView(done,side==="observer"?"corp":side,side==="observer"?{publicTable:true}:{});
    const events=view.publicEvents.filter(e=>e.stateVersionAfter>f.state.stateVersion);
    expect(events).toHaveLength(count?2:1);
    const facts=events.map(e=>readRevealedSearchInstallReceipt(e,e.publicPayload.chronicleParts![0]!));
    expect(facts[0]).toMatchObject({paidCredits:7,played:true,gripTrashedCount:gripCount,sourceDefinitionId:38});
    expect(facts.at(-1)).toMatchObject({phase:"searched",foundCount:count,foundDefinitionIds:[]});
    for(const e of events) {
      expect(e.publicPayload.publicRevealDefinitionId).toBeUndefined();
      expect(e.publicPayload.publicRevealDefinitionIds).toBeUndefined();
      expect(JSON.stringify(e)).not.toContain('"foundDefinitionIds":');
      for(const id of f.targets) expect(JSON.stringify(e)).not.toContain(JSON.stringify(id));
    }
  }
});

it("resumes the native private search from current serialized provenance without history",()=>{
  const f=gripTrashSearchFixture();
  const opened=apply(f.state,"runner",a=>a.type==="play_event"&&a.source===f.source);
  const current=JSON.parse(JSON.stringify(opened)) as GameState;
  current.eventLog=[];
  const done=applyChoices(current,"runner",f.selected.map(id=>"card_"+id));
  expect(done.runner.grip).toEqual(expect.arrayContaining(f.selected));
  expect(done.eventLog).toHaveLength(1);
  expect(done.eventLog[0]!.publicPayload.chronicleParts![0]!.step).toBe(1);
});

it("rejects missing or contradictory current search authority before movement or RNG",()=>{
  const f=gripTrashSearchFixture();
  const opened=apply(f.state,"runner",a=>a.type==="play_event"&&a.source===f.source);
  const mutate: ((s:GameState)=>void)[]=[
    s=>{delete s.pendingChoice!.revealedSearchOrigin;},
    s=>{s.pendingChoice!.revealedSearchOrigin!.sourceAbilityId="38/not_the_capability" as never;},
    s=>{s.pendingChoice!.revealedSearchOrigin!.openedAtStateVersion++;},
    s=>{s.pendingChoice!.revealedSearchOrigin!.selectionCount=1;},
    s=>{s.pendingChoice!.revealedSearchOrigin!.gripTrashedCount=1;},
    s=>{s.pendingChoice!.revealedSearchOrigin!.sourceDefinitionId=43;},
    s=>{s.pendingChoice!.revealedSearchOrigin!.maxSelections=1;},
  ];
  for(const change of mutate){
    const state=JSON.parse(JSON.stringify(opened)) as GameState;
    change(state);
    const before=hashState(state),counter=state.randomCounter;
    expect(()=>applyChoices(state,"runner",f.selected.map(id=>"card_"+id))).toThrow(/revealed_search_only_origin_invalid/);
    expect(hashState(state)).toBe(before);
    expect(state.randomCounter).toBe(counter);
    expect(state.runner.grip).toEqual([]);
  }
  const changed=JSON.parse(JSON.stringify(opened)) as GameState;
  changed.pendingChoice!.revealedSearchOrigin!.gripTrashedCount!++;
  expect(hashState(changed)).not.toBe(hashState(opened));
});

it("does not encode private selected identities in public twin histories",()=>{
  const f=gripTrashSearchFixture();
  const a=f.targets[0]!,b=f.targets[2]!;
  const twin=hiddenTwin(f.state,a,b);
  const finish=(state:GameState,selected:string[])=>{
    const opened=apply(state,"runner",x=>x.type==="play_event"&&x.source===f.source);
    return applyChoices(opened,"runner",selected.map(id=>"card_"+id));
  };
  const first=finish(f.state,f.selected);
  const other=finish(twin,f.selected.map(id=>exchangeReferences(id,a,b)));
  const events=(state:GameState)=>getPlayerView(state,"corp").publicEvents.filter(e=>e.stateVersionAfter>f.state.stateVersion);
  expect(events(first)).toEqual(events(other));
});

it("keeps a genuine payment-support opening separate from the executed search prerequisite",()=>{
  const f=gripTrashSearchFixture();
  const bank=installRunnerResourceForTest(f.state,191);
  Object.assign(f.state.cardInstances[bank]!,{faceup:false,rezzed:false});
  f.state.runner.credits=4;
  const offer=getLegalActions(f.state,"runner").find(a=>a.type==="play_event"&&a.source===f.source)!;
  const paying=apply(f.state,"runner",a=>a.actionId===offer.actionId);
  expect(paying.runnerCostPenaltySupportWindow).toMatchObject({originalActionId:offer.actionId,amountDue:7});
  expect(paying.pendingChoice).toBeUndefined();
  expect(paying.runner.grip).toEqual(f.state.runner.grip);
  expect(paying.runner.credits).toBe(4);
  expect(paying.runner.clicks).toBe(f.state.runner.clicks);
  expect(paying.eventLog.at(-1)!.publicPayload.revealedSearchInstall).toBeUndefined();
  const funded=apply(paying,"runner",a=>a.source===bank&&a.type==="activated_card_ability");
  expect(funded.runner.credits).toBe(7);
  const opened=apply(funded,"runner",a=>a.actionId===offer.actionId);
  expect(opened.runnerCostPenaltySupportWindow).toBeUndefined();
  expect(opened.pendingChoice!.revealedSearchOrigin).toMatchObject({gripTrashedCount:2,selectionCount:2});
  const done=applyChoices(opened,"runner",f.selected.map(id=>"card_"+id));
  expect(done.runner.credits).toBe(0);
  expect(done.runner.clicks).toBe(f.state.runner.clicks-1);
  expect(replayEvents(f.state,done.eventLog.slice(f.state.eventLog.length)).actualFinalStateHash).toBe(hashState(done));
  const events=getPlayerView(done,"corp").publicEvents.filter(e=>e.stateVersionAfter>f.state.stateVersion);
  expect(events.filter(e=>e.publicPayload.revealedSearchInstall)).toHaveLength(2);
  const receiptEvent=events.find(e=>e.publicPayload.chronicleParts?.some(p=>p.startId===7&&p.step===0))!;
  expect(readRevealedSearchInstallReceipt(receiptEvent,receiptEvent.publicPayload.chronicleParts!.find(p=>p.startId===7)!)).toMatchObject({paidCredits:7,gripTrashedCount:2});
});
