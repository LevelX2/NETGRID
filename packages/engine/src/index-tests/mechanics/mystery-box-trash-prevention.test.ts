import { toPublicEvent, toPublicEventForSide } from "../../game/view/public-event-view";
import { projectChronicleSequences, readRevealedStackInstallReceipt, type GameState } from "@netgrid/shared";
import { describe, expect, it } from "vitest";
import {
  applyAction,
  getLegalActions,
  getPlayerView,
  hashState,
  replayEvents,
  validateGameState,
} from "../../index";
import {
  apply,
  applyChoice,
} from "../../test-fixtures/mechanic-smoke-fixtures";
import {
  canUseBox,
  chooseBoxProgram,
  mysteryBoxInstalledPosition,
  mysteryBoxPosition,
  preventBoxTrash,
} from "../../test-fixtures/mystery-box";

describe("revealed-stack free installation with preventable source trash", () => {
  it("offers a usable Box exactly once in every run window and keeps both views readable while its trash is prevented", () => {
    const f = mysteryBoxInstalledPosition("umbrella", 12, true, 444);
    const offers = (state: GameState) =>
      getLegalActions(state, "runner").filter(
        (action) => action.payload?.cardId === f.box,
      );
    let window = apply(
      f.state,
      "runner",
      (a) => a.type === "start_run" && a.payload?.serverId === "rd",
    );
    window = apply(window, "corp", (a) => a.type === "decline_rez");
    const visited: string[] = [];
    for (;;) {
      visited.push(window.timingPoint);
      expect(offers(window).map((action) => action.type)).toEqual([
        "activated_card_ability",
      ]);
      const offer = offers(window)[0]!;
      const review = apply(window, "runner", (a) => a.actionId === offer.actionId);
      const waiting = chooseBoxProgram(
        applyChoice(review, "corp", "done"),
        f.target,
      );
      expect(
        waiting.pendingRevealedStackProgramInstall?.selectedProgramId,
      ).toBe(f.target);
      for (const side of ["runner", "corp"] as const)
        expect(() => getPlayerView(waiting, side)).not.toThrow();
      const done = preventBoxTrash(waiting, f.guard!, f.box);
      expect(done.runner.rig.programs).toEqual(
        expect.arrayContaining([f.box, f.target]),
      );
      if (window.timingPoint !== "run.jack_out_window") break;
      window = apply(window, "runner", (a) => a.type === "continue_run");
    }
    expect(visited).toEqual(["run.jack_out_window", "access.resolve_card"]);
  });

  it("retains the native Backup Drive destination replacement and completes installation", () => {
    const f = mysteryBoxPosition("backup");
    const state = preventBoxTrash(
      chooseBoxProgram(f.state, f.target),
      f.guard!,
      f.box,
    );
    expect(state.specialZones?.setAside).toContain(f.box);
    expect(state.cardInstances[f.box]?.hostedOn).toBe(f.guard);
    expect(state.runner.rig.programs).toContain(f.target);
    expect(state.runner.heap).not.toContain(f.box);
    expect(state.pendingRevealedStackProgramInstall).toBeUndefined();
    expect(state.eventLog.at(-1)?.publicPayload).toMatchObject({
      selfTrashed: false,
      installed: true,
      revealedStackInstallBackupSourceDefinitionId: 343,
    });
    expect(validateGameState(state).ok).toBe(true);
    const replay = replayEvents(f.initial, state.eventLog.slice(f.start));
    expect(replay.ok).toBe(true);
    expect(hashState(replay.state)).toBe(hashState(state));
  });
  it.each(["joan", "umbrella"] as const)(
    "keeps Mystery Box through %s, installs for free and replays the suspended choice",
    (protection) => {
      const f = mysteryBoxPosition(protection);
      let state = chooseBoxProgram(f.state, f.target);
      expect(state.pendingRevealedStackProgramInstall?.selectedProgramId).toBe(
        f.target,
      );
      expect(state.runner.stack).toContain(f.target);
      expect(state.runner.rig.programs).toContain(f.box);
      expect(state.pendingChoice?.source).toContain("v120.event_modification");
      expect(JSON.stringify(getPlayerView(state, "corp"))).not.toContain(
        "pendingRevealedStackProgramInstall",
      );
      state = preventBoxTrash(state, f.guard!, f.box);
      expect(state.runner.rig.programs).toContain(f.box);
      expect(state.runner.rig.programs).toContain(f.target);
      expect(state.pendingRevealedStackProgramInstall).toBeUndefined();
      expect(state.pendingChoice).toBeUndefined();
      expect(state.eventLog.at(-1)?.publicPayload).toMatchObject({
        hiddenZoneAction:
          "p3_38_look_top_stack_show_to_corp_then_install_matching",
        installed: true,
        installedProgramDefinitionId: 223,
        selfTrashed: false,
      });
      expect(canUseBox(state, f.box)).toBe(false);
      expect(validateGameState(state).ok).toBe(true);
      if (protection === "umbrella")
        expect(state.runner.heap).toContain(f.guard);
      const replay = replayEvents(f.initial, state.eventLog.slice(f.start));
      expect(replay.ok).toBe(true);
      expect(hashState(replay.state)).toBe(hashState(state));
    },
  );

  it("allows source trash instead of prevention and still installs exactly once", () => {
    const f = mysteryBoxPosition("joan");
    let state = chooseBoxProgram(f.state, f.target);
    for (
      let step = 0;
      step < 5 &&
      state.pendingChoice?.source.startsWith("v120.event_modification");
      step++
    ) {
      const pass = state.pendingChoice.options.find(
        (o) => o.metadata?.optionKind === "allow_trash",
      )!;
      expect(pass).toBeDefined();
      state = applyChoice(state, "runner", pass.id);
    }
    expect(state.pendingChoice).toBeUndefined();
    expect(state.runner.heap).toContain(f.box);
    expect(state.runner.rig.programs).toContain(f.target);
    expect(
      state.runner.rig.programs.filter((id) => id === f.target),
    ).toHaveLength(1);
    expect(state.eventLog.at(-1)?.publicPayload?.selfTrashed).toBe(true);
    expect(state.pendingRevealedStackProgramInstall).toBeUndefined();
  });

  it("opens real MU cleanup when a saved Box still consumes the memory the selected program needs", () => {
    const f = mysteryBoxPosition("umbrella", 2);
    let state = chooseBoxProgram(f.state, f.target);
    state = preventBoxTrash(state, f.guard!, f.box);
    expect(state.pendingChoice?.source).toContain(
      "runner.program_install_memory:hidden_search:",
    );
    expect(state.runner.stack).toContain(f.target);
    expect(state.runner.rig.programs).toContain(f.box);
    const sacrifice = state.pendingChoice!.options.find(
      (o) => o.value === f.filler,
    )!;
    state = applyChoice(state, "runner", sacrifice.id);
    expect(state.runner.heap).toContain(f.filler);
    expect(state.runner.rig.programs).toContain(f.box);
    expect(state.runner.rig.programs).toContain(f.target);
    expect(state.runner.memoryUsed).toBe(2);
    expect(state.pendingRevealedStackProgramInstall).toBeUndefined();
    const replay = replayEvents(f.initial, state.eventLog.slice(f.start));
    expect(replay.ok).toBe(true);
    expect(hashState(replay.state)).toBe(hashState(state));
  });

  it("pays Joan's return mode once and permits the saved Box again only in a new run", () => {
    const f = mysteryBoxPosition("joan");
    let state = chooseBoxProgram(f.state, f.target);
    const credits = state.runner.credits;
    state = preventBoxTrash(state, f.guard!, f.box, 1);
    expect(state.runner.credits).toBe(credits - 1);
    expect(state.runner.grip).toContain(f.guard);
    expect(state.runner.rig.programs).toContain(f.box);
    expect(canUseBox(state, f.box)).toBe(false);
    state = apply(state, "runner", (a) => a.type === "access_card");
    state = apply(state, "runner", (a) => a.type === "steal_agenda");
    expect(state.run).toBeUndefined();
    state = apply(
      state,
      "runner",
      (a) => a.type === "start_run" && a.payload?.serverId === "rd",
    );
    expect(canUseBox(state, f.box)).toBe(true);
    // Same physical source, a genuinely new native run, and a separate origin.
    state = apply(state, "runner", a=>a.type==="activated_card_ability" && a.payload?.cardId===f.box);
    const flows=projectChronicleSequences(state.eventLog.map(toPublicEvent)).sequences.filter(g=>g.steps[0]!.part.receipt.kind==="revealedStackInstall");
    expect(flows).toHaveLength(2);
    expect(flows[0]!.steps.at(-1)!.part.status).toBe("completed");
    expect(flows[1]!.steps[0]!.part.step).toBe(0);
    expect(flows[1]!.steps[0]!.part.originStateVersion).not.toBe(flows[0]!.steps[0]!.part.originStateVersion);
    const replay = replayEvents(f.initial, state.eventLog.slice(f.start));
    expect(replay.ok).toBe(true);
    expect(hashState(replay.state)).toBe(hashState(state));
  });
});

it.each(["joan", "umbrella", "backup"] as const)("reports actual protection continuations once for %s", protection => {
  const f = mysteryBoxPosition(protection, protection === "umbrella" ? 2 : 12);
  const waiting = chooseBoxProgram(f.state, f.target);
  const parked = waiting.pendingRevealedStackProgramInstall!;
  const cursor = parked.choice.revealedStackInstallChronicle!;
  const without = structuredClone(waiting);
  delete without.pendingRevealedStackProgramInstall!.choice.revealedStackInstallChronicle;
  expect(hashState(without)).toBe(hashState(waiting));
  let done = preventBoxTrash(waiting, f.guard!, f.box);
  if (protection === "umbrella") {
    const sacrifice = done.pendingChoice!.options.find(o => o.value === f.filler)!;
    done = applyChoice(done, "runner", sacrifice.id);
  }
  const phases = done.eventLog.flatMap(e => (e.publicPayload.chronicleParts ?? []).filter(p=>p.receipt.kind === "revealedStackInstall"));
  expect(phases.map(p=>p.step)).toEqual(phases.map((_,i)=>i));
  expect(phases.every(p=>p.originStateVersion===cursor.originStateVersion && p.startId===cursor.startId && p.owner==="runner" && p.sourceDefinitionId===255)).toBe(true);
  expect(phases.at(0)?.receipt).toEqual({kind:"revealedStackInstall",phase:"opened"});
  expect(phases.at(1)?.receipt).toEqual({kind:"revealedStackInstall",phase:"offered"});
  expect(phases.at(2)?.receipt).toEqual({kind:"revealedStackInstall",phase:"trash_prevention"});
  expect(phases.at(-1)?.receipt).toEqual({kind:"revealedStackInstall",phase:"installed"});
  expect(phases.filter(p=>p.status==="completed")).toHaveLength(1);
  for(const viewer of ["runner","corp","observer"] as const){
    const events=(viewer==="observer"?done.eventLog.map(toPublicEvent):getPlayerView(done,viewer).publicEvents).filter(e=>e.stateVersionAfter>=cursor.originStateVersion);
    const plan=projectChronicleSequences(events);
    expect(plan.diagnostics).toEqual([]);
    const flow=plan.sequences.find(g=>g.steps[0]!.part.receipt.kind==="revealedStackInstall")!;
    expect(flow.condition).toBe("continuous");
    expect(flow.steps.map(s=>readRevealedStackInstallReceipt(plan.history.eventAt(s.event)!,s.part)?.phase)).toEqual(phases.map(p=>p.receipt.kind==="revealedStackInstall"?p.receipt.phase:undefined));
  }
  if (protection === "umbrella") expect(phases.map(p=>p.receipt)).toContainEqual({kind:"revealedStackInstall",phase:"memory"});
  // Synthetic public counterprobes: no protected-source success can be
  // claimed merely because a protection window existed before installation.
  const actualEvents=done.eventLog.map(toPublicEvent).filter(e=>e.stateVersionAfter>=cursor.originStateVersion);
  for (const [field,value] of [["imminentEventType","damage"],["trashPreventionCauseDefinitionId",223],["eventModificationWindowOpened",false]] as const) {
    const contradictory=structuredClone(actualEvents);
    contradictory.find(e=>e.publicPayload.revealedStackInstallStatus==="trash_prevention")!.publicPayload[field]=value;
    expect(projectChronicleSequences(contradictory).sequences.some(g=>g.condition==="continuous"&&g.steps[0]!.part.receipt.kind==="revealedStackInstall")).toBe(false);
  }
  // Controlled contradictory public negative evidence after a real positive
  // selection may not authorize any protection, memory, or install claim.
  for (const original of actualEvents.filter(event => event.publicPayload.chronicleParts?.some(part =>
    part.receipt.kind === "revealedStackInstall" && ["offered", "trash_prevention", "memory", "installed"].includes(part.receipt.phase)))) {
    const contradictory = structuredClone(actualEvents);
    const changed = contradictory.find(event => event.eventId === original.eventId)!;
    changed.publicPayload.programFound = false;
    const part = changed.publicPayload.chronicleParts!.find(part => part.receipt.kind === "revealedStackInstall")!;
    expect(readRevealedStackInstallReceipt(changed, part)).toBeUndefined();
    expect(projectChronicleSequences(contradictory).sequences.some(group =>
      group.condition === "continuous" && group.steps[0]!.part.receipt.kind === "revealedStackInstall")).toBe(false);
  }
  const unproven=structuredClone(actualEvents);
  const proof=protection==="umbrella"?unproven.find(e=>e.publicPayload.revealedStackInstallStatus==="memory")!:unproven.at(-1)!;
  for(const field of Object.keys(proof.publicPayload))
    if(field.startsWith("revealedStackInstallPrevention")||field==="revealedStackInstallPreventedCount"||field==="revealedStackInstallBackupSourceDefinitionId") delete proof.publicPayload[field];
  expect(projectChronicleSequences(unproven).sequences.some(g=>g.condition==="continuous"&&g.steps[0]!.part.receipt.kind==="revealedStackInstall")).toBe(false);
  if(protection==="backup") {
    for (const [field,value] of [["replacementOutcome","incorrect"],["replacementOutcome",undefined],["trashPreventionCauseDefinitionId",223]] as const) {
      const contradictory=structuredClone(actualEvents);
      contradictory.at(-1)!.publicPayload[field]=value;
      expect(projectChronicleSequences(contradictory).sequences.some(g=>g.condition==="continuous"&&g.steps[0]!.part.receipt.kind==="revealedStackInstall")).toBe(false);
    }
  }
  if(protection!=="backup"){
    for (const [field,value] of [["revealedStackInstallPreventedCount",2],["revealedStackInstallPreventionDisposition","retained"],["revealedStackInstallPreventionPaidCredits",3]] as const) {
      const contradictory=structuredClone(actualEvents);
      const target=protection==="umbrella"?contradictory.find(e=>e.publicPayload.revealedStackInstallStatus==="memory")!:contradictory.at(-1)!;
      target.publicPayload[field]=value;
      expect(projectChronicleSequences(contradictory).sequences.some(g=>g.condition==="continuous"&&g.steps[0]!.part.receipt.kind==="revealedStackInstall")).toBe(false);
    }
  }
  if(protection==="umbrella"){
    const contradictory=structuredClone(actualEvents);contradictory.at(-1)!.publicPayload.selfTrashed=true;
    expect(projectChronicleSequences(contradictory).sequences.some(g=>g.condition==="continuous"&&g.steps[0]!.part.receipt.kind==="revealedStackInstall")).toBe(false);
  }
  const replay=replayEvents(f.initial,done.eventLog.slice(f.start));
  expect(replay.ok).toBe(true);
  expect(hashState(replay.state)).toBe(hashState(done));
  expect(replay.state.eventLog.filter(e=>e.stateVersionAfter>f.initial.stateVersion).map(e=>e.publicPayload.chronicleParts)).toEqual(done.eventLog.filter(e=>e.stateVersionAfter>f.initial.stateVersion).map(e=>e.publicPayload.chronicleParts));
});

// Native protection and MU continuation snapshots, with only the stated current
// binding corrupted for the negative checks; no synthetic event is presented as native.
it("resumes journal-free parked protection and MU, rejects missing/contradictory binding before consumption",()=>{
  const f=mysteryBoxPosition("umbrella",2);
  const protection=chooseBoxProgram(f.state,f.target);
  const memory=preventBoxTrash(protection,f.guard!,f.box);
  const finishMemory=(s:GameState)=>applyChoice(s,"runner",s.pendingChoice!.options.find(o=>o.value===f.filler)!.id);
  const done=finishMemory(memory);
  for(const [stage,current] of [["protection",protection],["memory",memory]] as const){
    const snapshot=JSON.parse(JSON.stringify(current)) as GameState; snapshot.eventLog=[];
    const resumed=finishMemory(stage==="memory"?snapshot:preventBoxTrash(snapshot,f.guard!,f.box));
    expect(hashState(resumed)).toBe(hashState(done));
    for (const side of ["runner","corp"] as const) {
      const a=getPlayerView(resumed,side), b=getPlayerView(done,side);
      expect({...a,publicEvents:[]}).toEqual({...b,publicEvents:[]});
    }
    expect(resumed.eventLog.map(e=>e.publicPayload.chronicleParts)).toEqual(done.eventLog.filter(e=>e.stateVersionAfter>current.stateVersion).map(e=>e.publicPayload.chronicleParts));
    const choice=stage==="memory"?current.pendingChoice!.options.find(o=>o.value===f.filler)!:current.pendingChoice!.options.find(o=>o.selectable!==false)!;
    for(const corrupt of [
      (s:GameState)=>{delete s.pendingRevealedStackProgramInstall;},
      (s:GameState)=>{delete s.pendingRevealedStackProgramInstall!.choice.revealedStackInstallChronicle;},
      (s:GameState)=>{s.pendingRevealedStackProgramInstall!.selectedProgramId=f.box;},
      (s:GameState)=>{s.pendingRevealedStackProgramInstall!.runId++;},
      ...(stage === "protection" ? [(s:GameState)=>{ s.imminentEvent!.payload.targetCardIds = `${f.box},${f.filler}`; s.imminentEvent!.payload.amount=2; }] : []),
    ]){
      const state=structuredClone(current); corrupt(state);const before=structuredClone(state);
      const action=getLegalActions(current,"runner").find(a=>a.type==="resolve_choice")!;
      expect(action).toBeDefined();
      const reply=applyAction(state,{matchId:state.matchId,side:"runner",actionId:action.actionId,clientKnownStateVersion:state.stateVersion,selectedChoices:{choiceId:state.pendingChoice!.choiceId,selectedOptionIds:[choice.id]}});
      expect(reply.ok).toBe(false);
      if(!reply.ok) expect(reply.error.message).toContain("revealed_stack_install_chronicle_");
      expect(reply.state).toEqual(before);expect(state).toEqual(before);
      for(const side of ["corp","runner"] as const)
        expect(reply.state.eventLog.map(e=>toPublicEventForSide(e,side))).toEqual(before.eventLog.map(e=>toPublicEventForSide(e,side)));
    }
  }
});
