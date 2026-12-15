import { afterEach, expect, it } from "vitest";
import { planningCardFactsByDefinitionId } from "@netgrid/cards/planning";
import type { GameState } from "@netgrid/shared";
import {
  add,
  fixture,
  play,
  choose,
  apply,
  offer,
  assertReplay,
} from "../../../../../tests/maintenance-window/spare-parts-catalogue/fixture";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { putCorpIceOnServer } from "../../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import { boundOptionalGripInstallProjection } from "./optional-grip-install";
import {
  residentPlanPortfolioSnapshot,
  resetResidentPlanPortfolioMemory,
} from "../../plans/resident-plan-portfolio-memory";

afterEach(resetResidentPlanPortfolioMemory);

function inputFor(state: GameState, initial: GameState) {
  const cards = Object.values(initial.cardInstances).filter(
    (c) => c.owner === "runner",
  );
  const input = buildAiDecisionInput(state, "runner", {
    difficulty: "hard",
    eventTail: state.eventLog,
    ownDeckSnapshot: {
      deckSnapshotId: "catalogue-native",
      side: "runner",
      cards: [...new Set(cards.map((c) => c.definitionId))].map((cardId) => ({
        cardId,
        quantity: cards.filter((c) => c.definitionId === cardId).length,
      })),
    },
  });
  // Authored R&D policy; the native Engine action and choice sets remain complete.
  input.ownStrategicIntentState = {
    ...input.ownStrategicIntentState!,
    targetVector: {
      kind: "central",
      targetId: "rd",
      evidence: ["authored_rd_hardware_strategy"],
    },
  };
  return input;
}
function decide(state: GameState, initial: GameState) {
  const input = inputFor(state, initial);
  const decision = chooseAiAction(input);
  expect(decision.fallbackUsed || decision.timeoutUsed).toBe(false);
  expect(
    decision.decisionDebug?.planFirstDecision?.selectedPlan?.moduleId,
    JSON.stringify({
      action: decision.actionId,
      alternatives: decision.decisionDebug?.actionAlternatives,
    }),
  ).toBe("runner.develop_board_and_hand");
  const action = offer(
    state,
    "runner",
    (a) => a.actionId === decision.actionId,
  );
  const planning = decision.decisionDebug?.planFirstDecision?.turnPlanning;
  expect(planning?.heads).toEqual(
    expect.arrayContaining([
      expect.objectContaining({
        actionId: action.actionId,
        witnessValid: true,
        selectedInLine: true,
        moduleId: "runner.develop_board_and_hand",
      }),
    ]),
  );
  expect(planning?.search?.expandedNodeCount).toBeGreaterThan(0);
  const portfolio = residentPlanPortfolioSnapshot(input);
  const executor = portfolio?.instances.find(
    (i) => i.instanceId === portfolio.executorInstanceId,
  );
  const projection = boundOptionalGripInstallProjection(
    input,
    action,
    executor?.moduleState,
  );
  return {
    decision,
    projection,
    state: apply(state, action, decision.selectedChoices),
  };
}

it("natively chooses the event head, a hardware result and the paid installation", () => {
  let initial = fixture(40);
  add(initial, "No Return Address", "buffer-a");
  add(initial, "No Return Address", "buffer-b");
  initial.runner.credits = 12;
  initial.runner.clicks = 1;
  protectCentrals(initial);
  expect(
    inputFor(
      initial,
      initial,
    ).ownDeckCapabilities?.runner?.searchAccess.tools.some(
      (tool) => tool.cardId === 1247,
    ),
  ).toBe(false);
  const head = decide(initial, initial);
  expect(
    head.state.pendingChoice?.cardSearchPresentation?.selectableFilter,
  ).toBe("hardware");
  const search = decide(head.state, initial);
  const picked = search.state.runner.grip.find(
    (id) => search.state.cardInstances[id]!.definitionId === 351,
  )!;
  expect(picked).toBeDefined();
  const install = decide(search.state, initial);
  expect(install.state.runner.rig.hardware).toContain(picked);
  expect(install.state.runner.credits).toBe(7);
  expect(install.projection).toMatchObject({
    liquidCreditCost: 4,
    boundaryKind: "engine_continuation",
  });
  expect(install.state.runner.clicks).toBe(0);
  assertReplay(initial, install.state);
});

it("declines an affordable hardware install when spending would breach the current reserve", () => {
  const initial = fixture(5);
  const state = choose(play(initial), ["card_found"]);
  expect(state.pendingChoice?.options.some((o) => o.value === "found")).toBe(
    true,
  );
  const result = decide(state, initial);
  expect(result.decision.selectedChoices?.selectedOptionIds).toEqual([]);
  expect(result.state.runner.credits).toBe(4);
  expect(result.projection).toMatchObject({ liquidCreditCost: 0 });
  expect(result.state.runner.grip).toContain("found");
  assertReplay(initial, result.state);
});

it("takes the two distinct names even with multiple copies of the strategic target", () => {
  const initial = fixture(12);
  add(initial, 351, "duplicate", "stack");
  add(initial, 668, "aster", "stack");
  const search = play(initial);
  const picked = decide(search, initial).state;
  const ids = picked.runner.grip.filter((id) =>
    search.runner.stack.includes(id),
  );
  expect(ids).toHaveLength(2);
  expect(
    new Set(ids.map((id) => picked.cardInstances[id]!.definitionId)).size,
  ).toBe(2);
  expect(ids.some((id) => picked.cardInstances[id]!.definitionId === 351)).toBe(
    true,
  );
  assertReplay(initial, picked);
});

function protectCentrals(initial: GameState) {
  const ice = putCorpIceOnServer(initial, "rd", 449);
  Object.assign(initial.cardInstances[ice]!, { rezzed: true, faceup: true });
  for (const server of ["hq", "archives"] as const) {
    const id = "barrier-" + server;
    initial.cardInstances[id] = {
      ...structuredClone(initial.cardInstances[ice]!),
      instanceId: id,
      zone: { side: "corp", zone: "serverIce", serverId: server },
    };
    initial.corp.servers.find((s) => s.id === server)!.ice.push(id);
  }
}

function restockPosition(credits: number, different: boolean) {
  const initial = fixture(credits);
  // Keep the search pool independent of the smoke fixture's other hardware.
  for (const id of initial.runner.stack) {
    const c = initial.cardInstances[id]!;
    if (planningCardFactsByDefinitionId(c.definitionId)?.type === "hardware")
      c.definitionId = 633;
  }
  initial.cardInstances.found!.definitionId = 1236;
  add(initial, different ? 668 : 1236, "spare", "stack");
  add(initial, different ? 1255 : 1236, "chip", "stack");
  add(initial, "No Return Address", "buffer-a");
  add(initial, "No Return Address", "buffer-b");
  protectCentrals(initial);
  return initial;
}

it("starts a funded two-title search without an existing sale and keeps the second result", () => {
  const initial = restockPosition(12, true);
  const head = decide(initial, initial);
  expect(head.state.pendingChoice?.sourceCardDefinitionId).toBe(1247);
  expect(head.state.runner.credits).toBe(11);
  const search = decide(head.state, initial);
  const found = search.state.runner.grip.filter((id) =>
    initial.runner.stack.includes(id),
  );
  expect(found).toHaveLength(2);
  expect(
    found.map((id) => search.state.cardInstances[id]!.definitionId),
  ).toContain(1236);
  const after = decide(search.state, initial).state;
  const installed = found.filter((id) =>
    after.runner.rig.hardware.includes(id),
  );
  expect(found.filter((id) => after.runner.grip.includes(id)).length).toBe(
    2 - installed.length,
  );
  expect(installed.length).toBeLessThanOrEqual(1);
  expect(after.runner.credits).toBe(
    11 -
      installed.reduce(
        (sum, id) =>
          sum +
          planningCardFactsByDefinitionId(
            after.cardInstances[id]!.definitionId,
          )!.installCost!,
        0,
      ),
  );
  assertReplay(initial, after);
});
it.each([
  [12, false, false],
  [5, true, false],
  [12, true, true],
] as const)(
  "does not pay for a speculative pair at %i credits with distinct titles %s and full grip %s",
  (credits, different, full) => {
    const initial = restockPosition(credits, different);
    if (full) {
      add(initial, "No Return Address", "buffer-c");
      add(initial, "No Return Address", "buffer-d");
    }
    const input = inputFor(initial, initial);
    const event = input.legalActions.find(
      (a) => a.type === "play_event" && a.source === "prep",
    )!;
    expect(event).toBeDefined();
    const decision = chooseAiAction(input);
    expect(decision.fallbackUsed || decision.timeoutUsed).toBe(false);
    expect(decision.actionId).not.toBe(event.actionId);
  },
);
