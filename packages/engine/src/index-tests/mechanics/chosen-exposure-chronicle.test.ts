import { describe, expect, it } from "vitest";
import { bindChoiceSource, projectChronicleSequences, readChosenExposureReceipt, type PublicGameEvent } from "@netgrid/shared";
import { applyAction, getLegalActions, getPlayerView, hashState, replayEvents, validateGameState } from "../../index";
import { toPublicEvent } from "../../game/view/public-event-view";
import { chosenExposureFixture, playChosenExposure, resolveChosenExposure, chosenFortExposureFixture, chooseExposureFort } from "../../test-fixtures/chosen-exposure";

const orderedTargets = [
  { definitionId: 491, serverId: "hq", area: "ice", index: 0 },
  { definitionId: 117, serverId: "r1", area: "root", index: 0 },
  { definitionId: 491, serverId: "r1", area: "ice", index: 0 },
];
const phasePart = (event: PublicGameEvent) => {
  const part = event.publicPayload.chronicleParts?.find(part => part.receipt.kind === "exposure");
  if (!part) throw Error("missing_exposure_receipt");
  return part;
};

describe("ordinary chosen exposure chronicle", () => {
  it.each([0, 1, 3])("reports %i chosen public tuples in submitted order and no invented review", count => {
    const { state: before, sourceIds, targetIds, unselectedId } = chosenExposureFixture(`expose-${count}`);
    const opened = playChosenExposure(before, sourceIds[0]!);
    const open = opened.eventLog.at(-1)!;
    const start = phasePart(open);
    expect(opened.runner.credits).toBe(before.runner.credits - 1);
    expect(opened.runner.clicks).toBe(before.runner.clicks - 1);
    expect(open.publicPayload.actionCostClicks).toBe(1);
    expect(start).toMatchObject({ originStateVersion: opened.stateVersion, step: 0, owner: "runner", sourceDefinitionId: 303, status: "open", receipt: { kind: "exposure", phase: "selection", paidCredits: 1 } });
    expect(readChosenExposureReceipt(open, start)).toEqual({ phase: "selection", paidCredits: 1 });
    expect(open.publicPayload.publicRevealDefinitionIds).toBeUndefined();
    expect(open.publicPayload.exposedCardInstanceIds).toBeUndefined();
    const noCursor = structuredClone(opened);
    delete noCursor.pendingChoice!.exposureChronicle;
    expect(hashState(noCursor)).toBe(hashState(opened));
    const selected = targetIds.slice(0, count).reverse();
    const closed = resolveChosenExposure(opened, selected);
    const end = closed.eventLog.at(-1)!;
    const completion = phasePart(end);
    expect(closed.pendingChoice).toBeUndefined();
    expect(closed.runner.credits).toBe(opened.runner.credits);
    expect(closed.runner.clicks).toBe(opened.runner.clicks);
    expect(completion).toMatchObject({ originStateVersion: opened.stateVersion, step: 1, owner: "runner", sourceDefinitionId: 303, status: "completed", receipt: { kind: "exposure", phase: "selected" } });
    expect(readChosenExposureReceipt(end, completion)).toEqual({ phase: "selected", targets: orderedTargets.slice(0,count).reverse() });
    expect(end.publicPayload.exposurePlayPaidCredits).toBeUndefined();
    expect(end.publicPayload.actionCostClicks).toBeUndefined();
    expect(end.publicPayload.exposedCardInstanceIds).toBe(selected.map(id => closed.cardInstances[id]!.publicInstallation).join(","));
    expect(JSON.stringify(end.publicPayload)).not.toContain(unselectedId);
    for (const id of selected) {
      expect(JSON.stringify(completion)).not.toContain(id);
      expect(JSON.stringify(end.publicPayload)).not.toContain(id);
    }
    const view = getPlayerView(closed, "runner");
    expect(view.servers.flatMap(server => server.root).find(card => card.instanceId === unselectedId)).toBeUndefined();
    expect(projectChronicleSequences([open, end]).diagnostics).toEqual([]);
    expect(validateGameState(closed)).toEqual({ ok: true, errors: [] });
    expect(replayEvents(before, closed.eventLog.slice(before.eventLog.length))).toMatchObject({ ok: true, actualFinalStateHash: hashState(closed) });
    const another = playChosenExposure(closed, sourceIds[1]!);
    const final = resolveChosenExposure(another, []);
    const events = final.eventLog.slice(before.eventLog.length);
    const sequences = projectChronicleSequences(events);
    expect(sequences.diagnostics).toEqual([]);
    expect(sequences.sequences).toHaveLength(2);
    expect(replayEvents(before, events)).toMatchObject({ ok: true, actualFinalStateHash: hashState(final) });
  });

  it("does not invent an immediate zero result when no concealed install can be offered", () => {
    const { state, sourceIds } = chosenExposureFixture();
    for (const server of state.corp.servers) {
      for (const id of [...server.ice, ...server.root]) {
        state.cardInstances[id]!.rezzed = true;
        state.cardInstances[id]!.faceup = true;
      }
    }
    expect(getLegalActions(state, "runner").some(action => action.type === "play_event" && sourceIds.includes(action.source))).toBe(false);
  });

  it("does not distinguish unselected concealed definition twins in public chronology", () => {
    const run = (definitionId: number) => {
      const fixture = chosenExposureFixture("chosen-exposure-twin", definitionId);
      const { state: before, sourceIds, targetIds, unselectedId } = fixture;
      const after = resolveChosenExposure(playChosenExposure(before, sourceIds[0]!), [...targetIds].reverse());
      const replay = replayEvents(before, after.eventLog.slice(before.eventLog.length));
      expect(replay.ok).toBe(true);
      expect(hashState(replay.state)).toBe(hashState(after));
      const events = after.eventLog.slice(before.eventLog.length);
      const views = [
        events.map(toPublicEvent),
        ...(["runner","corp"] as const).map(side =>
          getPlayerView(after, side).publicEvents.filter(event => event.stateVersionAfter > before.stateVersion)),
      ];
      for (const visible of views) {
        expect(projectChronicleSequences(visible).diagnostics).toEqual([]);
        expect(JSON.stringify(visible.map(event => event.publicPayload.chronicleParts))).not.toContain(unselectedId);
      }
      return views;
    };
    expect(run(578)).toEqual(run(117));
  });

  it("rejects contradictory chosen exposure receipt mirrors and phase bindings (synthetic changes to native receipts)", () => {
    const { state, sourceIds, targetIds } = chosenExposureFixture();
    const opened = playChosenExposure(state, sourceIds[0]!);
    const closed = resolveChosenExposure(opened, targetIds);
    const open = toPublicEvent(opened.eventLog.at(-1)!);
    const end = toPublicEvent(closed.eventLog.at(-1)!);
    for (const [field, value] of [
      ["actionType", "resolve_choice"],
      ["cardDefinitionId", 117],
      ["exposureChronicleSourceDefinitionId", 117],
      ["exposurePlayPaidCredits", 2],
      ["actor", "corp"],
      ["publicRevealKind", "expose"],
      ["publicRevealTitles", "Premature"],
      ["exposedServerLabels", "Premature"],
      ["exposedCardInstanceIds", "Premature"],
    ]) {
      const bad = structuredClone(open);
      Object.assign(bad.publicPayload, { [field!]: value });
      expect(readChosenExposureReceipt(bad, phasePart(bad))).toBeUndefined();
      expect(projectChronicleSequences([bad, end]).diagnostics.map(d => d.code)).toContain("invalid_receipt");
    }
    for (const [field, value] of [
      ["actionType", "play_event"],
      ["revealedCount", 2],
      ["publicRevealDefinitionIds", "491,491,117"],
      ["exposedServerIds", "r1,r1,hq"],
      ["exposedPositionKeys", "root:0,ice:0,ice:0"],
      ["exposureChroniclePhase", "closed"],
    ]) {
      const bad = structuredClone(end);
      Object.assign(bad.publicPayload, { [field!]: value });
      expect(readChosenExposureReceipt(bad, phasePart(bad))).toBeUndefined();
      expect(projectChronicleSequences([open, bad]).diagnostics.map(d => d.code)).toContain("invalid_receipt");
    }
    const duplicate = structuredClone(end);
    const part = phasePart(duplicate);
    if (part.receipt.kind !== "exposure" || part.receipt.phase !== "selected") throw Error("missing_chosen_targets");
    part.receipt.targets[2] = part.receipt.targets[0]!;
    expect(readChosenExposureReceipt(duplicate, part)).toBeUndefined();
    const harmlessLabel = structuredClone(end);
    harmlessLabel.publicPayload.exposedServerLabels = "unrelated labels";
    expect(readChosenExposureReceipt(harmlessLabel, phasePart(harmlessLabel))).toEqual(readChosenExposureReceipt(end, phasePart(end)));
  });

  it.each(["missing","step","origin","slot","report-version","parameters"])("rejects corrupted current %s binding atomically (synthetic)", corruption => {
    const { state, sourceIds, targetIds } = chosenExposureFixture();
    const opened = playChosenExposure(state, sourceIds[0]!);
    const bad = structuredClone(opened);
    const choice = bad.pendingChoice!;
    const cursor = choice.exposureChronicle!;
    if (corruption === "missing") delete choice.exposureChronicle;
    if (corruption === "step") cursor.step = 1;
    if (corruption === "origin") cursor.originStateVersion--;
    if (corruption === "slot") cursor.startId++;
    if (corruption === "report-version") cursor.lastReportedStateVersion!--;
    if (corruption === "parameters") choice.maxSelections++;
    const action = getLegalActions(bad, "runner").find(action => action.type === "resolve_choice")!;
    const option = choice.options.find(option => option.value === targetIds[0])!;
    const snapshot = structuredClone(bad);
    const result = applyAction(bad, {
      matchId: bad.matchId, side: "runner", actionId: action.actionId,
      clientKnownStateVersion: bad.stateVersion, idempotencyKey: "chosen-exposure-corruption",
      selectedChoices: { choiceId: choice.choiceId, selectedOptionIds: [option.id] },
    });
    expect(result.ok).toBe(false);
    expect(bad).toEqual(snapshot);
  });
});


describe("chosen exposure with fort preselection", () => {
  it.each(["none",0,1,5] as const)("reports native choice %s without inventing steps", count => {
    const { state: before, sourceIds, targetIds, unselectedIds } = chosenFortExposureFixture(`fort-expose-${count}`);
    const opened = playChosenExposure(before, sourceIds[0]!);
    const open = opened.eventLog.at(-1)!;
    expect(opened.runner.credits).toBe(before.runner.credits-3);
    expect(opened.runner.clicks).toBe(before.runner.clicks-1);
    expect(open.publicPayload.actionCostClicks).toBe(1);
    expect(readChosenExposureReceipt(open,phasePart(open))).toEqual({phase:"fortSelection",paidCredits:3});
    expect(open.publicPayload.serverId).toBeUndefined();
    const noCursor = structuredClone(opened);delete noCursor.pendingChoice!.exposureChronicle;
    expect(hashState(noCursor)).toBe(hashState(opened));
    const next = chooseExposureFort(opened,count === "none" ? "none" : "r1");
    const transition = next.eventLog.at(-1)!;
    let end=next;
    if(count === "none") {
      expect(readChosenExposureReceipt(transition,phasePart(transition))).toEqual({phase:"fortDeclined",targets:[]});
      expect(transition.publicPayload.serverId).toBeUndefined();
    } else {
      expect(readChosenExposureReceipt(transition,phasePart(transition))).toEqual({phase:"fortSelected",serverId:"r1"});
      const noCursor = structuredClone(next);delete noCursor.pendingChoice!.exposureChronicle;
      expect(hashState(noCursor)).toBe(hashState(next));
      const chosen=targetIds.slice(0,count).reverse();
      end=resolveChosenExposure(next,chosen);
      const completion=end.eventLog.at(-1)!;
      const targets=chosen.map(id=>({definitionId:491,serverId:"r1",area:"ice",index:before.corp.servers.find(s=>s.id==="r1")!.ice.indexOf(id)}));
      expect(readChosenExposureReceipt(completion,phasePart(completion))).toEqual({phase:"fortTargetsSelected",serverId:"r1",targets});
      expect(completion.publicPayload.actionCostClicks).toBeUndefined();
      expect(completion.publicPayload.exposurePlayPaidCredits).toBeUndefined();
    }
    expect(end.pendingChoice).toBeUndefined();expect(end.runner.credits).toBe(opened.runner.credits);expect(end.runner.clicks).toBe(opened.runner.clicks);
    const events=end.eventLog.slice(before.eventLog.length);expect(events).toHaveLength(count==="none"?2:3);
    expect(projectChronicleSequences(events).diagnostics).toEqual([]);
    for(const event of events) for(const id of [...targetIds,...unselectedIds])expect(JSON.stringify(toPublicEvent(event))).not.toContain(id);
    const replay=replayEvents(before,events);expect(replay).toMatchObject({ok:true,actualFinalStateHash:hashState(end)});
    expect(validateGameState(end)).toEqual({ok:true,errors:[]});
    const again=chooseExposureFort(playChosenExposure(end,sourceIds[1]!),"none");
    expect(projectChronicleSequences(again.eventLog.slice(before.eventLog.length)).sequences).toHaveLength(2);
  });
  it("keeps native no-target legal boundary",()=>{
    const {state,sourceIds}=chosenFortExposureFixture();
    for(const server of state.corp.servers)for(const id of [...server.ice,...server.root]){state.cardInstances[id]!.rezzed=true;state.cardInstances[id]!.faceup=true;}
    expect(getLegalActions(state,"runner").some(a=>a.type==="play_event"&&sourceIds.includes(a.source))).toBe(false);
  });
});


describe("fort-preselection bound counterprobes",()=>{
  it("keeps concealed twins in both forts out of public facts",()=>{
    const run=(same:number,other:number)=>{
      const {state:before,sourceIds,targetIds}=chosenFortExposureFixture("fort-exposure-twin",same,other);
      const end=resolveChosenExposure(chooseExposureFort(playChosenExposure(before,sourceIds[0]!),"r1"),[targetIds[1]!,targetIds[0]!]);
      const events=end.eventLog.slice(before.eventLog.length);const replay=replayEvents(before,events);
      expect(replay).toMatchObject({ok:true,actualFinalStateHash:hashState(end)});
      return (["runner","corp"] as const).map(side=>getPlayerView(replay.state,side).publicEvents.filter(e=>e.stateVersionAfter>before.stateVersion).map(e=>e.publicPayload));
    };
    expect(run(117,578)).toEqual(run(578,117));
  });
  it.each(["opening-missing","opening-source","opening-parameters","opening-option","target-missing","target-step","target-fort","target-source","target-limit","target-option"])("atomically rejects current binding mutation %s (synthetic)",kind=>{
    const {state,sourceIds,targetIds}=chosenFortExposureFixture();const opened=playChosenExposure(state,sourceIds[0]!);
    const target=kind.startsWith("target-");const bad=structuredClone(target?chooseExposureFort(opened,"r1"):opened);const choice=bad.pendingChoice!;
    if(kind.endsWith("missing"))delete choice.exposureChronicle;
    if(kind==="opening-source"||kind==="opening-parameters")choice.source=bindChoiceSource("p3_36.expose_installed_cards_fort_select",{sourceCardId:kind==="opening-source"?sourceIds[1]!:sourceIds[0]!,sourceDefinitionId:169,min:0,max:kind==="opening-parameters"?4:5,stateVersion:bad.stateVersion});
    if(kind==="opening-option")choice.options.find(o=>o.id==="fort_r1")!.value="rd";
    if(kind==="target-step")choice.exposureChronicle!.step=0;
    if(kind==="target-fort"||kind==="target-source")choice.source=bindChoiceSource("p3_36.expose_installed_cards:single_data_fort",{serverId:kind==="target-fort"?"rd":"r1",sourceCardId:kind==="target-source"?sourceIds[1]!:sourceIds[0]!,sourceDefinitionId:169,stateVersion:bad.stateVersion});
    if(kind==="target-limit")choice.maxSelections--;
    if(kind==="target-option")choice.options.find(o=>o.value===targetIds[0])!.value=targetIds[1]!;
    const action=getLegalActions(bad,"runner").find(a=>a.type==="resolve_choice")!;
    const option=target?choice.options[0]!.id:"fort_r1";const snapshot=structuredClone(bad);
    expect(applyAction(bad,{matchId:bad.matchId,side:"runner",actionId:action.actionId,clientKnownStateVersion:bad.stateVersion,idempotencyKey:"fort-corruption",selectedChoices:{choiceId:choice.choiceId,selectedOptionIds:[option]}}).ok).toBe(false);
    expect(bad).toEqual(snapshot);
  });
  it("rejects current native public phase and adjacent fort mismatch (synthetic receipts)",()=>{
    const {state,sourceIds,targetIds}=chosenFortExposureFixture();const opened=playChosenExposure(state,sourceIds[0]!);const middle=chooseExposureFort(opened,"r1");const end=resolveChosenExposure(middle,[targetIds[0]!]);
    const events=end.eventLog.slice(state.eventLog.length).map(toPublicEvent);
    const changed=structuredClone(events);changed[1]!.publicPayload.serverId="rd";
    expect(projectChronicleSequences(changed).diagnostics).not.toEqual([]);
    for(const [index,field,value] of [[0,"serverId","r1"],[1,"publicRevealDefinitionIds","491"],[2,"revealedCount",0],[2,"exposedPositionKeys","ice:4"]] as const){
      const bad=structuredClone(events[index]!);Object.assign(bad.publicPayload,{[field]:value});expect(readChosenExposureReceipt(bad,phasePart(bad))).toBeUndefined();
    }
  });
});

it.each(["fort","target"] as const)("rejects substitution of already played same-definition heap source at %s (synthetic binding fault)",phase=>{
  const {state,sourceIds}=chosenFortExposureFixture(`fort-old-heap-source-${phase}`);
  const first=chooseExposureFort(playChosenExposure(state,sourceIds[0]!),"none");
  const second=playChosenExposure(first,sourceIds[1]!);
  const bad=structuredClone(phase==="target"?chooseExposureFort(second,"r1"):second);
  expect(bad.runner.heap).toContain(sourceIds[0]);expect(bad.runner.heap).toContain(sourceIds[1]);
  const c=bad.pendingChoice!;
  c.source=phase==="fort"
    ? bindChoiceSource("p3_36.expose_installed_cards_fort_select",{sourceCardId:sourceIds[0]!,sourceDefinitionId:169,min:0,max:5,stateVersion:bad.stateVersion})
    : bindChoiceSource("p3_36.expose_installed_cards:single_data_fort",{serverId:"r1",sourceCardId:sourceIds[0]!,sourceDefinitionId:169,stateVersion:bad.stateVersion});
  const action=getLegalActions(bad,"runner").find(a=>a.type==="resolve_choice")!;
  const snapshot=structuredClone(bad);
  expect(applyAction(bad,{matchId:bad.matchId,side:"runner",actionId:action.actionId,clientKnownStateVersion:bad.stateVersion,idempotencyKey:"older-heap-source",selectedChoices:{choiceId:c.choiceId,selectedOptionIds:phase==="fort"?["fort_r1"]:[]}}).ok).toBe(false);
  expect(bad).toEqual(snapshot);
});


it.each(["fort","target"] as const)("canonicalizes only equal redundant source mirrors at %s; absent/contradictory mirrors fail execution (synthetic historical shape)",phase=>{
  const {state,sourceIds}=chosenFortExposureFixture(`fort-hash-mirror-${phase}`);
  const first=playChosenExposure(state,sourceIds[0]!);
  const next=playChosenExposure(chooseExposureFort(first,"none"),sourceIds[1]!);
  for(const [index,opened] of [first,next].entries()){
    const current=phase==="target"?chooseExposureFort(opened,"r1"):opened;
    const choice=current.pendingChoice!;
    expect(choice.sourceCardInstanceId).toBe(sourceIds[index]);expect(choice.sourceCardDefinitionId).toBe(169);
    const compare=structuredClone(current);delete compare.pendingChoice!.exposureChronicle;
    delete compare.pendingChoice!.sourceCardInstanceId;delete compare.pendingChoice!.sourceCardDefinitionId;
    expect(hashState(compare)).toBe(hashState(current)); // old shape has the identical hashed source string
    const visible=getPlayerView(current,"runner").pendingChoice;
    expect(visible).toEqual(getPlayerView(compare,"runner").pendingChoice);
    expect(visible?.source).toBe(choice.source);
    expect(visible?.sourceCardInstanceId).toBeUndefined();expect(visible?.sourceCardDefinitionId).toBeUndefined();
    const missing=structuredClone(current);delete missing.pendingChoice!.sourceCardInstanceId;
    const wrong=structuredClone(current);wrong.pendingChoice!.sourceCardInstanceId=sourceIds[1-index]!;
    expect(hashState(wrong)).not.toBe(hashState(current));
    for(const bad of [missing,wrong]){
      const action=getLegalActions(bad,"runner").find(a=>a.type==="resolve_choice")!;
      const snapshot=structuredClone(bad);
      expect(applyAction(bad,{matchId:bad.matchId,side:"runner",actionId:action.actionId,clientKnownStateVersion:bad.stateVersion,idempotencyKey:"invalid-source-mirror",selectedChoices:{choiceId:bad.pendingChoice!.choiceId,selectedOptionIds:phase==="fort"?["fort_r1"]:[]}}).ok).toBe(false);
      expect(bad).toEqual(snapshot);
    }
  }
});
