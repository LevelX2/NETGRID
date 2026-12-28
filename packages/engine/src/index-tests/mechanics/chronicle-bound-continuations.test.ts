import { expect, it } from "vitest";
import { projectChronicleSequences, type GameState } from "@netgrid/shared";
import { getPlayerView, hashState, replayEvents } from "../../index";
import { toPublicEvent } from "../../game/view/public-event-view";
import { preparedIceFixture, measureIce, finishMeasurementReview } from "../../test-fixtures/prepared-ice-fixture";
import { addRezzedCorpRootForTest } from "../../test-fixtures/index-test-helpers";
import { apply, applyChoice, moveRunnerCardCopyToGrip } from "../../test-fixtures/mechanic-smoke-fixtures";
import { fixture, play, runnerDeck } from "../../../../../tests/maintenance-window/just-a-small-favor/fixture";

function coverage(initial: GameState, state: GameState) {
  const events = state.eventLog.slice(initial.eventLog.length);
  const replay = replayEvents(initial, events);
  expect(replay.ok).toBe(true);
  expect(hashState(replay.state)).toBe(hashState(state));
  return ["runner", "corp", "observer"].map(side => {
    const visible = side === "observer" ? events.map(toPublicEvent) :
      getPlayerView(state, side as "runner" | "corp").publicEvents.filter(event =>
        event.stateVersionAfter > initial.stateVersion);
    const transported = JSON.parse(JSON.stringify(visible)) as typeof visible;
    const projected = projectChronicleSequences(transported);
    expect(projected.diagnostics, JSON.stringify(transported.map(event => ({ parts: event.publicPayload.chronicleParts, hidden: event.publicPayload.hiddenZoneAction, decision: event.publicPayload.exposePreventionDecision, reveal: event.publicPayload.publicRevealDefinitionId })))).toEqual([]);
    return { transported, projected };
  });
}
it.each(["direct", "pass", "prevent", "rez-pass"] as const)("binds real single exposure before %s and preserves public review/closure", kind => {
  const f = preparedIceFixture();
  f.state.cardInstances[f.ice]!.faceup = false;
  f.state.cardInstances[f.ice]!.rezzed = false;
  const source = kind === "direct" ? undefined : addRezzedCorpRootForTest(f.state, 114, "rd", "prevention");
  if (kind === "rez-pass") {
    f.state.cardInstances[source!]!.rezzed = false;
    f.state.cardInstances[source!]!.faceup = false;
  }
  const initial = structuredClone(f.state);
  let state = measureIce(f.state);
  if (kind !== "direct") {
    for (const { projected } of coverage(initial, state)) {
      expect(projected.sequences[0]?.steps[0]?.part.receipt).toEqual({ kind: "exposure", phase: "prevention", measurementIndex: 0 });
      expect(projected.sequences[0]?.steps[0]?.part.status).toBe("open");
    }
    if (kind === "rez-pass") state = applyChoice(state, "corp", "department_" + source);
    state = applyChoice(state, "corp", kind === "prevent" ? "department_" + source : "pass");
  }
  if (kind !== "prevent") {
    expect(state.cardInstances[f.ice]!.rezzed).toBe(false);
    for (const { projected } of coverage(initial, state))
      expect(projected.sequences[0]?.steps.at(-1)?.part.receipt).toMatchObject({ kind: "exposure", phase: "revealed" });
    state = finishMeasurementReview(state);
  }
  for (const { transported, projected } of coverage(initial, state)) {
    const flow = projected.sequences[0]!;
    expect(flow.condition).toBe("continuous");
    expect(flow.steps[0]?.part.receipt).toMatchObject({kind:"exposure",measurementIndex:0});
    expect(transported[0]?.publicPayload.exposureActivationPaidCredits).toBe(1);
    expect(state.runner.credits).toBe(initial.runner.credits-1);
    if(kind==="rez-pass") {
      const rez=transported.find(event=>event.publicPayload.exposePreventionDecision==="rez")!;
      expect(rez.publicPayload.exposurePreventionRez).toEqual({sourceDefinitionId:114,paidCredits:initial.corp.credits-state.corp.credits});
    }
    if(kind==="prevent") expect(transported.at(-1)?.publicPayload).toMatchObject({sourceDefinitionId:114,paidCredits:1,exposePreventionDecision:"use"});
    expect(flow.steps.map(x=>x.part.originStateVersion)).toEqual(flow.steps.map(()=>initial.stateVersion+1));
    expect(flow.steps.at(-1)?.part.status).toBe(kind === "prevent" ? "declined" : "completed");
    expect(flow.steps.at(-1)?.part.receipt).toEqual({ kind: "exposure", phase: kind === "prevent" ? "prevented" : "closed" });
    if (kind === "prevent") expect(transported[0]?.publicPayload.exposedCardDefinitionId).toBeUndefined();
  }
});

it.each(["repair", "decline", "unavailable", "draw-tax"] as const)("binds real free maintenance from original play: %s", kind => {
  const f=fixture({drawTax:kind==="draw-tax", runnerDeck:{...runnerDeck,cards:[...runnerDeck.cards,{id:689,quantity:1}]}});
  const target=moveRunnerCardCopyToGrip(f.state,689);
  let state=apply(f.state,"runner",a=>a.type==="install_card" && a.source===target);
  if(kind!=="unavailable") state.cardInstances[target]!.maintenance=true;
  const initial=structuredClone(state);
  state=play(state,f.sources[0]!);
  if(kind==="draw-tax") {
    for(const {projected} of coverage(initial,state)) {
      expect(projected.sequences[0]?.steps[0]?.part.receipt).toMatchObject({kind:"freeMaintenance", phase:"pending"});
    }
    expect(state.pendingChoice?.presentationKey).toBe("runner_draw_tax");
    state=applyChoice(state,"runner","pay_credit");
  }
  if(kind!=="unavailable") state=applyChoice(state,"runner",kind==="decline"?"decline":target);
  for(const {transported,projected} of coverage(initial,state)) {
    const flow=projected.sequences.find(s=>s.steps[0]?.part.receipt.kind==="freeMaintenance")!;
    expect(flow.condition).toBe("continuous");
    expect(flow.steps.map(x=>x.part.originStateVersion)).toEqual(flow.steps.map(()=>initial.stateVersion+1));
    expect(transported[0]?.publicPayload.freeMaintenancePlayPaidCredits).toBe(0);
    const effects=flow.steps.flatMap(step => {
      const receipt=step.part.receipt;
      if(receipt.kind!=="freeMaintenance") return [];
      return receipt.effectIds.map(id=>transported.find(event=>event.eventId===step.event.eventId)!.publicPayload.resolvedEffects!.find(effect=>effect.effectId===id));
    });
    expect(effects.map(effect=>[effect?.kind,effect?.amount])).toEqual([["gain_credits",1],["draw_cards",1]]);
    expect(flow.steps.at(-1)?.part.receipt).toMatchObject({kind:"freeMaintenance", phase:kind==="unavailable"?"unavailable":kind==="decline"?"declined":"repaired"});
    expect(flow.steps.at(-1)?.part.status).toBe(kind==="decline"?"declined":"completed");
  }
});

it("does not distinguish hidden target twins after actual prevented exposure and replay", () => {
  const run = (definitionId: number) => {
    const f=preparedIceFixture();
    f.state.cardInstances[f.ice]!.definitionId=definitionId;
    f.state.cardInstances[f.ice]!.faceup=false;
    f.state.cardInstances[f.ice]!.rezzed=false;
    const department=addRezzedCorpRootForTest(f.state,114,"rd","prevention");
    const initial=structuredClone(f.state);
    let state=measureIce(f.state);
    state=applyChoice(state,"corp","department_"+department);
    const results=coverage(initial,state);
    return [results[0]!.transported,results[2]!.transported];
  };
  expect(run(465)).toEqual(run(12));
});
