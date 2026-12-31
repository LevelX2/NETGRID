import { expect, it } from "vitest";
import {
  applyAction,
  getLegalActions,
  getPlayerView,
  hashState,
  replayEvents,
  validateGameState,
} from "../../index";
import { toPublicEvent } from "../../game/view/public-event-view";
import { CARD_DEFINITIONS_BY_ID } from "../../card-definitions";
import { apply, applyChoice } from "../../test-fixtures/mechanic-smoke-fixtures";
import {
  canUseBox,
  chooseBoxProgram,
  mysteryBoxRevealPosition,
} from "../../test-fixtures/mystery-box";
import { projectChronicleSequences, readRevealedStackInstallReceipt, type GameState } from "@netgrid/shared";

const actionKey = "p3_38_look_top_stack_show_to_corp_then_install_matching";
const observerEvents = (state: GameState) => state.eventLog.map(toPublicEvent);

it.each([true, false])(
  "records actual open, review and %s installable result",
  (hasInstallable) => {
    const f = mysteryBoxRevealPosition("none", 12, hasInstallable);
    const reveal = f.state;
    const top = f.runStarted.runner.stack.slice(0, 5);
    const definitions = top.map(
      (id) => f.initial.cardInstances[id]!.definitionId,
    );
    const programs = definitions.filter(
      (id) => CARD_DEFINITIONS_BY_ID[id]!.type === "program",
    );
    expect(top).toHaveLength(5);
    expect(programs.length > 0).toBe(hasInstallable);
    expect(reveal.runner.stack).toEqual(f.runStarted.runner.stack);
    expect(reveal.pendingChoice).toMatchObject({
      side: "corp",
      minSelections: 1,
      maxSelections: 1,
      visibility: "public",
    });
    expect(
      reveal
        .pendingChoice!.options.filter((o) => o.selectable !== false)
        .map((o) => o.id),
    ).toEqual(["done"]);
    expect(
      getPlayerView(reveal, "corp")
        .pendingChoice?.options.filter((o) => o.selectable !== false)
        .map((o) => o.id),
    ).toEqual(["done"]);
    expect(getPlayerView(reveal, "runner").pendingChoice).toBeUndefined();
    expect(reveal.runner.credits).toBe(f.runStarted.runner.credits);
    expect(reveal.runner.clicks).toBe(f.runStarted.runner.clicks);
    const reviewed = applyChoice(reveal, "corp", "done");
    let end = reviewed;
    if (hasInstallable) {
      expect(reviewed.pendingChoice).toMatchObject({
        side: "runner",
        minSelections: 1,
        maxSelections: 1,
        visibility: "public",
      });
      expect(reviewed.runner.stack).toEqual(reveal.runner.stack);
      const selection = reviewed.pendingChoice!.options.find(
        (o) => o.value === f.target,
      )!;
      expect(selection).toBeDefined();
      expect(
        getPlayerView(reviewed, "runner").pendingChoice?.options.length,
      ).toBe(reviewed.pendingChoice!.options.length);
      expect(getPlayerView(reviewed, "corp").pendingChoice).toBeUndefined();
      end = chooseBoxProgram(reviewed, f.target);
      expect(end.runner.rig.programs).toContain(f.target);
      expect(end.runner.heap).toContain(f.box);
      expect(
        end.runner.rig.programs.filter((id) => id === f.target),
      ).toHaveLength(1);
      expect(end.runner.stack.slice().sort()).toEqual(
        reveal.runner.stack.filter((id) => id !== f.target).sort(),
      );
    } else {
      expect(reviewed.runner.rig.programs).toEqual(reveal.runner.rig.programs);
      expect(reviewed.runner.heap).toEqual(reveal.runner.heap);
      expect(reviewed.runner.stack.slice().sort()).toEqual(
        reveal.runner.stack.slice().sort(),
      );
    }
    expect(end.pendingChoice).toBeUndefined();
    expect(end.pendingRevealedStackProgramInstall).toBeUndefined();
    expect(canUseBox(end, f.box)).toBe(false);
    expect(end.runner.credits).toBe(reveal.runner.credits);
    expect(end.runner.clicks).toBe(reveal.runner.clicks);
    expect(validateGameState(end).ok).toBe(true);
    const played = end.eventLog.slice(f.start);
    const replay = replayEvents(f.initial, played);
    expect(replay.ok).toBe(true);
    expect(replay.actualFinalStateHash).toBe(hashState(end));
    // Observer event facts use the actual native public projection (the server
    // removes private effects from these public facts); no observer choice or
    // browser behavior is asserted by this Engine test.
    for (const side of ["runner", "corp", "observer"] as const) {
      const visible = (s: GameState) =>
        (side === "observer"
          ? observerEvents(s)
          : getPlayerView(s, side).publicEvents
        ).filter((e) => e.stateVersionAfter > f.runStarted.stateVersion);
      const opening = visible(reveal).at(-1)!;
      expect(opening.publicPayload).toMatchObject({
        actor: "runner",
        actionType: "activated_card_ability",
        hiddenZoneAction: actionKey,
        sourceDefinitionId: 255,
        revealCount: 5,
        revealedCardDefinitionIds: definitions.join(","),
        revealedProgramCount: programs.length,
        shufflePerformed: false,
      });
      const review = visible(reviewed).at(-1)!;
      expect(review.publicPayload).toMatchObject({
        actor: "corp",
        actionType: "resolve_choice",
        hiddenZoneAction: actionKey,
      });
      const terminal = visible(end).at(-1)!;
      expect(terminal.publicPayload).toMatchObject({
        actor: hasInstallable ? "runner" : "corp",
        actionType: "resolve_choice",
        hiddenZoneAction: actionKey,
        installedProgramCount: hasInstallable ? 1 : 0,
        selfTrashed: hasInstallable,
        shufflePerformed: true,
      });
      if (hasInstallable) {
        expect(terminal.publicPayload).toMatchObject({
          installed: true,
          installedProgramDefinitionId: 223,
        });
        expect(terminal.publicPayload.resolvedEffects).toContainEqual(
          expect.objectContaining({
            kind: "add_hosted_credits",
            visibility: "public",
            sourceDefinitionId: 223,
            amount: 3,
          }),
        );
      } else
        expect(terminal.publicPayload).toMatchObject({ programFound: false });
      expect(
        visible(end).filter((e) => e.publicPayload.shufflePerformed === true),
      ).toEqual([terminal]);
      expect(visible(replay.state)).toEqual(visible(end));
      if (side !== "runner")
        for (const id of top)
          expect(JSON.stringify(visible(end))).not.toContain(id);
    }
    expect(
      getLegalActions(end, "corp").some((a) => a.type === "resolve_choice"),
    ).toBe(false);
  },
);

it.each([true, false])("carries only presentation coordinates across native public review (%s)", hasInstallable => {
  const f = mysteryBoxRevealPosition("none", 12, hasInstallable);
  const opened = f.state;
  const cursor = opened.pendingChoice!.revealedStackInstallChronicle!;
  expect(cursor).toMatchObject({ originStateVersion: opened.stateVersion, step: 0, lastReportedStateVersion: opened.stateVersion });
  const without = structuredClone(opened);
  delete without.pendingChoice!.revealedStackInstallChronicle;
  expect(hashState(without)).toBe(hashState(opened));
  for (const side of ["corp", "runner"] as const)
    expect(getPlayerView(without, side)).toEqual(getPlayerView(opened, side));
  const review = applyChoice(opened, "corp", "done");
  const done = hasInstallable ? chooseBoxProgram(review, f.target) : review;
  const snapshot = JSON.parse(JSON.stringify(opened)) as GameState;
  snapshot.eventLog = [];
  const resumedReview = applyChoice(snapshot, "corp", "done");
  const resumed = hasInstallable ? chooseBoxProgram(resumedReview, f.target) : resumedReview;
  expect(hashState(resumed)).toBe(hashState(done));
  const phases = hasInstallable ? ["opened", "offered", "installed"] : ["opened", "empty"];
  for (const side of ["corp", "runner", "observer"] as const) {
    const events = side === "observer" ? observerEvents(done) : getPlayerView(done, side).publicEvents;
    const parts = events.flatMap(e => (e.publicPayload.chronicleParts ?? []).filter(p => p.receipt.kind === "revealedStackInstall"));
    expect(parts.map(p => p.receipt)).toEqual(phases.map(phase => ({ kind: "revealedStackInstall", phase })));
    const flowEvents=events.filter(e=>e.stateVersionAfter>=opened.stateVersion);
    const plan=projectChronicleSequences(flowEvents);
    expect(plan.diagnostics).toEqual([]);
    const group=plan.sequences.find(g=>g.steps[0]!.part.receipt.kind==="revealedStackInstall")!;
    expect(group.condition).toBe("continuous");
    expect(group.steps.map(step=>readRevealedStackInstallReceipt(plan.history.eventAt(step.event)!,step.part)?.phase)).toEqual(phases);
    const terminal=flowEvents.at(-1)!;
    if(hasInstallable) expect(terminal.publicPayload.resolvedEffects).toContainEqual(expect.objectContaining({kind:"add_hosted_credits",amount:3,sourceDefinitionId:223}));

    expect(parts.map(p => [p.originStateVersion, p.startId, p.step, p.owner, p.sourceDefinitionId, p.status])).toEqual(
      phases.map((_, step) => [cursor.originStateVersion, cursor.startId, step, "runner", 255, step === phases.length - 1 ? "completed" : "open"]));
  }
  expect(resumed.eventLog.map(e=>e.publicPayload.chronicleParts)).toEqual(done.eventLog.filter(e=>e.stateVersionAfter>opened.stateVersion).map(e=>e.publicPayload.chronicleParts));
});

// Corrupt only the current native presentation binding, not any public event.
it.each(["review", "selection"] as const)("rejects absent or contradictory %s provenance atomically", stage => {
  const f = mysteryBoxRevealPosition("none");
  const current = stage === "review" ? f.state : applyChoice(f.state, "corp", "done");
  for (const corrupt of [
    (s:GameState) => { delete s.pendingChoice!.revealedStackInstallChronicle; },
    (s:GameState) => { s.pendingChoice!.revealedStackInstallChronicle!.originStateVersion++; },
    (s:GameState) => { s.pendingChoice!.revealedStackInstallChronicle!.step++; },
    (s:GameState) => { s.run!.successfulRunAbilityUsedSourceIds = []; },
  ]) {
    const state=structuredClone(current);
    corrupt(state);
    const before=structuredClone(state);
    const side=state.pendingChoice!.side;
    const action=getLegalActions(state,side).find(a=>a.type==="resolve_choice")!;
    const result=applyAction(state,{matchId:state.matchId,side,actionId:action.actionId,clientKnownStateVersion:state.stateVersion,selectedChoices:{choiceId:state.pendingChoice!.choiceId,selectedOptionIds:[stage==="review"?"done":`card_${f.target}`]}});
    expect(result.ok).toBe(false);
    if(!result.ok) expect(result.error.message).toContain("revealed_stack_install_chronicle_origin_invalid");
    expect(result.state).toEqual(before);
    expect(state).toEqual(before);
    for (const viewer of ["corp","runner"] as const) expect(getPlayerView(result.state,viewer)).toEqual(getPlayerView(before,viewer));
  }
});

// The only modified event objects below are synthetic negative probes of an
// otherwise native public flow. They never enter replay.
it("quarantines contradictory receipts, does not claim independent effects or fill gaps",()=>{
  const f=mysteryBoxRevealPosition("none");
  const done=chooseBoxProgram(applyChoice(f.state,"corp","done"),f.target);
  const events=observerEvents(done).filter(e=>e.stateVersionAfter>=f.state.stateVersion);
  const good=projectChronicleSequences(events);
  expect(good.diagnostics).toEqual([]);
  expect(good.sequences.filter(g=>g.steps[0]!.part.receipt.kind==="revealedStackInstall")).toHaveLength(1);
  const independent=structuredClone(events);
  const completed=independent.at(-1)!;
  const effect=completed.publicPayload.resolvedEffects!.find(e=>e.kind==="add_hosted_credits"&&e.sourceDefinitionId===223)!;
  completed.publicPayload.chronicleParts!.push({originStateVersion:completed.stateVersionAfter,startId:99,step:0,status:"completed",owner:"runner",sourceDefinitionId:223,receipt:{kind:"effect",effectId:effect.effectId!}});
  const both=projectChronicleSequences(independent);
  expect(both.diagnostics).toEqual([]);
  expect(both.sequences.map(g=>g.steps[0]!.part.receipt.kind).sort()).toEqual(["effect","revealedStackInstall"]);
  completed.publicPayload.chronicleParts!.push({...completed.publicPayload.chronicleParts![0]!,startId:98});
  const competing=projectChronicleSequences(independent);
  expect(competing.diagnostics.some(d=>d.code==="duplicate_receipt")).toBe(true);
  expect(competing.sequences.map(g=>g.steps[0]!.part.receipt.kind)).toEqual(["effect"]);
  for(const damage of [
    (es:typeof events)=>{es[1]!.publicPayload.actor="runner";},
    (es:typeof events)=>{es[2]!.publicPayload.installCostPaid=1;},
    (es:typeof events)=>{es[2]!.publicPayload.revealedStackInstallSourceDefinitionId=223;},
    (es:typeof events)=>{es[2]!.publicPayload.revealedStackInstallProgramDefinitionId=343;es[2]!.publicPayload.installedProgramDefinitionId=343;},
    (es:typeof events)=>{es[2]!.publicPayload.shufflePerformed=false;},
    (es:typeof events)=>{es[2]!.publicPayload.revealedProgramCount=0;},
    (es:typeof events)=>{es[2]!.publicPayload.chronicleParts!.push({...es[2]!.publicPayload.chronicleParts![0]!,startId:99});},
  ]){
    const synthetic=structuredClone(events);damage(synthetic);
    const plan=projectChronicleSequences(synthetic);
    expect(plan.diagnostics.length).toBeGreaterThan(0);
    expect(plan.sequences.some(g=>g.condition==="continuous"&&g.steps[0]!.part.receipt.kind==="revealedStackInstall")).toBe(false);
    expect(synthetic[2]!.publicPayload.resolvedEffects).toEqual(events[2]!.publicPayload.resolvedEffects);
  }
  const cut=projectChronicleSequences(events.slice(1));
  expect(cut.sequences.some(g=>g.condition==="continuous")).toBe(false);
  const gap=projectChronicleSequences([events[0]!,events[2]!]);
  expect(gap.sequences.some(g=>g.condition==="continuous")).toBe(false);
});

// Controlled hidden-information twins: only the unrevealed Stack suffix is
// rearranged before genuine native actions, with no synthetic public events.
it("keeps public Stack reveal phases identical across hidden suffix twins",()=>{
  const f=mysteryBoxRevealPosition("none");
  const left=structuredClone(f.runStarted), right=structuredClone(f.runStarted);
  const i=5, j=right.runner.stack.length-1;
  expect(j).toBeGreaterThan(i);
  const first=right.runner.stack[i]!,last=right.runner.stack[j]!;
  right.runner.stack[i]=last;right.runner.stack[j]=first;
  expect(right.runner.stack.slice(0,5)).toEqual(left.runner.stack.slice(0,5));
  expect(right.runner.stack).not.toEqual(left.runner.stack);
  const finish=(state:GameState)=>chooseBoxProgram(applyChoice(apply(state,"runner",a=>a.type==="activated_card_ability"&&a.payload?.cardId===f.box),"corp","done"),f.target);
  const a=finish(left),b=finish(right);
  for(const viewer of ["runner","corp","observer"] as const){
    const read=(state:GameState)=>(viewer==="observer"?observerEvents(state):getPlayerView(state,viewer).publicEvents).filter(e=>e.stateVersionAfter>f.runStarted.stateVersion);
    expect(read(a)).toEqual(read(b));
    expect(projectChronicleSequences(read(a)).diagnostics).toEqual([]);
  }
  expect(replayEvents(left,a.eventLog.filter(e=>e.stateVersionAfter>left.stateVersion)).actualFinalStateHash).toBe(hashState(a));
  expect(replayEvents(right,b.eventLog.filter(e=>e.stateVersionAfter>right.stateVersion)).actualFinalStateHash).toBe(hashState(b));
});
