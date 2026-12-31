import { expectRunnerSearchVisibility } from "../../test-fixtures/runner-search-visibility.test-support";
import { expect, it } from "vitest";
import { getLegalActions, getPlayerView, hashState, replayEvents } from "../../index";
import { readRevealedSearchInstallReceipt } from "@netgrid/shared";
import { chooseMantisSearch, mantisSearchFixture, MANTIS_SEARCH, openMantisSearch } from "../../test-fixtures/private-stack-search-fixture";
import { removeFromAllZones } from "../../game/state/zone-mutation";

it("records two actual mandatory Mantis searches as public counts and keeps synthetic twin choices indistinguishable", () => {
  const f = mantisSearchFixture();
  const open = openMantisSearch(f.state, f.first);
  expectRunnerSearchVisibility(open);
  expect(open.runner.credits).toBe(f.state.runner.credits-3);
  expect(open.pendingChoice).toMatchObject({minSelections:1,maxSelections:1});
  const first = chooseMantisSearch(open,f.one);
  const twin = chooseMantisSearch(open,f.two);
  expect(first.runner.grip).toContain(f.one);
  expect(twin.runner.grip).toContain(f.two);
  for (const options of [{}, {publicTable:true}]) {
    const events = (state: typeof first) => getPlayerView(state,"corp",options).publicEvents.filter(e=>e.stateVersionAfter>f.state.stateVersion);
    expect(events(first)).toEqual(events(twin));
    for (const id of [f.one,f.two,f.first,f.second])
      expect(JSON.stringify(events(first))).not.toContain(JSON.stringify(id));
  }
  const secondOpen = openMantisSearch(first,f.second);
  const end = chooseMantisSearch(secondOpen,f.two);
  expect(end.runner.credits).toBe(f.state.runner.credits-6);
  expect(end.runner.grip).toContain(f.two);
  expect(f.first).not.toBe(f.second);
  const events = getPlayerView(end,"corp").publicEvents.filter(e=>e.stateVersionAfter>f.state.stateVersion);
  expect(events).toHaveLength(4);
  const facts = events.map(event => {
    const part=event.publicPayload.chronicleParts?.find(p=>p.receipt.kind==="revealedSearchInstall");
    return part && readRevealedSearchInstallReceipt(event,part);
  });
  expect(facts).toMatchObject([
    {phase:"opened",sourceDefinitionId:MANTIS_SEARCH,paidCredits:3,searchVisibility:"private"},
    {phase:"searched",sourceDefinitionId:MANTIS_SEARCH,foundCount:1,searchVisibility:"private"},
    {phase:"opened",sourceDefinitionId:MANTIS_SEARCH,paidCredits:3,searchVisibility:"private"},
    {phase:"searched",sourceDefinitionId:MANTIS_SEARCH,foundCount:1,searchVisibility:"private"},
  ]);
  for (const event of [events[1]!,events[3]!]) {
    expect(event.publicPayload).not.toHaveProperty("publicRevealDefinitionId");
    expect(event.publicPayload.chronicleParts![0]!.receipt).not.toHaveProperty("foundDefinitionIds");
    expect(event.publicPayload).toMatchObject({selectedCount:1,movedCardCount:1,shufflePerformed:true});
  }
  expect(replayEvents(f.state,end.eventLog.slice(f.state.eventLog.length)).actualFinalStateHash).toBe(hashState(end));
  // Controlled current JSON suspension with shortened journal; native choice
  // still resolves from the currently bound authority.
  const resumed=JSON.parse(JSON.stringify(open)) as typeof open;
  resumed.eventLog=[];
  const resumedEnd=chooseMantisSearch(resumed,f.one);
  expect(hashState(resumedEnd)).toBe(hashState(first));
  expect(replayEvents(resumed,resumedEnd.eventLog).actualFinalStateHash).toBe(hashState(first));
  // Controlled current synthetic continuations with missing/mismatched
  // authority; no replay of a historical game or alternative public disclosure.
  const missing = structuredClone(open);
  delete missing.pendingChoice!.revealedSearchOrigin;
  const noCursor = structuredClone(open);
  delete noCursor.pendingChoice!.revealedSearchInstallChronicle;
  const incompatible = structuredClone(open);
  delete incompatible.pendingChoice!.revealedSearchOrigin!.searchVisibility;
  expect(hashState(incompatible)).not.toBe(hashState(open));
  for (const invalid of [missing,noCursor,incompatible]) {
    const beforeInvalid = JSON.stringify(invalid);
    const visibleBefore = (["runner","corp"] as const).map(side=>JSON.stringify(getPlayerView(invalid,side)));
    expect(()=>chooseMantisSearch(invalid,f.one)).toThrow();
    expect(JSON.stringify(invalid)).toBe(beforeInvalid);
    expect((["runner","corp"] as const).every((side,i)=>JSON.stringify(getPlayerView(invalid,side))===visibleBefore[i])).toBe(true);
  }

});

it("does not offer mandatory Mantis search when the synthetic stack is empty", () => {
  const f=mantisSearchFixture();
  for (const id of [...f.state.runner.stack]) {
    removeFromAllZones(f.state,id);
    f.state.runner.heap.push(id);
    f.state.cardInstances[id]!.zone={side:"runner",zone:"heap"};
  }
  expect(getLegalActions(f.state,"runner").some(a=>a.type==="play_event" && a.source===f.first)).toBe(false);
});
