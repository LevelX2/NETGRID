import { createGameAfterSetup } from "../../../packages/engine/src/index";
import {
  DEMO_DECKS,
  type GameState,
  type Side,
} from "../../../packages/shared/src/index";
import {
  moveRunnerCardToGrip,
  installRunnerResourceForTest,

  putCorpIceOnServer,
  putCorpIceCopyOnServer,
  putCorpRootInRemote,
  toRunnerTurnFromCorpMain,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { apply, offer } from "../lobe-yank/fixture";
import { removeFromAllZones } from "../../../packages/engine/src/game/state/zone-mutation";
export { apply, offer, assertReplay } from "../lobe-yank/fixture";
export const runnerDeck = {
  ...DEMO_DECKS.demo_runner_001,
  id: "cm-r034-runner",
  cards: [...DEMO_DECKS.demo_runner_001.cards, { id: 1071, quantity: 1 }],
};
export function exposure({
  prevent = false,
  known = false,
  duplicateIce = false,
  otherDefinition = 491,
  secondCopy=false,
  heapGrant=false,
}: {
  prevent?: boolean | "unrezzed";
  known?: boolean;
  duplicateIce?: boolean;
  otherDefinition?: 491 | 435;
  secondCopy?:boolean;
  heapGrant?:boolean;
} = {}) {
  let s = createGameAfterSetup({
    seed: "cm-r034",
    runnerDeck:secondCopy||heapGrant?{...runnerDeck,cards:[...runnerDeck.cards.map(c=>c.id===1071&&secondCopy?{...c,quantity:2}:c),...(heapGrant?[{id:1300,quantity:1}]:[])]}:runnerDeck,
    corpDeck: {
      ...DEMO_DECKS.demo_corp_001,
      cards: [
        ...DEMO_DECKS.demo_corp_001.cards,
        ...[1001, 114, 449, 435, 491].map((id) => ({ id, quantity: id === 449 && duplicateIce ? 2 : 1 })),
      ],
    },
  });
  s = apply(
    s,
    offer(s, "corp", (a) => a.type === "mandatory_draw"),
  );
  const contents = putCorpRootInRemote(s, 1001);
  const inner = putCorpIceOnServer(s, "r1", 449);
  const outer = duplicateIce
    ? putCorpIceCopyOnServer(s, "r1", 449)
    : putCorpIceOnServer(s, "r1", 435);
  const other = putCorpIceOnServer(s, "rd", 491);
  // Controlled starting-state twin: change only the concealed, unselected
  // definition at this already installed position, retaining the instance.
  s.cardInstances[other]!.definitionId = otherDefinition;
  if (known) {
    s.cardInstances[outer]!.faceup = true;
    s.cardInstances[outer]!.rezzed = true;
  }
  const preventer = prevent ? putCorpRootInRemote(s, 114) : undefined;
  if (preventer && prevent!=="unrezzed") {
    s.cardInstances[preventer]!.faceup = true;
    s.cardInstances[preventer]!.rezzed = true;
  }
  s = toRunnerTurnFromCorpMain(s);
  s.runner.credits = 10;
  s.corp.credits = 10;
  const source = moveRunnerCardToGrip(s, 1071);
  if(secondCopy){const other=Object.values(s.cardInstances).find(c=>c.definitionId===1071&&c.instanceId!==source)!;removeFromAllZones(s,other.instanceId);
    if(heapGrant){s.runner.heap.push(other.instanceId);Object.assign(other,{zone:{side:"runner",zone:"heap"},faceup:true,rezzed:false});}
    else{s.runner.grip.push(other.instanceId);Object.assign(other,{zone:{side:"runner",zone:"grip"},faceup:true,rezzed:true});}}

  const grant=heapGrant?prepareScopeHeapGrant(s,source):undefined;
  const playOffer = offer(s, "runner", (a) => a.source === source && a.type === "play_event");
  if (heapGrant) expect(playOffer.payload).toMatchObject({runnerHeapTopPlayGrantSourceId:grant,runnerHeapTopPlayGrantDefinitionId:1300});
  const opened = apply(s, playOffer);
  return { s, source, contents, inner, outer, other, opened, preventer, playOffer,grant };
}
/** Controlled opening position only; real offer/authorization/payment follows. */
export function prepareScopeHeapGrant(s:GameState,source:string){
  const grant=installRunnerResourceForTest(s,1300);
  removeFromAllZones(s,source);s.runner.heap.push(source);
  Object.assign(s.cardInstances[source]!,{faceup:true,rezzed:false,zone:{side:"runner",zone:"heap"}});
  return grant;
}
export function choose(s: GameState, side: Side, id: string) {
  const choice = s.pendingChoice;
  if (!choice || choice.side !== side || choice.stateVersion !== s.stateVersion ||
      !choice.options.some(option => option.id === id))
    throw Error("scope_exposure_fixture_current_choice_missing");
  return apply(
    s,
    offer(s, side, (a) => a.type === "resolve_choice"),
    { choiceId: choice.choiceId, selectedOptionIds: [id] },
  );
}
export function exposed() {
  const f = exposure();
  return { ...f, after: choose(f.opened, "runner", "fort_r1") };
}


/** Exactly one native batch, from the controlled initial board through its
 * offered fort selection, optional real paid prevention, review and done. */
export function scopedExposureMinimal(prevent = false, otherDefinition: 491 | 435 = 491,secondCopy=false,heapGrant=false) {
  const f = exposure({ prevent, duplicateIce: true, otherDefinition,secondCopy,heapGrant });
  const selected = choose(f.opened, "runner", "fort_r1");
  let blocked: GameState | undefined;
  let reviewed = selected;
  if (prevent) {
    if (!f.preventer) throw Error("scope_exposure_fixture_preventer_missing");
    blocked = choose(selected, "corp", `department_${f.preventer}`);
    reviewed = choose(blocked, "corp", "pass");
  }
  const done = choose(reviewed, "runner", "done");
  return { ...f, selected, blocked, reviewed, done };
}

/** Real special-rez and subsequent separate pay/pass, or complete prevention. */
export function scopedExposureVariants(mode:"rez"|"allPrevented"|"empty"|"known",heapGrant=false) {
  const f=exposure({prevent:mode==="rez"?"unrezzed":mode==="allPrevented",known:mode==="known",duplicateIce:true,heapGrant});
  const steps:GameState[]=[f.opened];
  let state=choose(f.opened,"runner",mode==="empty"?"fort_archives":"fort_r1");steps.push(state);
  if(mode==="rez") {state=choose(state,"corp",`department_${f.preventer}`);steps.push(state);state=choose(state,"corp",`department_${f.preventer}`);steps.push(state);state=choose(state,"corp","pass");steps.push(state);}
  if(mode==="allPrevented") for(let i=0;i<2;i++){state=choose(state,"corp",`department_${f.preventer}`);steps.push(state);}
  if(state.pendingChoice){state=choose(state,"runner","done");steps.push(state);}
  return {...f,steps,done:state};
}
export function secondScopePlay(f:ReturnType<typeof scopedExposureMinimal>){
  const before=f.done;const source=f.grant?before.runner.heap.at(-1):before.runner.grip.find(id=>before.cardInstances[id]?.definitionId===1071 && id!==f.source);
  if(!source || source===f.source || before.cardInstances[source]?.definitionId!==1071)throw Error("second_scope_source_unavailable");
  const playOffer=offer(before,"runner",a=>a.source===source&&a.type==="play_event");
  return {before,source,playOffer,opened:apply(before,playOffer)};
}

import { expect } from "vitest";
import { getPlayerView,hashState,replayEvents } from "../../../packages/engine/src/index";
import { projectChronicleSequences,readChosenExposureReceipt,type ScopedExposureReceipt } from "../../../packages/shared/src/index";
export function assertScopeNative(base:GameState,end:GameState,expected:readonly ScopedExposureReceipt[]){
  const later=end.eventLog.slice(base.eventLog.length),rr=replayEvents(base,later);
  expect(rr.ok).toBe(true);expect(hashState(rr.state)).toBe(hashState(end));
  expect(end.randomCounter).toBe(base.randomCounter);
  const projection=(s:GameState,side:"runner"|"corp")=>getPlayerView(s,side).publicEvents.filter(e=>e.stateVersionAfter>base.stateVersion);
  for(const side of ["runner","corp"] as const){
    const events=projection(end,side);expect(projection(rr.state,side)).toEqual(events);
    expect(events).toHaveLength(expected.length);
    for(const [i,e] of events.entries()){
      const parts=e.publicPayload.chronicleParts??[];expect(parts).toHaveLength(1);
      expect(parts[0]).toMatchObject({originStateVersion:base.stateVersion+1,startId:3,step:i,owner:"runner",sourceDefinitionId:expected[i]!.scope==="all_ice_single_fort"?1071:1072});
      expect(readChosenExposureReceipt(e,parts[0]!)).toEqual(expected[i]);
    }
    const projected=projectChronicleSequences(events);
    expect(projected.diagnostics).toEqual([]);
    expect(projected.sequences.map(s=>({condition:s.condition,steps:s.steps.map(t=>t.part.receipt)}))).toEqual([{condition:"continuous",steps:expected}]);
  }
}
