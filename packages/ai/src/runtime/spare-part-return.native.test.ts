import { afterEach, expect, it } from "vitest";
import type { AiDecision, GameState } from "@netgrid/shared";
import {
  applyAction,
  getLegalActions,
  hashState,
  replayEvents,
} from "@netgrid/engine";
import { chooseAiAction } from "../ai-runtime-public-entrypoints";
import { buildAiDecisionInput } from "./ai-decision-input";
import { buildAiDecisionInputDto } from "../input-dto";
import { resetResidentPlanPortfolioMemory } from "../plans/resident-plan-portfolio-memory";
import {
  reachSparePartReturn,
  sparePartReturnFixture,
} from "../../../engine/src/test-fixtures/spare-part-return-fixture";
import {
  apply,
  applyChoice,
} from "../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import {
  addCorpCardToHqForTest,
  addRezzedCorpRootForTest,
} from "../../../engine/src/test-fixtures/index-test-helpers";
import { prepareCorpIceReserve } from "../../../engine/src/game/install/corp-ice-reserve";
import { moveCorpCardToArchivesFaceup } from "../../../engine/src/game/state/zone-mutation";
import { removeFromAllZones } from "../../../engine/src/game/state/zone-mutation";

afterEach(resetResidentPlanPortfolioMemory);
function input(state: GameState) {
  const counts = new Map<number, number>();
  for (const [id, c] of Object.entries(state.cardInstances))
    if (c.owner === "runner" && id !== state.runner.identity)
      counts.set(c.definitionId, (counts.get(c.definitionId) ?? 0) + 1);
  return buildAiDecisionInput(state, "runner", {
    difficulty: "hard",
    eventTail: state.eventLog,
    ownDeckSnapshot: {
      deckSnapshotId: "spare-part-return-native",
      side: "runner",
      cards: [...counts].map(([cardId, quantity]) => ({ cardId, quantity })),
    },
  });
}
function execute(state: GameState, d: AiDecision) {
  expect(d.fallbackUsed || d.timeoutUsed).toBe(false);
  const r = applyAction(state, {
    matchId: state.matchId,
    side: "runner",
    actionId: d.actionId!,
    clientKnownStateVersion: state.stateVersion,
    ...(d.selectedChoices ? { selectedChoices: d.selectedChoices } : {}),
  });
  if (!r.ok) throw Error(JSON.stringify(r.error));
  return r.state;
}

it.each(["A_high", "Z_high"])(
  "selects the event head and denies the higher-investment reserve (%s), independent of option order",
  (highId) => {
    const f = sparePartReturnFixture();
    for (const id of f.state.runner.grip.slice())
      if (id !== f.event) {
        removeFromAllZones(f.state, id);
        f.state.runner.stack.push(id);
        f.state.cardInstances[id]!.zone = { side: "runner", zone: "stack" };
      }
    f.state.runner.clicks = 1;
    f.state.corp.credits = 0;
    // A controlled, openly scoreable remote is the existing Contest owner's goal.
    const agenda = addCorpCardToHqForTest(f.state, 7, "public_agenda");
    removeFromAllZones(f.state, agenda);
    const hq = f.state.corp.servers.find((s) => s.id === "hq")!;
    hq.root = hq.root.filter((id) => id !== f.source);
    f.state.corp.servers.push({
      id: "r1",
      kind: "remote",
      label: "Remote 1",
      ice: [],
      root: [agenda, f.source],
    });
    for (const id of [agenda, f.source])
      f.state.cardInstances[id]!.zone = {
        side: "corp",
        zone: "serverRoot",
        serverId: "r1",
      };
    f.state.cardInstances[agenda]!.faceup = true;
    f.state.cardInstances[agenda]!.advancementCounters = 3;
    const secondHost = addRezzedCorpRootForTest(
      f.state,
      1229,
      "r1",
      "second_bay",
    );
    const high = addCorpCardToHqForTest(f.state, 465, highId);
    moveCorpCardToArchivesFaceup(f.state, high);
    prepareCorpIceReserve(f.state, secondHost, high);
    f.state.cardInstances[secondHost]!.rezzed = false;
    const before = structuredClone(f.state);
    let state = f.state;
    const initialInput = input(state),
      head = chooseAiAction(initialInput);
    const action = initialInput.legalActions.find(
      (a) => a.actionId === head.actionId,
    )!;
    expect(
      action,
      JSON.stringify(head.decisionDebug?.planFirstDecision),
    ).toMatchObject({
      type: "play_event",
      source: f.event,
      payload: { serverId: "r1" },
    });
    const root = head.decisionDebug!.planFirstDecision!.rootPlanInstanceId;
    state = execute(state, head);
    for (
      let n = 0;
      n < 20 &&
      state.pendingChoice?.source !== "successful_run.return_spare_part";
      n++
    ) {
      if (state.pendingChoice?.side === "corp")
        state = applyChoice(state, "corp", "decline");
      else if (
        getLegalActions(state, "corp").some((a) => a.type === "decline_rez")
      )
        state = apply(state, "corp", (a) => a.type === "decline_rez");
      else state = execute(state, chooseAiAction(input(state)));
    }
    expect(state.pendingChoice?.source).toBe(
      "successful_run.return_spare_part",
    );
    const dto = buildAiDecisionInputDto(input(state));
    const choice = dto.playerView.pendingChoice!;
    expect(
      choice.options.find((o) => o.id === f.target)?.metadata,
    ).toMatchObject({
      targetCardInstanceId: f.target,
      targetDefinitionId: 491,
      targetServerId: "r1",
    });
    const decision = chooseAiAction(dto);
    expect(decision.selectedChoices?.selectedOptionIds).toEqual([high]);
    expect(decision.decisionDebug!.planFirstDecision!.rootPlanInstanceId).toBe(
      root,
    );
    state = reachSparePartReturn(execute(state, decision));
    expect(state.corp.archives).toContain(high);
    expect(state.cardInstances[f.target]!.iceReserve).toBeDefined();
    expect(state.corp.servers.find((s) => s.id === "r1")!.root).toContain(
      f.source,
    );
    expect(state.runner.credits).toBe(11);
    expect(
      replayEvents(before, state.eventLog.slice(before.eventLog.length)),
    ).toMatchObject({ ok: true, actualFinalStateHash: hashState(state) });
  },
);

it("keeps the initiating run plan through a hardware recovery at the chosen remote", () => {
  const f = sparePartReturnFixture();
  for (const id of f.state.runner.grip.slice())
    if (id !== f.event) {
      removeFromAllZones(f.state, id);
      f.state.runner.stack.push(id);
      f.state.cardInstances[id]!.zone = { side: "runner", zone: "stack" };
    }
  f.state.runner.clicks = 1;
  f.state.corp.credits = 0;
  // A controlled, openly scoreable remote is the existing Contest owner's goal.
  const agenda = addCorpCardToHqForTest(f.state, 7, "public_agenda");
  removeFromAllZones(f.state, agenda);
  const hq = f.state.corp.servers.find((s) => s.id === "hq")!;
  hq.root = hq.root.filter((id) => id !== f.source);
  f.state.corp.servers.push({
    id: "r1",
    kind: "remote",
    label: "Remote 1",
    ice: [],
    root: [agenda, f.source],
  });
  for (const id of [agenda, f.source])
    f.state.cardInstances[id]!.zone = {
      side: "corp",
      zone: "serverRoot",
      serverId: "r1",
    };
  f.state.cardInstances[agenda]!.faceup = true;
  f.state.cardInstances[agenda]!.advancementCounters = 3;

  const state = f.state;
  state.cardInstances[f.event]!.definitionId = 1256;
  state.corp.servers.at(-1)!.ice.push("gate");
  state.cardInstances.gate = {
    ...state.cardInstances[agenda]!,
    instanceId: "gate",
    definitionId: 699,
    advancementCounters: 0,
    faceup: true,
    rezzed: true,
    maintenance: true,
    counters: { strain: 1 },
    zone: { side: "corp", zone: "serverIce", serverId: "r1" },
  };
  state.runner.heap.push("chip");
  state.cardInstances.chip = {
    ...state.cardInstances[f.event]!,
    instanceId: "chip",
    definitionId: 1255,
    faceup: true,
    zone: { side: "runner", zone: "heap" },
  };
  const start = input(state);
  const event = start.legalActions.find(
    (a) => a.type === "play_event" && a.source === f.event,
  )!;
  expect(event).toBeDefined();

  expect(
    start.legalActions.some(
      (a) => a.type === "start_run" && a.payload?.serverId === "r1",
    ),
  ).toBe(true);
  for (const absent of ["wear", "hardware"]) {
    const control = structuredClone(state);
    if (absent === "wear") control.cardInstances.gate!.counters = {};
    else {
      removeFromAllZones(control, "chip");
      control.runner.stack.push("chip");
      Object.assign(control.cardInstances.chip!, {
        faceup: false,
        zone: { side: "runner", zone: "stack" },
      });
    }
    const before = input(control);
    expect(before.legalActions.some((a) => a.actionId === event.actionId)).toBe(
      true,
    );
    const basic = chooseAiAction(before);
    expect(
      before.legalActions.find((a) => a.actionId === basic.actionId),
    ).toMatchObject({ type: "start_run", payload: { serverId: "r1" } });
    resetResidentPlanPortfolioMemory();
  }
  const head = chooseAiAction(start);
  expect(head.actionId).toBe(event.actionId);
  let next = execute(state, head);
  for (
    let n = 0;
    n < 16 &&
    next.run &&
    next.pendingChoice?.source !== "successful_run.return_heap_hardware";
    n++
  ) {
    if (next.pendingChoice?.side === "corp")
      next = applyChoice(next, "corp", "decline");
    else if (next.activeSide === "corp")
      next = apply(
        next,
        "corp",
        (a) => a.type === "decline_rez" || a.type === "continue_run",
      );
    else next = execute(next, chooseAiAction(input(next)));
  }
  expect(next.pendingChoice?.source).toBe(
    "successful_run.return_heap_hardware",
  );
  const decision = chooseAiAction(buildAiDecisionInputDto(input(next)));
  expect(decision.selectedChoices?.selectedOptionIds).toEqual(["chip"]);
  expect(execute(next, decision).runner.grip).toContain("chip");
});
