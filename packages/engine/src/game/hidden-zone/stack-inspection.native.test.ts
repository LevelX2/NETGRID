import { describe, expect, it, vi } from "vitest";
import { CHRONICLE_DYNAMIC_START_BASE, projectChronicleSequences, readStackInspectionReceipt, type ChronicleFlowCursor } from "@netgrid/shared";
import * as outputRuntime from "../../mechanics/chronicle-output-context";
import { applyDelayedInstallStartOfTurn } from "../abilities/runner-special-trigger-execution";
import { runnerSpecialTriggerExecutionHost } from "../engine-runtime-internal/runtime-port-bindings";
import type { ResolvedGameEffect } from "@netgrid/shared";
import { cardSpec as pico } from "../../../../cards/src/specs/maintenance-window/mw_r67_pico-t-5-component-tester.card-spec";
import { cardSpec as look } from "../../../../cards/src/specs/maintenance-window/mw_r49_look-what-turned-up.card-spec";
import { cardCounter, setCardCounter } from "../state/turn-flags-counters";
import {
  applyAction,
  getLegalActions,
  getPlayerView,
  hashState,
  replayEvents,
} from "../../index";
import {
  apply,
  applyChoice,
  applyChoices,
  moveRunnerCardCopyToGrip,
  toRunnerTurn,
} from "../../test-fixtures/mechanic-smoke-fixtures";
import {
  stackInspectionFixture,
  inspectedStack,
} from "../../test-fixtures/stack-inspection";
import { removeFromAllZones } from "../state/zone-mutation";

const installCost = pico.engine.characteristics.numeric.installCost;
const inspectionCount = pico.engine.lifecycle.on_install[0]!.count;
describe("installation stack inspection", () => {
  it("allows no hit and triggers again on reinstallation of the same instance", () => {
    let { state, sourceId } = stackInspectionFixture(
      "reinstallation-inspection",
    );
    const credits = state.runner.credits;
    for (let installation = 0; installation < 2; installation++) {
      if (installation) {
        removeFromAllZones(state, sourceId);
        state.runner.grip.push(sourceId);
        state.cardInstances[sourceId]!.zone = { side: "runner", zone: "grip" };
      }
      inspectedStack(state, [591, 591, 227, 381, 719]);
      state = apply(
        state,
        "runner",
        (a) => a.type === "install_card" && a.source === sourceId,
      );
      expect(state.pendingChoice!.maxSelections).toBe(0);
      expect(state.pendingChoice!.stackInspectionChronicle).toEqual({ originStateVersion: state.stateVersion, startId: CHRONICLE_DYNAMIC_START_BASE, step: 0 });
      state = applyChoices(state, "runner", []);
      state = applyChoices(
        state,
        "runner",
        state.pendingChoice!.options.map((o) => o.id as string),
      );
    }
    expect(
      state.runner.rig.hardware.filter((id) => id === sourceId),
    ).toHaveLength(1);
    expect(state.runner.credits).toBe(credits - 2 * installCost);
  });

  it.each(["paid", "turn_start"] as const)(
    "opens and completes the lifecycle after %s Shell Traders installation",
    (mode) => {
      let { state, sourceId } = stackInspectionFixture(
        "delayed-inspection",
        [388],
      );
      const shell = moveRunnerCardCopyToGrip(state, 388);
      state = apply(
        state,
        "runner",
        (a) => a.type === "install_card" && a.source === shell,
      );
      inspectedStack(state, [591, 602, 227, 1236, 381]);
      state = apply(
        state,
        "runner",
        (a) =>
          a.type === "trigger_ability" &&
          a.payload?.delayedInstallAbility === "set_aside_from_grip" &&
          a.payload.targetCardId === sourceId,
      );
      expect(state.pendingChoice).toBeUndefined();
      expect(state.runner.rig.hardware).not.toContain(sourceId);
      expect(cardCounter(state, sourceId, "shell")).toBe(installCost);
      // Exercise the final removal separately. A zero-cost Pico starts
      // with no Shell counters, so there is no removal in that state.
      setCardCounter(state, sourceId, "shell", 1);
      const beforeRemoval = state.runner.credits;
      if (mode === "paid")
        state = apply(
          state,
          "runner",
          (a) =>
            a.type === "trigger_ability" &&
            a.payload?.delayedInstallAbility === "remove_shell_counter" &&
            a.payload.targetCardId === sourceId,
        );
      else {
        state = apply(state, "runner", (a) => a.type === "end_turn");
        state = toRunnerTurn(state);
        if (state.pendingChoice?.source.startsWith("runner_start.order:"))
          state = applyChoice(
            state,
            "runner",
            String(state.pendingChoice.options[0]!.id),
          );
      }
      expect(state.runner.credits).toBe(
        beforeRemoval - (mode === "paid" ? 1 : 0),
      );
      expect(cardCounter(state, sourceId, "shell")).toBe(0);
      expect(state.runner.rig.hardware).toContain(sourceId);
      expect(state.pendingChoice?.source).toContain(
        "look_top_stack_take_matching",
      );
      expect(state.pendingChoice!.stackInspectionChronicle).toEqual({ originStateVersion: state.stateVersion, startId: CHRONICLE_DYNAMIC_START_BASE, step: 0 });
      state = applyChoices(state, "runner", []);
      state = applyChoices(
        state,
        "runner",
        state.pendingChoice!.options.map((o) => o.id as string),
      );
      expect(state.pendingChoice).toBeUndefined();
      expect(
        getLegalActions(state, "runner").some((a) => a.type === "draw_card"),
      ).toBe(true);
    },
  );

  it("takes any hardware, privately orders the remainder and replays without a draw or shuffle", () => {
    let { state, sourceId } = stackInspectionFixture();
    const top = inspectedStack(state, [591, 602, 227, 1236, 381]);
    const rest = state.runner.stack.slice(inspectionCount);
    const initial = structuredClone(state);
    const eventStart = state.eventLog.length;
    const random = state.randomCounter;
    state = apply(
      state,
      "runner",
      (a) => a.type === "install_card" && a.source === sourceId,
    );
    expect(state.runner.rig.hardware).toContain(sourceId);
    expect(state.runner.credits).toBe(initial.runner.credits - installCost);
    expect(state.pendingChoice).toMatchObject({
      minSelections: 0,
      maxSelections: 1,
    });
    expect(getPlayerView(state, "corp").pendingChoice).toBeUndefined();
    expect(
      state
        .pendingChoice!.options.filter((o) => o.selectable !== false)
        .map((o) => o.value),
    ).toEqual([top[1], top[3]]);
    const picked = state.pendingChoice!.options.find(
      (o) => o.value === top[1],
    )!;
    const beforeGrip = [...state.runner.grip];
    state = applyChoices(state, "runner", [picked.id]);
    expect([...state.runner.grip].sort()).toEqual(
      [...beforeGrip, top[1]!].sort(),
    );
    expect(state.cardInstances[top[1]!]!.zone).toEqual({
      side: "runner",
      zone: "grip",
    });
    expect(getPlayerView(state, "corp").pendingChoice).toBeUndefined();
    expect(state.pendingChoice?.deckTopOrderPresentation).toMatchObject({
      placement: "bottom",
    });
    const ordered = top
      .slice(0, inspectionCount)
      .filter((id) => id !== top[1])
      .reverse();
    state = applyChoices(
      state,
      "runner",
      ordered.map(
        (id) =>
          state.pendingChoice!.options.find((option) => option.value === id)!
            .id,
      ),
    );
    expect(state.runner.stack).toEqual([...rest, ...ordered]);
    expect(state.randomCounter).toBe(random);
    expect(state.pendingChoice).toBeUndefined();
    const events = state.eventLog.slice(eventStart);
    expect(
      events.some(
        (e) =>
          e.publicPayload.actionType === "draw_card" ||
          e.publicPayload.shufflePerformed === true,
      ),
    ).toBe(false);
    expect(events[1]!.publicPayload.publicRevealDefinitionIds).toBe("602");
    const corpView = getPlayerView(state, "corp");
    for (const id of ordered) {
      expect(JSON.stringify(events.map((e) => e.publicPayload))).not.toContain(
        id,
      );
      expect(JSON.stringify(corpView)).not.toContain(id);
    }
    const replay = replayEvents(initial, events);
    expect(replay.ok).toBe(true);
    expect(hashState(replay.state)).toBe(hashState(state));
  });

  it.each([0, 1, 2, 4])(
    "handles %s cards, including no hardware and voluntary decline",
    (length) => {
      let { state, sourceId } = stackInspectionFixture(`short-${length}`);
      inspectedStack(state, [602, 591, 227, 381]);
      for (const id of state.runner.stack.slice(length)) {
        removeFromAllZones(state, id);
        state.runner.heap.push(id);
        state.cardInstances[id]!.zone = { side: "runner", zone: "heap" };
      }
      const before = [...state.runner.stack];
      state = apply(
        state,
        "runner",
        (a) => a.type === "install_card" && a.source === sourceId,
      );
      if (length) {
        state = applyChoices(state, "runner", []);
        if (state.pendingChoice)
          state = applyChoices(
            state,
            "runner",
            [...before].reverse().map((id) => `card_${id}`),
          );
      }
      expect(state.pendingChoice).toBeUndefined();
      expect(state.runner.stack).toEqual([...before].reverse());
      expect(state.runner.rig.hardware).toContain(sourceId);
      for(const side of ["corp","runner"] as const) {
        const events=getPlayerView(state,side).publicEvents;
        const plan=projectChronicleSequences(events);
        const sequence=plan.sequences.find(g=>g.steps[0]!.part.receipt.kind==="stackInspection")!;
        expect(sequence.condition).toBe("continuous");
        const facts=sequence.steps.map(step=>readStackInspectionReceipt(plan.history.eventAt(step.event)!,step.part));
        expect(facts).toEqual(length===0?[{phase:"empty",lookedCount:0}]:[
          {phase:"opened",lookedCount:length},
          {phase:"selected",lookedCount:length,foundDefinitionIds:[],paidCredits:0,remainderCount:length,remainder:length>=2?"ordering":"bottom"},
          ...(length>=2?[{phase:"ordered",remainderCount:length}]:[]),
        ]);
        expect(plan.diagnostics).toEqual([]);
      }
    },
  );

  it("rejects foreign, duplicate, stale and wrong-side choices without mutation", () => {
    let { state, sourceId } = stackInspectionFixture("invalid-inspection");
    inspectedStack(state, [602, 591, 227, 1236, 381]);
    state = apply(
      state,
      "runner",
      (a) => a.type === "install_card" && a.source === sourceId,
    );
    const action = getLegalActions(state, "runner")[0]!;
    const invocation = {
      matchId: state.matchId,
      side: "runner" as const,
      actionId: action.actionId,
      clientKnownStateVersion: state.stateVersion,
      selectedChoices: {
        choiceId: state.pendingChoice!.choiceId,
        selectedOptionIds: [`card_${sourceId}`],
      },
    };
    const before = hashState(state);
    expect(applyAction(state, invocation).ok).toBe(false);
    expect(applyAction(state, { ...invocation, side: "corp" }).ok).toBe(false);
    expect(
      applyAction(state, {
        ...invocation,
        clientKnownStateVersion: state.stateVersion - 1,
      }).ok,
    ).toBe(false);
    expect(hashState(state)).toBe(before);
    state = applyChoices(state, "runner", []);
    const orderAction = getLegalActions(state, "runner")[0]!;
    const ids = state.pendingChoice!.options.map((o) => o.id);
    const beforeOrder = hashState(state);
    expect(
      applyAction(state, {
        ...invocation,
        actionId: orderAction.actionId,
        clientKnownStateVersion: state.stateVersion,
        selectedChoices: {
          choiceId: state.pendingChoice!.choiceId,
          selectedOptionIds: ids.map(() => ids[0]!),
        },
      }).ok,
    ).toBe(false);
    expect(hashState(state)).toBe(beforeOrder);
    const ordered = state.pendingChoice!.options.map((o) => o.value).reverse();
    const inspected = new Set(ordered);
    const remainder = state.runner.stack.filter((id) => !inspected.has(id));
    state = applyChoices(state, "runner", [...ids].reverse());
    expect(state.runner.stack).toEqual([...remainder, ...ordered]);
    expect(state.pendingChoice).toBeUndefined();
  });

  it("opens the same lifecycle after an event installation at the normal price", () => {
    let { state, sourceId } = stackInspectionFixture("event-inspection");
    const credits = state.runner.credits;
    inspectedStack(state, [591, 591, 602, 227, 381, 1236, 591]);
    const eventId = state.runner.stack.find(
      (id) => state.cardInstances[id]!.definitionId === 719,
    )!;
    removeFromAllZones(state, eventId);
    state.runner.grip.push(eventId);
    state.cardInstances[eventId]!.zone = { side: "runner", zone: "grip" };
    state = apply(
      state,
      "runner",
      (a) => a.type === "play_event" && a.source === eventId,
    );
    const choice = state.pendingChoice!;
    const option = choice.options.find((o) => o.value === sourceId);
    expect(option).toBeDefined();
    state = applyChoices(state, "runner", [option!.id]);
    expect(state.runner.rig.hardware).toContain(sourceId);
    expect(state.pendingChoice?.source).toContain(
      "look_top_stack_take_matching",
    );
    state = applyChoices(state, "runner", []);
    if (state.pendingChoice)
      state = applyChoices(
        state,
        "runner",
        state.pendingChoice.options.map((o) => o.id),
      );
    expect(state.pendingChoice).toBeUndefined();
    expect(state.runner.credits).toBe(
      credits - look.engine.characteristics.playCost.credits - installCost,
    );
    for(const side of ["corp","runner"] as const) {
      const plan=projectChronicleSequences(getPlayerView(state,side).publicEvents);
      const sequence=plan.sequences.find(g=>g.steps[0]!.part.receipt.kind==="stackInspection")!;
      const facts=sequence.steps.map(step=>readStackInspectionReceipt(plan.history.eventAt(step.event)!,step.part));
      expect(sequence.condition).toBe("continuous");
      expect(sequence.steps.at(-1)?.part.status).toBe("completed");
      expect(facts).toEqual([{phase:"opened",lookedCount:inspectionCount},
        {phase:"selected",lookedCount:inspectionCount,foundDefinitionIds:[],paidCredits:0,remainderCount:inspectionCount,remainder:"ordering"},
        {phase:"ordered",remainderCount:inspectionCount}]);
      expect(plan.diagnostics).toEqual([]);
    }
  });
});

// The two real Shell sources and staged cards are a synthetic starting fixture.
// The observed version belongs to a genuine native choice transition; the wrapper
// delegates to the original allocator and never supplies a fabricated result.
function prepareTwoShellEmptyFixture() {
  let { state, sourceId } = stackInspectionFixture("two-shell-empty-inspections", [388, 388]);
  state.runner.clicks = 12;
  const shells: string[] = [];
  for (let n = 0; n < 2; n++) {
    const shell = moveRunnerCardCopyToGrip(state, 388);
    shells.push(shell);
    state = apply(state, "runner", a => a.type === "install_card" && a.source === shell);
  }
  const second = Object.keys(state.cardInstances).find(id => id !== sourceId && state.cardInstances[id]!.definitionId === 1236 && !state.runner.rig.hardware.includes(id))!;
  removeFromAllZones(state, second);
  state.runner.grip.push(second);
  state.cardInstances[second]!.zone = { side: "runner", zone: "grip" };
  for (let i = 0; i < 2; i++) {
    const target = [sourceId, second][i]!;
    state = apply(state, "runner", a => a.type === "trigger_ability" && a.source === shells[i] && a.payload?.delayedInstallAbility === "set_aside_from_grip" && a.payload.targetCardId === target);
    setCardCounter(state, target, "shell", 1);
  }
  for (const id of state.runner.stack.splice(0)) {
    state.runner.heap.push(id);
    state.cardInstances[id]!.zone = { side: "runner", zone: "heap" };
  }
  return { state, sourceId, second, shells };
}

it("reserves distinct starts for a selected Shell installation and the subsequent automatic empty inspection", () => {
  let { state, sourceId, second } = prepareTwoShellEmptyFixture();
  state = apply(state, "runner", a => a.type === "end_turn");
  state = toRunnerTurn(state);
  if (state.pendingChoice?.source.startsWith("runner_start.order:"))
    state = applyChoice(state, "runner", state.pendingChoice.options[0]!.id);
  expect(state.pendingChoice?.source).toContain("runner_start.delayed_install");
  const observed: { context: outputRuntime.ChronicleOutputContext; cursor: ChronicleFlowCursor }[] = [];
  const create = outputRuntime.createChronicleOutputContext;
  const spy = vi.spyOn(outputRuntime, "createChronicleOutputContext").mockImplementation(current => {
    const context = create(current);
    const reserve = context.reserveStart.bind(context);
    context.reserveStart = () => { const cursor = reserve(); observed.push({ context, cursor }); return cursor; };
    return context;
  });
  try {
    const next = applyChoice(state, "runner", state.pendingChoice!.options[0]!.id);
    expect(next.runner.rig.hardware).toEqual(expect.arrayContaining([sourceId, second]));
    expect(next.runner.stack).toHaveLength(0);
    expect(next.pendingChoice).toBeUndefined();
    expect(observed.map(x => x.cursor)).toEqual([0, 1].map(offset => ({ originStateVersion: next.stateVersion, startId: CHRONICLE_DYNAMIC_START_BASE + offset, step: 0 })));
    expect(observed[0]!.context).toBe(observed[1]!.context);
    for(const side of ["corp","runner"] as const) {
      const event=getPlayerView(next,side).publicEvents.at(-1)!;
      const claims=event.publicPayload.chronicleParts!.filter(p=>p.receipt.kind==="stackInspection");
      expect(claims.map(p=>p.startId)).toEqual([32,33]);
      expect(claims.map(p=>readStackInspectionReceipt(event,p))).toEqual([
        {phase:"empty",lookedCount:0},{phase:"empty",lookedCount:0}]);
      const ids=claims.map(p=>p.receipt.kind==="stackInspection" && "effectId" in p.receipt?p.receipt.effectId:-1);
      expect(ids[0]!).toBeLessThan(ids[1]!);
      expect(event.publicPayload.resolvedEffects?.filter(e=>e.kind==="look_top_stack_take_matching").map(e=>e.effectId)).toEqual(ids);
      expect(projectChronicleSequences([event]).diagnostics).toEqual([]);
    }
  } finally { spy.mockRestore(); }
});

// Controlled native-owner probe, NOT a played transition: the synthetic fixture
// changes which single target is staged between two real automatic owner calls.
// In stock play two simultaneous eligible Shell targets must first be chosen.
it("shares one allocator across separate automatic install child collectors (controlled owner probe)", () => {
  const { state, sourceId, second, shells } = prepareTwoShellEmptyFixture();
  const output = outputRuntime.createChronicleOutputContext(state);
  const observed: ChronicleFlowCursor[] = [];
  const reserve = output.reserveStart.bind(output);
  output.reserveStart = () => { const cursor = reserve(); observed.push(cursor); return cursor; };
  const prepared = state.cardInstances[second]!.zone;
  removeFromAllZones(state, second);
  state.runner.heap.push(second);
  state.cardInstances[second]!.zone = { side: "runner", zone: "heap" };
  const first: ResolvedGameEffect[] = [];
  applyDelayedInstallStartOfTurn(runnerSpecialTriggerExecutionHost(state, output), first, shells[0]);
  expect(state.runner.rig.hardware).toContain(sourceId);
  expect(state.pendingChoice).toBeUndefined();
  removeFromAllZones(state, second);
  state.specialZones!.setAside.push(second);
  state.cardInstances[second]!.zone = prepared;
  setCardCounter(state, second, "shell", 1);
  const secondEffects: ResolvedGameEffect[] = [];
  applyDelayedInstallStartOfTurn(runnerSpecialTriggerExecutionHost(state, output), secondEffects, shells[1]);
  expect(state.runner.rig.hardware).toContain(second);
  expect(state.pendingChoice).toBeUndefined();
  expect(first).not.toBe(secondEffects);
  expect(first.length).toBeGreaterThan(0);
  expect(secondEffects.length).toBeGreaterThan(0);
  expect(observed).toEqual([0, 1].map(offset => ({ originStateVersion: state.stateVersion + 1, startId: CHRONICLE_DYNAMIC_START_BASE + offset, step: 0 })));
});

it.each([false, true])("preserves Pico's native inspection after Hijack consumes its install choice (empty stack: %s)", (empty) => {
  let { state, sourceId } = stackInspectionFixture("hijack-pico-inspection", [168]);
  const top = inspectedStack(state, [591, 591, 602, 227, 381, 1236, 591]);
  const hijack = moveRunnerCardCopyToGrip(state, 168);
  if (empty) {
    for (const id of state.runner.stack.splice(0)) {
      state.runner.heap.push(id);
      state.cardInstances[id]!.zone = { side: "runner", zone: "heap" };
    }
  }
  const initial = structuredClone(state);
  const eventStart = initial.eventLog.length;
  const random = state.randomCounter;
  const rest = state.runner.stack.slice(inspectionCount);
  const playPrice = getLegalActions(state, "runner").find(action => action.type === "play_event" && action.source === hijack)!.costs.reduce((sum,cost)=>sum+(cost.credits??0),0);
  state = apply(state, "runner", action => action.type === "play_event" && action.source === hijack);
  expect(state.pendingChoice?.source).toContain("pro018_grip_install_temporary_credits");
  const option = state.pendingChoice!.options.find(candidate => candidate.value === sourceId);
  expect(option?.selectable).not.toBe(false);
  expect(option).toBeDefined();
  expect(getPlayerView(state, "runner").pendingChoice?.options.some(o=>o.id===option!.id)).toBe(true);
  expect(getPlayerView(state, "corp").pendingChoice).toBeUndefined();
  const offer = getLegalActions(state, "runner").find(a => a.type === "resolve_choice")!;
  const before = hashState(state);
  const beforeRejected = structuredClone(state);
  const rejected = applyAction(state, { matchId: state.matchId, side: "runner", actionId: offer.actionId, clientKnownStateVersion: state.stateVersion, selectedChoices: {choiceId:state.pendingChoice!.choiceId,selectedOptionIds:["not-a-native-option"]} });
  expect(rejected.ok).toBe(false);
  expect(hashState(state)).toBe(before);
  expect(state).toEqual(beforeRejected);
  const observed: ChronicleFlowCursor[] = [];
  const create = outputRuntime.createChronicleOutputContext;
  const spy = vi.spyOn(outputRuntime, "createChronicleOutputContext").mockImplementation(current => {
    const context = create(current);
    const reserve = context.reserveStart.bind(context);
    context.reserveStart = () => { const cursor = reserve(); observed.push(cursor); return cursor; };
    return context;
  });
  try { state = applyChoices(state, "runner", [option!.id]); }
  finally { spy.mockRestore(); }
  expect(state.runner.rig.hardware.filter(id=>id===sourceId)).toHaveLength(1);
  expect(state.runner.grip).not.toContain(sourceId);
  expect(state.runner.credits).toBe(initial.runner.credits-playPrice-Math.max(0,installCost-3));
  expect(state.runner.clicks).toBe(initial.runner.clicks-1);
  expect(state.eventLog.at(-1)?.publicPayload).toMatchObject({
    hiddenZoneAction:"pro018_grip_install_temporary_credits",
    installedCardDefinitionId:1236,temporaryCreditsProvided:3,
    temporaryCreditsSpent:Math.min(3,installCost),temporaryCreditsReturned:3-Math.min(3,installCost),
    installCostPaid:Math.max(0,installCost-3),
  });
  const cursor={originStateVersion:state.stateVersion,startId:CHRONICLE_DYNAMIC_START_BASE,step:0};
  expect(observed).toEqual([cursor]);
  if (empty) {
    expect(state.pendingChoice).toBeUndefined();
    expect(state.runner.stack).toHaveLength(0);
  } else {
    expect(state.pendingChoice?.source).toContain("look_top_stack_take_matching");
    expect(state.pendingChoice!.stackInspectionChronicle).toEqual(cursor);
    expect(state.pendingChoice!.stackInspectionOrigin).toMatchObject({sourceCardInstanceId:sourceId,sourceDefinitionId:1236,openedAtStateVersion:state.stateVersion,authority:{kind:"on_install",effectIndex:0}});
    expect(getPlayerView(state, "corp").pendingChoice).toBeUndefined();
    expect(getPlayerView(state, "runner").pendingChoice?.options.map(o=>o.value)).toEqual(state.pendingChoice!.options.map(o=>o.value));
    const picked=state.pendingChoice!.options.find(o=>o.value===top[2])!;
    expect(picked.selectable).not.toBe(false);
    state = applyChoices(state, "runner", [picked.id]);
    expect(state.runner.grip).toContain(top[2]);
    expect(state.pendingChoice!.stackInspectionChronicle).toEqual({...cursor,step:1});
    expect(getPlayerView(state,"corp").pendingChoice).toBeUndefined();
    const order=top.slice(0,inspectionCount).filter(id=>id!==top[2]).reverse();
    state = applyChoices(state, "runner", order.map(id=>state.pendingChoice!.options.find(o=>o.value===id)!.id));
    expect(state.runner.stack).toEqual([...rest,...order]);
    for(const id of order) {
      expect(JSON.stringify(getPlayerView(state,"corp"))).not.toContain(id);
      expect(JSON.stringify(state.eventLog.slice(eventStart).map(e=>e.publicPayload))).not.toContain(id);
    }
    expect(state.pendingChoice).toBeUndefined();
  }
  for(const side of ["corp","runner"] as const) {
    const plan=projectChronicleSequences(getPlayerView(state,side).publicEvents);
    const sequence=plan.sequences.find(g=>g.steps[0]!.part.originStateVersion===cursor.originStateVersion &&
      g.steps[0]!.part.startId===cursor.startId)!;
    const facts=sequence.steps.map(step=>readStackInspectionReceipt(plan.history.eventAt(step.event)!,step.part));
    expect(sequence.condition).toBe("continuous");
    expect(sequence.steps.at(-1)?.part.status).toBe("completed");
    expect(facts).toEqual(empty?[{phase:"empty",lookedCount:0}]:[
      {phase:"opened",lookedCount:inspectionCount},
      {phase:"selected",lookedCount:inspectionCount,foundDefinitionIds:[602],paidCredits:0,remainderCount:inspectionCount-1,remainder:"ordering"},
      {phase:"ordered",remainderCount:inspectionCount-1}]);
    expect(plan.diagnostics).toEqual([]);
  }
  expect(state.randomCounter).toBe(random);
  const replay=replayEvents(initial,state.eventLog.slice(eventStart));
  expect(replay.ok).toBe(true);
  expect(hashState(replay.state)).toBe(hashState(state));
});

// Two entirely synthetic stacks differ in unselected identities/order. Only the
// actual revealed hardware and quantities may affect these public receipts.
it("publishes equal inspection receipts for concealed twins with equal public outcomes",()=>{
  function playTwin(definitions:number[]) {
    let {state,sourceId}=stackInspectionFixture("inspection-public-twins");
    const top=inspectedStack(state,definitions);
    const start=state.stateVersion;
    state=apply(state,"runner",a=>a.type==="install_card" && a.source===sourceId);
    const target=state.pendingChoice!.options.find(o=>o.value===top[0])!;
    expect(target.selectable).not.toBe(false);
    state=applyChoices(state,"runner",[target.id]);
    state=applyChoices(state,"runner",state.pendingChoice!.options.map(o=>o.id).reverse());
    const publicReceipts=(side:"corp"|"runner")=>getPlayerView(state,side).publicEvents
      .filter(e=>e.stateVersionAfter>start)
      .map(e=>({parts:e.publicPayload.chronicleParts,results:e.publicPayload.stackInspectionResults}));
    for(const side of ["corp","runner"] as const) {
      const receipts=publicReceipts(side);
      expect(receipts[1]?.results?.[0]?.facts).toMatchObject({phase:"selected",foundDefinitionIds:[602]});
      expect(receipts[2]?.results?.[0]?.facts).toEqual({phase:"ordered",remainderCount:3});
      for(const id of top) expect(JSON.stringify(receipts)).not.toContain(id);
    }
    return {results:publicReceipts("corp"),runner:publicReceipts("runner")};
  }
  expect(playTwin([602,591,227,381])).toEqual(playTwin([602,381,591,719]));
});
