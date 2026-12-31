import { expectRunnerSearchVisibility } from "../../test-fixtures/runner-search-visibility.test-support";
import { expect, it } from "vitest";
import { getLegalActions, getPlayerView, hashState, replayEvents } from "../../index";
import { readRevealedSearchInstallReceipt } from "@netgrid/shared";
import { chooseHeapSearch, heapSearchFixture, HEAP_SEARCH_PILOTS, openHeapSearch } from "../../test-fixtures/heap-search-fixture";
import { applyChoices } from "../../test-fixtures/mechanic-smoke-fixtures";
import { removeFromAllZones } from "../../game/state/zone-mutation";

it.each(HEAP_SEARCH_PILOTS)("records two native public Heap searches ($definition) and preserves current origin", pilot=>{
  const f=heapSearchFixture(pilot);
  const stack=f.state.runner.stack.slice(), rng=f.state.randomCounter;
  const open=openHeapSearch(f.state,f.first);
  expectRunnerSearchVisibility(open);
  expect(open.runner.credits).toBe(f.state.runner.credits-pilot.price);
  expect(open.pendingChoice).toMatchObject({minSelections:1,maxSelections:1,cardSearchPresentation:{sourceZone:"heap",selectableFilter:pilot.filter,reveal:"hidden",destination:"grip",shuffleAfter:false}});
  expect(open.pendingChoice?.options.find(o=>o.value===f.nonProgram)?.selectable!==false).toBe(pilot.filter==="any_card");
  expect(()=>applyChoices(open,"runner",[])).toThrow();
  if(pilot.filter==="program") {
    const invalid=open.pendingChoice!.options.find(o=>o.value===f.nonProgram)!;
    expect(()=>applyChoices(open,"runner",[invalid.id])).toThrow();
  }
  const first=chooseHeapSearch(open,f.one);
  const secondOpen=openHeapSearch(first,f.second);
  const end=chooseHeapSearch(secondOpen,f.two);
  expect(f.first).not.toBe(f.second);
  expect(end.runner.credits).toBe(f.state.runner.credits-pilot.price*2);
  expect(end.runner.grip).toEqual(expect.arrayContaining([f.one,f.two]));
  expect(end.runner.heap).not.toContain(f.one);
  expect(end.runner.heap).not.toContain(f.two);
  expect(end.runner.stack).toEqual(stack);
  expect(end.randomCounter).toBe(rng);
  for(const [side,table] of [["runner",false],["corp",false],["corp",true]] as const) {
    const events=getPlayerView(end,side,table?{publicTable:true}:{}).publicEvents.filter(e=>e.stateVersionAfter>f.state.stateVersion);
    expect(events).toHaveLength(4);
    const facts=events.map(e=>{
      const part=e.publicPayload.chronicleParts?.find(p=>p.receipt.kind==="revealedSearchInstall");
      return part&&readRevealedSearchInstallReceipt(e,part);
    });
    expect(facts).toMatchObject([
      {phase:"opened",sourceDefinitionId:pilot.definition,paidCredits:pilot.price,searchSourceZone:"heap",shuffled:false},
      {phase:"searched",sourceDefinitionId:pilot.definition,foundDefinitionIds:[pilot.targets[0]],searchSourceZone:"heap",shuffled:false},
      {phase:"opened",sourceDefinitionId:pilot.definition,paidCredits:pilot.price,searchSourceZone:"heap",shuffled:false},
      {phase:"searched",sourceDefinitionId:pilot.definition,foundDefinitionIds:[pilot.targets[1]],searchSourceZone:"heap",shuffled:false},
    ]);
    for(const e of [events[1]!,events[3]!]) expect(e.publicPayload).toMatchObject({searchedZone:"runner_heap",searchDestination:"runner_grip",selectedCount:1,movedCardCount:1,shufflePerformed:false});
    // Receipt never exposes physical source or target IDs (the Heap definition is public).
    for(const id of [f.first,f.second,f.one,f.two])
      expect(JSON.stringify(events.map(e=>e.publicPayload.chronicleParts))).not.toContain(JSON.stringify(id));
  }
  expect(replayEvents(f.state,end.eventLog.slice(f.state.eventLog.length)).actualFinalStateHash).toBe(hashState(end));
  const resumed=JSON.parse(JSON.stringify(open)) as typeof open;
  resumed.eventLog=[];
  const resumedEnd=chooseHeapSearch(resumed,f.one);
  expect(hashState(resumedEnd)).toBe(hashState(first));
  expect(replayEvents(resumed,resumedEnd.eventLog).actualFinalStateHash).toBe(hashState(first));

  // Synthetic current authority corruption; actual native choice is rejected before mutation.
  const variants = [
    (s:typeof open)=>{delete s.pendingChoice!.revealedSearchOrigin;},
    (s:typeof open)=>{delete s.pendingChoice!.revealedSearchInstallChronicle;},
    (s:typeof open)=>{delete s.pendingChoice!.revealedSearchOrigin!.searchSourceZone;},
    (s:typeof open)=>{delete s.pendingChoice!.revealedSearchOrigin!.shuffleAfterwards;},
    (s:typeof open)=>{s.pendingChoice!.revealedSearchOrigin!.sourceCardInstanceId=f.second;},
    (s:typeof open)=>{s.pendingChoice!.revealedSearchOrigin!.filter=pilot.filter==="program"?"any_card":"program";},
    (s:typeof open)=>{s.pendingChoice!.revealedSearchOrigin!.maxSelections=2;},
    (s:typeof open)=>{s.pendingChoice!.revealedSearchOrigin!.openedAtStateVersion++;},
    (s:typeof open)=>{s.pendingChoice!.cardSearchPresentation!.sourceZone="stack";},
    (s:typeof open)=>{s.pendingChoice!.cardSearchPresentation!.shuffleAfter=true;},
    (s:typeof open)=>{s.pendingChoice!.cardSearchPresentation!.reveal="public";},
  ];
  for(const [i,mutate] of variants.entries()){
    const invalid=structuredClone(open);mutate(invalid);
    if(i===2||i===3)expect(hashState(invalid)).not.toBe(hashState(open));
    const before=JSON.stringify(invalid);
    const views=(["runner","corp"] as const).map(s=>JSON.stringify(getPlayerView(invalid,s)));
    expect(()=>chooseHeapSearch(invalid,f.one),String(i)).toThrow();
    expect(JSON.stringify(invalid)).toBe(before);
    expect((["runner","corp"] as const).map(s=>JSON.stringify(getPlayerView(invalid,s)))).toEqual(views);
  }
});

it.each(HEAP_SEARCH_PILOTS)("does not offer mandatory Heap search ($definition) without a matching public target",pilot=>{
  const f=heapSearchFixture(pilot);
  for(const id of [f.one,f.two,...(pilot.filter==="any_card"?[f.nonProgram]:[])]) {
    removeFromAllZones(f.state,id);
    f.state.runner.grip.push(id);
    Object.assign(f.state.cardInstances[id]!,{zone:{side:"runner",zone:"grip"},faceup:false,rezzed:false});
  }
  expect(getLegalActions(f.state,"runner").some(a=>a.type==="play_event"&&a.source===f.first)).toBe(false);
});
