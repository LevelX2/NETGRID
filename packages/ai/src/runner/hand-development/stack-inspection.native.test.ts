import { printedInstall } from "../../test-fixtures/printed-card.test-support";
import { afterEach, expect, it, vi } from "vitest";
import * as bindings from "../../../../engine/src/ability-engine/card-capability-binding";
import * as registry from "../../../../engine/src/card-implementations/registry";
import { applyAction, getLegalActions } from "@netgrid/engine";
import {
  apply,
  installRunnerProgramForTest,
  putCorpIceOnServer,
} from "../../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import { evaluateRunnerHandDevelopment } from "./hand-development-evaluation";
import * as inspectionOwner from "./stack-inspection";
import { removeFromAllZones } from "../../../../engine/src/game/state/zone-mutation";
import {
  stackInspectionFixture,
  inspectedStack,
} from "../../../../engine/src/test-fixtures/stack-inspection";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { releaseAiMatchRuntime } from "../../runtime/match-runtime-memory";

const matchId = "ai-stack-inspection";
const ownDeckSnapshot = {
  deckSnapshotId: "inspection",
  side: "runner" as const,
  cards: [1236, 602, 719, 381, 227, 591].map((cardId) => ({
    cardId,
    quantity: cardId === 591 ? 30 : 3,
  })),
};
afterEach(() => {
  vi.restoreAllMocks();
  releaseAiMatchRuntime(matchId);
});

it.each([false, true])(
  "chooses the native installation head before observing the stack, with an earlier used copy: %s",
  (installedCopy) => {
    const { state, sourceId } = stackInspectionFixture(matchId);
    inspectedStack(state, [591, 602, 227, 1236, 381]);
    for (const id of state.runner.stack
      .filter((id) => state.cardInstances[id]!.definitionId === 591)
      .slice(0, 4)) {
      removeFromAllZones(state, id);
      state.runner.grip.push(id);
      state.cardInstances[id]!.zone = { side: "runner", zone: "grip" };
    }
    installRunnerProgramForTest(state, 591);
    if (installedCopy) {
      const id = state.runner.stack.find(
        (id) => state.cardInstances[id]!.definitionId === 1236,
      )!;
      removeFromAllZones(state, id);
      state.runner.rig.hardware.push(id);
      Object.assign(state.cardInstances[id]!, {
        faceup: true,
        rezzed: true,
        zone: { side: "runner", zone: "rig" },
      });
    }
    state.runner.credits = 4;
    for (const [server, definition] of [
      ["hq", 490],
      ["rd", 491],
    ] as const) {
      const id = putCorpIceOnServer(state, server, definition);
      state.cardInstances[id]!.rezzed = true;
      state.cardInstances[id]!.faceup = true;
    }
    const input = buildAiDecisionInput(state, "runner", {
      difficulty: "hard",
      ownDeckSnapshot: {
        deckSnapshotId: "inspection",
        side: "runner",
        cards: [1236, 602, 719, 381, 227, 591].map((cardId) => ({
          cardId,
          quantity: cardId === 591 ? 30 : 3,
        })),
      },
    });
    const evaluation = evaluateRunnerHandDevelopment({ input }).find(
      (e) => e.cardInstanceId === sourceId,
    )!;
    expect(
      evaluation.persistentInstallEvaluation?.newFunctionalCoverage,
    ).toContain("install_stack_inspection");
    expect(
      evaluation.persistentInstallEvaluation?.existingFunctionalCoverage,
    ).not.toContain("search_support");
    expect(evaluation.deferReason).toBe("none");
    const decision = chooseAiAction(input);
    const action = input.legalActions.find(
      (a) => a.actionId === decision.actionId,
    );
    expect(action).toMatchObject({ type: "install_card", source: sourceId });
    expect(
      decision.decisionDebug?.planFirstDecision?.selectedPlan?.moduleId,
    ).toBe("runner.develop_board_and_hand");
    expect(
      decision.decisionDebug?.planFirstDecision?.turnPlanning,
    ).toMatchObject({
      mode: "cutover",
      boundary: { kind: "private_observation" },
      selectedLine: { stopReason: "observation_boundary" },
    });
    const result = applyAction(state, {
      matchId,
      side: "runner",
      actionId: decision.actionId!,
      clientKnownStateVersion: state.stateVersion,
      ...(decision.selectedChoices
        ? { selectedChoices: decision.selectedChoices }
        : {}),
    });
    expect(result).toMatchObject({
      ok: true,
      state: {
        runner: { credits: 4 - printedInstall(1236), clicks: 3 },
        pendingChoice: { minSelections: 0, maxSelections: 1 },
      },
    });
  },
);

it.each([true, false])(
  "natively resolves acquisition and private bottom ordering in the Development owner, with a hit: %s",
  (hit) => {
    let { state, sourceId } = stackInspectionFixture(matchId);
    inspectedStack(
      state,
      hit ? [591, 602, 227, 1236, 381] : [591, 591, 227, 381, 719],
    );
    // Controlled continuation: actual installation opens the new private window.
    state = apply(
      state,
      "runner",
      (a) => a.type === "install_card" && a.source === sourceId,
    );
    for (let step = 0; step < 2; step++) {
      const input = buildAiDecisionInput(state, "runner", {
        difficulty: "hard",
        ownDeckSnapshot: {
          deckSnapshotId: "inspection",
          side: "runner",
          cards: [1236, 602, 719, 381, 227, 591].map((cardId) => ({
            cardId,
            quantity: cardId === 591 ? 30 : 3,
          })),
        },
      });
      const decision = chooseAiAction(input);
      expect(decision).toMatchObject({
        fallbackUsed: false,
        timeoutUsed: false,
      });
      expect(decision.decisionDebug?.planFirstDecision).toMatchObject({
        selectedPlan: { moduleId: "runner.develop_board_and_hand" },
        route: {
          actionId: decision.actionId,
          stateVersion: state.stateVersion,
        },
      });
      expect(
        getLegalActions(state, "runner").some(
          (a) => a.actionId === decision.actionId,
        ),
      ).toBe(true);
      const result = applyAction(state, {
        matchId,
        side: "runner",
        actionId: decision.actionId!,
        clientKnownStateVersion: state.stateVersion,
        ...(decision.selectedChoices
          ? { selectedChoices: decision.selectedChoices }
          : {}),
      });
      if (!result.ok) throw Error(JSON.stringify(result.error));
      state = result.state;
    }
    expect(state.pendingChoice).toBeUndefined();
    expect(
      state.runner.grip.some(
        (id) => state.cardInstances[id]!.definitionId === 602,
      ),
    ).toBe(hit);
  },
);

it.each([
  { costPerTaken: 1, take: true },
  { costPerTaken: 10, take: false },
])(
  "compares the observed hardware with its $costPerTaken-credit price",
  ({ costPerTaken, take }) => {
    const original = registry.cardImplementationForDefinitionId;
    vi.spyOn(registry, "cardImplementationForDefinitionId").mockImplementation(
      (id) => {
        const rule = original(id);
        return id !== 1236
          ? rule
          : {
              ...rule!,
              lifecycle: {
                ...rule!.lifecycle,
                on_install: rule!.lifecycle!.on_install!.map((effect) =>
                  effect.kind === "look_top_stack_take_matching"
                    ? { ...effect, costPerTaken }
                    : effect,
                ),
              },
            };
      },
    );
    // The same controlled price must authorize both activation and resolution.
    const lifecycle = bindings.lifecycleForDefinition;
    vi.spyOn(bindings, "lifecycleForDefinition").mockImplementation(
      (definition, sources) =>
        definition.id === 1236
          ? registry.cardImplementationForDefinitionId(definition.id)?.lifecycle
          : lifecycle(definition, sources),
    );
    let { state, sourceId } = stackInspectionFixture(matchId);
    const top = inspectedStack(state, [591, 602, 227, 591, 381]);
    // Controlled continuation of a real paid installation with an independent
    // per-card acquisition price; both alternatives remain fully affordable.
    state = apply(
      state,
      "runner",
      (a) => a.type === "install_card" && a.source === sourceId,
    );
    const before = state.runner.credits;
    expect(before).toBeGreaterThanOrEqual(costPerTaken);
    const input = buildAiDecisionInput(state, "runner", {
      difficulty: "hard",
      ownDeckSnapshot,
    });
    expect(
      input.playerView.pendingChoice?.cardSearchPresentation?.costPerTaken,
    ).toBe(costPerTaken);
    expect(input.playerView.pendingChoice?.maxSelections).toBe(1);
    const projection = vi.spyOn(
      inspectionOwner,
      "boundStackInspectionProjection",
    );
    const decision = chooseAiAction(input);
    expect(decision.fallbackUsed).toBe(false);
    expect(
      decision.decisionDebug?.planFirstDecision?.selectedPlan?.moduleId,
    ).toBe("runner.develop_board_and_hand");
    const optionIds = decision.selectedChoices?.selectedOptionIds;
    const selectedCards = Array.isArray(optionIds)
      ? optionIds.map(
          (id: unknown) =>
            state.pendingChoice!.options.find((option) => option.id === id)?.value,
        )
      : undefined;
    expect(selectedCards).toEqual(take ? [top[1]] : []);
    const result = applyAction(state, {
      matchId,
      side: "runner",
      actionId: decision.actionId!,
      clientKnownStateVersion: state.stateVersion,
      selectedChoices: decision.selectedChoices!,
    });
    if (!result.ok) throw Error(JSON.stringify(result.error));
    state = result.state;
    const paid = take ? costPerTaken : 0;
    expect(
      projection.mock.results.some(
        (result) =>
          result.type === "return" &&
          result.value?.liquidCreditCost === paid &&
          result.value?.boundaryKind === "engine_continuation",
      ),
    ).toBe(true);
    expect(state.runner.credits).toBe(before - paid);
    expect(state.runner.grip.includes(top[1]!)).toBe(take);
    expect(state.eventLog.at(-1)?.publicPayload.paidCredits).toBe(paid);
    const ordering = chooseAiAction(
      buildAiDecisionInput(state, "runner", {
        difficulty: "hard",
        ownDeckSnapshot,
      }),
    );
    const ordered = applyAction(state, {
      matchId,
      side: "runner",
      actionId: ordering.actionId!,
      clientKnownStateVersion: state.stateVersion,
      selectedChoices: ordering.selectedChoices!,
    });
    expect(ordered).toMatchObject({
      ok: true,
      state: { runner: { credits: before - paid } },
    });
    if (ordered.ok) expect(ordered.state.pendingChoice).toBeUndefined();
  },
);
